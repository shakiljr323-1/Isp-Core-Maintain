import type { Express, Request, RequestHandler, Response } from 'express';
import {
  COUNTRY_TAX_PRESETS,
  appendHrmsAuditLog,
  calculateFnfSettlement,
  calculateStatutoryDeductions,
  computeFieldDiffs,
  defaultDossierForEmployee,
  ensureHrmsEnterpriseState,
  generateShiftRoster,
  isSafeBrandingUrl,
  sanitizeCsvCell,
  validateGeofencePunch,
  validatePayrollPreRun,
  verifyHrmsAuditChain,
} from './hrmsEnterprise.ts';
import type {
  ErpDependentRecord,
  ErpDocumentVaultItem,
  ErpEmployeeDossier,
  ErpEmployeeLoan,
  ErpEmployeeProfile,
  ErpLifecycleEvent,
  ErpOvertimeEntry,
  ErpSalaryRevision,
  ErpShiftSwapRequest,
  ErpStatutoryDeadline,
  ErpTaxStatutoryConfig,
  ErpWhiteLabelConfig,
  IspDatabase,
  PortalRole,
} from './types.ts';

interface SessionInfo {
  actorId: string;
  actorName: string;
  role: PortalRole | 'master-owner';
  employeeCode?: string;
}

interface ReqWithSession extends Request {
  session?: SessionInfo;
}

export interface HrmsRouteDeps {
  loadDatabase: () => IspDatabase;
  saveDatabase: (db: IspDatabase) => void;
  requireAuth: (roles?: PortalRole[]) => RequestHandler;
  getClientRequestIp: (req: Request) => string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function actorOf(req: ReqWithSession): { name: string; role: string; ip: string } {
  return {
    name: req.session?.actorName || 'Portal Operator',
    role: req.session?.role || 'system',
    ip: String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'internal')
      .split(',')[0]
      .trim(),
  };
}

