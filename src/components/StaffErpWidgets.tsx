import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { ErpApprovalRequest, ErpApprovalStepRecord } from '../types';

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount || 0).toLocaleString('en-BD')}`;
}

export const LiveAnalogDigitalClock: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = now.getSeconds();
  const minutes = now.getMinutes();
  const hours = now.getHours() % 12;

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = hours * 30 + minutes * 0.5;

  const digitalTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const dateLine = now.toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-[#0d1424] px-4 py-3">
      {/* Precision SVG Analog Clock */}
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_4px_14px_rgba(6,182,212,0.18)]">
          <circle cx="50" cy="50" r="46" fill="#070c17" stroke="#334155" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#1e293b" strokeWidth="1" />
          {Array.from({ length: 12 }).map((_, idx) => {
            const angle = (idx * 30 * Math.PI) / 180;
            const isMajor = idx % 3 === 0;
            const r1 = isMajor ? 34 : 37;
            const r2 = 41;
            const x1 = 50 + r1 * Math.sin(angle);
            const y1 = 50 - r1 * Math.cos(angle);
            const x2 = 50 + r2 * Math.sin(angle);
            const y2 = 50 - r2 * Math.cos(angle);
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isMajor ? '#f59e0b' : '#475569'}
                strokeWidth={isMajor ? 2.2 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
          {/* Hour hand */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="25"
            stroke="#f8fafc"
            strokeWidth="3.2"
            strokeLinecap="round"
            transform={`rotate(${hourAngle} 50 50)`}
          />
          {/* Minute hand */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="17"
            stroke="#38bdf8"
            strokeWidth="2.2"
            strokeLinecap="round"
            transform={`rotate(${minuteAngle} 50 50)`}
          />
          {/* Second hand */}
          <line
            x1="50"
            y1="56"
            x2="50"
            y2="14"
            stroke="#f59e0b"
            strokeWidth="1.2"
            strokeLinecap="round"
            transform={`rotate(${secondAngle} 50 50)`}
          />
          <circle cx="50" cy="50" r="3" fill="#f59e0b" />
        </svg>
      </div>

      {/* Crisp Monospace Digital Display */}
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
          <Clock className="h-3 w-3" />
          <span>NOC &amp; ERP Shift Clock</span>
        </div>
        <div className="font-mono text-xl font-bold tracking-tight text-white tabular-nums">
          {digitalTime}
        </div>
        <div className="font-mono text-[11px] text-slate-400 tabular-nums">{dateLine}</div>
      </div>
    </div>
  );
};

interface InteractiveMonthlyCalendarProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  markedDates?: string[];
}

export const InteractiveMonthlyCalendar: React.FC<InteractiveMonthlyCalendarProps> = ({
  selectedDate,
  onSelectDate,
  markedDates = [],
}) => {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const initialMonth = useMemo(() => {
    const parsed = new Date(`${selectedDate || todayIso}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [selectedDate, todayIso]);

  const [viewYear, setViewYear] = useState(initialMonth.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialMonth.getMonth());

  const markedSet = useMemo(() => new Set(markedDates), [markedDates]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({ day: d, iso: `${viewYear}-${mm}-${dd}` });
  }

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1424] px-3.5 py-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
          <CalendarIcon className="h-3.5 w-3.5 text-cyan-400" />
          <span>{monthLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="rounded border border-slate-800 bg-[#070c17] p-1 text-slate-400 hover:border-slate-700 hover:text-white"
          >
            <ChevronLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              onSelectDate(todayIso);
            }}
            className="rounded border border-slate-800 bg-[#070c17] px-1.5 py-0.5 font-mono text-[10px] text-amber-300 hover:border-amber-400/50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="rounded border border-slate-800 bg-[#070c17] p-1 text-slate-400 hover:border-slate-700 hover:text-white"
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center font-mono text-[9px] text-slate-500">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d} className="py-0.5">
            {d}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.iso) {
            return <div key={`empty-${idx}`} className="h-5" />;
          }
          const isToday = cell.iso === todayIso;
          const isSelected = cell.iso === selectedDate;
          const hasMark = markedSet.has(cell.iso);
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDate(cell.iso!)}
              className={`relative flex h-5 items-center justify-center rounded text-[10px] tabular-nums transition ${
                isSelected
                  ? 'bg-amber-400 font-bold text-slate-950'
                  : isToday
                    ? 'border border-cyan-400/70 bg-cyan-500/15 font-bold text-cyan-200'
                    : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {cell.day}
              {hasMark && !isSelected && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-emerald-400" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SequentialApprovalStepperProps {
  request: ErpApprovalRequest;
  showAuditTrail?: boolean;
}

function stepBadgeClasses(step: ErpApprovalStepRecord): string {
  switch (step.status) {
    case 'Approved':
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    case 'Pending':
      return 'border-amber-400/50 bg-amber-400/15 text-amber-200';
    case 'Returned':
      return 'border-rose-500/50 bg-rose-500/15 text-rose-300';
    case 'Overridden':
      return 'border-purple-500/50 bg-purple-500/15 text-purple-200';
    case 'Locked':
    default:
      return 'border-slate-700 bg-slate-900/70 text-slate-500';
  }
}

export const SequentialApprovalStepper: React.FC<SequentialApprovalStepperProps> = ({
  request,
  showAuditTrail = false,
}) => {
  const [expanded, setExpanded] = useState(showAuditTrail);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {request.steps.map((step, idx) => (
          <React.Fragment key={`${request.id}-step-${step.stepOrder}`}>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={
                step.approverName
                  ? `${step.label}: ${step.status} by ${step.approverName}${step.remarks ? ` — ${step.remarks}` : ''}`
                  : `${step.label}: ${step.status}`
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition hover:brightness-110 ${stepBadgeClasses(step)}`}
            >
              {step.status === 'Approved' && <Check className="h-3 w-3 shrink-0" />}
              {step.status === 'Pending' && <Clock className="h-3 w-3 shrink-0" />}
              {step.status === 'Locked' && <Lock className="h-3 w-3 shrink-0" />}
              {step.status === 'Returned' && <RotateCcw className="h-3 w-3 shrink-0" />}
              {step.status === 'Overridden' && <ShieldAlert className="h-3 w-3 shrink-0" />}
              <span>{step.label}</span>
            </button>
            {idx < request.steps.length - 1 && (
              <span className="font-mono text-[11px] text-slate-600">&rarr;</span>
            )}
          </React.Fragment>
        ))}

        {request.submitterTier && request.submitterTier !== 'employee' && (
          <span className="inline-flex items-center rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
            {request.submitterTier === 'system'
              ? 'System Bill'
              : request.submitterTier === 'admin'
                ? 'Admin Bill'
                : request.submitterTier === 'accounts'
                  ? 'Account Bill'
                  : 'Head Bill'}
          </span>
        )}

        {request.dgmOverrideUsed && (
          <span className="inline-flex items-center gap-1 rounded-md border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-purple-200">
            <AlertTriangle className="h-3 w-3" />
            <span>Head Override</span>
          </span>
        )}
      </div>

      {expanded && (
        <div className="grid gap-1.5 rounded-lg border border-slate-800 bg-[#070c17] p-2.5 text-[11px]">
          {request.steps.map((step) => (
            <div
              key={`${request.id}-audit-${step.stepOrder}`}
              className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/70 pb-1.5 last:border-b-0 last:pb-0"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-200">
                    Step {step.stepOrder}: {step.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    [{step.status}]
                  </span>
                </div>
                {step.remarks && <p className="text-slate-400">{step.remarks}</p>}
                {step.adjustedAmountBdt !== undefined && (
                  <p className="font-mono text-[10px] text-emerald-300">
                    Accounts Adjusted Amount: {formatBdt(step.adjustedAmountBdt)}
                  </p>
                )}
              </div>
              <div className="text-right font-mono text-[10px] text-slate-500 tabular-nums">
                {step.approverName ? (
                  <>
                    <div className="text-slate-300">{step.approverName}</div>
                    <div>{step.decidedAt ? step.decidedAt.slice(0, 16).replace('T', ' ') : ''}</div>
                  </>
                ) : (
                  <span>Awaiting tier</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
