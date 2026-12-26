import React, { useCallback, useEffect, useState } from 'react';
import { Camera, RefreshCw, Users, Wallet } from 'lucide-react';
import { smartAttendanceApi, type PopAttendancePayload } from '../api/client';

interface PopAttendanceSalaryTabProps {
  popId: string;
  token: string;
  onNotify?: (msg: string) => void;
}

function fmtBdt(v: number): string {
  return `৳${Math.round(v || 0).toLocaleString('en-BD')}`;
}

export const PopAttendanceSalaryTab: React.FC<PopAttendanceSalaryTabProps> = ({
  popId,
  token,
  onNotify,
}) => {
  const now = new Date();
  const [month, setMonth] = useState<string>(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [data, setData] = useState<PopAttendancePayload | null>(null);
  const [loading, setLoading] = useState(false);

  const loadPopAttendance = useCallback(async () => {
    if (!popId || !token) return;
    setLoading(true);
    try {
      const res = await smartAttendanceApi.getPopAttendance(token, popId, month);
      setData(res);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load POP attendance.');
    } finally {
      setLoading(false);
    }
  }, [popId, token, month, onNotify]);

  useEffect(() => {
    void loadPopAttendance();
  }, [loadPopAttendance]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0c1424] px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="text-xs font-bold text-white">POP Attendance &amp; Estimated Salary</div>
            <div className="text-[10px] text-slate-400">
              {data?.fallbackApplied
                ? 'Showing regional team snapshot (no direct POP staff mapped yet)'
                : `Selfie logs & auto-salary estimate for ${data?.popName || popId}`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1 font-mono text-xs text-cyan-200 outline-none"
          />
          <button
            type="button"
            onClick={() => void loadPopAttendance()}
            className="rounded-lg border border-slate-700 bg-[#070d18] p-1.5 text-slate-300 hover:border-cyan-400/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Mapped Staff</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
            {data?.staffCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <div className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-emerald-300">
            <Wallet className="h-3 w-3" />
            Est. POP Payroll
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-200">
            {fmtBdt(data?.totalEstimatedSalaryBdt || 0)}
          </div>
        </div>
      </div>

      {/* Staff Summary Cards */}
      <div className="space-y-2.5">
        {(data?.staffSummaries || []).map((item) => (
          <div
            key={item.employeeId}
            className="rounded-xl border border-slate-800 bg-[#0c1424] p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">{item.fullName}</div>
                <div className="font-mono text-[10px] text-slate-400">
                  {item.employeeCode} · {item.designation}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs font-bold text-emerald-300">
                  {fmtBdt(item.autoSalary.estimatedNetSalaryBdt)}
                </div>
                <div className="text-[10px] text-slate-400">
                  Base {fmtBdt(item.autoSalary.baseSalaryBdt)} · Ded{' '}
                  <span className="text-rose-300">
                    -{fmtBdt(item.autoSalary.attendanceDeductionBdt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center font-mono text-[11px] tabular-nums">
              <div className="rounded-lg border border-slate-800 bg-[#070d18] py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Salaryable</div>
                <div className="font-bold text-emerald-300">
                  {item.summary.totalSalaryableDays}/{item.summary.totalDaysInMonth}d
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070d18] py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Present</div>
                <div className="font-bold text-cyan-300">{item.summary.totalPresence}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070d18] py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Late</div>
                <div className="font-bold text-amber-300">
                  {item.summary.totalLate} ({item.summary.lateDeductionDays}d)
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070d18] py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Absent</div>
                <div className="font-bold text-rose-300">{item.summary.totalAbsent}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Selfie Punch Feed */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Camera className="h-3.5 w-3.5 text-cyan-400" />
          <span>Recent Selfie Punches</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {(data?.punchFeed || []).slice(0, 6).map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-[#070d18] p-2"
            >
              <img
                src={p.photoDataUrl}
                alt={p.employeeName}
                className="h-10 w-12 shrink-0 rounded-md border border-slate-700 object-cover"
              />
              <div className="min-w-0 flex-1 text-[11px]">
                <div className="truncate font-semibold text-white">{p.employeeName}</div>
                <div className="font-mono text-[10px] text-cyan-300 tabular-nums">
                  {p.date} · {p.punchTimeDisplay}
                </div>
                <div className="font-mono text-[9px] text-slate-500 truncate">
                  IP {p.fromIp} · {p.processStatus}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