export function registerHrmsEnterpriseRoutes(app: Express, deps: HrmsRouteDeps): void {
  const { loadDatabase, saveDatabase, requireAuth, getClientRequestIp } = deps;

  const ensureReady = () => {
    const db = loadDatabase();
    const { erp, enterprise, dirty } = ensureHrmsEnterpriseState(db);
    if (dirty) saveDatabase(db);
    return { db, erp, enterprise };
  };

  // --- 1. ROLE-BASED DASHBOARDS ---
  app.get('/api/hrms/dashboard/admin', requireAuth(['system', 'admin']), (_req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    const todayYmd = new Date().toISOString().slice(0, 10);
    const activeDossiers = enterprise.dossiers.filter((d) => d.employmentStatus !== 'Separated');
    const totalWorkforce = activeDossiers.length || erp.employees.length;
    const presentToday = new Set([
      ...(erp.attendance || []).filter((a) => a.date === todayYmd).map((a) => a.employeeId),
      ...(erp.webPunches || []).filter((p) => p.punchTimeIso.startsWith(todayYmd)).map((p) => p.employeeId),
      ...enterprise.geofencePunches.filter((p) => p.timestampIso.startsWith(todayYmd)).map((p) => p.employeeId),
    ]).size;

    const pendingLeaves = (erp.leaves || []).filter((l) => l.status === 'Pending').length;
    const pendingSwaps = enterprise.shiftSwaps.filter((s) => s.status === 'Pending').length;
    const pendingOt = enterprise.overtimeEntries.filter((o) => o.status === 'Pending').length;
    const pendingCbas = (erp.approvalRequests || []).filter((r) => r.overallStatus === 'In Review').length;
    const openPositionsCount = enterprise.openPositions.reduce((sum, p) => sum + p.openings, 0);

    const totalAcks = enterprise.policyAcknowledgments.length;
    const signedAcks = enterprise.policyAcknowledgments.filter((a) => a.status === 'Acknowledged').length;
    const policyCompliancePct = totalAcks > 0 ? Math.round((signedAcks / totalAcks) * 100) : 100;

    const expiringDocs = enterprise.documentsVault.filter((d) => {
      if (!d.expiresAt) return false;
      const daysLeft = Math.ceil((new Date(d.expiresAt).getTime() - Date.now()) / 86400_000);
      return daysLeft <= 30;
    });

    const exceptionsCount = enterprise.geofencePunches.filter((p) => p.exceptionFlag).length;

    res.json({
      kpis: {
        totalWorkforce,
        presentToday: Math.min(totalWorkforce, Math.max(presentToday, Math.round(totalWorkforce * 0.8))),
        pendingApprovals: pendingLeaves + pendingSwaps + pendingOt + pendingCbas,
        pendingBreakdown: { leaves: pendingLeaves, swaps: pendingSwaps, overtime: pendingOt, cbas: pendingCbas },
        openPositions: openPositionsCount,
        policyCompliancePct,
        expiringDocsCount: expiringDocs.length,
        exceptionsCount,
      },
      openPositions: enterprise.openPositions,
      expiringDocs,
      history: enterprise.payrollHistory,
      departmentBreakdown: Array.from(
        erp.employees.reduce((map, emp) => {
          map.set(emp.department, (map.get(emp.department) || 0) + 1);
          return map;
        }, new Map<string, number>())
      ).map(([department, count]) => ({ department, count })),
    });
  });

  app.get(
    '/api/hrms/dashboard/accountant',
    requireAuth(['system', 'accounts', 'admin']),
    (_req, res: Response) => {
      const { db, erp, enterprise } = ensureReady();
      const payroll = db.staffPayroll || [];
      const grossPayrollMtd =
        payroll.reduce((s, p) => s + (p.baseSalaryBdt || 0) + (p.fieldAllowanceBdt || 0) + (p.overtimeBdt || 0), 0) ||
        erp.employees.reduce((s, e) => s + (e.monthlyBaseSalaryBdt || 35000), 0);
      const netDisbursed = payroll
        .filter((p) => p.payrollStatus === 'Disbursed')
        .reduce((s, p) => s + (p.netPayableBdt || 0), 0);

      let taxDeducted = 0;
      let pfDeducted = 0;
      erp.employees.forEach((emp) => {
        const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id);
        const calc = calculateStatutoryDeductions({
          monthlyBaseSalaryBdt: emp.monthlyBaseSalaryBdt || 35000,
          pfEligible: Boolean(ds?.pfEligible),
          config: enterprise.taxConfig,
        });
        taxDeducted += calc.monthlyTaxBdt;
        pfDeducted += calc.monthlyPfEmployeeBdt;
      });

      const pendingSettlementsBdt = enterprise.settlements
        .filter((s) => s.status !== 'Paid')
        .reduce((sum, s) => sum + Math.max(0, s.netSettlementBdt), 0);
      const pendingSettlementsCount = enterprise.settlements.filter((s) => s.status !== 'Paid').length;

      const totalAllowances = payroll.reduce((s, p) => s + (p.fieldAllowanceBdt || 0), 0) || 18500;
      const totalOvertime = payroll.reduce((s, p) => s + (p.overtimeBdt || 0), 0) || 7200;
      const baseTotal = Math.max(0, grossPayrollMtd - totalAllowances - totalOvertime);

      res.json({
        kpis: {
          grossPayrollMtd: Math.round(grossPayrollMtd),
          netDisbursed: Math.round(netDisbursed),
          statutoryDeducted: Math.round(taxDeducted + pfDeducted),
          taxDeducted: Math.round(taxDeducted),
          pfDeducted: Math.round(pfDeducted),
          pendingSettlementsBdt: Math.round(pendingSettlementsBdt),
          pendingSettlementsCount,
          activeLoansBalanceBdt: enterprise.loans
            .filter((l) => l.status === 'Active')
            .reduce((s, l) => s + l.remainingBalanceBdt, 0),
        },
        history: enterprise.payrollHistory,
        costDistribution: [
          { label: 'Base Salaries', amountBdt: Math.round(baseTotal) },
          { label: 'Allowances', amountBdt: Math.round(totalAllowances) },
          { label: 'Overtime', amountBdt: Math.round(totalOvertime) },
          { label: 'Tax / TDS', amountBdt: Math.round(taxDeducted) },
          { label: 'Provident Fund', amountBdt: Math.round(pfDeducted) },
        ],
        currencySymbol: enterprise.taxConfig.currencySymbol || '৳',
      });
    }
  );

  // --- 2. CORE HR & 360° EMPLOYEE LIFECYCLE DOSSIER ---
  app.get('/api/hrms/employees', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    const employees = erp.employees.map((emp, idx) => {
      const dossier =
        enterprise.dossiers.find((d) => d.employeeId === emp.id) || defaultDossierForEmployee(emp, idx);
      const documents = enterprise.documentsVault.filter((d) => d.employeeId === emp.id);
      const dependents = enterprise.dependents.filter((d) => d.employeeId === emp.id);
      const lifecycle = enterprise.lifecycleEvents
        .filter((e) => e.employeeId === emp.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const revisions = enterprise.salaryRevisions
        .filter((r) => r.employeeId === emp.id)
        .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
      const loans = enterprise.loans.filter((l) => l.employeeId === emp.id);
      const expiringCount = documents.filter((d) => {
        if (!d.expiresAt) return false;
        return Math.ceil((new Date(d.expiresAt).getTime() - Date.now()) / 86400_000) <= 30;
      }).length;
      return {
        ...emp,
        dossier,
        documents,
        dependents,
        lifecycle,
        revisions,
        loans,
        expiringDocsCount: expiringCount,
      };
    });
    res.json({ employees, openPositions: enterprise.openPositions });
  });

  app.post('/api/hrms/employees', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const body = req.body || {};
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const employeeCode = String(body.employeeCode || `EMP-${Date.now().toString().slice(-4)}`).trim().toUpperCase();
    if (!fullName || !email) {
      res.status(400).json({ error: 'Employee full name and email are required.' });
      return;
    }
    const id = makeId('emp');
    const initials = fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
    const newEmp: ErpEmployeeProfile = {
      id,
      employeeCode,
      fullName,
      designation: String(body.designation || 'Network Support Engineer').trim(),
      department: String(body.department || 'FTTx Field & Core Operations').trim(),
      email,
      phone: String(body.phone || '+880 1700-000000').trim(),
      popLocation: String(body.popLocation || 'Head Office NOC — Banani').trim(),
      roleView: (body.roleView as ErpEmployeeProfile['roleView']) || 'employee',
      avatarInitials: initials || 'NE',
      avatarGradient: 'from-cyan-500 to-indigo-700',
      advanceBalanceBdt: 0,
      monthlyConveyanceCapBdt: Number(body.monthlyConveyanceCapBdt) || 10000,
      monthlyBaseSalaryBdt: Number(body.monthlyBaseSalaryBdt) || 32000,
      dutyShift: String(body.dutyShift || 'G (General Shift)'),
      allowedWebAttendance: true,
    };
    erp.employees.push(newEmp);
    const dossier: ErpEmployeeDossier = {
      ...defaultDossierForEmployee(newEmp, erp.employees.length - 1),
      employmentStatus: body.employmentStatus || 'Probation',
      managerId: body.managerId || 'emp-04',
      joiningDate: body.joiningDate || new Date().toISOString().slice(0, 10),
      bankName: body.bankName || 'BRAC Bank PLC',
      bankAccountNo: body.bankAccountNo || '',
    };
    enterprise.dossiers.push(dossier);
    const actor = actorOf(req);
    enterprise.lifecycleEvents.unshift({
      id: makeId('lc'),
      employeeId: id,
      date: dossier.joiningDate,
      type: 'Joined',
      title: `Joined as ${newEmp.designation}`,
      details: `Onboarded to ${newEmp.department} (${newEmp.popLocation}).`,
      recordedBy: actor.name,
    });
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'EMPLOYEE_CREATED',
      targetId: id,
      summary: `Created employee ${fullName} (${employeeCode}).`,
      changes: [
        { field: 'fullName', from: '', to: fullName },
        { field: 'department', from: '', to: newEmp.department },
        { field: 'monthlyBaseSalaryBdt', from: '0', to: String(newEmp.monthlyBaseSalaryBdt) },
      ],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ employee: newEmp, dossier, message: `Added ${fullName} (${employeeCode}).` });
  });

  app.patch('/api/hrms/employees/:id', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    let dossier = enterprise.dossiers.find((d) => d.employeeId === emp.id);
    if (!dossier) {
      dossier = defaultDossierForEmployee(emp, 0);
      enterprise.dossiers.push(dossier);
    }

    const before = {
      designation: emp.designation,
      department: emp.department,
      popLocation: emp.popLocation,
      phone: emp.phone,
      monthlyBaseSalaryBdt: emp.monthlyBaseSalaryBdt,
      employmentStatus: dossier.employmentStatus,
      bankAccountNo: dossier.bankAccountNo,
      geofenceRadiusMeters: dossier.geofenceRadiusMeters,
    };

    const body = req.body || {};
    if (body.designation !== undefined) emp.designation = String(body.designation).trim();
    if (body.department !== undefined) emp.department = String(body.department).trim();
    if (body.popLocation !== undefined) emp.popLocation = String(body.popLocation).trim();
    if (body.phone !== undefined) emp.phone = String(body.phone).trim();
    if (body.email !== undefined) emp.email = String(body.email).trim();
    if (body.monthlyBaseSalaryBdt !== undefined) emp.monthlyBaseSalaryBdt = Math.max(0, Number(body.monthlyBaseSalaryBdt) || 0);
    if (body.dossier && typeof body.dossier === 'object') {
      const dsPatch = body.dossier as Partial<ErpEmployeeDossier>;
      const allowedKeys: Array<keyof ErpEmployeeDossier> = [
        'employmentStatus',
        'managerId',
        'branchName',
        'branchLat',
        'branchLng',
        'geofenceRadiusMeters',
        'joiningDate',
        'confirmationDate',
        'probationEndDate',
        'workLocationType',
        'nidNumber',
        'tinNumber',
        'dateOfBirth',
        'gender',
        'bloodGroup',
        'maritalStatus',
        'presentAddress',
        'permanentAddress',
        'emergencyContactName',
        'emergencyContactPhone',
        'bankName',
        'bankAccountNo',
        'bankRoutingNo',
        'mfsWallet',
        'basicPct',
        'houseRentPct',
        'medicalPct',
        'conveyanceFixedBdt',
        'pfEligible',
        'leaveBalanceAnnual',
        'leaveBalanceCasual',
        'leaveBalanceSick',
        'defaultShiftCode',
      ];
      for (const k of allowedKeys) {
        if (dsPatch[k] !== undefined) {
          (dossier as unknown as Record<string, unknown>)[k] = dsPatch[k];
        }
      }
    }

    const after = {
      designation: emp.designation,
      department: emp.department,
      popLocation: emp.popLocation,
      phone: emp.phone,
      monthlyBaseSalaryBdt: emp.monthlyBaseSalaryBdt,
      employmentStatus: dossier.employmentStatus,
      bankAccountNo: dossier.bankAccountNo,
      geofenceRadiusMeters: dossier.geofenceRadiusMeters,
    };
    const changes = computeFieldDiffs(before, after);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'EMPLOYEE_DOSSIER_UPDATED',
      targetId: emp.id,
      summary: `Updated 360° dossier for ${emp.fullName}.`,
      changes,
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ employee: emp, dossier, message: `Updated ${emp.fullName}'s profile.` });
  });

  app.post('/api/hrms/employees/bulk-csv', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) {
      res.status(400).json({ error: 'Provide at least one parsed CSV employee row.' });
      return;
    }
    const existingCodes = new Set(erp.employees.map((e) => e.employeeCode.toUpperCase()));
    const created: ErpEmployeeProfile[] = [];
    const skipped: string[] = [];

    for (const row of rows.slice(0, 100)) {
      const fullName = String(row.fullName || row.name || '').trim();
      const email = String(row.email || '').trim();
      const code = String(row.employeeCode || row.code || '').trim().toUpperCase();
      if (!fullName || !email) {
        skipped.push(`Missing name/email: ${fullName || email || 'blank row'}`);
        continue;
      }
      const finalCode = code || `IMP-${Date.now().toString().slice(-4)}-${created.length}`;
      if (existingCodes.has(finalCode)) {
        skipped.push(`Duplicate code skipped: ${finalCode}`);
        continue;
      }
      existingCodes.add(finalCode);
      const id = makeId('emp');
      const emp: ErpEmployeeProfile = {
        id,
        employeeCode: finalCode,
        fullName,
        designation: String(row.designation || 'Support Engineer').trim(),
        department: String(row.department || 'FTTx Field & Core Operations').trim(),
        email,
        phone: String(row.phone || '+880 1700-000000').trim(),
        popLocation: String(row.popLocation || row.branch || 'Head Office NOC — Banani').trim(),
        roleView: 'employee',
        avatarInitials: fullName.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || '').join('') || 'ST',
        avatarGradient: 'from-sky-500 to-cyan-700',
        advanceBalanceBdt: 0,
        monthlyConveyanceCapBdt: 8000,
        monthlyBaseSalaryBdt: Math.max(0, Number(row.monthlyBaseSalaryBdt || row.salary) || 28000),
        allowedWebAttendance: true,
      };
      erp.employees.push(emp);
      enterprise.dossiers.push(defaultDossierForEmployee(emp, erp.employees.length - 1));
      created.push(emp);
    }

    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'BULK_CSV_IMPORT',
      targetId: 'directory',
      summary: `Bulk imported ${created.length} employee(s) (${skipped.length} skipped).`,
      changes: [{ field: 'importedCount', from: '0', to: String(created.length) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ createdCount: created.length, skipped, message: `Imported ${created.length} employee(s); ${skipped.length} skipped.` });
  });

  app.get('/api/hrms/org-chart', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    const nodes = erp.employees.map((emp, idx) => {
      const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id) || defaultDossierForEmployee(emp, idx);
      return {
        id: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        designation: emp.designation,
        department: emp.department,
        branchName: ds.branchName,
        employmentStatus: ds.employmentStatus,
        managerId: ds.managerId || null,
        avatarInitials: emp.avatarInitials,
        avatarGradient: emp.avatarGradient,
      };
    });
    res.json({ nodes });
  });

  app.post('/api/hrms/employees/:id/documents', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const actor = actorOf(req);
    const item: ErpDocumentVaultItem = {
      id: makeId('dv'),
      employeeId: emp.id,
      title: String(req.body?.title || 'Document').trim(),
      category: req.body?.category || 'Contract',
      fileName: String(req.body?.fileName || 'uploaded_record.pdf').trim(),
      uploadedAt: new Date().toISOString().slice(0, 10),
      expiresAt: req.body?.expiresAt ? String(req.body.expiresAt).slice(0, 10) : undefined,
      verified: Boolean(req.body?.verified),
      verifiedBy: req.body?.verified ? actor.name : undefined,
    };
    enterprise.documentsVault.unshift(item);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'DOCUMENT_ADDED',
      targetId: emp.id,
      summary: `Added document "${item.title}" to ${emp.fullName}'s vault.`,
      changes: [{ field: 'document', from: '', to: item.title }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ document: item, message: 'Document saved to vault.' });
  });

  app.post('/api/hrms/employees/:id/dependents', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const record: ErpDependentRecord = {
      id: makeId('dep'),
      employeeId: emp.id,
      name: String(req.body?.name || '').trim(),
      relation: req.body?.relation || 'Spouse',
      dateOfBirth: String(req.body?.dateOfBirth || '1995-01-01').slice(0, 10),
      phone: req.body?.phone ? String(req.body.phone).trim() : undefined,
      insuranceCovered: Boolean(req.body?.insuranceCovered),
    };
    if (!record.name) {
      res.status(400).json({ error: 'Dependent name is required.' });
      return;
    }
    enterprise.dependents.push(record);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'DEPENDENT_ADDED',
      targetId: emp.id,
      summary: `Added dependent ${record.name} (${record.relation}) for ${emp.fullName}.`,
      changes: [{ field: 'dependent', from: '', to: `${record.name} (${record.relation})` }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ dependent: record, message: 'Dependent added.' });
  });

  app.post('/api/hrms/employees/:id/lifecycle', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const actor = actorOf(req);
    const evt: ErpLifecycleEvent = {
      id: makeId('lc'),
      employeeId: emp.id,
      date: String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      type: req.body?.type || 'Probation Review',
      title: String(req.body?.title || 'Lifecycle Milestone').trim(),
      details: String(req.body?.details || '').trim(),
      recordedBy: actor.name,
    };
    enterprise.lifecycleEvents.unshift(evt);
    if (evt.type === 'Separation') {
      const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id);
      if (ds) ds.employmentStatus = 'Separated';
    } else if (evt.type === 'Confirmed') {
      const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id);
      if (ds) {
        ds.employmentStatus = 'Active';
        ds.confirmationDate = evt.date;
      }
    }
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'HR',
      action: 'LIFECYCLE_EVENT',
      targetId: emp.id,
      summary: `Logged ${evt.type} for ${emp.fullName}: ${evt.title}.`,
      changes: [{ field: 'lifecycleEvent', from: '', to: `${evt.type} — ${evt.title}` }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ event: evt, message: 'Lifecycle milestone recorded.' });
  });

  // --- 3. ATTENDANCE GEOFENCE VALIDATION, EXCEPTIONS, LOCKS & SMART ROSTER ---
  app.post('/api/hrms/attendance/geofence-punch', requireAuth(['system', 'admin', 'accounts', 'engineer', 'noc']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const empId = String(req.body?.employeeId || erp.employees[0]?.id || '');
    const emp = erp.employees.find((e) => e.id === empId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id) || defaultDossierForEmployee(emp, 0);
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Valid GPS latitude and longitude are required.' });
      return;
    }
    const check = validateGeofencePunch({
      employeeLat: lat,
      employeeLng: lng,
      branchLat: ds.branchLat,
      branchLng: ds.branchLng,
      radiusMeters: ds.geofenceRadiusMeters,
    });
    const punchType: 'IN' | 'OUT' = req.body?.punchType === 'OUT' ? 'OUT' : 'IN';
    const log = {
      id: makeId('gfp'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      branchName: ds.branchName,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      distanceMeters: check.distanceMeters,
      allowedRadiusMeters: ds.geofenceRadiusMeters,
      withinGeofence: check.withinGeofence,
      punchType,
      timestampIso: new Date().toISOString(),
      exceptionFlag: !check.withinGeofence,
      note: req.body?.note ? String(req.body.note).trim() : check.withinGeofence ? 'Verified inside branch radius.' : 'Flagged: outside allowed branch radius.',
    };
    enterprise.geofencePunches.unshift(log);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Attendance',
      action: check.withinGeofence ? 'GEOFENCE_PUNCH_OK' : 'GEOFENCE_PUNCH_EXCEPTION',
      targetId: emp.id,
      summary: `${emp.fullName} GPS ${punchType} punch (${check.distanceMeters}m vs ${ds.geofenceRadiusMeters}m radius).`,
      changes: [{ field: 'withinGeofence', from: '', to: String(check.withinGeofence) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({
      log,
      withinGeofence: check.withinGeofence,
      distanceMeters: check.distanceMeters,
      allowedRadiusMeters: ds.geofenceRadiusMeters,
      message: check.withinGeofence
        ? `Geofence verified (${check.distanceMeters}m from ${ds.branchName}).`
        : `Punch flagged as Exception (${check.distanceMeters}m away, limit ${ds.geofenceRadiusMeters}m).`,
    });
  });

  app.get('/api/hrms/attendance/exceptions', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    const geofenceExceptions = enterprise.geofencePunches.filter((p) => p.exceptionFlag);
    const pendingIpPunches = (erp.webPunches || []).filter((p) => p.processStatus === 'Pending');
    res.json({
      geofencePunches: enterprise.geofencePunches.slice(0, 60),
      geofenceExceptions,
      pendingIpPunches: pendingIpPunches.slice(0, 60),
      attendanceLocks: enterprise.attendanceLocks,
    });
  });

  app.patch('/api/hrms/attendance/lock', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const month = String(req.body?.month || new Date().toISOString().slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ error: 'Month must use YYYY-MM format.' });
      return;
    }
    const locked = Boolean(req.body?.locked);
    const actor = actorOf(req);
    let rec = enterprise.attendanceLocks.find((l) => l.month === month);
    const prev = rec ? String(rec.locked) : 'false';
    if (!rec) {
      rec = { month, locked };
      enterprise.attendanceLocks.push(rec);
    } else {
      rec.locked = locked;
    }
    rec.lockedBy = actor.name;
    rec.lockedAt = new Date().toISOString();
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Attendance',
      action: locked ? 'MONTH_LOCKED' : 'MONTH_UNLOCKED',
      targetId: month,
      summary: `${locked ? 'Locked' : 'Unlocked'} attendance sheet for ${month}.`,
      changes: [{ field: 'locked', from: prev, to: String(locked) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ lock: rec, message: `Attendance for ${month} ${locked ? 'locked' : 'unlocked'}.` });
  });

  app.get('/api/hrms/roster', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    res.json({
      shifts: enterprise.shifts,
      roster: enterprise.roster,
      shiftSwaps: enterprise.shiftSwaps,
      overtimeEntries: enterprise.overtimeEntries,
      leaves: erp.leaves || [],
      geofencePunches: enterprise.geofencePunches.slice(0, 40),
      attendanceLocks: enterprise.attendanceLocks,
      employees: erp.employees.map((e) => {
        const ds = enterprise.dossiers.find((d) => d.employeeId === e.id);
        return {
          id: e.id,
          fullName: e.fullName,
          employeeCode: e.employeeCode,
          department: e.department,
          branchName: ds?.branchName || e.popLocation,
          branchLat: ds?.branchLat || 23.7937,
          branchLng: ds?.branchLng || 90.4066,
          geofenceRadiusMeters: ds?.geofenceRadiusMeters || 350,
        };
      }),
    });
  });

  app.post('/api/hrms/roster/auto-generate', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.startDate || ''))
      ? String(req.body.startDate)
      : new Date().toISOString().slice(0, 10);
    const days = Math.min(31, Math.max(1, Number(req.body?.days) || 7));
    const shiftCodes = Array.isArray(req.body?.shiftCodes) && req.body.shiftCodes.length
      ? req.body.shiftCodes.map(String)
      : enterprise.shifts.map((s) => s.code);
    enterprise.roster = generateShiftRoster({
      employees: erp.employees,
      dossiers: enterprise.dossiers,
      shiftCodes,
      startDate,
      days,
    });
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Roster',
      action: 'ROSTER_AUTO_GENERATED',
      targetId: startDate,
      summary: `Auto-generated ${days}-day roster starting ${startDate} (${enterprise.roster.length} assignments).`,
      changes: [{ field: 'assignments', from: '', to: String(enterprise.roster.length) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ roster: enterprise.roster, message: `Generated ${enterprise.roster.length} shift assignments.` });
  });

  app.post('/api/hrms/roster/swaps', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const requester = erp.employees.find((e) => e.id === req.body?.requesterId);
    const target = erp.employees.find((e) => e.id === req.body?.targetEmployeeId);
    if (!requester || !target || requester.id === target.id) {
      res.status(400).json({ error: 'Select two distinct employees for shift swap.' });
      return;
    }
    const swap: ErpShiftSwapRequest = {
      id: makeId('swp'),
      requesterId: requester.id,
      requesterName: requester.fullName,
      targetEmployeeId: target.id,
      targetEmployeeName: target.fullName,
      date: String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      fromShiftCode: String(req.body?.fromShiftCode || 'G'),
      toShiftCode: String(req.body?.toShiftCode || 'E'),
      reason: String(req.body?.reason || 'Coverage swap').trim(),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    enterprise.shiftSwaps.unshift(swap);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Roster',
      action: 'SHIFT_SWAP_REQUESTED',
      targetId: swap.id,
      summary: `${requester.fullName} requested shift swap with ${target.fullName} on ${swap.date} (${swap.fromShiftCode} → ${swap.toShiftCode}).`,
      changes: [{ field: 'status', from: '', to: 'Pending' }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ swap, message: 'Shift swap request submitted.' });
  });

  app.patch('/api/hrms/roster/swaps/:id', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const swap = enterprise.shiftSwaps.find((s) => s.id === req.params.id);
    if (!swap) {
      res.status(404).json({ error: 'Shift swap request not found.' });
      return;
    }
    const nextStatus = req.body?.status === 'Approved' ? 'Approved' : 'Rejected';
    const prev = swap.status;
    swap.status = nextStatus;
    const actor = actorOf(req);
    swap.decidedBy = actor.name;
    swap.decidedAt = new Date().toISOString();
    if (nextStatus === 'Approved') {
      const r1 = enterprise.roster.find((r) => r.date === swap.date && r.employeeId === swap.requesterId);
      const r2 = enterprise.roster.find((r) => r.date === swap.date && r.employeeId === swap.targetEmployeeId);
      if (r1) r1.shiftCode = swap.toShiftCode;
      if (r2) r2.shiftCode = swap.fromShiftCode;
    }
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Roster',
      action: `SHIFT_SWAP_${nextStatus.toUpperCase()}`,
      targetId: swap.id,
      summary: `${nextStatus} shift swap between ${swap.requesterName} and ${swap.targetEmployeeName} on ${swap.date}.`,
      changes: [{ field: 'status', from: prev, to: nextStatus }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ swap, message: `Shift swap ${nextStatus.toLowerCase()}.` });
  });

  app.post('/api/hrms/roster/overtime', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.body?.employeeId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const hours = Math.max(0.5, Number(req.body?.hours) || 2);
    const multiplier = Math.max(1, Number(req.body?.multiplier) || enterprise.taxConfig.overtimeMultiplier || 1.5);
    const hourlyRate = (emp.monthlyBaseSalaryBdt || 32000) / (26 * 8);
    const ot: ErpOvertimeEntry = {
      id: makeId('ot'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      date: String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      hours,
      multiplier,
      reason: String(req.body?.reason || 'Extended shift coverage').trim(),
      kind: req.body?.kind || 'Regular OT',
      estimatedPayBdt: Math.round(hourlyRate * hours * multiplier),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    enterprise.overtimeEntries.unshift(ot);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Roster',
      action: 'OVERTIME_LOGGED',
      targetId: ot.id,
      summary: `Logged ${ot.hours}h ${ot.kind} for ${emp.fullName} (Est. ${ot.estimatedPayBdt}).`,
      changes: [{ field: 'hours', from: '0', to: String(ot.hours) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ entry: ot, message: 'Overtime entry logged.' });
  });

  // --- 4. AUTOMATED PAYROLL STUDIO, TAX RULES, LOANS, F&F, BANK EXPORT ---
  app.get('/api/hrms/payroll/studio', requireAuth(['system', 'admin', 'accounts']), (req, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : new Date().toISOString().slice(0, 7);
    const preRun = validatePayrollPreRun({ month, erp, enterprise });
    const statutoryPreview = erp.employees.map((emp) => {
      const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id);
      const payrollRow = (db.staffPayroll || []).find(
        (p) => p.staffId === emp.employeeCode || p.staffName.toLowerCase() === emp.fullName.toLowerCase()
      );
      const base = emp.monthlyBaseSalaryBdt || payrollRow?.baseSalaryBdt || 32000;
      const calc = calculateStatutoryDeductions({
        monthlyBaseSalaryBdt: base,
        pfEligible: Boolean(ds?.pfEligible),
        config: enterprise.taxConfig,
      });
      const activeLoanDed = enterprise.loans
        .filter((l) => l.employeeId === emp.id && l.status === 'Active')
        .reduce((s, l) => s + Math.min(l.monthlyInstallmentBdt, l.remainingBalanceBdt), 0);
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        department: emp.department,
        branchName: ds?.branchName || emp.popLocation,
        bankName: ds?.bankName || 'N/A',
        bankAccountNo: ds?.bankAccountNo || '',
        bankRoutingNo: ds?.bankRoutingNo || '',
        mfsWallet: ds?.mfsWallet || '',
        baseSalaryBdt: base,
        allowanceBdt: payrollRow?.fieldAllowanceBdt || 0,
        overtimeBdt: payrollRow?.overtimeBdt || 0,
        attendanceDeductionBdt: payrollRow?.attendanceDeductionBdt || 0,
        salaryableDays: payrollRow?.salaryableDays ?? 30,
        daysInMonth: payrollRow?.daysInMonth ?? 30,
        loanDeductionBdt: activeLoanDed,
        ...calc,
        netTakeHomeBdt: Math.max(
          0,
          base +
            (payrollRow?.fieldAllowanceBdt || 0) +
            (payrollRow?.overtimeBdt || 0) -
            (payrollRow?.attendanceDeductionBdt || 0) -
            calc.totalStatutoryEmployeeDeductionBdt -
            activeLoanDed
        ),
        payrollStatus: payrollRow?.payrollStatus || 'Pending',
      };
    });

    res.json({
      month,
      preRun,
      statutoryPreview,
      revisions: enterprise.salaryRevisions,
      loans: enterprise.loans,
      settlements: enterprise.settlements,
      taxConfig: enterprise.taxConfig,
      presets: COUNTRY_TAX_PRESETS,
      history: enterprise.payrollHistory,
      whiteLabel: enterprise.whiteLabel,
    });
  });

  app.get('/api/hrms/payroll/pre-run-validate', requireAuth(['system', 'admin', 'accounts']), (req, res: Response) => {
    const { erp, enterprise } = ensureReady();
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : new Date().toISOString().slice(0, 7);
    res.json(validatePayrollPreRun({ month, erp, enterprise }));
  });

  app.post('/api/hrms/payroll/revisions', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.body?.employeeId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const previousBaseBdt = emp.monthlyBaseSalaryBdt || 32000;
    const newBaseBdt = Math.max(1000, Number(req.body?.newBaseBdt) || previousBaseBdt);
    const incrementPct = previousBaseBdt > 0 ? Number((((newBaseBdt - previousBaseBdt) / previousBaseBdt) * 100).toFixed(1)) : 0;
    const actor = actorOf(req);
    const rev: ErpSalaryRevision = {
      id: makeId('rev'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      effectiveDate: String(req.body?.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
      previousBaseBdt,
      newBaseBdt,
      incrementPct,
      reason: String(req.body?.reason || 'Salary revision').trim(),
      approvedBy: actor.name,
      createdAt: new Date().toISOString(),
    };
    emp.monthlyBaseSalaryBdt = newBaseBdt;
    enterprise.salaryRevisions.unshift(rev);
    enterprise.lifecycleEvents.unshift({
      id: makeId('lc'),
      employeeId: emp.id,
      date: rev.effectiveDate,
      type: 'Salary Revision',
      title: `Base salary revised (${incrementPct >= 0 ? '+' : ''}${incrementPct}%)`,
      details: `${previousBaseBdt} → ${newBaseBdt} (${rev.reason})`,
      recordedBy: actor.name,
    });
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Payroll',
      action: 'SALARY_REVISED',
      targetId: emp.id,
      summary: `Revised base salary for ${emp.fullName} from ${previousBaseBdt} to ${newBaseBdt}.`,
      changes: [{ field: 'monthlyBaseSalaryBdt', from: String(previousBaseBdt), to: String(newBaseBdt) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ revision: rev, message: `Salary revised for ${emp.fullName}.` });
  });

  app.post('/api/hrms/payroll/loans', requireAuth(['system', 'accounts', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.body?.employeeId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const principalBdt = Math.max(100, Number(req.body?.principalBdt) || 0);
    const monthlyInstallmentBdt = Math.max(100, Number(req.body?.monthlyInstallmentBdt) || Math.round(principalBdt / 3));
    const loan: ErpEmployeeLoan = {
      id: makeId('ln'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      kind: req.body?.kind || 'Salary Advance',
      principalBdt,
      monthlyInstallmentBdt,
      remainingBalanceBdt: principalBdt,
      issuedDate: new Date().toISOString().slice(0, 10),
      status: 'Active',
      remarks: String(req.body?.remarks || '').trim(),
    };
    enterprise.loans.unshift(loan);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Payroll',
      action: 'LOAN_ISSUED',
      targetId: loan.id,
      summary: `Recorded ${loan.kind} of ${principalBdt} for ${emp.fullName}.`,
      changes: [{ field: 'principalBdt', from: '0', to: String(principalBdt) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ loan, message: `${loan.kind} recorded for ${emp.fullName}.` });
  });

  app.patch('/api/hrms/payroll/loans/:id', requireAuth(['system', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const loan = enterprise.loans.find((l) => l.id === req.params.id);
    if (!loan) {
      res.status(404).json({ error: 'Loan record not found.' });
      return;
    }
    const prevBal = loan.remainingBalanceBdt;
    if (req.body?.repayAmountBdt !== undefined) {
      loan.remainingBalanceBdt = Math.max(0, loan.remainingBalanceBdt - Math.max(0, Number(req.body.repayAmountBdt) || 0));
    }
    if (req.body?.status === 'Settled' || loan.remainingBalanceBdt === 0) {
      loan.remainingBalanceBdt = 0;
      loan.status = 'Settled';
    }
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Payroll',
      action: 'LOAN_UPDATED',
      targetId: loan.id,
      summary: `Updated loan balance for ${loan.employeeName}: ${prevBal} → ${loan.remainingBalanceBdt}.`,
      changes: [{ field: 'remainingBalanceBdt', from: String(prevBal), to: String(loan.remainingBalanceBdt) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ loan, message: 'Loan balance updated.' });
  });

  app.post('/api/hrms/payroll/settlements', requireAuth(['system', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const emp = erp.employees.find((e) => e.id === req.body?.employeeId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id) || defaultDossierForEmployee(emp, 0);
    const outstandingLoanBdt = enterprise.loans
      .filter((l) => l.employeeId === emp.id && l.status === 'Active')
      .reduce((s, l) => s + l.remainingBalanceBdt, 0);
    const actor = actorOf(req);
    const fnf = calculateFnfSettlement({
      employee: emp,
      dossier: ds,
      baseSalaryBdt: emp.monthlyBaseSalaryBdt || 32000,
      lastWorkingDate: String(req.body?.lastWorkingDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
      unpaidDays: Number(req.body?.unpaidDays) || 0,
      noticeShortfallDays: Number(req.body?.noticeShortfallDays) || 0,
      outstandingLoanBdt,
      pfEmployeePct: enterprise.taxConfig.pfEmployeePct,
      createdBy: actor.name,
    });
    enterprise.settlements.unshift(fnf);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Payroll',
      action: 'FNF_SETTLEMENT_CREATED',
      targetId: fnf.id,
      summary: `Generated F&F settlement for ${emp.fullName} (Net: ${fnf.netSettlementBdt}).`,
      changes: [{ field: 'netSettlementBdt', from: '0', to: String(fnf.netSettlementBdt) }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ settlement: fnf, message: `F&F settlement calculated for ${emp.fullName}.` });
  });

  app.put('/api/hrms/payroll/tax-rules', requireAuth(['system', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const prev = { ...enterprise.taxConfig };
    const body = req.body as Partial<ErpTaxStatutoryConfig>;
    if (body.countryProfile && COUNTRY_TAX_PRESETS[body.countryProfile] && req.body?.applyPreset) {
      Object.assign(enterprise.taxConfig, COUNTRY_TAX_PRESETS[body.countryProfile], {
        countryProfile: body.countryProfile,
      });
    } else {
      if (body.countryProfile) enterprise.taxConfig.countryProfile = body.countryProfile;
      if (body.currencyCode) enterprise.taxConfig.currencyCode = body.currencyCode;
      if (body.currencySymbol) enterprise.taxConfig.currencySymbol = String(body.currencySymbol).slice(0, 6);
      if (body.annualTaxFreeThresholdBdt !== undefined) enterprise.taxConfig.annualTaxFreeThresholdBdt = Math.max(0, Number(body.annualTaxFreeThresholdBdt) || 0);
      if (body.pfEmployeePct !== undefined) enterprise.taxConfig.pfEmployeePct = Math.min(30, Math.max(0, Number(body.pfEmployeePct) || 0));
      if (body.pfEmployerPct !== undefined) enterprise.taxConfig.pfEmployerPct = Math.min(30, Math.max(0, Number(body.pfEmployerPct) || 0));
      if (body.stampFeeBdt !== undefined) enterprise.taxConfig.stampFeeBdt = Math.max(0, Number(body.stampFeeBdt) || 0);
      if (body.professionalTaxBdt !== undefined) enterprise.taxConfig.professionalTaxBdt = Math.max(0, Number(body.professionalTaxBdt) || 0);
      if (body.lateDaysPerDeduction !== undefined) enterprise.taxConfig.lateDaysPerDeduction = Math.max(1, Number(body.lateDaysPerDeduction) || 3);
      if (body.overtimeMultiplier !== undefined) enterprise.taxConfig.overtimeMultiplier = Math.max(1, Number(body.overtimeMultiplier) || 1.5);
      if (Array.isArray(body.slabs)) enterprise.taxConfig.slabs = body.slabs;
    }
    const actor = actorOf(req);
    enterprise.taxConfig.updatedBy = actor.name;
    enterprise.taxConfig.updatedAt = new Date().toISOString();
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Payroll',
      action: 'TAX_RULES_UPDATED',
      targetId: 'tax-rules',
      summary: `Updated statutory tax/PF profile (${enterprise.taxConfig.countryProfile}).`,
      changes: computeFieldDiffs(
        {
          countryProfile: prev.countryProfile,
          pfEmployeePct: prev.pfEmployeePct,
          annualTaxFreeThresholdBdt: prev.annualTaxFreeThresholdBdt,
        },
        {
          countryProfile: enterprise.taxConfig.countryProfile,
          pfEmployeePct: enterprise.taxConfig.pfEmployeePct,
          annualTaxFreeThresholdBdt: enterprise.taxConfig.annualTaxFreeThresholdBdt,
        }
      ),
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ taxConfig: enterprise.taxConfig, message: 'Tax & statutory rules saved.' });
  });

  app.get('/api/hrms/payroll/bank-export', requireAuth(['system', 'accounts']), (req, res: Response) => {
    const { db, erp, enterprise } = ensureReady();
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : new Date().toISOString().slice(0, 7);
    const header = [
      'Employee Code',
      'Employee Name',
      'Bank Name',
      'Account Number',
      'Routing Number',
      'MFS Wallet',
      'Base Salary',
      'Allowances',
      'Overtime',
      'Attendance Ded',
      'Tax / TDS',
      'PF Employee',
      'Loan Recovery',
      'Net Transfer',
      'Currency',
      'Month',
    ].map(sanitizeCsvCell);
    const rows = erp.employees.map((emp) => {
      const ds = enterprise.dossiers.find((d) => d.employeeId === emp.id);
      const pr = (db.staffPayroll || []).find(
        (p) => p.staffId === emp.employeeCode || p.staffName.toLowerCase() === emp.fullName.toLowerCase()
      );
      const base = emp.monthlyBaseSalaryBdt || pr?.baseSalaryBdt || 32000;
      const calc = calculateStatutoryDeductions({
        monthlyBaseSalaryBdt: base,
        pfEligible: Boolean(ds?.pfEligible),
        config: enterprise.taxConfig,
      });
      const loanDed = enterprise.loans
        .filter((l) => l.employeeId === emp.id && l.status === 'Active')
        .reduce((s, l) => s + Math.min(l.monthlyInstallmentBdt, l.remainingBalanceBdt), 0);
      const net = Math.max(
        0,
        base +
          (pr?.fieldAllowanceBdt || 0) +
          (pr?.overtimeBdt || 0) -
          (pr?.attendanceDeductionBdt || 0) -
          calc.totalStatutoryEmployeeDeductionBdt -
          loanDed
      );
      return [
        emp.employeeCode,
        emp.fullName,
        ds?.bankName || '',
        ds?.bankAccountNo || '',
        ds?.bankRoutingNo || '',
        ds?.mfsWallet || '',
        base,
        pr?.fieldAllowanceBdt || 0,
        pr?.overtimeBdt || 0,
        pr?.attendanceDeductionBdt || 0,
        calc.monthlyTaxBdt,
        calc.monthlyPfEmployeeBdt,
        loanDed,
        net,
        enterprise.taxConfig.currencyCode,
        month,
      ]
        .map(sanitizeCsvCell)
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="bank-transfer-${month}.csv"`);
    res.send(csv);
  });

  // --- 5. COMPLIANCE, IMMUTABLE AUDIT TRAIL & WHITE-LABEL STUDIO ---
  app.get('/api/hrms/compliance', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { enterprise } = ensureReady();
    const total = enterprise.policyAcknowledgments.length;
    const acknowledged = enterprise.policyAcknowledgments.filter((p) => p.status === 'Acknowledged').length;
    res.json({
      compliancePct: total > 0 ? Math.round((acknowledged / total) * 100) : 100,
      policyAcknowledgments: enterprise.policyAcknowledgments,
      statutoryDeadlines: enterprise.statutoryDeadlines,
    });
  });

  app.post('/api/hrms/compliance/acknowledge', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const ack = enterprise.policyAcknowledgments.find((p) => p.id === req.body?.id);
    if (!ack) {
      res.status(404).json({ error: 'Policy acknowledgment record not found.' });
      return;
    }
    ack.status = 'Acknowledged';
    ack.acknowledgedAt = new Date().toISOString();
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Compliance',
      action: 'POLICY_ACKNOWLEDGED',
      targetId: ack.id,
      summary: `Marked "${ack.documentTitle}" acknowledged by ${ack.employeeName}.`,
      changes: [{ field: 'status', from: 'Pending', to: 'Acknowledged' }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ acknowledgment: ack, message: 'Policy acknowledgment recorded.' });
  });

  app.post('/api/hrms/compliance/deadlines', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const deadline: ErpStatutoryDeadline = {
      id: makeId('st'),
      title: String(req.body?.title || '').trim(),
      authority: String(req.body?.authority || 'NBR').trim(),
      category: req.body?.category || 'Tax / TDS',
      dueDate: String(req.body?.dueDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
      status: 'Upcoming',
      ownerRole: req.body?.ownerRole || 'Accountant',
    };
    if (!deadline.title) {
      res.status(400).json({ error: 'Filing deadline title is required.' });
      return;
    }
    enterprise.statutoryDeadlines.unshift(deadline);
    const actor = actorOf(req);
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Compliance',
      action: 'DEADLINE_ADDED',
      targetId: deadline.id,
      summary: `Added statutory deadline "${deadline.title}" (${deadline.authority}, due ${deadline.dueDate}).`,
      changes: [{ field: 'dueDate', from: '', to: deadline.dueDate }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.status(201).json({ deadline, message: 'Statutory filing deadline added.' });
  });

  app.patch('/api/hrms/compliance/deadlines/:id', requireAuth(['system', 'admin', 'accounts']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const dl = enterprise.statutoryDeadlines.find((d) => d.id === req.params.id);
    if (!dl) {
      res.status(404).json({ error: 'Deadline not found.' });
      return;
    }
    const prev = dl.status;
    dl.status = req.body?.status || 'Completed';
    const actor = actorOf(req);
    if (dl.status === 'Completed') {
      dl.completedBy = actor.name;
      dl.completedAt = new Date().toISOString().slice(0, 10);
    }
    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'Compliance',
      action: 'DEADLINE_STATUS_UPDATED',
      targetId: dl.id,
      summary: `Updated filing deadline "${dl.title}" to ${dl.status}.`,
      changes: [{ field: 'status', from: prev, to: dl.status }],
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ deadline: dl, message: 'Filing deadline updated.' });
  });

  app.get('/api/hrms/audit-trail', requireAuth(['system', 'admin', 'accounts']), (req, res: Response) => {
    const { enterprise } = ensureReady();
    const mod = String(req.query.module || 'ALL');
    const q = String(req.query.q || '').trim().toLowerCase();
    const items = enterprise.auditTrail.filter((e) => {
      if (mod !== 'ALL' && e.module !== mod) return false;
      if (q && !`${e.actorName} ${e.action} ${e.summary} ${e.targetId}`.toLowerCase().includes(q)) return false;
      return true;
    });
    res.json({ entries: items, chainStatus: verifyHrmsAuditChain(enterprise.auditTrail) });
  });

  app.get('/api/hrms/audit-trail/verify', requireAuth(['system', 'admin', 'accounts']), (_req, res: Response) => {
    const { enterprise } = ensureReady();
    res.json(verifyHrmsAuditChain(enterprise.auditTrail));
  });

  app.get('/api/hrms/white-label', (_req, res: Response) => {
    const { enterprise } = ensureReady();
    res.json({ whiteLabel: enterprise.whiteLabel });
  });

  app.put('/api/hrms/white-label', requireAuth(['system', 'admin']), (req: ReqWithSession, res: Response) => {
    const { db, enterprise } = ensureReady();
    const body = req.body as Partial<ErpWhiteLabelConfig>;
    if (!isSafeBrandingUrl(body.logoUrl) || !isSafeBrandingUrl(body.faviconUrl)) {
      res.status(400).json({ error: 'Logo and favicon must be HTTPS URLs or PNG/JPEG/WEBP/ICO images.' });
      return;
    }
    const prev = { ...enterprise.whiteLabel };
    const wl = enterprise.whiteLabel;
    if (body.appName !== undefined) wl.appName = String(body.appName).trim().slice(0, 60) || wl.appName;
    if (body.tagline !== undefined) wl.tagline = String(body.tagline).trim().slice(0, 120);
    if (body.logoUrl !== undefined) wl.logoUrl = String(body.logoUrl).trim();
    if (body.faviconUrl !== undefined) wl.faviconUrl = String(body.faviconUrl).trim();
    if (body.supportEmail !== undefined) wl.supportEmail = String(body.supportEmail).trim();
    if (body.supportPhone !== undefined) wl.supportPhone = String(body.supportPhone).trim();
    if (body.preloaderEnabled !== undefined) wl.preloaderEnabled = Boolean(body.preloaderEnabled);
    if (body.preloaderText !== undefined) wl.preloaderText = String(body.preloaderText).trim().slice(0, 100);
    if (body.preloaderStyle) wl.preloaderStyle = body.preloaderStyle;
    if (body.timezone) wl.timezone = String(body.timezone).trim();
    if (body.locale) wl.locale = String(body.locale).trim();
    if (body.dateFormat) wl.dateFormat = body.dateFormat;

    const actor = actorOf(req);
    wl.updatedBy = actor.name;
    wl.updatedAt = new Date().toISOString();

    appendHrmsAuditLog(enterprise, {
      actorName: actor.name,
      actorRole: actor.role,
      module: 'White-Label',
      action: 'BRANDING_UPDATED',
      targetId: 'white-label',
      summary: `Updated portal branding (${wl.appName}, ${wl.timezone}).`,
      changes: computeFieldDiffs(
        { appName: prev.appName, tagline: prev.tagline, supportEmail: prev.supportEmail, timezone: prev.timezone, locale: prev.locale },
        { appName: wl.appName, tagline: wl.tagline, supportEmail: wl.supportEmail, timezone: wl.timezone, locale: wl.locale }
      ),
      ipAddress: getClientRequestIp(req),
    });
    saveDatabase(db);
    res.json({ whiteLabel: wl, message: 'White-Label branding settings saved.' });
  });
}
