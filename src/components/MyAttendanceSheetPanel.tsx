import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClockAlert,
  FileText,
  Plane,
  RefreshCw,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { smartAttendanceApi, type MonthlyAttendancePayload } from '../api/client';
import type { ErpAttendanceRequestType } from '../types';

interface MyAttendanceSheetPanelProps {
  token: string;
  selectedEmployeeId?: string;
  employees?: Array<{ id: string; employeeCode: string; fullName: string }>;
  onNotify?: (msg: string) => void;
}

type SheetSubTab = 'monthly' | 'outstation' | 'regular_adjustment' | 'work_requisition';

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function fmtBdt(v: number): string {
  return `৳${Math.round(v || 0).toLocaleString('en-BD')}`;
}

export const MyAttendanceSheetPanel: React.FC<MyAttendanceSheetPanelProps> = ({
  token,
  selectedEmployeeId,
  employees = [],
  onNotify,
}) => {
  const now = new Date();
  const [month, setMonth] = useState<string>(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [employeeId, setEmployeeId] = useState<string>(selectedEmployeeId || employees[0]?.id || 'emp-01');
  const [subTab, setSubTab] = useState<SheetSubTab>('monthly');
  const [data, setData] = useState<MonthlyAttendancePayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Request form states
  const [reqTargetDate, setReqTargetDate] = useState<string>(now.toISOString().slice(0, 10));
  const [reqEndDate, setReqEndDate] = useState<string>(now.toISOString().slice(0, 10));
  const [reqInTime, setReqInTime] = useState<string>('09:20');
  const [reqOutTime, setReqOutTime] = useState<string>('18:15');
  const [reqLocation, setReqLocation] = useState<string>('');
  const [reqReason, setReqReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Inline Adjust Late modal state
  const [lateModalDate, setLateModalDate] = useState<string | null>(null);
  const [lateModalReason, setLateModalReason] = useState<string>('');
  const [decidingId, setDecidingId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedEmployeeId) {
      setEmployeeId(selectedEmployeeId);
    }
  }, [selectedEmployeeId]);

  const loadSheet = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await smartAttendanceApi.getMonthlySheet(token, employeeId, month);
      setData(res);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load monthly attendance sheet.');
    } finally {
      setLoading(false);
    }
  }, [token, employeeId, month, onNotify]);

  useEffect(() => {
    void loadSheet();
  }, [loadSheet]);

  const handleSubmitRequest = async (type: ErpAttendanceRequestType) => {
    if (!reqReason.trim()) {
      onNotify?.('Please enter a reason or work description.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await smartAttendanceApi.createRequest(token, {
        employeeId: data?.employee.id || employeeId,
        requestType: type,
        targetDate: reqTargetDate,
        endDate: type === 'outstation' ? reqEndDate : reqTargetDate,
        requestedInTime: type === 'regular_adjustment' ? reqInTime : undefined,
        requestedOutTime: type === 'regular_adjustment' ? reqOutTime : undefined,
        location: type === 'outstation' || type === 'work_requisition' ? reqLocation : undefined,
        reason: reqReason.trim(),
      });
      setReqReason('');
      setReqLocation('');
      onNotify?.(res.message);
      await loadSheet();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Request submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitLateAdjustment = async () => {
    if (!lateModalDate || !lateModalReason.trim()) {
      onNotify?.('Please enter a justification for adjusting this late mark.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await smartAttendanceApi.createRequest(token, {
        employeeId: data?.employee.id || employeeId,
        requestType: 'late_adjustment',
        targetDate: lateModalDate,
        reason: lateModalReason.trim(),
      });
      setLateModalDate(null);
      setLateModalReason('');
      onNotify?.(res.message);
      await loadSheet();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to submit late adjustment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecideRequest = async (id: string, status: 'Approved' | 'Rejected') => {
    setDecidingId(id);
    try {
      const res = await smartAttendanceApi.decideRequest(token, id, status);
      onNotify?.(res.message);
      await loadSheet();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update request.');
    } finally {
      setDecidingId(null);
    }
  };

  const statusStyle = (status: string) => {
    switch (status) {
      case 'Present':
        return {
          row: 'border-l-2 border-l-emerald-500/70 hover:bg-emerald-500/5',
          badge: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
        };
      case 'Late':
        return {
          row: 'border-l-2 border-l-amber-400/90 bg-amber-500/[0.04] hover:bg-amber-500/[0.08]',
          badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
        };
      case 'Absent':
      case 'LWP':
      case 'Leave (Rejected)':
        return {
          row: 'border-l-2 border-l-rose-500/80 bg-rose-500/[0.06] hover:bg-rose-500/[0.10]',
          badge: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
        };
      case 'Weekend':
        return {
          row: 'border-l-2 border-l-slate-600/60 bg-slate-900/40 text-slate-400',
          badge: 'border-slate-700 bg-slate-800/80 text-slate-300',
        };
      case 'Holiday':
        return {
          row: 'border-l-2 border-l-indigo-400/80 bg-indigo-500/[0.06]',
          badge: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200',
        };
      case 'Outstation':
        return {
          row: 'border-l-2 border-l-cyan-400/80 bg-cyan-500/[0.05]',
          badge: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
        };
      case 'Leave (Approved)':
        return {
          row: 'border-l-2 border-l-teal-400/80 bg-teal-500/[0.05]',
          badge: 'border-teal-400/40 bg-teal-500/15 text-teal-200',
        };
      case 'Leave (Pending)':
        return {
          row: 'border-l-2 border-l-orange-400/80 bg-orange-500/[0.05]',
          badge: 'border-orange-400/40 bg-orange-500/15 text-orange-200',
        };
      default:
        return {
          row: 'border-l-2 border-l-slate-800 text-slate-500',
          badge: 'border-slate-800 bg-slate-900/70 text-slate-500',
        };
    }
  };

  const summary = data?.summary;
  const summaryColumns = summary
    ? [
        { label: 'Total Days', value: summary.totalDaysInMonth, tone: 'text-white' },
        { label: 'Holidays', value: summary.totalHolidays, tone: 'text-indigo-300' },
        { label: 'Weekend', value: summary.totalWeekend, tone: 'text-slate-300' },
        { label: 'Day Off', value: summary.totalDayOff, tone: 'text-slate-400' },
        { label: 'Outstation', value: summary.totalOutstation, tone: 'text-cyan-300' },
        { label: 'Presence', value: summary.totalPresence.toFixed(2), tone: 'text-emerald-300' },
        { label: 'Absent', value: summary.totalAbsent.toFixed(2), tone: 'text-rose-300' },
        { label: 'Late', value: summary.totalLate.toFixed(2), tone: 'text-amber-300' },
        { label: 'Early Out', value: summary.totalEarlyOut.toFixed(2), tone: 'text-orange-300' },
        { label: 'Approved Leave', value: summary.approvedLeave, tone: 'text-teal-300' },
        { label: 'Rejected Leave', value: summary.rejectedLeave, tone: 'text-rose-400' },
        { label: 'LWP', value: summary.totalLwp, tone: 'text-rose-300' },
        { label: 'Late Ded. (d)', value: summary.lateDeductionDays.toFixed(2), tone: 'text-amber-200' },
        {
          label: 'Salaryable Days',
          value: summary.totalSalaryableDays.toFixed(2),
          tone: 'text-emerald-300 font-extrabold',
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Month Picker, Employee Switcher, Salary Preview */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#070b14] p-0.5">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="bg-transparent px-2 py-1 font-mono text-xs font-semibold text-cyan-200 outline-none"
            />
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {employees.length > 0 && (
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void loadSheet()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-400/50 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {data?.autoSalary && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 font-mono tabular-nums">
              <span className="text-[10px] uppercase text-emerald-300/80 mr-1.5">Salaryable</span>
              <strong className="text-emerald-200">
                {data.autoSalary.salaryableDays}/{data.autoSalary.daysInMonth} d
              </strong>
            </div>
            <div className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 font-mono tabular-nums">
              <span className="text-[10px] uppercase text-cyan-300/80 mr-1.5">Est. Net</span>
              <strong className="text-cyan-100">
                {fmtBdt(data.autoSalary.estimatedNetSalaryBdt)}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Modern Segmented Pill Navigation (4 Sub-Tabs) */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800/80 bg-[#080e1a] p-1.5">
        {([
          { id: 'monthly', label: 'My Attendance', icon: CalendarDays },
          { id: 'outstation', label: 'Apply Outstation', icon: Plane },
          { id: 'regular_adjustment', label: 'Regular Adjustment', icon: SlidersHorizontal },
          { id: 'work_requisition', label: 'Work Requisition', icon: FileText },
        ] as const).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-gradient-to-r from-cyan-500/25 to-emerald-500/20 text-cyan-100 border border-cyan-400/40'
                  : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: Monthly 01..31 Sheet */}
      {subTab === 'monthly' && (
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1220]/90 overflow-hidden">
          <div className="max-h-[460px] overflow-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#080e1c] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2.5 pl-4 pr-2">Day</th>
                  <th className="py-2.5 px-2">Weekday</th>
                  <th className="py-2.5 px-2">Duty Shift</th>
                  <th className="py-2.5 px-2">Check In</th>
                  <th className="py-2.5 px-2">Check Out</th>
                  <th className="py-2.5 px-2">Last Punch</th>
                  <th className="py-2.5 px-2">Late Flag</th>
                  <th className="py-2.5 px-2">Early Out</th>
                  <th className="py-2.5 pr-4 pl-2">Final Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {(data?.rows || []).map((row) => {
                  const tone = statusStyle(row.finalStatus);
                  return (
                    <tr key={row.date} className={`transition ${tone.row}`}>
                      <td className="py-2 pl-4 pr-2 font-mono text-sm font-bold tabular-nums text-cyan-300">
                        {row.dayNumber}
                      </td>
                      <td className="py-2 px-2 text-slate-300">{row.dayName}</td>
                      <td className="py-2 px-2 text-slate-400 truncate max-w-[180px]">
                        {row.dutyShift}
                      </td>
                      <td className="py-2 px-2 font-mono tabular-nums text-slate-200">
                        {row.checkInTime || '—'}
                      </td>
                      <td className="py-2 px-2 font-mono tabular-nums text-slate-200">
                        {row.checkOutTime || '—'}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] tabular-nums text-slate-400">
                        {row.lastPunch || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {row.canAdjustLate ? (
                          <button
                            type="button"
                            onClick={() => {
                              setLateModalDate(row.date);
                              setLateModalReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200 hover:bg-amber-500/30"
                          >
                            <ClockAlert className="h-3 w-3" />
                            Adjust Late
                          </button>
                        ) : row.lateAdjusted ? (
                          <span className="text-[10px] font-semibold text-emerald-300">Adjusted</span>
                        ) : row.isLate ? (
                          <span className="text-[10px] font-semibold text-amber-300">
                            Pending Adj.
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px]">
                        {row.isEarlyOut ? (
                          <span className="text-orange-300 font-semibold">Yes</span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 pl-2">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${tone.badge}`}
                        >
                          {row.statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!loading && (data?.rows || []).length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-xs text-slate-500">
                      No attendance rows found for this month.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TABS 2, 3, 4: Request Forms + History */}
      {subTab !== 'monthly' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              {subTab === 'outstation'
                ? 'Apply Outstation Duty'
                : subTab === 'regular_adjustment'
                ? 'Regular Attendance Adjustment'
                : 'Work Requisition Request'}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  {subTab === 'outstation' ? 'From Date' : 'Target Date'}
                </label>
                <input
                  type="date"
                  value={reqTargetDate}
                  onChange={(e) => setReqTargetDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-white"
                />
              </div>
              {subTab === 'outstation' ? (
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">To Date</label>
                  <input
                    type="date"
                    value={reqEndDate}
                    onChange={(e) => setReqEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
              ) : (
                <div />
              )}
            </div>

            {subTab === 'regular_adjustment' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Requested In Time</label>
                  <input
                    type="time"
                    value={reqInTime}
                    onChange={(e) => setReqInTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Requested Out Time</label>
                  <input
                    type="time"
                    value={reqOutTime}
                    onChange={(e) => setReqOutTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            {(subTab === 'outstation' || subTab === 'work_requisition') && (
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  {subTab === 'outstation' ? 'Client / Field Site Location' : 'Site / POP / Project'}
                </label>
                <input
                  type="text"
                  value={reqLocation}
                  onChange={(e) => setReqLocation(e.target.value)}
                  placeholder="e.g. Gazipur POP / Tongi Fiber Route"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Reason / Justification</label>
              <textarea
                rows={3}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="Provide duty details, ticket ID, or reason for adjustment…"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitRequest(subTab)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting…' : 'Submit Request'}
            </button>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Submitted Attendance Requests</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-2">Type</th>
                    <th className="py-2 px-2">Date</th>
                    <th className="py-2 px-2">Details</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(data?.requests || []).map((req) => (
                    <tr key={req.id}>
                      <td className="py-2.5 pr-2 font-mono text-[10px] uppercase text-cyan-300">
                        {req.requestType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-slate-200">
                        {req.targetDate}
                        {req.endDate && req.endDate !== req.targetDate ? ` → ${req.endDate}` : ''}
                      </td>
                      <td className="py-2.5 px-2 text-slate-300">
                        <div>{req.reason}</div>
                        {req.location && (
                          <div className="text-[10px] text-slate-500">{req.location}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            req.status === 'Approved'
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : req.status === 'Rejected'
                              ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                              : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {data?.canApprove && req.status === 'Pending' ? (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              disabled={decidingId === req.id}
                              onClick={() => void handleDecideRequest(req.id, 'Approved')}
                              className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={decidingId === req.id}
                              onClick={() => void handleDecideRequest(req.id, 'Rejected')}
                              className="rounded border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-500">
                            {req.decidedBy || '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(data?.requests || []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        No requests submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 14-Column ATTENDANCE SUMMARY Matrix (Modern Dark-Glass Style) */}
      {summary && (
        <div className="rounded-xl border border-emerald-500/25 bg-[#0b1220]/90 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 bg-emerald-500/[0.08] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Attendance Summary ({summary.month})</span>
            </div>
            <span className="font-mono text-[10px] text-slate-300">
              Rule: 3 Unadjusted Late Marks = 1 Day Salary Deduction
            </span>
          </div>
          <div className="overflow-x-auto">
            <div className="grid min-w-[980px] grid-cols-14 divide-x divide-slate-800/70">
              {summaryColumns.map((col, idx) => (
                <div
                  key={col.label}
                  className={`p-3 text-center ${
                    idx === summaryColumns.length - 1 ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  <div className="text-[10px] leading-tight text-slate-400">{col.label}</div>
                  <div className={`mt-1.5 font-mono text-sm font-bold tabular-nums ${col.tone}`}>
                    {col.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline Adjust Late Modal */}
      {lateModalDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setLateModalDate(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1220] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">Adjust Late Mark</h4>
                <p className="font-mono text-[11px] text-amber-300">{lateModalDate}</p>
              </div>
              <button
                type="button"
                onClick={() => setLateModalDate(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Justification</label>
              <textarea
                rows={3}
                value={lateModalReason}
                onChange={(e) => setLateModalReason(e.target.value)}
                placeholder="e.g. Morning fiber cut restoration / client meeting before office…"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLateModalDate(null)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitLateAdjustment()}
                className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Submit Late Adjustment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
