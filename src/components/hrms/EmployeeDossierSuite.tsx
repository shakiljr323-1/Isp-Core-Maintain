import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileText,
  GitBranch,
  History,
  Plus,
  Search,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { HrmsEnrichedEmployee, HrmsOrgNode, hrmsEnterpriseApi } from '../../api/client';

type DossierTab =
  | 'personal'
  | 'employment'
  | 'salary'
  | 'attendance'
  | 'leave'
  | 'documents'
  | 'dependents'
  | 'lifecycle';

const DOSSIER_TABS: Array<{ key: DossierTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'personal', label: 'Personal Info', icon: User },
  { key: 'employment', label: 'Employment & Branch', icon: Building2 },
  { key: 'salary', label: 'Salary & Comp', icon: DollarSign },
  { key: 'attendance', label: 'Attendance / Shift', icon: Calendar },
  { key: 'leave', label: 'Leave Balance', icon: Calendar },
  { key: 'documents', label: 'Documents Vault', icon: FileText },
  { key: 'dependents', label: 'Dependents', icon: Users },
  { key: 'lifecycle', label: 'Lifecycle History', icon: History },
];

const STATUS_STYLE: Record<string, string> = {
  Active: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  Probation: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  Notice: 'text-orange-300 border-orange-500/40 bg-orange-500/10',
  'On Leave': 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
  Separated: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
};

function fmtBdt(n: number): string {
  return `৳${Math.round(n || 0).toLocaleString('en-BD')}`;
}

