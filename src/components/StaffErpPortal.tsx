import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Cable,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Home,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Menu,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { specializedOpsApi, staffErpApi } from '../api/client';
import {
  ErpDisbursementChannel,
  ErpEmployeeProfile,
  ErpInstallationTask,
  ErpLeaveRequest,
  ErpVoucherType,
  StaffErpWorkspacePayload,
  StaffPinGpsPolicyPublicState,
} from '../types';
import { MiniGpsMapPicker } from './MiniGpsMapPicker';
import {
  AccountsExtraDashboard,
  AdminExtraDashboard,
  DgmExecutiveExtraDashboard,
  SystemAdminExtraDashboard,
} from './StaffErpExtraDashboards';
import {
  formatBdt,
  InteractiveMonthlyCalendar,
  LiveAnalogDigitalClock,
  SequentialApprovalStepper,
} from './StaffErpWidgets';
import { StaffAbxBiometricGpsSuite } from './StaffAbxBiometricGpsSuite';
import { SmartWebAttendancePanel } from './SmartWebAttendancePanel';
import { MyAttendanceSheetPanel } from './MyAttendanceSheetPanel';
import { ThemeTogglePill } from './ThemeTogglePill';
import { AdminHrCommandCenter } from './hrms/HrmsCommandDashboards';
import { EmployeeDossierSuite } from './hrms/EmployeeDossierSuite';
import { ShiftRosterCalendarSuite } from './hrms/ShiftRosterCalendarSuite';
import { PayrollStudioSuite } from './hrms/PayrollStudioSuite';
import { ComplianceAuditSuite } from './hrms/ComplianceAuditSuite';
import { WhiteLabelStudioPanel } from './hrms/WhiteLabelStudioPanel';

export type ErpNavKey =
  | 'my-dashboard'
  | 'customer-dashboard'
  | 'customer-support-info'
  | 'physical-installation'
  | 'logical-installation'
  | 'web-attendance'
  | 'my-attendance'
  | 'abx-biometric'
  | 'employee-gps-map'
  | 'daily-work-log'
  | 'work-report'
  | 'document-viewer'
  | 'leave-application'
  | 'bill-entry'
  | 'general-requisition'
  | 'conveyance-bill'
  | 'cash-requisition'
  | 'my-summary-sheet'
  | 'employee-ledger'
  | 'extra-system-admin'
  | 'extra-admin'
  | 'extra-accounts'
  | 'extra-dgm'
  | 'hrms-admin-center'
  | 'hrms-directory'
  | 'hrms-roster'
  | 'hrms-payroll-studio'
  | 'hrms-compliance'
  | 'hrms-white-label';

interface StaffErpPortalProps {
  token?: string | null;
  embedded?: boolean;
  onBackHome?: () => void;
  onOpenPortalLogin?: () => void;
  onOpenMasterOwner?: () => void;
  onNotify?: (msg: string) => void;
}

const ERP_SIDEBAR_GROUPS: Array<{
  title: string;
  items: Array<{ key: ErpNavKey; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    title: 'HOME',
    items: [
      { key: 'my-dashboard', label: 'My Dashboard', icon: LayoutDashboard },
      { key: 'customer-dashboard', label: 'Customer Dashboard', icon: Users },
      { key: 'customer-support-info', label: 'Customer Info For Support', icon: Search },
    ],
  },
  {
    title: 'INSTALLATION MANAGEMENT',
    items: [
      { key: 'physical-installation', label: 'Physical Installation', icon: Cable },
      { key: 'logical-installation', label: 'Logical Installation', icon: Cpu },
    ],
  },
  {
    title: 'HR ADMIN & WEBATTENDANCE',
    items: [
      { key: 'web-attendance', label: 'WebAttendance (Selfie & GPS)', icon: Fingerprint },
      { key: 'my-attendance', label: 'My Attendance & Requests', icon: CalendarDays },
      { key: 'abx-biometric', label: 'ABX Biometric (ZKTeco / ADMS)', icon: Cpu },
      { key: 'employee-gps-map', label: 'Live Employee GPS Map', icon: MapPin },
      { key: 'daily-work-log', label: 'Daily Work Log', icon: ClipboardList },
      { key: 'work-report', label: 'Work Report', icon: FileSpreadsheet },
      { key: 'document-viewer', label: 'Document Viewer', icon: BookOpen },
      { key: 'leave-application', label: 'Leave Application', icon: CalendarDays },
    ],
  },
  {
    title: 'CBAS ENTRY & LEDGER',
    items: [
      { key: 'bill-entry', label: 'Bill Entry (ALL)', icon: Receipt },
      { key: 'general-requisition', label: 'General Requisition Entry', icon: Briefcase },
      { key: 'conveyance-bill', label: 'Conveyance Bill Entry', icon: Truck },
      { key: 'cash-requisition', label: 'Cash Requisition Entry', icon: Wallet },
      { key: 'my-summary-sheet', label: 'My Summary Sheet', icon: FileText },
      { key: 'employee-ledger', label: 'Employee-Wise Ledger', icon: DollarSign },
    ],
  },
  {
    title: 'ROLE APPROVAL QUEUES',
    items: [
      { key: 'extra-system-admin', label: 'System Queue (Step 1)', icon: ShieldCheck },
      { key: 'extra-admin', label: 'Admin Queue (Step 2)', icon: UserCheck },
      { key: 'extra-accounts', label: 'Account Audit (Step 3)', icon: DollarSign },
      { key: 'extra-dgm', label: 'Head Final (Step 4)', icon: ShieldCheck },
    ],
  },
  {
    title: 'ENTERPRISE HRMS & COMPLIANCE',
    items: [
      { key: 'hrms-admin-center', label: 'HR Command Center', icon: Activity },
      { key: 'hrms-directory', label: '360° Employee Dossier', icon: Users },
      { key: 'hrms-roster', label: 'Geofence & Shift Roster', icon: CalendarDays },
      { key: 'hrms-payroll-studio', label: 'Payroll & Payslip Studio', icon: FileSpreadsheet },
      { key: 'hrms-compliance', label: 'Compliance & Audit Trail', icon: ShieldCheck },
      { key: 'hrms-white-label', label: 'White-Label Studio', icon: KeyRound },
    ],
  },
];

