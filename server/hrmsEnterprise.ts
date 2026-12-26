import crypto from 'crypto';
import { createSeedStaffErpState } from './staffErpSeed.ts';
import type {
  ErpAuditFieldDiff,
  ErpEmployeeDossier,
  ErpEmployeeProfile,
  ErpFnfSettlement,
  ErpImmutableAuditEntry,
  ErpShiftRosterEntry,
  ErpTaxStatutoryConfig,
  ErpWhiteLabelConfig,
  HrmsEnterpriseState,
  IspDatabase,
  StaffErpState,
} from './types.ts';

export const COUNTRY_TAX_PRESETS: Record<
  ErpTaxStatutoryConfig['countryProfile'],
  Pick<
    ErpTaxStatutoryConfig,
    | 'currencyCode'
    | 'currencySymbol'
    | 'annualTaxFreeThresholdBdt'
    | 'pfEmployeePct'
    | 'pfEmployerPct'
    | 'stampFeeBdt'
    | 'professionalTaxBdt'
    | 'slabs'
  >
> = {
  Bangladesh: {
    currencyCode: 'BDT',
    currencySymbol: '৳',
    annualTaxFreeThresholdBdt: 350000,
    pfEmployeePct: 5,
    pfEmployerPct: 5,
    stampFeeBdt: 10,
    professionalTaxBdt: 0,
    slabs: [
      { id: 'bd-1', upToAnnualBdt: 350000, ratePct: 0, label: 'First ৳3.5L (Exempt)' },
      { id: 'bd-2', upToAnnualBdt: 450000, ratePct: 5, label: 'Next ৳1L @ 5%' },
      { id: 'bd-3', upToAnnualBdt: 750000, ratePct: 10, label: 'Next ৳3L @ 10%' },
      { id: 'bd-4', upToAnnualBdt: 1150000, ratePct: 15, label: 'Next ৳4L @ 15%' },
      { id: 'bd-5', upToAnnualBdt: null, ratePct: 20, label: 'Balance @ 20%' },
    ],
  },
  'Global Standard': {
    currencyCode: 'USD',
    currencySymbol: '$',
    annualTaxFreeThresholdBdt: 14000,
    pfEmployeePct: 4,
    pfEmployerPct: 4,
    stampFeeBdt: 0,
    professionalTaxBdt: 0,
    slabs: [
      { id: 'gl-1', upToAnnualBdt: 14000, ratePct: 0, label: 'Tax-Free Base' },
      { id: 'gl-2', upToAnnualBdt: 50000, ratePct: 10, label: 'Standard Tier 1 (10%)' },
      { id: 'gl-3', upToAnnualBdt: null, ratePct: 20, label: 'Upper Tier (20%)' },
    ],
  },
  India: {
    currencyCode: 'INR',
    currencySymbol: '₹',
    annualTaxFreeThresholdBdt: 300000,
    pfEmployeePct: 12,
    pfEmployerPct: 12,
    stampFeeBdt: 0,
    professionalTaxBdt: 200,
    slabs: [
      { id: 'in-1', upToAnnualBdt: 300000, ratePct: 0, label: 'Up to ₹3L (Exempt)' },
      { id: 'in-2', upToAnnualBdt: 700000, ratePct: 5, label: '₹3L–₹7L @ 5%' },
      { id: 'in-3', upToAnnualBdt: 1200000, ratePct: 15, label: '₹7L–₹12L @ 15%' },
      { id: 'in-4', upToAnnualBdt: null, ratePct: 20, label: 'Above ₹12L @ 20%' },
    ],
  },
  'UAE (Tax-Free)': {
    currencyCode: 'AED',
    currencySymbol: 'AED ',
    annualTaxFreeThresholdBdt: 999999999,
    pfEmployeePct: 0,
    pfEmployerPct: 0,
    stampFeeBdt: 0,
    professionalTaxBdt: 0,
    slabs: [{ id: 'ae-1', upToAnnualBdt: null, ratePct: 0, label: '0% Personal Income Tax' }],
  },
};

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function isSafeBrandingUrl(url: string | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|x-icon);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function validateGeofencePunch(params: {
  employeeLat: number;
  employeeLng: number;
  branchLat: number;
  branchLng: number;
  radiusMeters: number;
}): { distanceMeters: number; withinGeofence: boolean } {
  const distanceMeters = haversineDistanceMeters(
    params.employeeLat,
    params.employeeLng,
    params.branchLat,
    params.branchLng
  );
  const allowed = Math.max(50, params.radiusMeters || 300);
  return {
    distanceMeters,
    withinGeofence: distanceMeters <= allowed,
  };
}

