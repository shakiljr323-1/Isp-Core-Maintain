import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Radio } from 'lucide-react';
import { OpticalHealth } from '../types';

interface OpticalMeterProps {
  rxDbm: number;
  txDbm: number;
  oltTxDbm: number;
  fiberDistanceKm: number;
  health: OpticalHealth;
  compact?: boolean;
}

export const OpticalMeter: React.FC<OpticalMeterProps> = ({
  rxDbm,
  txDbm,
  oltTxDbm,
  fiberDistanceKm,
  health,
  compact = false,
}) => {
  const clamped = Math.max(-32, Math.min(-10, rxDbm));
  const pct = Math.round(((clamped - -32) / (-10 - -32)) * 100);

  const isCritical = health === 'LOS / Critical' || rxDbm <= -27;
  const isWarning = !isCritical && (health === 'Weak Signal' || rxDbm <= -24);
  const resolvedLabel = isCritical ? 'LOS / Critical' : isWarning ? 'Weak Signal' : health;

  const colorClass = isCritical
    ? 'text-rose-400'
    : isWarning
      ? 'text-amber-400'
      : 'text-emerald-400';

  const badgeSurfaceClass = isCritical
    ? 'border-rose-500/55 bg-rose-500/15 text-rose-200 shadow-[0_0_16px_-2px_rgba(244,63,94,0.55)] motion-safe:animate-pulse'
    : isWarning
      ? 'border-amber-500/45 bg-amber-500/10 text-amber-200 shadow-[0_0_12px_-3px_rgba(245,158,11,0.4)]'
      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';

  const dotPingClass = isCritical
    ? 'bg-rose-400 motion-safe:animate-ping'
    : isWarning
      ? 'bg-amber-400 motion-safe:animate-ping'
      : 'bg-emerald-400/0';

  const dotCoreClass = isCritical
    ? 'bg-rose-400'
    : isWarning
      ? 'bg-amber-400'
      : 'bg-emerald-400';

  const barClass = isCritical
    ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.65)] motion-safe:animate-pulse'
    : isWarning
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const cardAlertClass = isCritical
    ? 'ring-1 ring-rose-500/45 shadow-[0_0_24px_-8px_rgba(244,63,94,0.5)]'
    : isWarning
      ? 'ring-1 ring-amber-500/25'
      : '';

  const StatusIcon = isCritical
    ? Radio
    : isWarning
      ? AlertTriangle
      : CheckCircle2;

  if (compact) {
    return (
      <div className="flex flex-col gap-1">
        <div
          className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors ${badgeSurfaceClass}`}
        >
          {(isCritical || isWarning) && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${dotPingClass}`}
              />
              <span className={`relative inline-flex h-2 w-2 rounded-full ${dotCoreClass}`} />
            </span>
          )}
          <StatusIcon
            className={`h-3 w-3 shrink-0 ${colorClass} ${isCritical ? 'motion-safe:animate-pulse' : ''}`}
          />
          <span className="font-semibold">{rxDbm.toFixed(2)} dBm</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
            <div className={`h-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            {Math.round(fiberDistanceKm * 1000).toLocaleString()}m
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`noc-card rounded-xl p-4 transition-all duration-300 ${cardAlertClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className={`h-4 w-4 ${isCritical ? 'text-rose-400 motion-safe:animate-pulse' : 'text-cyan-400'}`} />
          <span className="text-sm font-bold text-slate-100">ONU Optical Laser Telemetry</span>
        </div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${badgeSurfaceClass}`}
        >
          <span className="relative flex h-2 w-2 shrink-0">
            {(isCritical || isWarning) && (
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${dotPingClass}`}
              />
            )}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${dotCoreClass}`} />
          </span>
          <StatusIcon className="h-3.5 w-3.5" />
          <span>{resolvedLabel}</span>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">ONU Rx Optical Power</span>
          <span
            className={`font-mono text-lg font-bold tabular-nums ${colorClass} ${
              isCritical ? 'motion-safe:animate-pulse drop-shadow-[0_0_8px_rgba(244,63,94,0.65)]' : ''
            }`}
          >
            {rxDbm.toFixed(2)} dBm
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
          <span className={isCritical ? 'font-semibold text-rose-400' : ''}>-32 dBm (LOS)</span>
          <span className={isWarning ? 'font-semibold text-amber-400' : ''}>-24 dBm (Warn)</span>
          <span>-14 dBm (Ideal)</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-800 pt-3">
        <div>
          <div className="text-xs text-slate-400">ONU Tx Laser</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            +{txDbm.toFixed(2)} dBm
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">OLT Pon Tx</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            +{oltTxDbm.toFixed(2)} dBm
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Fiber Distance</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
            {fiberDistanceKm.toFixed(2)} km
          </div>
        </div>
      </div>
    </div>
  );
};