export const StaffErpPortal: React.FC<StaffErpPortalProps> = ({
  token: externalToken,
  embedded = false,
  onBackHome,
  onOpenPortalLogin,
  onOpenMasterOwner,
  onNotify,
}) => {
  const [internalToken, setInternalToken] = useState<string | null>(null);
  const activeToken = externalToken || internalToken;

  const [workspace, setWorkspace] = useState<StaffErpWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<ErpNavKey>('my-dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('emp-01');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  // Search / filter states
  const [supportSearch, setSupportSearch] = useState('');
  const [ledgerEmpFilter, setLedgerEmpFilter] = useState<string>('ALL');
  const [selectedDocId, setSelectedDocId] = useState<string>('doc-01');

  // WebAttendance form state
  const [attMode, setAttMode] = useState<'Office POP' | 'Field Site'>('Office POP');
  const [attLat, setAttLat] = useState<number>(23.8069);
  const [attLng, setAttLng] = useState<number>(90.3687);
  const [attLocLabel, setAttLocLabel] = useState('Mirpur-10 Core POP');
  const [clockOutPin, setClockOutPin] = useState('');
  const [securityPolicy, setSecurityPolicy] = useState<StaffPinGpsPolicyPublicState | null>(null);
  const [newAdminPinInput, setNewAdminPinInput] = useState('');

  // Work Log form state
  const [wlSummary, setWlSummary] = useState('');
  const [wlTasks, setWlTasks] = useState('');
  const [wlHours, setWlHours] = useState(8);

  // Leave form state
  const [lvType, setLvType] = useState<ErpLeaveRequest['leaveType']>('Casual');
  const [lvFrom, setLvFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [lvTo, setLvTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [lvReason, setLvReason] = useState('');

  // Installation creation & editor state
  const [selectedInstId, setSelectedInstId] = useState<string>('');
  const [newInstSub, setNewInstSub] = useState('');
  const [newInstPhone, setNewInstPhone] = useState('');
  const [newInstAddr, setNewInstAddr] = useState('');
  const [newInstPkg, setNewInstPkg] = useState('Alo 100 Mbps Fiber Pro');

  // CBAS voucher submission state
  const [vchTitle, setVchTitle] = useState('');
  const [vchDesc, setVchDesc] = useState('');
  const [vchAmount, setVchAmount] = useState('');
  const [vchRef, setVchRef] = useState('');
  const [convFrom, setConvFrom] = useState('');
  const [convTo, setConvTo] = useState('');
  const [convKm, setConvKm] = useState('');

  const notify = useCallback(
    (msg: string) => {
      setToast(msg);
      if (onNotify) onNotify(msg);
    },
    [onNotify]
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadErpWorkspace = useCallback(async (tok: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await staffErpApi.getWorkspace(tok);
      setWorkspace(data);
      if (data.installations.length > 0) {
        setSelectedInstId((prev) => prev || data.installations[0].id);
      }
      if (data.documents.length > 0) {
        setSelectedDocId((prev) => prev || data.documents[0].id);
      }
      try {
        const sec = await specializedOpsApi.getStaffSecurityPolicy(tok);
        setSecurityPolicy(sec.policy);
      } catch {
        // Policy endpoint optional in limited demo sessions
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Staff ERP workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (activeToken) {
        await loadErpWorkspace(activeToken);
        return;
      }
      try {
        const session = await staffErpApi.createDemoSession();
        if (cancelled) return;
        setInternalToken(session.token);
        await loadErpWorkspace(session.token);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to start Staff ERP session.');
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [activeToken, loadErpWorkspace]);

  const viewerTier: 'employee' | 'system' | 'admin' | 'accounts' | 'head' =
    workspace?.myApprovalContext?.submitterTier || 'employee';
  const isHead = viewerTier === 'head';
  const isSystem = viewerTier === 'system';
  const isAdmin = viewerTier === 'admin';
  const isAccounts = viewerTier === 'accounts';

  const allowedExtraTabs = useMemo<ErpNavKey[]>(() => {
    if (isHead) return ['extra-system-admin', 'extra-admin', 'extra-accounts', 'extra-dgm'];
    if (isSystem) return ['extra-system-admin'];
    if (isAdmin) return ['extra-admin'];
    if (isAccounts) return ['extra-accounts'];
    return [];
  }, [isHead, isSystem, isAdmin, isAccounts]);

  const viewerRole = workspace?.myApprovalContext?.role || '';
  const visibleSidebarGroups = useMemo(() => {
    return ERP_SIDEBAR_GROUPS.map((grp) => {
      if (grp.title === 'ROLE APPROVAL QUEUES') {
        return {
          ...grp,
          items: grp.items.filter((item) => allowedExtraTabs.includes(item.key)),
        };
      }
      if (grp.title === 'INSTALLATION MANAGEMENT') {
        const items = grp.items.filter((item) => {
          if (isHead || isSystem || isAdmin) return true;
          if (item.key === 'physical-installation') return viewerRole === 'engineer';
          if (item.key === 'logical-installation') return viewerRole === 'noc';
          return false;
        });
        return { ...grp, items };
      }
      if (grp.title === 'HR ADMIN & WEBATTENDANCE') {
        const items = grp.items.filter((item) => {
          if (item.key === 'abx-biometric' || item.key === 'employee-gps-map') {
            return isHead || isAdmin || isSystem;
          }
          return true;
        });
        return { ...grp, items };
      }
      if (grp.title === 'ENTERPRISE HRMS & COMPLIANCE') {
        const items = grp.items.filter((item) => {
          if (item.key === 'hrms-payroll-studio' || item.key === 'hrms-compliance') {
            return isHead || isAdmin || isAccounts;
          }
          return isHead || isAdmin;
        });
        return { ...grp, items };
      }
      return grp;
    }).filter((grp) => grp.items.length > 0);
  }, [allowedExtraTabs, isHead, isSystem, isAdmin, isAccounts, viewerRole]);

  // Redirect away from any extra role dashboard the signed-in user cannot access
  useEffect(() => {
    const isExtraTab =
      activeNav === 'extra-system-admin' ||
      activeNav === 'extra-admin' ||
      activeNav === 'extra-accounts' ||
      activeNav === 'extra-dgm';
    if (isExtraTab && !allowedExtraTabs.includes(activeNav)) {
      setActiveNav('my-dashboard');
    }
    const isAdminOnlyHrms =
      activeNav === 'hrms-admin-center' ||
      activeNav === 'hrms-directory' ||
      activeNav === 'hrms-roster' ||
      activeNav === 'hrms-white-label';
    const isSharedHrms =
      activeNav === 'hrms-payroll-studio' || activeNav === 'hrms-compliance';
    if (isAdminOnlyHrms && !(isHead || isAdmin)) {
      setActiveNav('my-dashboard');
    }
    if (isSharedHrms && !(isHead || isAdmin || isAccounts)) {
      setActiveNav('my-dashboard');
    }
  }, [activeNav, allowedExtraTabs, isHead, isAdmin, isAccounts]);

  // Lock non-Head users to their own matching employee profile
  const activeEmployee: ErpEmployeeProfile | null = useMemo(() => {
    if (!workspace?.employees?.length) return null;
    if (isHead) {
      return workspace.employees.find((e) => e.id === selectedEmployeeId) || workspace.employees[0];
    }
    const ctxCode = workspace.myApprovalContext?.employeeCode?.toUpperCase();
    const ctxName = workspace.myApprovalContext?.actorName?.trim().toLowerCase();
    return (
      workspace.employees.find(
        (e) =>
          (ctxCode && e.employeeCode.toUpperCase() === ctxCode) ||
          (ctxName && e.fullName.trim().toLowerCase() === ctxName)
      ) || workspace.employees[0]
    );
  }, [workspace, selectedEmployeeId, isHead]);

  const markedAttendanceDates = useMemo(() => {
    if (!workspace || !activeEmployee) return [];
    return workspace.attendance
      .filter((a) => a.employeeId === activeEmployee.id)
      .map((a) => a.date);
  }, [workspace, activeEmployee]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const activeTodayAttendance = useMemo(() => {
    if (!workspace || !activeEmployee) return null;
    return workspace.attendance.find(
      (a) => a.employeeId === activeEmployee.id && a.date === todayIso
    ) || null;
  }, [workspace, activeEmployee, todayIso]);

  const selectedInstallation: ErpInstallationTask | null = useMemo(() => {
    if (!workspace?.installations?.length) return null;
    return workspace.installations.find((i) => i.id === selectedInstId) || workspace.installations[0];
  }, [workspace, selectedInstId]);

  async function refresh() {
    if (!activeToken) return;
    await loadErpWorkspace(activeToken);
  }

  function handleDetectBrowserGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('Browser geolocation unavailable; using Mirpur-10 Core POP coordinates.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAttLat(Number(pos.coords.latitude.toFixed(5)));
        setAttLng(Number(pos.coords.longitude.toFixed(5)));
        setAttLocLabel(`GPS Lock (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        notify('Captured live GPS coordinates for WebAttendance.');
      },
      async (err) => {
        if (err.code === 1 && activeToken && activeEmployee && securityPolicy?.gpsEnforcementDuringDuty) {
          try {
            const alertRes = await specializedOpsApi.reportGpsOffAlert(activeToken, {
              employeeId: activeEmployee.id,
              lastLat: attLat,
              lastLng: attLng,
              reason: 'Field staff denied/disabled phone GPS during duty hours',
            });
            setSecurityPolicy(alertRes.policy);
            notify(`RED ALERT SENT TO /head: ${alertRes.message}`);
            return;
          } catch {
            // fall through
          }
        }
        notify('Location permission skipped; using configured POP coordinates.');
      },
      { timeout: 6000 }
    );
  }

  async function handleTriggerGpsOffAlert() {
    if (!activeToken || !activeEmployee) return;
    setBusyId('gps-alert');
    try {
      const res = await specializedOpsApi.reportGpsOffAlert(activeToken, {
        employeeId: activeEmployee.id,
        lastLat: attLat,
        lastLng: attLng,
        reason: 'Phone GPS disabled during active field duty shift',
      });
      setSecurityPolicy(res.policy);
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send GPS-Off alert.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateSecurityPolicy(patch: {
    pinLockEnabled?: boolean;
    gpsEnforcementDuringDuty?: boolean;
    newAdminPin?: string;
    rotateShiftPin?: boolean;
  }) {
    if (!activeToken) return;
    setBusyId('sec-policy');
    try {
      const res = await specializedOpsApi.updateStaffSecurityPolicy(activeToken, patch);
      setSecurityPolicy(res.policy);
      if (patch.newAdminPin) setNewAdminPinInput('');
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update staff security policy.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCheckIn() {
    if (!activeToken || !activeEmployee) return;
    setBusyId('check-in');
    try {
      const res = await staffErpApi.checkIn(activeToken, {
        employeeId: activeEmployee.id,
        geoLat: attLat,
        geoLng: attLng,
        locationLabel: attLocLabel || activeEmployee.popLocation,
        workMode: attMode,
      });
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCheckOut() {
    if (!activeToken || !activeEmployee) return;
    if (securityPolicy?.pinLockEnabled && !clockOutPin.trim()) {
      notify('Admin-issued Clock-Out PIN is required to end duty.');
      return;
    }
    setBusyId('check-out');
    try {
      const res = await staffErpApi.checkOut(activeToken, activeEmployee.id, clockOutPin.trim());
      setClockOutPin('');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check-out failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitWorkLog(e: React.FormEvent) {
    e.preventDefault();
    if (!activeToken || !activeEmployee || !wlSummary.trim()) return;
    setBusyId('work-log');
    try {
      const res = await staffErpApi.createWorkLog(activeToken, {
        employeeId: activeEmployee.id,
        date: selectedDate,
        summary: wlSummary.trim(),
        tasksCompleted: wlTasks.trim() || wlSummary.trim(),
        hoursSpent: wlHours,
      });
      setWlSummary('');
      setWlTasks('');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save work log.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeToken || !activeEmployee) return;
    setBusyId('leave-submit');
    try {
      const res = await staffErpApi.createLeave(activeToken, {
        employeeId: activeEmployee.id,
        leaveType: lvType,
        fromDate: lvFrom,
        toDate: lvTo,
        reason: lvReason.trim(),
      });
      setLvReason('');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit leave.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateInstallation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeToken || !activeEmployee || !newInstSub.trim() || !newInstAddr.trim()) return;
    setBusyId('new-inst');
    try {
      const res = await staffErpApi.createInstallation(activeToken, {
        subscriberName: newInstSub.trim(),
        subscriberPhone: newInstPhone.trim() || '01711-000000',
        address: newInstAddr.trim(),
        packageName: newInstPkg,
        assignedEngineerId: activeEmployee.id,
      });
      setNewInstSub('');
      setNewInstPhone('');
      setNewInstAddr('');
      setSelectedInstId(res.installation.id);
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create installation order.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateInstallation(
    id: string,
    patch: Partial<ErpInstallationTask> & { submitSignOff?: boolean }
  ) {
    if (!activeToken) return;
    setBusyId(id);
    try {
      const res = await staffErpApi.updateInstallation(activeToken, id, patch);
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Installation update failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitVoucher(e: React.FormEvent, voucherType: ErpVoucherType) {
    e.preventDefault();
    if (!activeToken || !activeEmployee) return;
    const amountNum = Number(vchAmount);
    if (!vchTitle.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
      notify('Enter a valid title and positive BDT amount.');
      return;
    }
    setBusyId('voucher-submit');
    try {
      const res = await staffErpApi.createApprovalRequest(activeToken, {
        voucherType,
        title: vchTitle.trim(),
        description: vchDesc.trim() || `${voucherType} submitted via CBAS portal.`,
        employeeId: activeEmployee.id,
        requestedAmountBdt: amountNum,
        attachmentRef: vchRef.trim() || undefined,
        travelFrom: voucherType === 'Conveyance Bill' ? convFrom.trim() || undefined : undefined,
        travelTo: voucherType === 'Conveyance Bill' ? convTo.trim() || undefined : undefined,
        distanceKm: voucherType === 'Conveyance Bill' && convKm ? Number(convKm) : undefined,
      });
      setVchTitle('');
      setVchDesc('');
      setVchAmount('');
      setVchRef('');
      setConvFrom('');
      setConvTo('');
      setConvKm('');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit CBAS request.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecideRequest(
    requestId: string,
    payload: {
      stepIndex?: number;
      action: 'approve' | 'return' | 'override';
      approverName: string;
      remarks?: string;
      adjustedAmountBdt?: number;
    }
  ) {
    if (!activeToken) return;
    setBusyId(requestId);
    try {
      const res = await staffErpApi.decideApprovalRequest(activeToken, requestId, payload);
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyWorkLog(workLogId: string, remarks: string) {
    if (!activeToken) return;
    setBusyId(workLogId);
    try {
      const res = await staffErpApi.verifyWorkLog(activeToken, workLogId, {
        verifierName: 'Engr. Tanvir Hasan',
        remarks,
      });
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Work log verification failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkApproveDgm() {
    if (!activeToken) return;
    setBusyId('bulk-dgm');
    try {
      const res = await staffErpApi.bulkApproveDgm(activeToken, 'Mahfuzur Rahman');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Bulk approve failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDisburseRequest(requestId: string, channel: ErpDisbursementChannel) {
    if (!activeToken) return;
    setBusyId(requestId);
    try {
      const res = await staffErpApi.disburseRequest(activeToken, requestId, channel, 'Farhana Akter, CMA');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Disbursement failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecideLeave(leaveId: string, status: 'Approved' | 'Declined') {
    if (!activeToken) return;
    setBusyId(leaveId);
    try {
      const res = await staffErpApi.decideLeave(activeToken, leaveId, status, 'Head of Operations');
      notify(res.message);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Leave decision failed.');
    } finally {
      setBusyId(null);
    }
  }

  function renderCbasEntryView(voucherType: ErpVoucherType, subtitle: string) {
    if (!workspace) return null;
    const filteredList =
      voucherType === 'Bill Entry'
        ? workspace.approvalRequests
        : workspace.approvalRequests.filter((r) => r.voucherType === voucherType);

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white">
              {voucherType === 'Bill Entry' ? 'Bill Entry (ALL CBAS Vouchers)' : `${voucherType} Entry`}
            </h3>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>

          <form onSubmit={(e) => void handleSubmitVoucher(e, voucherType)} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Voucher / Requisition Title
                </label>
                <input
                  type="text"
                  required
                  value={vchTitle}
                  onChange={(e) => setVchTitle(e.target.value)}
                  placeholder={
                    voucherType === 'Conveyance Bill'
                      ? 'e.g. Mirpur -> Banani OLT Emergency Site Visit'
                      : 'e.g. 24-Core Fiber Drop Reel & SC/APC Connectors'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Amount (BDT)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={vchAmount}
                  onChange={(e) => setVchAmount(e.target.value)}
                  placeholder="2500"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs font-bold text-amber-300 tabular-nums focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {voucherType === 'Conveyance Bill' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">From Location</label>
                  <input
                    type="text"
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value)}
                    placeholder="Mirpur-10 POP"
                    className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">To Destination</label>
                  <input
                    type="text"
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value)}
                    placeholder="Uttara Sector-7 TJ-14"
                    className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Distance (km)</label>
                  <input
                    type="number"
                    min={1}
                    value={convKm}
                    onChange={(e) => setConvKm(e.target.value)}
                    placeholder="18"
                    className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Particulars / Technical Justification
                </label>
                <input
                  type="text"
                  value={vchDesc}
                  onChange={(e) => setVchDesc(e.target.value)}
                  placeholder="Include ticket number, POP zone, vendor invoice or Mushak 6.3 ref..."
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Voucher / Receipt Ref
                </label>
                <input
                  type="text"
                  value={vchRef}
                  onChange={(e) => setVchRef(e.target.value)}
                  placeholder="VCH-2026-991.pdf"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="font-mono text-[11px] text-slate-400">
                Active Serial Chain:{' '}
                <span className="text-amber-300">
                  {workspace.myApprovalContext?.chainLabel || workspace.approvalChain.map((s) => s.label).join(' → ')}
                </span>
              </div>
              <button
                type="submit"
                disabled={busyId === 'voucher-submit'}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit into Sequential Approval Chain</span>
              </button>
            </div>
          </form>
        </div>

        {/* Live CBAS Request Queue with Stepper Progress Badges */}
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {voucherType === 'Bill Entry' ? 'All CBAS Submissions & Approval Status' : `${voucherType} Register`} ({filteredList.length})
            </h3>
            <span className="font-mono text-[11px] text-slate-400">Click any stepper pill for full audit trail</span>
          </div>
          <div className="space-y-3">
            {filteredList.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{item.refNo}</span>
                      <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {item.voucherType}
                      </span>
                      <span className="text-xs text-slate-400">
                        {item.employeeName} ({item.employeeCode})
                      </span>
                    </div>
                    <h4 className="mt-0.5 text-sm font-semibold text-white">{item.title}</h4>
                    <p className="text-xs text-slate-400">{item.description}</p>
                    {item.travelFrom && (
                      <p className="mt-0.5 font-mono text-[11px] text-cyan-300">
                        Route: {item.travelFrom} &rarr; {item.travelTo} {item.distanceKm ? `(${item.distanceKm} km)` : ''}
                      </p>
                    )}
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-white">{formatBdt(item.approvedAmountBdt)}</div>
                    {item.approvedAmountBdt !== item.requestedAmountBdt && (
                      <div className="text-[10px] text-slate-500 line-through">
                        {formatBdt(item.requestedAmountBdt)}
                      </div>
                    )}
                    <div
                      className={`mt-0.5 text-[10px] font-semibold ${
                        item.disbursementStatus === 'Disbursed'
                          ? 'text-emerald-400'
                          : item.overallStatus === 'Approved'
                            ? 'text-cyan-300'
                            : item.overallStatus === 'Returned'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                      }`}
                    >
                      {item.disbursementStatus === 'Disbursed'
                        ? `Disbursed (${item.disbursementChannel})`
                        : item.overallStatus}
                    </div>
                  </div>
                </div>
                <SequentialApprovalStepper request={item} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loading && !workspace) {
    return (
      <div className="portal-glass-3d-canvas min-h-screen flex items-center justify-center p-6 text-slate-300">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
          <p className="text-xs text-slate-400">Loading ALOBD Ltd Internal ERP &amp; Sequential Approval Engine...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !workspace || !activeEmployee) {
    return (
      <div className="portal-glass-3d-canvas min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#0d1424] p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-300">{errorMsg || 'ERP workspace unavailable.'}</p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Retry Loading ERP
          </button>
        </div>
      </div>
    );
  }

  const filteredSupportCustomers = workspace.supportCustomers.filter((c) => {
    const q = supportSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.userId.toLowerCase().includes(q) ||
      c.fullName.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.pppoeUsername.toLowerCase().includes(q)
    );
  });

  const filteredLedger = workspace.ledgerEntries.filter((entry) => {
    if (!isHead && !isAccounts) {
      return entry.employeeId === activeEmployee.id;
    }
    return ledgerEmpFilter === 'ALL' || entry.employeeId === ledgerEmpFilter;
  });

  const selectedDocument =
    workspace.documents.find((d) => d.id === selectedDocId) || workspace.documents[0];

  const myRequests = workspace.approvalRequests.filter((r) => r.employeeId === activeEmployee.id);
  const myTotalClaimed = myRequests.reduce((s, r) => s + r.requestedAmountBdt, 0);
  const myTotalDisbursed = myRequests
    .filter((r) => r.disbursementStatus === 'Disbursed')
    .reduce((s, r) => s + r.approvedAmountBdt, 0);

  return (
    <div className={`${embedded ? '' : 'portal-glass-3d-canvas min-h-screen'} text-slate-100 flex`}>
      {mobileNavOpen && (
        <div
          className="noc-drawer-backdrop fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-[6px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}
      {/* Left ERP Sidebar (260px on desktop) */}
      <aside
        className={`glass-neu-sidebar ${
          mobileNavOpen
            ? 'glass-neu-sidebar-drawer fixed inset-y-0 left-0 z-50 flex'
            : 'hidden lg:flex'
        } w-[264px] shrink-0 flex-col`}
      >
        <div className="flex items-center justify-between border-b border-slate-700/40 px-4 py-3.5">
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              ALOBD Ltd <span className="text-amber-400">ERP</span>
            </div>
            <div className="font-mono text-[10px] text-slate-400 truncate max-w-[180px]">
              {workspace.activeTenantName}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="glass-neu-btn lg:hidden rounded-xl p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {visibleSidebarGroups.map((grp) => (
            <div key={grp.title} className="space-y-1">
              <div className="px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
                {grp.title}
              </div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.key);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-all duration-150 ${
                      active
                        ? 'glass-neu-key-active border-amber-400/45 text-amber-200 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/50 hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {!embedded && (
          <div className="border-t border-slate-700/40 p-3 space-y-2">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="glass-neu-btn flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to SaaS Home (/)</span>
              </button>
            )}
            {onOpenMasterOwner && isHead && (
              <button
                type="button"
                onClick={onOpenMasterOwner}
                className="glass-neu-btn flex w-full items-center justify-between rounded-xl border-amber-500/35 px-3 py-2 text-xs font-semibold text-amber-300"
              >
                <span>Master-Owner Licensing</span>
                <ShieldCheck className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Main ERP Viewport */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[filter] duration-200 ${
          mobileNavOpen ? 'blur-[2px] lg:blur-none' : ''
        }`}
      >
        {/* Top Action & Role-Switcher Bar */}
        <div className="theme-black-topbar sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#090e1a]/95 backdrop-blur px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-slate-800 bg-[#0d1424] p-2 text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Home className="h-3.5 w-3.5 text-amber-400" />
                <span>/staff-erp</span>
                <span>/</span>
                <span className="font-semibold text-white">
                  {ERP_SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.key === activeNav)?.label}
                </span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Approval Chain: {workspace.approvalChain.map((s) => s.label).join(' → ')}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Strict Role-Scoped Switcher (Head sees all roles; other roles see only their own tab) */}
            {allowedExtraTabs.length > 0 ? (
              <div className="flex items-center rounded-lg border border-slate-800 bg-[#070c17] p-0.5 text-[11px]">
                {(
                  [
                    { key: 'my-dashboard' as ErpNavKey, label: 'My Dashboard' },
                    ...(
                      [
                        { key: 'extra-system-admin' as ErpNavKey, label: 'System' },
                        { key: 'extra-admin' as ErpNavKey, label: 'Admin' },
                        { key: 'extra-accounts' as ErpNavKey, label: 'Accounts' },
                        { key: 'extra-dgm' as ErpNavKey, label: 'Head Exec' },
                      ] as Array<{ key: ErpNavKey; label: string }>
                    ).filter((t) => allowedExtraTabs.includes(t.key)),
                  ]
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveNav(tab.key)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                      activeNav === tab.key
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="rounded-lg border border-slate-800 bg-[#070c17] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-cyan-300">
                Employee View
              </span>
            )}

            <ThemeTogglePill compact />

            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {onOpenPortalLogin && !embedded && (
              <button
                type="button"
                onClick={onOpenPortalLogin}
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
              >
                NOC Portals
              </button>
            )}
          </div>
        </div>

        {/* Non-blocking Toast */}
        {toast && (
          <div className="mx-4 mt-3 sm:mx-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-200 flex items-center justify-between gap-2">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="text-emerald-300 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 space-y-6">
          {/* ==================== MODULE VIEWS ==================== */}

          {/* 1. MY DASHBOARD (Profile Details + Live Clock + Calendar appear ONLY here) */}
          {activeNav === 'my-dashboard' && (
            <div className="space-y-6">
              {/* DASHBOARD-ONLY HEADER: Employee Profile Card + Live Analog/Digital Clock + Interactive Calendar */}
              <section className="grid gap-4 xl:grid-cols-12">
                {/* Employee Profile Card */}
                <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0d1424] p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeEmployee.avatarGradient} font-display text-lg font-bold text-white shadow-lg border border-white/15`}
                    >
                      {activeEmployee.avatarInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="truncate text-base font-bold text-white">
                          {isHead
                            ? activeEmployee.fullName
                            : workspace.myApprovalContext?.actorName || activeEmployee.fullName}
                        </h2>
                        <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                          {isHead
                            ? activeEmployee.employeeCode
                            : workspace.myApprovalContext?.employeeCode || activeEmployee.employeeCode}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-amber-300">
                        {isHead
                          ? activeEmployee.designation
                          : viewerTier === 'accounts'
                            ? 'Account Team Officer'
                            : viewerTier === 'admin'
                              ? 'Admin & Operations'
                              : viewerTier === 'system'
                                ? 'System Engineer'
                                : activeEmployee.designation}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {activeEmployee.department} · {activeEmployee.popLocation}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-300 sm:grid-cols-2">
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="truncate font-mono">{activeEmployee.email}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="font-mono tabular-nums">{activeEmployee.phone}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                    <span className="font-mono text-[10px] uppercase text-slate-500">
                      {isHead ? 'Active Staff Profile (Head)' : 'Signed-In Role Profile'}
                    </span>
                    {isHead ? (
                      <select
                        value={activeEmployee.id}
                        onChange={(e) => setSelectedEmployeeId(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        {workspace.employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.fullName} ({emp.employeeCode})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="rounded border border-slate-700 bg-[#070c17] px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300 uppercase">
                        {viewerTier}
                      </span>
                    )}
                  </div>
                </div>

                {/* Live Analog + Digital Clock & Quick Attendance Pulse */}
                <div className="xl:col-span-3 flex flex-col justify-between gap-3">
                  <LiveAnalogDigitalClock />
                  <div className="rounded-xl border border-slate-800 bg-[#0d1424] px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-slate-500">Today Attendance</div>
                      <div className="text-xs font-bold text-white">
                        {activeTodayAttendance
                          ? activeTodayAttendance.checkOutTime
                            ? `Out ${activeTodayAttendance.checkOutTime}`
                            : `In ${activeTodayAttendance.checkInTime}`
                          : 'Not Checked In'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav('web-attendance')}
                      className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      WebAttendance
                    </button>
                  </div>
                </div>

                {/* Interactive Monthly Calendar */}
                <div className="xl:col-span-4">
                  <InteractiveMonthlyCalendar
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    markedDates={markedAttendanceDates}
                  />
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Active Approval Requests</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
                    {workspace.approvalRequests.filter((r) => r.overallStatus === 'In Review').length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Across serial approval tiers</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Open Installation Orders</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
                    {workspace.installations.filter((i) => i.status !== 'Verified & Live').length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Physical + Logical checklists</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">My Advance Ledger Balance</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {formatBdt(activeEmployee.advanceBalanceBdt)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Conveyance cap {formatBdt(activeEmployee.monthlyConveyanceCapBdt)}/mo</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Total Disbursed to Me</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                    {formatBdt(myTotalDisbursed)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Of {formatBdt(myTotalClaimed)} claimed</div>
                </div>
              </div>

              {/* Live Serial-by-Serial Approval Pipeline */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Live Sequential Approval Pipeline ({workspace.approvalChain.map((s) => s.label).join(' → ')})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Every CBAS Bill, Conveyance Claim, Cash Requisition &amp; Installation Sign-Off passes strictly tier-by-tier.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveNav('bill-entry')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New CBAS Voucher</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {workspace.approvalRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-cyan-300">{req.refNo}</span>
                            <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                              {req.voucherType}
                            </span>
                            <span className="text-xs text-slate-400">{req.employeeName}</span>
                          </div>
                          <h4 className="mt-0.5 text-sm font-semibold text-white">{req.title}</h4>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-amber-300">{formatBdt(req.approvedAmountBdt)}</div>
                          <div className="text-[10px] text-slate-500">
                            {req.disbursementStatus === 'Disbursed'
                              ? `Paid via ${req.disbursementChannel}`
                              : req.overallStatus}
                          </div>
                        </div>
                      </div>
                      <SequentialApprovalStepper request={req} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. CUSTOMER DASHBOARD */}
          {activeNav === 'customer-dashboard' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Online Subscribers</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                    {workspace.networkSummary.onlineSubscribers} / {workspace.networkSummary.totalSubscribers}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Active OLT Nodes</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
                    {workspace.networkSummary.activeOlts}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Optical LOS Alerts</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-400">
                    {workspace.networkSummary.losAlerts}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
                  <div className="text-xs text-slate-400">Open Support Tickets</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
                    {workspace.networkSummary.openTickets}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Live Subscriber Health Snapshot</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3">User ID</th>
                        <th className="py-2 px-3">Subscriber</th>
                        <th className="py-2 px-3">Package</th>
                        <th className="py-2 px-3">Optical Rx</th>
                        <th className="py-2 px-3 text-right">Due</th>
                        <th className="py-2 pl-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.supportCustomers.slice(0, 12).map((c) => (
                        <tr key={c.userId} className="hover:bg-slate-900/40">
                          <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{c.userId}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-white">{c.fullName}</div>
                            <div className="font-mono text-[10px] text-slate-500">{c.pppoeUsername}</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">{c.packageName}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400">
                            {c.onuRxDbm} dBm
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-300">
                            {formatBdt(c.dueAmount)}
                          </td>
                          <td className="py-2.5 pl-3">
                            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. CUSTOMER INFO FOR SUPPORT */}
          {activeNav === 'customer-support-info' && (
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Customer Info For Support (Rapid Optical &amp; PPPoE Lookup)</h3>
                  <p className="text-xs text-slate-400">Search by Subscriber ID, PPPoE username, mobile number, or name.</p>
                </div>
                <div className="relative w-72">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={supportSearch}
                    onChange={(e) => setSupportSearch(e.target.value)}
                    placeholder="Search FC-1001, phone, PPPoE..."
                    className="w-full rounded-lg border border-slate-700 bg-[#070c17] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {filteredSupportCustomers.slice(0, 12).map((c) => (
                  <div key={c.userId} className="rounded-xl border border-slate-800 bg-[#070c17] p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-cyan-300">{c.userId} · {c.fullName}</span>
                      <span className="font-mono text-[11px] text-emerald-400 tabular-nums">{c.onuRxDbm} dBm</span>
                    </div>
                    <div className="text-slate-400">{c.address}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[11px] text-slate-400">
                      <span>Phone: {c.phone}</span>
                      <span>PPPoE: {c.pppoeUsername}</span>
                      <span>Splitter: {c.splitterId}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. PHYSICAL INSTALLATION MANAGEMENT */}
          {activeNav === 'physical-installation' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Wrench className="h-4 w-4 text-cyan-400" />
                    <span>New Installation Order</span>
                  </h3>
                  <form onSubmit={(e) => void handleCreateInstallation(e)} className="space-y-2.5">
                    <input
                      type="text"
                      required
                      value={newInstSub}
                      onChange={(e) => setNewInstSub(e.target.value)}
                      placeholder="Subscriber / Corporate Name"
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newInstPhone}
                        onChange={(e) => setNewInstPhone(e.target.value)}
                        placeholder="017XX-XXXXXX"
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newInstPkg}
                        onChange={(e) => setNewInstPkg(e.target.value)}
                        placeholder="Package Plan"
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={newInstAddr}
                      onChange={(e) => setNewInstAddr(e.target.value)}
                      placeholder="Installation Address (House, Road, Block)"
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={busyId === 'new-inst'}
                      className="w-full rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                    >
                      Create Installation Work Order
                    </button>
                  </form>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Work Orders ({workspace.installations.length})
                  </h3>
                  {workspace.installations.map((inst) => (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => setSelectedInstId(inst.id)}
                      className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                        selectedInstallation?.id === inst.id
                          ? 'border-cyan-400 bg-cyan-500/10'
                          : 'border-slate-800 bg-[#070c17] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-cyan-300">{inst.orderCode}</span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                          {inst.status}
                        </span>
                      </div>
                      <div className="mt-1 font-semibold text-white">{inst.subscriberName}</div>
                      <div className="text-[11px] text-slate-400">{inst.address}</div>
                    </button>
                  ))}
                </div>
              </div>

              {selectedInstallation && (
                <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <div className="font-mono text-xs text-cyan-300">{selectedInstallation.orderCode}</div>
                      <h3 className="text-base font-bold text-white">
                        Physical Fiber Drop &amp; GPS Mapping — {selectedInstallation.subscriberName}
                      </h3>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold ${
                        selectedInstallation.physicalCompleted
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {selectedInstallation.physicalCompleted ? 'Physical Completed' : 'Physical In Progress'}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                        Fiber Drop Length (Meters)
                      </label>
                      <input
                        type="number"
                        value={selectedInstallation.fiberDropMeters}
                        onChange={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, {
                            fiberDropMeters: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Pole ID</label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.poleId}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { poleId: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                        Splitter Box Assignment
                      </label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.splitterBoxId}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { splitterBoxId: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                        TJ Box Core Assignment
                      </label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.tjBoxId}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { tjBoxId: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Keyless Esri/OSM GIS Pin Dropper */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] text-slate-300">
                        GPS Pin (Keyless Esri Dark Canvas / OSM): {selectedInstallation.gpsLat}, {selectedInstallation.gpsLng}
                      </span>
                    </div>
                    <MiniGpsMapPicker
                      latitude={selectedInstallation.gpsLat}
                      longitude={selectedInstallation.gpsLng}
                      pinLabel={selectedInstallation.orderCode}
                      onChange={(lat, lng) =>
                        void handleUpdateInstallation(selectedInstallation.id, { gpsLat: lat, gpsLng: lng })
                      }
                      heightClass="h-52"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedInstallation.dropCableTagged}
                        onChange={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, {
                            dropCableTagged: e.target.checked,
                          })
                        }
                        className="accent-cyan-400"
                      />
                      <span>Drop Cable Tagged</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedInstallation.opticalSpliceTested}
                        onChange={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, {
                            opticalSpliceTested: e.target.checked,
                          })
                        }
                        className="accent-cyan-400"
                      />
                      <span>Optical Splice Loss &lt; 0.15 dB Verified</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    <button
                      type="button"
                      disabled={busyId === selectedInstallation.id}
                      onClick={() =>
                        void handleUpdateInstallation(selectedInstallation.id, {
                          dropCableTagged: true,
                          opticalSpliceTested: true,
                          physicalCompleted: true,
                        })
                      }
                      className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Mark Physical Installation Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('logical-installation')}
                      className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      Proceed to Logical Provisioning &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. LOGICAL INSTALLATION MANAGEMENT */}
          {activeNav === 'logical-installation' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0d1424] p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Select Work Order
                </h3>
                {workspace.installations.map((inst) => (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => setSelectedInstId(inst.id)}
                    className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                      selectedInstallation?.id === inst.id
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-slate-800 bg-[#070c17] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-amber-300">{inst.orderCode}</span>
                      <span className="font-mono text-[10px] text-slate-400">{inst.status}</span>
                    </div>
                    <div className="mt-1 font-semibold text-white">{inst.subscriberName}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      Physical: {inst.physicalCompleted ? '✓' : 'Pending'} · Logical: {inst.logicalCompleted ? '✓' : 'Pending'}
                    </div>
                  </button>
                ))}
              </div>

              {selectedInstallation && (
                <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <div className="font-mono text-xs text-amber-300">{selectedInstallation.orderCode}</div>
                      <h3 className="text-base font-bold text-white">
                        Logical Provisioning (MikroTik PPPoE/Static IP, VLAN &amp; OLT ONU)
                      </h3>
                    </div>
                    <span className="rounded bg-slate-800 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300">
                      {selectedInstallation.status}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">MikroTik Router / NAS</label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.mikrotikRouter}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { mikrotikRouter: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">PPPoE User / Static IP</label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.pppoeOrStaticIp}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { pppoeOrStaticIp: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">VLAN ID</label>
                      <input
                        type="number"
                        defaultValue={selectedInstallation.vlanId}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { vlanId: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">OLT &amp; PON Port</label>
                      <input
                        type="text"
                        defaultValue={`${selectedInstallation.oltName} · ${selectedInstallation.ponPort}`}
                        readOnly
                        className="w-full rounded-lg border border-slate-800 bg-[#070c17]/70 px-3 py-2 font-mono text-xs text-slate-300"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">ONU Serial / MAC</label>
                      <input
                        type="text"
                        defaultValue={selectedInstallation.onuSerial}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { onuSerial: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Optical Rx Power (dBm)</label>
                      <input
                        type="number"
                        step="0.1"
                        defaultValue={selectedInstallation.opticalRxDbm}
                        onBlur={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, { opticalRxDbm: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs font-bold text-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedInstallation.pppoeAuthVerified}
                        onChange={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, {
                            pppoeAuthVerified: e.target.checked,
                          })
                        }
                        className="accent-amber-400"
                      />
                      <span>PPPoE / BGP Session Authenticated</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedInstallation.bdixSpeedVerified}
                        onChange={(e) =>
                          void handleUpdateInstallation(selectedInstallation.id, {
                            bdixSpeedVerified: e.target.checked,
                          })
                        }
                        className="accent-amber-400"
                      />
                      <span>BDIX &amp; International Throughput Verified</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                    <button
                      type="button"
                      disabled={busyId === selectedInstallation.id}
                      onClick={() =>
                        void handleUpdateInstallation(selectedInstallation.id, {
                          pppoeAuthVerified: true,
                          bdixSpeedVerified: true,
                          logicalCompleted: true,
                        })
                      }
                      className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                    >
                      Mark Logical Provisioning Complete
                    </button>

                    <button
                      type="button"
                      disabled={
                        busyId === selectedInstallation.id ||
                        Boolean(selectedInstallation.signOffRequestId) ||
                        !selectedInstallation.physicalCompleted ||
                        !selectedInstallation.logicalCompleted
                      }
                      onClick={() =>
                        void handleUpdateInstallation(selectedInstallation.id, { submitSignOff: true })
                      }
                      className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-45"
                    >
                      {selectedInstallation.signOffRequestId
                        ? 'Sign-Off Already Submitted'
                        : `Submit Installation Sign-Off (${formatBdt(selectedInstallation.signOffCostBdt)})`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6A. ABX BIOMETRIC ADMS (ZKTECO / HIKVISION + WEBAUTHN) */}
          {activeNav === 'abx-biometric' && activeToken && (
            <StaffAbxBiometricGpsSuite
              token={activeToken}
              mode="biometric"
              employees={workspace.employees}
              selectedEmployeeId={selectedEmployeeId}
              onSyncedAttendance={() => void loadErpWorkspace(activeToken)}
              onNotify={notify}
            />
          )}

          {/* 6B. LIVE EMPLOYEE GPS TRACKING MAP */}
          {activeNav === 'employee-gps-map' && activeToken && (
            <StaffAbxBiometricGpsSuite
              token={activeToken}
              mode="gps-map"
              employees={workspace.employees}
              selectedEmployeeId={selectedEmployeeId}
              onNotify={notify}
            />
          )}

          {/* 6. WEBATTENDANCE (SELFIE + IP CIDR + PRESERVED GPS/PIN GUARD) */}
          {activeNav === 'web-attendance' && (
            <div className="space-y-6">
              {activeToken && (
                <SmartWebAttendancePanel
                  token={activeToken}
                  selectedEmployeeId={selectedEmployeeId}
                  onNotify={notify}
                  onPunchSuccess={() => {
                    void loadErpWorkspace(activeToken);
                  }}
                />
              )}

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Fingerprint className="h-4 w-4 text-emerald-400" />
                    <span>Geo-Tagged WebAttendance Punch</span>
                  </h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['Office POP', 'Field Site'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAttMode(m)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          attMode === m
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-[#070c17] text-slate-400'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                      Location / POP Label
                    </label>
                    <input
                      type="text"
                      value={attLocLabel}
                      onChange={(e) => setAttLocLabel(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2 font-mono text-[11px] text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-amber-300" />
                      {attLat}, {attLng}
                    </span>
                    <button
                      type="button"
                      onClick={handleDetectBrowserGps}
                      className="text-cyan-300 hover:underline"
                    >
                      Detect GPS
                    </button>
                  </div>

                  {/* Admin-Issued PIN Lock for Field Staff Clock-Out */}
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Admin PIN Lock (End Duty)</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {securityPolicy?.pinLockEnabled ? 'PIN REQUIRED' : 'PIN OPTIONAL'}
                      </span>
                    </div>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={clockOutPin}
                      onChange={(e) => setClockOutPin(e.target.value)}
                      placeholder="Enter Admin-issued Shift PIN to Clock Out"
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busyId === 'check-in'}
                      onClick={() => void handleCheckIn()}
                      className="rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Check In Now
                    </button>
                    <button
                      type="button"
                      disabled={busyId === 'check-out'}
                      onClick={() => void handleCheckOut()}
                      className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20"
                    >
                      Verify PIN &amp; Check Out
                    </button>
                  </div>

                  {/* GPS-Off Duty Guard Trigger */}
                  <div className="border-t border-slate-800 pt-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      <span>GPS-Off during duty alerts /head immediately</span>
                    </span>
                    <button
                      type="button"
                      disabled={busyId === 'gps-alert'}
                      onClick={() => void handleTriggerGpsOffAlert()}
                      className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
                    >
                      {busyId === 'gps-alert' ? 'Alerting...' : 'Simulate GPS-Off'}
                    </button>
                  </div>

                  {/* Admin Shift PIN & GPS Policy Controls */}
                  {securityPolicy && (
                    <div className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                        <span className="inline-flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
                          <span>Admin Shift PIN &amp; GPS Guard</span>
                        </span>
                        {securityPolicy.activeShiftPinCode && (
                          <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                            PIN: {securityPolicy.activeShiftPinCode}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={securityPolicy.pinLockEnabled}
                            onChange={(e) =>
                              void handleUpdateSecurityPolicy({ pinLockEnabled: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-amber-500"
                          />
                          <span>Require Clock-Out PIN</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={securityPolicy.gpsEnforcementDuringDuty}
                            onChange={(e) =>
                              void handleUpdateSecurityPolicy({
                                gpsEnforcementDuringDuty: e.target.checked,
                              })
                            }
                            className="h-3.5 w-3.5 accent-rose-500"
                          />
                          <span>GPS-Off Red Alert</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          value={newAdminPinInput}
                          onChange={(e) => setNewAdminPinInput(e.target.value.replace(/\D/g, ''))}
                          placeholder="Custom 4–8 digit PIN"
                          className="flex-1 rounded border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 font-mono text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={busyId === 'sec-policy' || newAdminPinInput.length < 4}
                          onClick={() =>
                            void handleUpdateSecurityPolicy({ newAdminPin: newAdminPinInput })
                          }
                          className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 whitespace-nowrap"
                        >
                          Set PIN
                        </button>
                        <button
                          type="button"
                          disabled={busyId === 'sec-policy'}
                          onClick={() =>
                            void handleUpdateSecurityPolicy({ rotateShiftPin: true })
                          }
                          className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                        >
                          Rotate
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Attendance Log Register</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-2">Date</th>
                        <th className="py-2 px-2">Employee</th>
                        <th className="py-2 px-2">In / Out</th>
                        <th className="py-2 px-2">GPS &amp; Site</th>
                        <th className="py-2 pl-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.attendance.map((rec) => (
                        <tr key={rec.id}>
                          <td className="py-2.5 pr-2 font-mono text-[11px] text-slate-300 tabular-nums">{rec.date}</td>
                          <td className="py-2.5 px-2 font-medium text-white">{rec.employeeName}</td>
                          <td className="py-2.5 px-2 font-mono text-[11px] text-cyan-300 tabular-nums">
                            {rec.checkInTime} {rec.checkOutTime ? `→ ${rec.checkOutTime}` : ''}
                          </td>
                          <td className="py-2.5 px-2 text-[11px] text-slate-400">
                            {rec.locationLabel} ({rec.geoLat}, {rec.geoLng})
                          </td>
                          <td className="py-2.5 pl-2">
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                              {rec.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* 6b. MY ATTENDANCE MONTHLY SHEET & REQUESTS */}
          {activeNav === 'my-attendance' && activeToken && (
            <MyAttendanceSheetPanel
              token={activeToken}
              selectedEmployeeId={selectedEmployeeId}
              employees={workspace.employees}
              onNotify={notify}
            />
          )}

          {/* 7. DAILY WORK LOG */}
          {activeNav === 'daily-work-log' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Submit Daily Work Log ({selectedDate})</h3>
                <form onSubmit={(e) => void handleSubmitWorkLog(e)} className="space-y-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Shift Summary</label>
                    <input
                      type="text"
                      required
                      value={wlSummary}
                      onChange={(e) => setWlSummary(e.target.value)}
                      placeholder="e.g. Restored 12-core feeder & activated 4 ONU drops"
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Tasks Completed</label>
                    <textarea
                      rows={3}
                      value={wlTasks}
                      onChange={(e) => setWlTasks(e.target.value)}
                      placeholder="Detail OLT ports, tickets closed, fiber splices..."
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Hours Logged</label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      max={24}
                      value={wlHours}
                      onChange={(e) => setWlHours(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyId === 'work-log'}
                    className="w-full rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Submit Daily Work Log
                  </button>
                </form>
              </div>
              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Work Log History</h3>
                {workspace.workLogs.map((log) => (
                  <div key={log.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {log.employeeName} · {log.date} ({log.hoursSpent}h)
                      </span>
                      <span className={`font-mono text-[10px] ${log.verifiedByAdmin ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {log.verifiedByAdmin ? 'System Admin Verified' : 'Awaiting Verification'}
                      </span>
                    </div>
                    <p className="text-slate-300">{log.summary}</p>
                    {log.adminRemarks && <p className="text-[11px] text-cyan-300">Audit Note: {log.adminRemarks}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. WORK REPORT */}
          {activeNav === 'work-report' && (
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">Staff Work &amp; Installation Productivity Report</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                {workspace.employees.map((emp) => {
                  const empLogs = workspace.workLogs.filter((w) => w.employeeId === emp.id);
                  const totalHrs = empLogs.reduce((s, w) => s + w.hoursSpent, 0);
                  const empInst = workspace.installations.filter((i) => i.assignedEngineerId === emp.id).length;
                  const empAtt = workspace.attendance.filter((a) => a.employeeId === emp.id).length;
                  return (
                    <div key={emp.id} className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-2 text-xs">
                      <div className="font-bold text-white">{emp.fullName}</div>
                      <div className="font-mono text-[10px] text-slate-400">{emp.designation}</div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 font-mono text-center">
                        <div>
                          <div className="text-sm font-bold text-cyan-300">{totalHrs}h</div>
                          <div className="text-[10px] text-slate-500">Logged</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-emerald-400">{empAtt}d</div>
                          <div className="text-[10px] text-slate-500">Present</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-amber-300">{empInst}</div>
                          <div className="text-[10px] text-slate-500">Installs</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. DOCUMENT VIEWER */}
          {activeNav === 'document-viewer' && selectedDocument && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0d1424] p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  ISP Policies, SOPs &amp; Manuals
                </h3>
                {workspace.documents.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                      selectedDocument.id === doc.id
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-slate-800 bg-[#070c17] hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono text-[10px] text-amber-300">{doc.code} · {doc.category}</div>
                    <div className="mt-0.5 font-semibold text-white">{doc.title}</div>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0d1424] p-6 space-y-4">
                <div className="border-b border-slate-800 pb-3">
                  <div className="font-mono text-xs text-cyan-300">
                    {selectedDocument.code} · {selectedDocument.category} · Updated {selectedDocument.updatedAt}
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-white">{selectedDocument.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{selectedDocument.summary}</p>
                </div>
                <div className="whitespace-pre-line rounded-xl border border-slate-800 bg-[#070c17] p-4 text-xs leading-relaxed text-slate-200">
                  {selectedDocument.content}
                </div>
              </div>
            </div>
          )}

          {/* 10. LEAVE APPLICATION */}
          {activeNav === 'leave-application' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Submit Leave Application</h3>
                <form onSubmit={(e) => void handleSubmitLeave(e)} className="space-y-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Leave Category</label>
                    <select
                      value={lvType}
                      onChange={(e) => setLvType(e.target.value as ErpLeaveRequest['leaveType'])}
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    >
                      <option value="Casual">Casual Leave</option>
                      <option value="Sick">Sick / Medical Leave</option>
                      <option value="Earned">Earned Leave</option>
                      <option value="Emergency">Emergency Leave</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">From Date</label>
                      <input
                        type="date"
                        required
                        value={lvFrom}
                        onChange={(e) => setLvFrom(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">To Date</label>
                      <input
                        type="date"
                        required
                        value={lvTo}
                        onChange={(e) => setLvTo(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Reason &amp; Handover Note</label>
                    <textarea
                      rows={3}
                      required
                      value={lvReason}
                      onChange={(e) => setLvReason(e.target.value)}
                      placeholder="Specify reason and standby POP engineer..."
                      className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyId === 'leave-submit'}
                    className="w-full rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Submit Leave Request
                  </button>
                </form>
              </div>
              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Leave Application Register</h3>
                {workspace.leaves.map((lv) => (
                  <div key={lv.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {lv.employeeName} · {lv.leaveType} ({lv.days}d)
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          lv.status === 'Approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : lv.status === 'Declined'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {lv.status}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-cyan-300">
                      {lv.fromDate} → {lv.toDate}
                    </div>
                    <p className="text-slate-400">{lv.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11-14. CBAS ENTRY VIEWS */}
          {activeNav === 'bill-entry' &&
            renderCbasEntryView(
              'Bill Entry',
              'Submit vendor invoices, hardware bills, or utility expenses into the sequential approval workflow.'
            )}
          {activeNav === 'general-requisition' &&
            renderCbasEntryView(
              'General Requisition',
              'Request optical splitters, patch cords, TJ boxes, ONUs, or office assets.'
            )}
          {activeNav === 'conveyance-bill' &&
            renderCbasEntryView(
              'Conveyance Bill',
              'Claim field travel allowance with origin, destination, and distance verified by System Admin.'
            )}
          {activeNav === 'cash-requisition' &&
            renderCbasEntryView(
              'Cash Requisition',
              'Request POP petty cash or emergency generator diesel advance linked to your Employee-Wise Ledger.'
            )}

          {/* 15. MY SUMMARY SHEET */}
          {activeNav === 'my-summary-sheet' && (
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    My CBAS Summary Sheet — {activeEmployee.fullName} ({activeEmployee.employeeCode})
                  </h3>
                  <p className="text-xs text-slate-400">Consolidated status of all submitted bills, conveyance &amp; requisitions.</p>
                </div>
                <div className="font-mono text-xs tabular-nums text-emerald-400">
                  Disbursed: {formatBdt(myTotalDisbursed)} / Claimed: {formatBdt(myTotalClaimed)}
                </div>
              </div>
              <div className="space-y-2.5">
                {myRequests.length === 0 ? (
                  <p className="text-xs text-slate-400">No CBAS claims submitted by this staff member yet.</p>
                ) : (
                  myRequests.map((req) => (
                    <div key={req.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          {req.refNo} · {req.voucherType} — {req.title}
                        </span>
                        <span className="font-mono font-bold text-amber-300 tabular-nums">
                          {formatBdt(req.approvedAmountBdt)}
                        </span>
                      </div>
                      <SequentialApprovalStepper request={req} />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 16. EMPLOYEE-WISE LEDGER */}
          {activeNav === 'employee-ledger' && (
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Employee-Wise CBAS Advance &amp; Settlement Ledger</h3>
                  <p className="text-xs text-slate-400">Auto-posted whenever Accounts disburses a Head-approved voucher.</p>
                </div>
                {(isHead || isAccounts) && (
                  <select
                    value={ledgerEmpFilter}
                    onChange={(e) => setLedgerEmpFilter(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs text-white"
                  >
                    <option value="ALL">All Employees</option>
                    {workspace.employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.fullName} ({e.employeeCode}) — Bal {formatBdt(e.advanceBalanceBdt)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 px-3">Ref No</th>
                      <th className="py-2 px-3">Employee</th>
                      <th className="py-2 px-3">Particulars</th>
                      <th className="py-2 px-3 text-right">Debit (Adv)</th>
                      <th className="py-2 px-3 text-right">Credit (Settled)</th>
                      <th className="py-2 pl-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredLedger.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-900/40">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400 tabular-nums">{row.date}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-cyan-300">{row.refNo}</td>
                        <td className="py-2.5 px-3 font-medium text-white">{row.employeeName}</td>
                        <td className="py-2.5 px-3 text-slate-300">{row.particulars}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-300">
                          {row.debitBdt > 0 ? formatBdt(row.debitBdt) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                          {row.creditBdt > 0 ? formatBdt(row.creditBdt) : '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-white">
                          {formatBdt(row.runningBalanceBdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 17-20. STRICT ROLE-SCOPED APPROVAL QUEUES (Head sees all) */}
          {activeNav === 'extra-system-admin' && (isHead || isSystem) && (
            <SystemAdminExtraDashboard
              workspace={workspace}
              busyId={busyId}
              onDecideRequest={handleDecideRequest}
              onVerifyWorkLog={handleVerifyWorkLog}
              onBulkApproveDgm={handleBulkApproveDgm}
              onDisburseRequest={handleDisburseRequest}
              onDecideLeave={handleDecideLeave}
            />
          )}

          {activeNav === 'extra-admin' && (isHead || isAdmin) && (
            <div className="space-y-6">
              {activeToken && (
                <AdminHrCommandCenter
                  token={activeToken}
                  onNotify={notify}
                  onQuickNavigate={(t) => {
                    if (t === 'directory' || t === 'org-chart') setActiveNav('hrms-directory');
                    else if (t === 'payroll') setActiveNav('hrms-payroll-studio');
                    else if (t === 'compliance') setActiveNav('hrms-compliance');
                    else if (t === 'roster') setActiveNav('hrms-roster');
                  }}
                />
              )}
              <AdminExtraDashboard
                workspace={workspace}
                busyId={busyId}
                onDecideRequest={handleDecideRequest}
                onVerifyWorkLog={handleVerifyWorkLog}
                onBulkApproveDgm={handleBulkApproveDgm}
                onDisburseRequest={handleDisburseRequest}
                onDecideLeave={handleDecideLeave}
              />
            </div>
          )}

          {activeNav === 'extra-accounts' && (isHead || isAccounts) && (
            <AccountsExtraDashboard
              workspace={workspace}
              busyId={busyId}
              onDecideRequest={handleDecideRequest}
              onVerifyWorkLog={handleVerifyWorkLog}
              onBulkApproveDgm={handleBulkApproveDgm}
              onDisburseRequest={handleDisburseRequest}
              onDecideLeave={handleDecideLeave}
            />
          )}

          {activeNav === 'extra-dgm' && isHead && (
            <DgmExecutiveExtraDashboard
              workspace={workspace}
              busyId={busyId}
              onDecideRequest={handleDecideRequest}
              onVerifyWorkLog={handleVerifyWorkLog}
              onBulkApproveDgm={handleBulkApproveDgm}
              onDisburseRequest={handleDisburseRequest}
              onDecideLeave={handleDecideLeave}
            />
          )}

          {/* 21-26. ENTERPRISE HRMS, PAYROLL STUDIO, COMPLIANCE & WHITE-LABEL */}
          {activeNav === 'hrms-admin-center' && (isHead || isAdmin) && activeToken && (
            <AdminHrCommandCenter
              token={activeToken}
              onNotify={notify}
              onQuickNavigate={(t) => {
                if (t === 'directory' || t === 'org-chart') setActiveNav('hrms-directory');
                else if (t === 'payroll') setActiveNav('hrms-payroll-studio');
                else if (t === 'compliance') setActiveNav('hrms-compliance');
                else if (t === 'roster') setActiveNav('hrms-roster');
              }}
            />
          )}

          {activeNav === 'hrms-directory' && (isHead || isAdmin) && activeToken && (
            <EmployeeDossierSuite token={activeToken} canEdit onNotify={notify} />
          )}

          {activeNav === 'hrms-roster' && (isHead || isAdmin) && activeToken && (
            <ShiftRosterCalendarSuite token={activeToken} canManage onNotify={notify} />
          )}

          {activeNav === 'hrms-payroll-studio' && (isHead || isAdmin || isAccounts) && activeToken && (
            <PayrollStudioSuite
              token={activeToken}
              month={new Date().toISOString().slice(0, 7)}
              onNotify={notify}
            />
          )}

          {activeNav === 'hrms-compliance' && (isHead || isAdmin || isAccounts) && activeToken && (
            <ComplianceAuditSuite token={activeToken} onNotify={notify} />
          )}

          {activeNav === 'hrms-white-label' && (isHead || isAdmin) && activeToken && (
            <WhiteLabelStudioPanel token={activeToken} onNotify={notify} />
          )}
        </main>
      </div>
    </div>
  );
};