export const EmployeeDossierSuite: React.FC<{
  token: string;
  canEdit?: boolean;
  initialMode?: 'directory' | 'org-chart';
  onNotify?: (msg: string) => void;
}> = ({ token, canEdit = true, initialMode = 'directory', onNotify }) => {
  const [mode, setMode] = useState<'directory' | 'org-chart'>(initialMode);
  const [employees, setEmployees] = useState<HrmsEnrichedEmployee[]>([]);
  const [orgNodes, setOrgNodes] = useState<HrmsOrgNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>('');
  const [dossierTab, setDossierTab] = useState<DossierTab>('personal');

  // Modals
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'employeeCode,fullName,email,phone,department,designation,popLocation,salary\nSKL-NOC-201,Naimul Islam,naimul@alobd.com,+8801712345678,System & NOC Engineering,NOC Engineer,Head Office NOC — Banani,36000'
  );
  const [busy, setBusy] = useState(false);

  // Add Employee form
  const [neName, setNeName] = useState('');
  const [neCode, setNeCode] = useState('');
  const [neEmail, setNeEmail] = useState('');
  const [nePhone, setNePhone] = useState('+880 17');
  const [neDept, setNeDept] = useState('FTTx Field & Core Operations');
  const [neDesig, setNeDesig] = useState('Network Support Engineer');
  const [neBranch, setNeBranch] = useState('Mirpur-10 Core POP');
  const [neSalary, setNeSalary] = useState('32000');

  // Dossier sub-item forms
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Contract');
  const [docExpiry, setDocExpiry] = useState('');
  const [depName, setDepName] = useState('');
  const [depRelation, setDepRelation] = useState('Spouse');
  const [depDob, setDepDob] = useState('1996-01-01');
  const [lcType, setLcType] = useState('Promotion');
  const [lcTitle, setLcTitle] = useState('');
  const [lcDetails, setLcDetails] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, orgRes] = await Promise.all([
        hrmsEnterpriseApi.listEmployees(token),
        hrmsEnterpriseApi.getOrgChart(token),
      ]);
      setEmployees(empRes.employees);
      setOrgNodes(orgRes.nodes);
      setSelectedId((prev) => prev || empRes.employees[0]?.id || '');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load employee directory.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (statusFilter !== 'ALL' && e.dossier.employmentStatus !== statusFilter) return false;
      if (q && !`${e.fullName} ${e.employeeCode} ${e.department} ${e.designation} ${e.popLocation}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [employees, search, statusFilter]);

  const activeEmp = useMemo(
    () => employees.find((e) => e.id === selectedId) || filtered[0] || null,
    [employees, selectedId, filtered]
  );

  const parsedCsvPreview = useMemo(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] || '';
      });
      return obj;
    });
  }, [csvText]);

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.createEmployee(token, {
        fullName: neName,
        employeeCode: neCode || undefined,
        email: neEmail,
        phone: nePhone,
        department: neDept,
        designation: neDesig,
        popLocation: neBranch,
        monthlyBaseSalaryBdt: Number(neSalary) || 32000,
      });
      onNotify?.(res.message);
      setShowAddEmp(false);
      setNeName('');
      setNeCode('');
      setNeEmail('');
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to add employee.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkImport() {
    if (!parsedCsvPreview.length) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.bulkImportCsv(token, parsedCsvPreview);
      onNotify?.(res.message);
      setShowCsvModal(false);
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Bulk CSV import failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickStatusChange(emp: HrmsEnrichedEmployee, nextStatus: string) {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.updateEmployee(token, emp.id, {
        dossier: { employmentStatus: nextStatus },
      });
      onNotify?.(res.message);
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEmp || !docTitle.trim()) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.addDocument(token, activeEmp.id, {
        title: docTitle.trim(),
        category: docCategory,
        fileName: `${docTitle.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`,
        expiresAt: docExpiry || undefined,
        verified: true,
      });
      onNotify?.(res.message);
      setDocTitle('');
      setDocExpiry('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDependent(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEmp || !depName.trim()) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.addDependent(token, activeEmp.id, {
        name: depName.trim(),
        relation: depRelation,
        dateOfBirth: depDob,
        insuranceCovered: true,
      });
      onNotify?.(res.message);
      setDepName('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddLifecycle(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEmp || !lcTitle.trim()) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.addLifecycleEvent(token, activeEmp.id, {
        type: lcType,
        title: lcTitle.trim(),
        details: lcDetails.trim(),
        date: new Date().toISOString().slice(0, 10),
      });
      onNotify?.(res.message);
      setLcTitle('');
      setLcDetails('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  function renderOrgTree(parentId: string | null, depth = 0): React.ReactNode {
    const children = orgNodes.filter((n) => (n.managerId || null) === parentId);
    if (!children.length) return null;
    return (
      <div className={depth === 0 ? 'space-y-4' : 'mt-3 ml-6 border-l border-slate-700/70 pl-4 space-y-3'}>
        {children.map((node) => (
          <div key={node.id}>
            <button
              type="button"
              onClick={() => {
                setSelectedId(node.id);
                setMode('directory');
              }}
              className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#070c17] p-3 text-left hover:border-cyan-400/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${node.avatarGradient} text-xs font-bold text-white`}>
                  {node.avatarInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">{node.fullName}</span>
                    <span className="font-mono text-[10px] text-cyan-300">{node.employeeCode}</span>
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{node.designation}</div>
                  <div className="truncate text-[10px] text-slate-500">
                    {node.department} · {node.branchName} · {node.employmentStatus}
                  </div>
                </div>
              </div>
            </button>
            {renderOrgTree(node.id, depth + 1)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Core HR &amp; 360° Employee Lifecycle Dossier</h3>
          <p className="text-xs text-slate-400">
            8-tab personnel profile, live status directory, document expiry alerts, org hierarchy, and bulk CSV import.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('directory')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              mode === 'directory'
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-[#070c17] text-slate-300'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Directory ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('org-chart')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              mode === 'org-chart'
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-[#070c17] text-slate-300'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Org Chart
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setShowCsvModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50"
              >
                <Upload className="h-3.5 w-3.5" />
                Bulk CSV Import
              </button>
              <button
                type="button"
                onClick={() => setShowAddEmp(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Employee
              </button>
            </>
          )}
        </div>
      </div>

      {mode === 'org-chart' ? (
        <div className="noc-card rounded-xl p-5 space-y-3 overflow-x-auto">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Interactive Organization Hierarchy
          </h4>
          {orgNodes.length === 0 ? (
            <p className="text-xs text-slate-400">No organization nodes loaded.</p>
          ) : (
            renderOrgTree(null, 0)
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Directory List */}
          <div className="noc-card rounded-xl p-4 lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, dept…"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] pl-8 pr-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#070c17] px-2 py-1.5 text-xs text-white"
              >
                <option value="ALL">All</option>
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="On Leave">On Leave</option>
                <option value="Separated">Separated</option>
              </select>
            </div>

            {loading ? (
              <p className="text-xs text-slate-400 py-4 text-center">Loading directory…</p>
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {filtered.map((emp) => {
                  const selected = activeEmp?.id === emp.id;
                  const st = emp.dossier.employmentStatus;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => setSelectedId(emp.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        selected
                          ? 'border-cyan-400/60 bg-cyan-500/10'
                          : 'border-slate-800 bg-[#070c17] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${emp.avatarGradient} text-xs font-bold text-white`}>
                          {emp.avatarInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-bold text-white">{emp.fullName}</span>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[st] || 'text-slate-300 border-slate-700'}`}>
                              {st}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-400">{emp.designation}</div>
                          <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
                            <span>{emp.employeeCode}</span>
                            {emp.expiringDocsCount > 0 && (
                              <span className="text-amber-300 flex items-center gap-0.5">
                                <AlertTriangle className="h-3 w-3" /> {emp.expiringDocsCount} exp
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 8-Tab 360° Employee Profile */}
          <div className="noc-card rounded-xl p-5 lg:col-span-8 space-y-4">
            {!activeEmp ? (
              <p className="text-xs text-slate-400">Select an employee to open their 360° dossier.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${activeEmp.avatarGradient} text-sm font-bold text-white`}>
                      {activeEmp.avatarInitials}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{activeEmp.fullName}</h4>
                      <div className="text-xs text-slate-400">
                        {activeEmp.designation} · {activeEmp.employeeCode}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {activeEmp.department} · {activeEmp.dossier.branchName}
                      </div>
                    </div>
                  </div>
                  {canEdit && (
                    <select
                      disabled={busy}
                      value={activeEmp.dossier.employmentStatus}
                      onChange={(e) => void handleQuickStatusChange(activeEmp, e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Probation">Probation</option>
                      <option value="Notice">Notice</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Separated">Separated</option>
                    </select>
                  )}
                </div>

                {/* 8 Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {DOSSIER_TABS.map((t) => {
                    const Icon = t.icon;
                    const active = dossierTab === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setDossierTab(t.key)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-[#070c17] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Content */}
                <div className="rounded-xl border border-slate-800 bg-[#070c17] p-4 text-xs">
                  {dossierTab === 'personal' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><span className="text-slate-500 block">Email</span><span className="text-white font-medium">{activeEmp.email}</span></div>
                      <div><span className="text-slate-500 block">Phone</span><span className="font-mono text-white">{activeEmp.phone}</span></div>
                      <div><span className="text-slate-500 block">NID / Smart Card</span><span className="font-mono text-cyan-300">{activeEmp.dossier.nidNumber}</span></div>
                      <div><span className="text-slate-500 block">TIN Number</span><span className="font-mono text-slate-200">{activeEmp.dossier.tinNumber || '—'}</span></div>
                      <div><span className="text-slate-500 block">DOB / Blood Group</span><span className="text-slate-200">{activeEmp.dossier.dateOfBirth} · {activeEmp.dossier.bloodGroup}</span></div>
                      <div><span className="text-slate-500 block">Marital / Gender</span><span className="text-slate-200">{activeEmp.dossier.maritalStatus} · {activeEmp.dossier.gender}</span></div>
                      <div className="sm:col-span-2"><span className="text-slate-500 block">Present Address</span><span className="text-slate-200">{activeEmp.dossier.presentAddress}</span></div>
                      <div className="sm:col-span-2"><span className="text-slate-500 block">Emergency Contact</span><span className="text-amber-200">{activeEmp.dossier.emergencyContactName} · {activeEmp.dossier.emergencyContactPhone}</span></div>
                    </div>
                  )}

                  {dossierTab === 'employment' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><span className="text-slate-500 block">Branch / POP</span><span className="text-white font-semibold">{activeEmp.dossier.branchName}</span></div>
                      <div><span className="text-slate-500 block">Work Type</span><span className="text-slate-200">{activeEmp.dossier.workLocationType}</span></div>
                      <div><span className="text-slate-500 block">Joining Date</span><span className="font-mono text-white">{activeEmp.dossier.joiningDate}</span></div>
                      <div><span className="text-slate-500 block">Confirmation / Probation End</span><span className="font-mono text-slate-200">{activeEmp.dossier.confirmationDate || activeEmp.dossier.probationEndDate || 'Pending'}</span></div>
                      <div><span className="text-slate-500 block">Branch GPS Coordinates</span><span className="font-mono text-cyan-300">{activeEmp.dossier.branchLat.toFixed(5)}, {activeEmp.dossier.branchLng.toFixed(5)}</span></div>
                      <div><span className="text-slate-500 block">Geofence Radius</span><span className="font-mono text-emerald-300">{activeEmp.dossier.geofenceRadiusMeters} meters</span></div>
                    </div>
                  )}

                  {dossierTab === 'salary' && (() => {
                    const base = activeEmp.monthlyBaseSalaryBdt || 32000;
                    const ds = activeEmp.dossier;
                    return (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-4">
                          <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                            <div className="text-[10px] text-slate-400">Monthly Base</div>
                            <div className="font-mono text-base font-bold text-white">{fmtBdt(base)}</div>
                          </div>
                          <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                            <div className="text-[10px] text-slate-400">Basic ({ds.basicPct}%)</div>
                            <div className="font-mono text-base font-bold text-cyan-300">{fmtBdt((base * ds.basicPct) / 100)}</div>
                          </div>
                          <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                            <div className="text-[10px] text-slate-400">House Rent ({ds.houseRentPct}%)</div>
                            <div className="font-mono text-base font-bold text-emerald-300">{fmtBdt((base * ds.houseRentPct) / 100)}</div>
                          </div>
                          <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                            <div className="text-[10px] text-slate-400">Medical ({ds.medicalPct}%)</div>
                            <div className="font-mono text-base font-bold text-amber-300">{fmtBdt((base * ds.medicalPct) / 100)}</div>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-slate-800">
                          <div><span className="text-slate-500">Bank:</span> <span className="text-white">{ds.bankName}</span></div>
                          <div><span className="text-slate-500">Account No:</span> <span className="font-mono text-cyan-300">{ds.bankAccountNo || 'Missing'}</span></div>
                          <div><span className="text-slate-500">Routing No:</span> <span className="font-mono text-slate-200">{ds.bankRoutingNo}</span></div>
                          <div><span className="text-slate-500">PF Eligible:</span> <span className={ds.pfEligible ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>{ds.pfEligible ? 'Yes (Enrolled)' : 'No (Probation)'}</span></div>
                        </div>
                      </div>
                    );
                  })()}

                  {dossierTab === 'attendance' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><span className="text-slate-500 block">Assigned Default Shift</span><span className="font-bold text-cyan-300">{activeEmp.dutyShift || `${activeEmp.dossier.defaultShiftCode} (General Shift)`}</span></div>
                      <div><span className="text-slate-500 block">WebAttendance Allowed</span><span className="text-emerald-300 font-semibold">{activeEmp.allowedWebAttendance === false ? 'Disabled' : 'Enabled (IP + GPS Selfie)'}</span></div>
                      <div><span className="text-slate-500 block">Conveyance Monthly Cap</span><span className="font-mono text-white">{fmtBdt(activeEmp.monthlyConveyanceCapBdt)}</span></div>
                      <div><span className="text-slate-500 block">Active Advance Balance</span><span className="font-mono text-amber-300">{fmtBdt(activeEmp.advanceBalanceBdt)}</span></div>
                    </div>
                  )}

                  {dossierTab === 'leave' && (() => {
                    const ds = activeEmp.dossier;
                    const items = [
                      { label: 'Annual Leave', total: ds.leaveBalanceAnnual, used: ds.leaveUsedAnnual, color: 'bg-cyan-400' },
                      { label: 'Casual Leave', total: ds.leaveBalanceCasual, used: ds.leaveUsedCasual, color: 'bg-emerald-400' },
                      { label: 'Sick Leave', total: ds.leaveBalanceSick, used: ds.leaveUsedSick, color: 'bg-amber-400' },
                    ];
                    return (
                      <div className="grid gap-3 sm:grid-cols-3">
                        {items.map((lv) => {
                          const rem = Math.max(0, lv.total - lv.used);
                          const pct = lv.total > 0 ? Math.round((rem / lv.total) * 100) : 0;
                          return (
                            <div key={lv.label} className="rounded-lg border border-slate-800 bg-[#0d1424] p-3 space-y-2">
                              <div className="flex justify-between font-semibold text-white">
                                <span>{lv.label}</span>
                                <span className="font-mono text-cyan-300">{rem}/{lv.total}</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                <div className={`h-full ${lv.color}`} style={{ width: `${pct}%` }} />
                              </div>
                              <div className="text-[10px] text-slate-400">{lv.used} used · {rem} remaining</div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {dossierTab === 'documents' && (
                    <div className="space-y-3">
                      {activeEmp.documents.length === 0 ? (
                        <p className="text-slate-400">No documents uploaded for this employee yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-800">
                          {activeEmp.documents.map((d) => {
                            const expiring = d.expiresAt && Math.ceil((new Date(d.expiresAt).getTime() - Date.now()) / 86400_000) <= 30;
                            return (
                              <div key={d.id} className="flex items-center justify-between py-2 gap-2">
                                <div>
                                  <div className="font-semibold text-white flex items-center gap-1.5">
                                    {d.title}
                                    {d.verified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                                  </div>
                                  <div className="text-[10px] text-slate-400">{d.category} · {d.fileName} · Uploaded {d.uploadedAt}</div>
                                </div>
                                {d.expiresAt && (
                                  <span className={`font-mono text-[10px] font-bold ${expiring ? 'text-amber-300' : 'text-slate-400'}`}>
                                    Exp {d.expiresAt}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {canEdit && (
                        <form onSubmit={(e) => void handleAddDoc(e)} className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
                          <input
                            type="text"
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder="Document title"
                            className="flex-1 min-w-[140px] rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white"
                          />
                          <select
                            value={docCategory}
                            onChange={(e) => setDocCategory(e.target.value)}
                            className="rounded-lg border border-slate-700 bg-[#0d1424] px-2 py-1.5 text-xs text-white"
                          >
                            <option>Contract</option>
                            <option>NID / Passport</option>
                            <option>BTRC / Certification</option>
                            <option>Bank Proof</option>
                            <option>Academic</option>
                            <option>Policy Signed</option>
                          </select>
                          <input
                            type="date"
                            value={docExpiry}
                            onChange={(e) => setDocExpiry(e.target.value)}
                            className="rounded-lg border border-slate-700 bg-[#0d1424] px-2 py-1.5 text-xs text-white"
                          />
                          <button type="submit" disabled={busy} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">
                            <Plus className="h-3 w-3" /> Add
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {dossierTab === 'dependents' && (
                    <div className="space-y-3">
                      {activeEmp.dependents.length === 0 ? (
                        <p className="text-slate-400">No dependents registered.</p>
                      ) : (
                        <div className="divide-y divide-slate-800">
                          {activeEmp.dependents.map((dep) => (
                            <div key={dep.id} className="flex items-center justify-between py-2">
                              <div>
                                <div className="font-semibold text-white">{dep.name}</div>
                                <div className="text-[10px] text-slate-400">{dep.relation} · DOB {dep.dateOfBirth}</div>
                              </div>
                              <span className="text-[10px] font-semibold text-emerald-300">
                                {dep.insuranceCovered ? 'Health Insured' : 'Uninsured'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {canEdit && (
                        <form onSubmit={(e) => void handleAddDependent(e)} className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
                          <input type="text" value={depName} onChange={(e) => setDepName(e.target.value)} placeholder="Dependent name" className="flex-1 min-w-[140px] rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white" />
                          <select value={depRelation} onChange={(e) => setDepRelation(e.target.value)} className="rounded-lg border border-slate-700 bg-[#0d1424] px-2 py-1.5 text-xs text-white">
                            <option>Spouse</option><option>Child</option><option>Father</option><option>Mother</option><option>Sibling</option>
                          </select>
                          <input type="date" value={depDob} onChange={(e) => setDepDob(e.target.value)} className="rounded-lg border border-slate-700 bg-[#0d1424] px-2 py-1.5 text-xs text-white" />
                          <button type="submit" disabled={busy} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">
                            <Plus className="h-3 w-3" /> Add
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {dossierTab === 'lifecycle' && (
                    <div className="space-y-3">
                      <div className="space-y-2">
                        {activeEmp.lifecycle.map((ev) => (
                          <div key={ev.id} className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">{ev.type} — {ev.title}</span>
                              <span className="font-mono text-[10px] text-cyan-300">{ev.date}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">{ev.details}</p>
                            <div className="mt-1 text-[10px] text-slate-500">Recorded by {ev.recordedBy}</div>
                          </div>
                        ))}
                      </div>
                      {canEdit && (
                        <form onSubmit={(e) => void handleAddLifecycle(e)} className="grid gap-2 sm:grid-cols-4 border-t border-slate-800 pt-3">
                          <select value={lcType} onChange={(e) => setLcType(e.target.value)} className="rounded-lg border border-slate-700 bg-[#0d1424] px-2 py-1.5 text-xs text-white">
                            <option>Probation Review</option><option>Confirmed</option><option>Promotion</option><option>Transfer</option><option>Warning</option><option>Separation</option>
                          </select>
                          <input type="text" value={lcTitle} onChange={(e) => setLcTitle(e.target.value)} placeholder="Milestone title" className="rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white" />
                          <input type="text" value={lcDetails} onChange={(e) => setLcDetails(e.target.value)} placeholder="Details / remarks" className="rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white" />
                          <button type="submit" disabled={busy} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">Log Milestone</button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form onSubmit={(e) => void handleCreateEmployee(e)} className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0d1424] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h4 className="text-sm font-bold text-white">Add New Employee</h4>
              <button type="button" onClick={() => setShowAddEmp(false)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={neName} onChange={(e) => setNeName(e.target.value)} placeholder="Full Name" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input value={neCode} onChange={(e) => setNeCode(e.target.value)} placeholder="Employee Code (optional)" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
              <input required type="email" value={neEmail} onChange={(e) => setNeEmail(e.target.value)} placeholder="Work Email" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input value={nePhone} onChange={(e) => setNePhone(e.target.value)} placeholder="Phone" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input value={neDept} onChange={(e) => setNeDept(e.target.value)} placeholder="Department" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input value={neDesig} onChange={(e) => setNeDesig(e.target.value)} placeholder="Designation" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input value={neBranch} onChange={(e) => setNeBranch(e.target.value)} placeholder="Branch / POP" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
              <input type="number" value={neSalary} onChange={(e) => setNeSalary(e.target.value)} placeholder="Base Salary BDT" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddEmp(false)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-lg bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white">Create Profile</button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0d1424] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h4 className="text-sm font-bold text-white">Bulk CSV Employee Import</h4>
              <button type="button" onClick={() => setShowCsvModal(false)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <p className="text-[11px] text-slate-400">
              Columns: <code className="text-cyan-300">employeeCode,fullName,email,phone,department,designation,popLocation,salary</code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070c17] p-3 font-mono text-[11px] text-slate-200"
            />
            <div className="text-[11px] text-emerald-300">
              Parsed {parsedCsvPreview.length} valid row(s) ready to import.
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCsvModal(false)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">Cancel</button>
              <button type="button" disabled={busy || !parsedCsvPreview.length} onClick={() => void handleBulkImport()} className="rounded-lg bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50">
                Import {parsedCsvPreview.length} Employee(s)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
