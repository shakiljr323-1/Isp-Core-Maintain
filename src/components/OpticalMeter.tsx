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

  const colorClass =
    health === 'Optimal'
      ? 'text-emerald-400'
      : health === 'Weak Signal'
        ? 'text-amber-400'
        : 'text-rose-400';

  const barClass =
    health === 'Optimal'
      ? 'bg-emerald-500'
      : health === 'Weak Signal'
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const StatusIcon =
    health === 'Optimal'
      ? CheckCircle2
      : health === 'Weak Signal'
        ? AlertTriangle
        : Radio;

  if (compact) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
          <StatusIcon className={`h-3.5 w-3.5 shrink-0 ${colorClass}`} />
          <span className={`font-semibold ${colorClass}`}>{rxDbm.toFixed(2)} dBm</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">{Math.round(fiberDistanceKm * 1000).toLocaleString()}m</span>
        </div>
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="noc-card rounded-xl p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <span className="text-sm font-bold text-slate-100">ONU Optical Laser Telemetry</span>
        </div>
        <div className={`flex items-center gap-1.5 text-xs font-semibold ${colorClass}`}>
          <StatusIcon className="h-3.5 w-3.5" />
          <span>{health}</span>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">ONU Rx Optical Power</span>
          <span className={`font-mono text-lg font-bold tabular-nums ${colorClass}`}>
            {rxDbm.toFixed(2)} dBm
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
          <span>-32 dBm (LOS)</span>
          <span>-24 dBm (Warn)</span>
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