export function calculateStatutoryDeductions(params: {
  monthlyBaseSalaryBdt: number;
  pfEligible: boolean;
  config: ErpTaxStatutoryConfig;
}): {
  annualGrossBdt: number;
  annualTaxBdt: number;
  monthlyTaxBdt: number;
  monthlyPfEmployeeBdt: number;
  monthlyPfEmployerBdt: number;
  stampFeeBdt: number;
  professionalTaxBdt: number;
  totalStatutoryEmployeeDeductionBdt: number;
} {
  const base = Math.max(0, Number(params.monthlyBaseSalaryBdt) || 0);
  const annualGrossBdt = base * 12;
  const sortedSlabs = [...(params.config.slabs || [])];

  let annualTaxBdt = 0;
  let prevCap = 0;
  for (const slab of sortedSlabs) {
    if (annualGrossBdt <= prevCap) break;
    const cap = slab.upToAnnualBdt === null ? Infinity : Math.max(prevCap, slab.upToAnnualBdt);
    const taxableInBand = Math.min(annualGrossBdt, cap) - prevCap;
    if (taxableInBand > 0 && slab.ratePct > 0) {
      annualTaxBdt += (taxableInBand * slab.ratePct) / 100;
    }
    prevCap = cap;
  }

  const monthlyTaxBdt = Math.round(annualTaxBdt / 12);
  const monthlyPfEmployeeBdt = params.pfEligible
    ? Math.round((base * Math.max(0, params.config.pfEmployeePct || 0)) / 100)
    : 0;
  const monthlyPfEmployerBdt = params.pfEligible
    ? Math.round((base * Math.max(0, params.config.pfEmployerPct || 0)) / 100)
    : 0;
  const stampFeeBdt = Math.max(0, Math.round(params.config.stampFeeBdt || 0));
  const professionalTaxBdt = Math.max(0, Math.round(params.config.professionalTaxBdt || 0));

  return {
    annualGrossBdt,
    annualTaxBdt: Math.round(annualTaxBdt),
    monthlyTaxBdt,
    monthlyPfEmployeeBdt,
    monthlyPfEmployerBdt,
    stampFeeBdt,
    professionalTaxBdt,
    totalStatutoryEmployeeDeductionBdt:
      monthlyTaxBdt + monthlyPfEmployeeBdt + stampFeeBdt + professionalTaxBdt,
  };
}

