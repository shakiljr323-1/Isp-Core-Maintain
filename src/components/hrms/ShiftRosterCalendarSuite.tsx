import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  Repeat,
  Unlock,
} from 'lucide-react';
import { hrmsEnterpriseApi } from '../../api/client';
import type {
  ErpAttendanceLockState,
  ErpGeofencePunchLog,
  ErpLeaveRequest,
  ErpOvertimeEntry,
  ErpShiftDefinition,
  ErpShiftRosterEntry,
  ErpShiftSwapRequest,
} from '../../types';

export const ShiftRosterCalendarSuite: React.FC<{
  token: string;
  canManage?: boolean;
  onNotify?: (msg: string) => void;
}> = ({ token, canManage = true, onNotify }) => {
  const [shifts, setShifts] = useState<ErpShiftDefinition[]>([]);
  const [roster, setRoster] = useState<ErpShiftRosterEntry[]>([]);
  const [swaps, setSwaps] = useState<ErpShiftSwapRequest[]>([]);
  const [overtime, setOvertime] = useState<ErpOvertimeEntry[]>([]);
  const [leaves, setLeaves] = useState<ErpLeaveRequest[]>([]);
  const [geofencePunches, setGeofencePunches] = useState<ErpGeofencePunchLog[]>([]);
  const [locks, setLocks] = useState<ErpAttendanceLockState[]>([]);
  const [employees, setEmployees] = useState<Array<{
    id: string;
    fullName: string;
    employeeCode: string;
    department: string;
    branchName: string;
    branchLat: number;
    branchLng: number;
    geofenceRadiusMeters: number;
  }>>([]);
  const [busy, setBusy] = useState(false);

  // Geofence punch state
  const [punchEmpId, setPunchEmpId] = useState('');
  const [punchLat, setPunchLat] = useState('23.8071');
  const [punchLng, setPunchLng] = useState('90.3688');
  const [punchType, setPunchType] = useState<'IN' | 'OUT'>('IN');
  const [lastResult, setLastResult] = useState<string | null>(null);

  // Auto-generate state
  const [genStart, setGenStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [genDays, setGenDays] = useState(7);

  // Lock month state
  const [lockMonth, setLockMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Overtime form
  const [otEmpId, setOtEmpId] = useState('');
  const [otHours, setOtHours] = useState('3');
  const [otKind, setOtKind] = useState<'Regular OT' | 'Holiday Duty' | 'Emergency Fiber Cut'>('Holiday Duty');
  const [otReason, setOtReason] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await hrmsEnterpriseApi.getRoster(token);
      setShifts(res.shifts);
      setRoster(res.roster);
      setSwaps(res.shiftSwaps);
      setOvertime(res.overtimeEntries);
      setLeaves(res.leaves);
      setGeofencePunches(res.geofencePunches);
      setLocks(res.attendanceLocks);
      setEmployees(res.employees);
      setPunchEmpId((p) => p || res.employees[0]?.id || '');
      setOtEmpId((p) => p || res.employees[0]?.id || '');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load roster & geofence workspace.');
    }
  }, [token, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const rosterDates = useMemo(
    () => Array.from(new Set(roster.map((r) => r.date))).sort().slice(0, 7),
    [roster]
  );

  const shiftCoverageToday = useMemo(() => {
    const today = rosterDates[0] || new Date().toISOString().slice(0, 10);
    return shifts.map((s) => {
      const count = roster.filter((r) => r.date === today && r.shiftCode === s.code).length;
      return { ...s, assigned: count, healthy: count >= s.minHeadcount };
    });
  }, [shifts, roster, rosterDates]);

  const isMonthLocked = locks.find((l) => l.month === lockMonth)?.locked ?? false;
  const exceptions = geofencePunches.filter((p) => p.exceptionFlag);

  async function handleGeofencePunch(e: React.FormEvent) {
    e.preventDefault();
    if (!punchEmpId) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.geofencePunch(token, {
        employeeId: punchEmpId,
        lat: Number(punchLat),
        lng: Number(punchLng),
        punchType,
      });
      setLastResult(res.message);
      onNotify?.(res.message);
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Geofence punch failed.');
    } finally {
      setBusy(false);
    }
  }

  function fillBrowserCoords() {
    if (!navigator.geolocation) {
      onNotify?.('Browser GPS unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPunchLat(pos.coords.latitude.toFixed(6));
        setPunchLng(pos.coords.longitude.toFixed(6));
      },
      () => onNotify?.('Location permission denied.')
    );
  }

  async function handleAutoGenerate() {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.autoGenerateRoster(token, {
        startDate: genStart,
        days: genDays,
        shiftCodes: shifts.map((s) => s.code),
      });
      onNotify?.(res.message);
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Roster generation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSwapDecision(id: string, status: 'Approved' | 'Rejected') {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.decideShiftSwap(token, id, status);
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleLock() {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.setAttendanceLock(token, lockMonth, !isMonthLocked);
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleLogOvertime(e: React.FormEvent) {
    e.preventDefault();
    if (!otEmpId) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.logOvertime(token, {
        employeeId: otEmpId,
        hours: Number(otHours) || 2,
        kind: otKind,
        reason: otReason || 'Emergency shift coverage',
      });
      onNotify?.(res.message);
      setOtReason('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header + Attendance Lock */}
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">GPS Geofencing, Exceptions &amp; Smart Shift Roster</h3>
          <p className="text-xs text-slate-400">
            Haversine branch radius validation, attendance month lock, shift coverage, auto-roster, swaps, OT &amp; leave calendar.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={lockMonth}
              onChange={(e) => setLockMonth(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 font-mono text-xs text-cyan-200"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleLock()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                isMonthLocked
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
              }`}
            >
              {isMonthLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {isMonthLocked ? 'Month Locked' : 'Lock Month'}
            </button>
          </div>
        )}
      </div>

      {/* Geofence Punch Validator & Exceptions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(e) => void handleGeofencePunch(e)} className="noc-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              Mobile GPS Geofence Punch Validator
            </h4>
            <button type="button" onClick={fillBrowserCoords} className="text-[11px] font-semibold text-cyan-300 hover:underline">
              Use Device GPS
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <select
              value={punchEmpId}
              onChange={(e) => {
                setPunchEmpId(e.target.value);
                const emp = employees.find((x) => x.id === e.target.value);
                if (emp) {
                  setPunchLat(emp.branchLat.toFixed(6));
                  setPunchLng(emp.branchLng.toFixed(6));
                }
              }}
              className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-2 text-xs text-white"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.geofenceRadiusMeters}m)
                </option>
              ))}
            </select>
            <select
              value={punchType}
              onChange={(e) => setPunchType(e.target.value as 'IN' | 'OUT')}
              className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-2 text-xs text-white"
            >
              <option value="IN">Punch IN</option>
              <option value="OUT">Punch OUT</option>
            </select>
            <input type="text" value={punchLat} onChange={(e) => setPunchLat(e.target.value)} placeholder="Latitude" className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-2 font-mono text-xs text-white" />
            <input type="text" value={punchLng} onChange={(e) => setPunchLng(e.target.value)} placeholder="Longitude" className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-2 font-mono text-xs text-white" />
          </div>
          <button type="submit" disabled={busy} className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500">
            Validate &amp; Submit Geofence Punch
          </button>
          {lastResult && (
            <div className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-[11px] text-cyan-200">
              {lastResult}
            </div>
          )}
        </form>

        <div className="noc-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              Attendance Exceptions ({exceptions.length})
            </h4>
            <span className="font-mono text-[10px] text-slate-400">Outside Branch Radius</span>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/80 text-xs">
            {geofencePunches.slice(0, 8).map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2 gap-2">
                <div>
                  <div className="font-semibold text-white">
                    {p.employeeName} · {p.punchType}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {p.branchName} · {new Date(p.timestampIso).toLocaleTimeString()}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className={p.withinGeofence ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                    {p.distanceMeters}m / {p.allowedRadiusMeters}m
                  </div>
                  <div className="text-[10px] text-slate-500">{p.withinGeofence ? 'Verified' : 'Exception'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shift Coverage Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shiftCoverageToday.map((s) => (
          <div key={s.code} className="noc-card rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">{s.code} · {s.name}</span>
              <span className="font-mono text-[10px]" style={{ color: s.color }}>{s.startTime}–{s.endTime}</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-white tabular-nums">{s.assigned}</span>
              <span className={`text-[10px] font-semibold ${s.healthy ? 'text-emerald-300' : 'text-rose-300'}`}>
                Min {s.minHeadcount} · {s.healthy ? 'Covered' : 'Short'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Weekly Shift Roster Grid + Auto-Generate */}
      <div className="noc-card rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">7-Day Smart Shift Roster</h4>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" value={genStart} onChange={(e) => setGenStart(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1 text-xs text-white" />
              <select value={genDays} onChange={(e) => setGenDays(Number(e.target.value))} className="rounded-lg border border-slate-700 bg-[#070c17] px-2 py-1 text-xs text-white">
                <option value={7}>7 Days</option>
                <option value={14}>14 Days</option>
                <option value={30}>30 Days</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAutoGenerate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Auto-Generate Roster
              </button>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-3">Employee</th>
                {rosterDates.map((d) => (
                  <th key={d} className="py-2 px-2 text-center font-mono">{d.slice(5)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td className="py-2 pr-3">
                    <div className="font-semibold text-white">{emp.fullName}</div>
                    <div className="text-[10px] text-slate-500">{emp.branchName}</div>
                  </td>
                  {rosterDates.map((d) => {
                    const cell = roster.find((r) => r.employeeId === emp.id && r.date === d);
                    const def = shifts.find((s) => s.code === cell?.shiftCode);
                    return (
                      <td key={d} className="py-2 px-2 text-center font-mono font-bold">
                        {cell?.shiftCode === 'OFF' ? (
                          <span className="text-[10px] text-slate-500">OFF</span>
                        ) : (
                          <span style={{ color: def?.color || '#cbd5e1' }}>
                            {cell?.shiftCode || '—'}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shift Swaps, Overtime & Live Leave Calendar */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="noc-card rounded-xl p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Repeat className="h-3.5 w-3.5 text-cyan-400" /> Shift Swap Queue
          </h4>
          {swaps.length === 0 ? (
            <p className="text-xs text-slate-400">No shift swap requests.</p>
          ) : (
            <div className="space-y-2">
              {swaps.map((sw) => (
                <div key={sw.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs space-y-1.5">
                  <div className="font-semibold text-white">
                    {sw.requesterName} ⇄ {sw.targetEmployeeName}
                  </div>
                  <div className="font-mono text-[10px] text-cyan-300">
                    {sw.date} · {sw.fromShiftCode} → {sw.toShiftCode} · {sw.status}
                  </div>
                  <p className="text-[11px] text-slate-400">{sw.reason}</p>
                  {canManage && sw.status === 'Pending' && (
                    <div className="flex gap-2 pt-1">
                      <button type="button" onClick={() => void handleSwapDecision(sw.id, 'Approved')} className="rounded bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white">Approve</button>
                      <button type="button" onClick={() => void handleSwapDecision(sw.id, 'Rejected')} className="rounded border border-rose-500/40 px-2.5 py-1 text-[10px] font-bold text-rose-300">Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="noc-card rounded-xl p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-400" /> Overtime / Holiday Roster
          </h4>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {overtime.map((ot) => (
              <div key={ot.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold text-white">{ot.employeeName}</span>
                  <span className="font-mono text-amber-300">{ot.hours}h · ৳{ot.estimatedPayBdt}</span>
                </div>
                <div className="text-[10px] text-slate-400">{ot.kind} · {ot.date} · {ot.status}</div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => void handleLogOvertime(e)} className="space-y-2 border-t border-slate-800 pt-2">
            <select value={otEmpId} onChange={(e) => setOtEmpId(e.target.value)} className="w-full rounded border border-slate-700 bg-[#070c17] px-2 py-1.5 text-xs text-white">
              {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0.5} step={0.5} value={otHours} onChange={(e) => setOtHours(e.target.value)} className="rounded border border-slate-700 bg-[#070c17] px-2 py-1.5 font-mono text-xs text-white" />
              <select value={otKind} onChange={(e) => setOtKind(e.target.value as typeof otKind)} className="rounded border border-slate-700 bg-[#070c17] px-2 py-1.5 text-xs text-white">
                <option>Holiday Duty</option>
                <option>Emergency Fiber Cut</option>
                <option>Regular OT</option>
              </select>
            </div>
            <input type="text" value={otReason} onChange={(e) => setOtReason(e.target.value)} placeholder="Reason / ticket" className="w-full rounded border border-slate-700 bg-[#070c17] px-2 py-1.5 text-xs text-white" />
            <button type="submit" disabled={busy} className="w-full rounded-lg bg-amber-500/20 border border-amber-400/40 py-1.5 text-xs font-bold text-amber-200">
              Log Overtime / Holiday Duty
            </button>
          </form>
        </div>

        <div className="noc-card rounded-xl p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-emerald-400" /> Live Team Leave Calendar
          </h4>
          {leaves.length === 0 ? (
            <p className="text-xs text-slate-400">No active team leaves.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {leaves.map((lv) => (
                <div key={lv.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{lv.employeeName}</span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${lv.status === 'Approved' ? 'text-emerald-300' : lv.status === 'Pending' ? 'text-amber-300' : 'text-rose-300'}`}>
                      {lv.status === 'Approved' && <CheckCircle2 className="h-3 w-3" />}
                      {lv.status}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-cyan-300">{lv.leaveType} · {lv.fromDate} → {lv.toDate} ({lv.days}d)</div>
                  <div className="text-[10px] text-slate-400 truncate">{lv.reason}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