export function calculateFnfSettlement(params: {
  employee: ErpEmployeeProfile;
  dossier: ErpEmployeeDossier;
  baseSalaryBdt: number;
  lastWorkingDate: string;
  unpaidDays: number;
  noticeShortfallDays: number;
  outstandingLoanBdt: number;
  pfEmployeePct: number;
  createdBy: string;
}): ErpFnfSettlement {
  const dailyRate = params.baseSalaryBdt / 30;
  const unpaidSalaryBdt = Math.round(dailyRate * Math.max(0, params.unpaidDays));
  const leaveEncashmentDays = Math.max(
    0,
    (params.dossier.leaveBalanceAnnual || 0) - (params.dossier.leaveUsedAnnual || 0)
  );
  const leaveEncashmentBdt = Math.round(dailyRate * leaveEncashmentDays);

  const joinTs = new Date(params.dossier.joiningDate || '2023-01-01').getTime();
  const exitTs = new Date(params.lastWorkingDate).getTime();
  const yearsServed = Math.max(0, (exitTs - joinTs) / (365.25 * 86400_000));
  const completedYears = Math.floor(yearsServed);
  const gratuityBdt = completedYears >= 3 ? Math.round(params.baseSalaryBdt * completedYears * 0.5) : 0;

  const monthsServed = Math.max(0, Math.floor(yearsServed * 12));
  const pfRefundBdt = params.dossier.pfEligible
    ? Math.round((params.baseSalaryBdt * (params.pfEmployeePct / 100)) * 2 * monthsServed)
    : 0;

  const loanRecoveryBdt = Math.max(0, Math.round(params.outstandingLoanBdt));
  const noticeRecoveryBdt = Math.round(dailyRate * Math.max(0, params.noticeShortfallDays));
  const netSettlementBdt = Math.round(
    unpaidSalaryBdt + leaveEncashmentBdt + gratuityBdt + pfRefundBdt - loanRecoveryBdt - noticeRecoveryBdt
  );

  return {
    id: `fnf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    employeeId: params.employee.id,
    employeeName: params.employee.fullName,
    employeeCode: params.employee.employeeCode,
    lastWorkingDate: params.lastWorkingDate,
    noticeShortfallDays: Math.max(0, params.noticeShortfallDays),
    unpaidSalaryBdt,
    leaveEncashmentDays,
    leaveEncashmentBdt,
    gratuityBdt,
    pfRefundBdt,
    loanRecoveryBdt,
    noticeRecoveryBdt,
    netSettlementBdt,
    status: 'Draft',
    createdBy: params.createdBy,
    createdAt: new Date().toISOString(),
  };
}

export function generateShiftRoster(params: {
  employees: ErpEmployeeProfile[];
  dossiers: ErpEmployeeDossier[];
  shiftCodes: string[];
  startDate: string;
  days: number;
}): ErpShiftRosterEntry[] {
  const safeDays = Math.min(31, Math.max(1, Math.floor(params.days || 7)));
  const codes = params.shiftCodes.length ? params.shiftCodes : ['G', 'M', 'E'];
  const start = new Date(`${params.startDate}T00:00:00Z`);
  const entries: ErpShiftRosterEntry[] = [];

  for (let d = 0; d < safeDays; d++) {
    const dt = new Date(start.getTime() + d * 86400_000);
    const ymd = dt.toISOString().slice(0, 10);
    const weekday = dt.getUTCDay(); // 5 = Friday weekend in BD
    params.employees.forEach((emp, idx) => {
      const dossier = params.dossiers.find((ds) => ds.employeeId === emp.id);
      if (dossier?.employmentStatus === 'Separated') return;
      const isWeekend = weekday === 5 && emp.department !== 'System & NOC Engineering';
      const shiftCode = isWeekend
        ? 'OFF'
        : codes[(idx + Math.floor(d / 2)) % codes.length];
      entries.push({
        id: `rst-${ymd}-${emp.id}`,
        date: ymd,
        employeeId: emp.id,
        employeeName: emp.fullName,
        department: emp.department,
        shiftCode,
        branchName: dossier?.branchName || emp.popLocation,
        isHolidayDuty: weekday === 5 && emp.department === 'System & NOC Engineering',
      });
    });
  }
  return entries;
}

export function validatePayrollPreRun(params: {
  month: string;
  erp: StaffErpState;
  enterprise: HrmsEnterpriseState;
}): {
  month: string;
  attendanceLocked: boolean;
  pendingLeavesCount: number;
  pendingShiftSwapsCount: number;
  pendingOvertimeCount: number;
  pendingWebPunchesCount: number;
  missingBankAccountsCount: number;
  readyToRun: boolean;
  blockers: string[];
  warnings: string[];
} {
  const lock = params.enterprise.attendanceLocks.find((l) => l.month === params.month);
  const attendanceLocked = Boolean(lock?.locked);
  const pendingLeavesCount = (params.erp.leaves || []).filter((l) => l.status === 'Pending').length;
  const pendingShiftSwapsCount = params.enterprise.shiftSwaps.filter((s) => s.status === 'Pending').length;
  const pendingOvertimeCount = params.enterprise.overtimeEntries.filter((o) => o.status === 'Pending').length;
  const pendingWebPunchesCount = (params.erp.webPunches || []).filter(
    (p) => p.punchTimeIso.startsWith(params.month) && p.processStatus === 'Pending'
  ).length;
  const missingBankAccountsCount = params.erp.employees.filter((emp) => {
    const ds = params.enterprise.dossiers.find((d) => d.employeeId === emp.id);
    return !ds || (!ds.bankAccountNo.trim() && !ds.mfsWallet?.trim());
  }).length;

  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!attendanceLocked) {
    warnings.push(`Attendance for ${params.month} is not locked yet. Lock before final disbursement.`);
  }
  if (pendingLeavesCount > 0) {
    blockers.push(`${pendingLeavesCount} pending leave request(s) must be resolved.`);
  }
  if (pendingShiftSwapsCount > 0) {
    warnings.push(`${pendingShiftSwapsCount} shift swap request(s) still awaiting review.`);
  }
  if (pendingOvertimeCount > 0) {
    warnings.push(`${pendingOvertimeCount} overtime claim(s) pending approval.`);
  }
  if (pendingWebPunchesCount > 0) {
    warnings.push(`${pendingWebPunchesCount} WebAttendance punch(es) still in Pending status.`);
  }
  if (missingBankAccountsCount > 0) {
    warnings.push(`${missingBankAccountsCount} employee(s) missing Bank Account / MFS wallet.`);
  }

  return {
    month: params.month,
    attendanceLocked,
    pendingLeavesCount,
    pendingShiftSwapsCount,
    pendingOvertimeCount,
    pendingWebPunchesCount,
    missingBankAccountsCount,
    readyToRun: blockers.length === 0,
    blockers,
    warnings,
  };
}

export function computeAuditHash(payload: {
  seq: number;
  timestampIso: string;
  actorName: string;
  module: string;
  action: string;
  targetId: string;
  changes: ErpAuditFieldDiff[];
  prevHash: string;
}): string {
  const canonical = JSON.stringify({
    seq: payload.seq,
    timestampIso: payload.timestampIso,
    actorName: payload.actorName,
    module: payload.module,
    action: payload.action,
    targetId: payload.targetId,
    changes: payload.changes,
    prevHash: payload.prevHash,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function computeFieldDiffs(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): ErpAuditFieldDiff[] {
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  const diffs: ErpAuditFieldDiff[] = [];
  for (const field of keys) {
    const fromVal = before[field] === undefined || before[field] === null ? '' : String(before[field]);
    const toVal = after[field] === undefined || after[field] === null ? '' : String(after[field]);
    if (fromVal !== toVal) {
      diffs.push({ field, from: fromVal, to: toVal });
    }
  }
  return diffs;
}

export function appendHrmsAuditLog(
  enterprise: HrmsEnterpriseState,
  input: {
    actorName: string;
    actorRole: string;
    module: ErpImmutableAuditEntry['module'];
    action: string;
    targetId: string;
    summary: string;
    changes: ErpAuditFieldDiff[];
    ipAddress?: string;
  }
): ErpImmutableAuditEntry {
  const last = enterprise.auditTrail[0];
  const prevHash = last ? last.entryHash : 'GENESIS_0000000000000000';
  const seq = last ? last.seq + 1 : 1;
  const timestampIso = new Date().toISOString();
  const entryHash = computeAuditHash({
    seq,
    timestampIso,
    actorName: input.actorName,
    module: input.module,
    action: input.action,
    targetId: input.targetId,
    changes: input.changes,
    prevHash,
  });
  const entry: ErpImmutableAuditEntry = {
    id: `aud-${seq}-${Date.now().toString(36)}`,
    seq,
    timestampIso,
    actorName: input.actorName,
    actorRole: input.actorRole,
    module: input.module,
    action: input.action,
    targetId: input.targetId,
    summary: input.summary,
    changes: input.changes,
    ipAddress: input.ipAddress || 'internal',
    prevHash,
    entryHash,
  };
  enterprise.auditTrail.unshift(entry);
  if (enterprise.auditTrail.length > 5000) {
    enterprise.auditTrail = enterprise.auditTrail.slice(0, 5000);
  }
  return entry;
}

export function verifyHrmsAuditChain(entries: ErpImmutableAuditEntry[]): {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq?: number;
  anchoredFromSeq?: number;
  truncated?: boolean;
} {
  if (!entries.length) return { valid: true, checkedCount: 0 };
  const chronological = [...entries].sort((a, b) => a.seq - b.seq);
  const first = chronological[0];
  const truncated = first.seq > 1;
  let expectedPrev = truncated ? first.prevHash : 'GENESIS_0000000000000000';
  for (let i = 0; i < chronological.length; i++) {
    const item = chronological[i];
    if (i > 0 && item.seq !== chronological[i - 1].seq + 1) {
      return { valid: false, checkedCount: chronological.length, brokenAtSeq: item.seq, anchoredFromSeq: first.seq, truncated };
    }
    if (item.prevHash !== expectedPrev) {
      return { valid: false, checkedCount: chronological.length, brokenAtSeq: item.seq, anchoredFromSeq: first.seq, truncated };
    }
    const recomputed = computeAuditHash({
      seq: item.seq,
      timestampIso: item.timestampIso,
      actorName: item.actorName,
      module: item.module,
      action: item.action,
      targetId: item.targetId,
      changes: item.changes,
      prevHash: item.prevHash,
    });
    if (recomputed !== item.entryHash) {
      return { valid: false, checkedCount: chronological.length, brokenAtSeq: item.seq, anchoredFromSeq: first.seq, truncated };
    }
    expectedPrev = item.entryHash;
  }
  return { valid: true, checkedCount: chronological.length, anchoredFromSeq: first.seq, truncated };
}

export function defaultDossierForEmployee(emp: ErpEmployeeProfile, index: number): ErpEmployeeDossier {
  const coordsMap: Record<string, { id: string; lat: number; lng: number }> = {
    'Mirpur-10 Core POP': { id: 'pop-mirpur', lat: 23.8069, lng: 90.3687 },
    'Head Office NOC — Banani': { id: 'pop-banani', lat: 23.7937, lng: 90.4066 },
    'Head Office — Banani': { id: 'pop-banani', lat: 23.7937, lng: 90.4066 },
    'Corporate HQ — Gulshan-2': { id: 'pop-gulshan', lat: 23.7925, lng: 90.4152 },
    'Uttara Sector-7 POP': { id: 'pop-uttara', lat: 23.8717, lng: 90.3886 },
  };
  const branch = coordsMap[emp.popLocation] || { id: 'pop-hq', lat: 23.7937, lng: 90.4066 };
  const managerByEmp: Record<string, string | undefined> = {
    'emp-01': 'emp-02',
    'emp-05': 'emp-01',
    'emp-02': 'emp-04',
    'emp-03': 'emp-04',
    'emp-04': undefined,
  };
  return {
    employeeId: emp.id,
    employmentStatus: index === 4 ? 'Probation' : 'Active',
    managerId: managerByEmp[emp.id] ?? (emp.roleView === 'dgm' ? undefined : 'emp-04'),
    branchId: branch.id,
    branchName: emp.popLocation,
    branchLat: branch.lat,
    branchLng: branch.lng,
    geofenceRadiusMeters: 350,
    joiningDate: `202${Math.max(0, 4 - index)}-0${(index % 9) + 1}-15`,
    confirmationDate: index === 4 ? undefined : `202${Math.max(0, 4 - index)}-0${Math.min(9, (index % 9) + 4)}-15`,
    probationEndDate: index === 4 ? '2027-02-15' : undefined,
    workLocationType: emp.department.includes('Field') ? 'Field' : 'Head Office',
    nidNumber: `199${index}269${400000 + index * 1317}`,
    tinNumber: `4812904${10000 + index * 421}`,
    dateOfBirth: `199${Math.min(8, index + 1)}-0${(index % 8) + 2}-1${index % 9}`,
    gender: emp.fullName.toLowerCase().includes('farhana') ? 'Female' : 'Male',
    bloodGroup: ['O+', 'A+', 'B+', 'AB+', 'O-'][index % 5],
    maritalStatus: index % 2 === 0 ? 'Married' : 'Single',
    presentAddress: `House ${12 + index}, Road ${4 + index}, ${emp.popLocation.split('—')[0].trim()}, Dhaka`,
    permanentAddress: `Village / Ward ${index + 1}, Dhaka Division, Bangladesh`,
    emergencyContactName: index % 2 === 0 ? 'Nusrat Jahan' : 'Kamrul Islam',
    emergencyContactPhone: `+880 1711-5002${10 + index}`,
    bankName: index % 2 === 0 ? 'Dutch-Bangla Bank PLC' : 'BRAC Bank PLC',
    bankAccountNo: `115.110.${20450 + index * 319}`,
    bankRoutingNo: index % 2 === 0 ? '090261421' : '060260728',
    mfsWallet: emp.phone,
    basicPct: 55,
    houseRentPct: 25,
    medicalPct: 10,
    conveyanceFixedBdt: 3000,
    pfEligible: index !== 4,
    leaveBalanceAnnual: 14,
    leaveBalanceCasual: 10,
    leaveBalanceSick: 14,
    leaveUsedAnnual: index % 4,
    leaveUsedCasual: (index + 1) % 3,
    leaveUsedSick: index % 2,
    defaultShiftCode: emp.department.includes('NOC') ? 'M' : 'G',
  };
}

export function ensureHrmsEnterpriseState(db: IspDatabase): {
  erp: StaffErpState;
  enterprise: HrmsEnterpriseState;
  dirty: boolean;
} {
  let dirty = false;
  if (!db.staffErp) {
    db.staffErp = createSeedStaffErpState();
    dirty = true;
  }
  const erp = db.staffErp;
  if (erp.hrmsEnterprise) {
    // Ensure every current employee has a dossier
    const existingIds = new Set(erp.hrmsEnterprise.dossiers.map((d) => d.employeeId));
    erp.employees.forEach((emp, i) => {
      if (!existingIds.has(emp.id)) {
        erp.hrmsEnterprise!.dossiers.push(defaultDossierForEmployee(emp, i));
        dirty = true;
      }
    });
    return { erp, enterprise: erp.hrmsEnterprise, dirty };
  }

  dirty = true;
  const now = new Date();
  const todayYmd = now.toISOString().slice(0, 10);
  const currentMonth = todayYmd.slice(0, 7);
  const in12Days = new Date(Date.now() + 12 * 86400_000).toISOString().slice(0, 10);
  const in28Days = new Date(Date.now() + 28 * 86400_000).toISOString().slice(0, 10);
  const in6Days = new Date(Date.now() + 6 * 86400_000).toISOString().slice(0, 10);
  const past4Days = new Date(Date.now() - 4 * 86400_000).toISOString().slice(0, 10);

  const dossiers = erp.employees.map((emp, i) => defaultDossierForEmployee(emp, i));
  const emp0 = erp.employees[0];
  const emp1 = erp.employees[1] || emp0;
  const emp2 = erp.employees[2] || emp0;
  const emp4 = erp.employees[4] || emp0;

  const shifts = [
    { code: 'G', name: 'General Shift', startTime: '09:00', endTime: '18:00', graceMinutes: 15, color: '#22d3ee', minHeadcount: 2 },
    { code: 'M', name: 'Morning NOC', startTime: '07:00', endTime: '15:00', graceMinutes: 10, color: '#34d399', minHeadcount: 1 },
    { code: 'E', name: 'Evening NOC', startTime: '15:00', endTime: '23:00', graceMinutes: 10, color: '#f59e0b', minHeadcount: 1 },
    { code: 'N', name: 'Night Core Watch', startTime: '23:00', endTime: '07:00', graceMinutes: 10, color: '#a78bfa', minHeadcount: 1 },
  ];

  const roster = generateShiftRoster({
    employees: erp.employees,
    dossiers,
    shiftCodes: ['G', 'M', 'E'],
    startDate: todayYmd,
    days: 7,
  });

  const basePreset = COUNTRY_TAX_PRESETS.Bangladesh;
  const taxConfig: ErpTaxStatutoryConfig = {
    countryProfile: 'Bangladesh',
    ...basePreset,
    lateDaysPerDeduction: 3,
    overtimeMultiplier: 1.5,
    updatedBy: 'Farhana Akter, CMA',
    updatedAt: now.toISOString(),
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const payrollHistory = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const m = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const gross = 212000 + i * 4500 + (i === 5 ? 6000 : 0);
    const tax = Math.round(gross * 0.045);
    const pf = Math.round(gross * 0.042);
    const allowances = 24000 + i * 800;
    const overtime = 6500 + (i % 3) * 2800;
    return {
      month: m,
      label: `${monthNames[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`,
      grossBdt: gross,
      netDisbursedBdt: gross + allowances + overtime - tax - pf,
      taxDeductedBdt: tax,
      pfDeductedBdt: pf,
      allowancesBdt: allowances,
      overtimeBdt: overtime,
      headcount: Math.max(4, erp.employees.length - (i < 2 ? 1 : 0)),
      attritionCount: i === 2 ? 1 : 0,
      attendanceRatePct: 91 + (i % 6),
      leaveDaysCount: 3 + ((i * 2) % 5),
    };
  });

  const docs = erp.documents || [];
  const policyAcknowledgments = docs.flatMap((doc) =>
    erp.employees.map((emp, idx) => ({
      id: `ack-${doc.id}-${emp.id}`,
      documentId: doc.id,
      documentCode: doc.code,
      documentTitle: doc.title,
      employeeId: emp.id,
      employeeName: emp.fullName,
      acknowledgedAt: idx < 3 ? new Date(Date.now() - (idx + 2) * 86400_000).toISOString() : undefined,
      status: (idx < 3 ? 'Acknowledged' : 'Pending') as 'Acknowledged' | 'Pending',
      dueDate: in12Days,
    }))
  );

  const whiteLabel: ErpWhiteLabelConfig = {
    appName: 'FiberCore ISP ERP',
    tagline: 'Enterprise NOC, CBAS & HRMS Suite',
    logoUrl: '',
    faviconUrl: '',
    supportEmail: 'ops@alobd.com',
    supportPhone: '+880 9612-000100',
    preloaderEnabled: true,
    preloaderText: 'Initializing Enterprise Workspace…',
    preloaderStyle: 'minimal-ring',
    timezone: 'Asia/Dhaka',
    locale: 'en-BD',
    dateFormat: 'DD-MMM-YYYY',
    updatedBy: 'System Default',
    updatedAt: now.toISOString(),
  };

  const enterprise: HrmsEnterpriseState = {
    dossiers,
    documentsVault: [
      {
        id: 'dv-01',
        employeeId: emp0.id,
        title: 'National ID Card (Smart NID)',
        category: 'NID / Passport',
        fileName: 'shakil_nid_verified.pdf',
        uploadedAt: '2024-03-10',
        verified: true,
        verifiedBy: 'Admin Operations',
      },
      {
        id: 'dv-02',
        employeeId: emp0.id,
        title: 'Fiber Splicing & OTDR Safety Certificate',
        category: 'BTRC / Certification',
        fileName: 'otdr_cert_2026.pdf',
        uploadedAt: '2025-01-12',
        expiresAt: in12Days,
        verified: true,
        verifiedBy: 'Engr. Tanvir Hasan',
      },
      {
        id: 'dv-03',
        employeeId: emp1.id,
        title: 'Employment Agreement & NDA',
        category: 'Contract',
        fileName: 'tanvir_nda_signed.pdf',
        uploadedAt: '2023-02-01',
        verified: true,
        verifiedBy: 'Mahfuzur Rahman',
      },
      {
        id: 'dv-04',
        employeeId: emp4.id,
        title: 'Bank Routing & Salary Account Proof',
        category: 'Bank Proof',
        fileName: 'rakibul_bank_slip.jpg',
        uploadedAt: '2026-09-02',
        expiresAt: in28Days,
        verified: false,
      },
    ],
    dependents: [
      { id: 'dep-01', employeeId: emp0.id, name: 'Sadia Afrin', relation: 'Spouse', dateOfBirth: '1995-07-19', phone: '+880 1711-009123', insuranceCovered: true },
      { id: 'dep-02', employeeId: emp0.id, name: 'Ayaan Ahmed', relation: 'Child', dateOfBirth: '2022-11-03', insuranceCovered: true },
      { id: 'dep-03', employeeId: emp2.id, name: 'Md. Abdul Karim', relation: 'Father', dateOfBirth: '1962-04-12', insuranceCovered: true },
    ],
    lifecycleEvents: [
      { id: 'lc-01', employeeId: emp0.id, date: '2024-02-15', type: 'Joined', title: 'Joined as FTTx Field Engineer', details: 'Assigned to Mirpur-10 Core POP.', recordedBy: 'Admin Operations' },
      { id: 'lc-02', employeeId: emp0.id, date: '2024-08-15', type: 'Confirmed', title: 'Probation Completed & Confirmed', details: 'Passed field splicing SLA evaluation.', recordedBy: 'Mahfuzur Rahman' },
      { id: 'lc-03', employeeId: emp0.id, date: '2025-07-01', type: 'Promotion', title: 'Promoted to Senior FTTx & Core Engineer', details: 'Annual merit revision & expanded POP scope.', recordedBy: 'Mahfuzur Rahman' },
      { id: 'lc-04', employeeId: emp4.id, date: '2026-08-15', type: 'Joined', title: 'Joined on 6-Month Probation', details: 'Assigned to Uttara Sector-7 POP.', recordedBy: 'Admin Operations' },
    ],
    openPositions: [
      { id: 'pos-01', title: 'Night Shift NOC Support Engineer', department: 'System & NOC Engineering', branchName: 'Head Office NOC — Banani', openings: 2, priority: 'Urgent', postedAt: past4Days },
      { id: 'pos-02', title: 'FTTx Drop Technician', department: 'FTTx Field & Core Operations', branchName: 'Uttara Sector-7 POP', openings: 1, priority: 'Normal', postedAt: past4Days },
      { id: 'pos-03', title: 'Accounts Receivable Officer', department: 'Finance & CBAS Accounts', branchName: 'Head Office — Banani', openings: 1, priority: 'Normal', postedAt: todayYmd },
    ],
    shifts,
    roster,
    shiftSwaps: [
      {
        id: 'swp-01',
        requesterId: emp0.id,
        requesterName: emp0.fullName,
        targetEmployeeId: emp4.id,
        targetEmployeeName: emp4.fullName,
        date: in6Days,
        fromShiftCode: 'G',
        toShiftCode: 'E',
        reason: 'Scheduled core OLT optical power migration window.',
        status: 'Pending',
        createdAt: now.toISOString(),
      },
    ],
    overtimeEntries: [
      {
        id: 'ot-01',
        employeeId: emp0.id,
        employeeName: emp0.fullName,
        date: past4Days,
        hours: 4,
        multiplier: 1.5,
        reason: 'Emergency 48-core backbone fiber cut restoration at Mirpur-10.',
        kind: 'Emergency Fiber Cut',
        estimatedPayBdt: 1350,
        status: 'Pending',
        createdAt: now.toISOString(),
      },
    ],
    geofencePunches: [
      {
        id: 'gfp-01',
        employeeId: emp0.id,
        employeeName: emp0.fullName,
        branchName: emp0.popLocation,
        lat: 23.8072,
        lng: 90.3689,
        distanceMeters: 39,
        allowedRadiusMeters: 350,
        withinGeofence: true,
        punchType: 'IN',
        timestampIso: new Date(Date.now() - 3 * 3600_000).toISOString(),
        exceptionFlag: false,
      },
      {
        id: 'gfp-02',
        employeeId: emp4.id,
        employeeName: emp4.fullName,
        branchName: emp4.popLocation,
        lat: 23.8768,
        lng: 90.3919,
        distanceMeters: 659,
        allowedRadiusMeters: 350,
        withinGeofence: false,
        punchType: 'IN',
        timestampIso: new Date(Date.now() - 2 * 3600_000).toISOString(),
        exceptionFlag: true,
        note: 'Outside Uttara POP 350m geofence during field drop splicing.',
      },
    ],
    attendanceLocks: [
      {
        month: currentMonth,
        locked: false,
      },
    ],
    salaryRevisions: [
      {
        id: 'rev-01',
        employeeId: emp0.id,
        employeeName: emp0.fullName,
        effectiveDate: '2025-07-01',
        previousBaseBdt: 36000,
        newBaseBdt: 42000,
        incrementPct: 16.7,
        reason: 'Annual appraisal & promotion to Senior FTTx Engineer.',
        approvedBy: 'Mahfuzur Rahman',
        createdAt: '2025-07-01T10:00:00.000Z',
      },
    ],
    loans: [
      {
        id: 'ln-01',
        employeeId: emp0.id,
        employeeName: emp0.fullName,
        kind: 'Salary Advance',
        principalBdt: 15000,
        monthlyInstallmentBdt: 5000,
        remainingBalanceBdt: 10000,
        issuedDate: past4Days,
        status: 'Active',
        remarks: 'Approved medical emergency advance (3-month deduction).',
      },
    ],
    settlements: [],
    taxConfig,
    payrollHistory,
    policyAcknowledgments,
    statutoryDeadlines: [
      { id: 'st-01', title: 'Monthly TDS / Salary Withholding Deposit', authority: 'NBR (Bangladesh)', category: 'Tax / TDS', dueDate: in6Days, status: 'Due Soon', ownerRole: 'Accountant' },
      { id: 'st-02', title: 'Mushak 9.1 Monthly VAT Return Filing', authority: 'NBR VAT Online', category: 'VAT / Mushak', dueDate: in12Days, status: 'Upcoming', ownerRole: 'Accountant' },
      { id: 'st-03', title: 'Provident Fund Trustee Contribution', authority: 'PF Board', category: 'PF / Gratuity', dueDate: in28Days, status: 'Upcoming', ownerRole: 'Accountant' },
      { id: 'st-04', title: 'BTRC Quarterly Staff & Safety Return', authority: 'BTRC', category: 'BTRC / Regulatory', dueDate: past4Days, status: 'Completed', ownerRole: 'Admin', completedBy: 'Admin Operations', completedAt: past4Days },
    ],
    auditTrail: [],
    whiteLabel,
  };

  // Seed initial verifiable hash-chained audit records
  appendHrmsAuditLog(enterprise, {
    actorName: 'System Initializer',
    actorRole: 'system',
    module: 'Compliance',
    action: 'SUITE_INITIALIZED',
    targetId: 'hrms-enterprise',
    summary: 'Initialized Enterprise HRMS, Payroll & Immutable Audit Chain.',
    changes: [
      { field: 'countryProfile', from: 'unset', to: 'Bangladesh' },
      { field: 'hashChain', from: 'none', to: 'SHA-256 enabled' },
    ],
    ipAddress: '127.0.0.1',
  });
  appendHrmsAuditLog(enterprise, {
    actorName: 'Farhana Akter, CMA',
    actorRole: 'accounts',
    module: 'Payroll',
    action: 'TAX_PROFILE_SET',
    targetId: 'tax-rules',
    summary: 'Verified Bangladesh FY tax slabs (৳3.5L exempt, 5% PF match).',
    changes: [
      { field: 'pfEmployeePct', from: '0', to: '5' },
      { field: 'annualTaxFreeThresholdBdt', from: '0', to: '350000' },
    ],
    ipAddress: '127.0.0.1',
  });

  erp.hrmsEnterprise = enterprise;
  return { erp, enterprise, dirty };
}
