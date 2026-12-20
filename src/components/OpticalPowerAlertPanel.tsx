import React, { useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Filter,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { OpticalSfpTelemetry } from '../types';
import {
  type OpticalAlertEvaluation,
  type OpticalAlertThresholds,
} from '../utils/opticalThresholdAlerts';

interface OpticalThresholdSettingsBarProps {
  scope: 'router' | 'olt';
  criticalCount: number;
  warningCount: number;
  nominalCount: number;
  thresholds: OpticalAlertThresholds;
  onUpdateThresholds: (patch: Partial<OpticalAlertThresholds>) => void;
  onResetThresholds: () => void;
  showOnlyAlerts?: boolean;
  onToggleOnlyAlerts?: () => void;
  liveEnabled?: boolean;
  onToggleLive?: () => void;
  polling?: boolean;
  onPollNow?: () => void;
  lastSampleAt?: string | null;
}

export const OpticalThresholdSettingsBar: React.FC<OpticalThresholdSettingsBarProps> = ({
  scope,
  criticalCount,
  warningCount,
  nominalCount,
  thresholds,
  onUpdateThresholds,
  onResetThresholds,
  showOnlyAlerts,
  onToggleOnlyAlerts,
  liveEnabled,
  onToggleLive,
  polling,
  onPollNow,
  lastSampleAt,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const totalAlerts = criticalCount + warningCount;

  const containerTone =
    criticalCount > 0
      ? 'border-rose-500/40 bg-rose-950/20'
      : warningCount > 0
        ? 'border-amber-500/35 bg-amber-950/15'
        : 'border-slate-800 bg-slate-950/60';

  const statusTextTone =
    criticalCount > 0
      ? 'text-rose-300'
      : warningCount > 0
        ? 'text-amber-300'
        : 'text-emerald-300';

  const formattedClock = lastSampleAt
    ? new Date(lastSampleAt).toISOString().slice(11, 19) + 'Z'
    : null;

  return (
    <div className={`rounded-lg border px-3.5 py-2.5 transition-colors duration-200 ${containerTone}`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        {/* Left: Real-time optical degradation summary */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className={`inline-flex items-center gap-1.5 font-semibold ${statusTextTone}`}>
            {criticalCount > 0 ? (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            ) : warningCount > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {totalAlerts > 0
                ? `${totalAlerts} Optical Laser Alert${totalAlerts === 1 ? '' : 's'} Active`
                : 'All Optical Lasers Nominal'}
            </span>
          </span>

          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>

          <span className="font-mono text-[11px] tabular-nums text-slate-300">
            <span className={criticalCount > 0 ? 'font-semibold text-rose-400' : 'text-slate-400'}>
              {criticalCount} Critical
            </span>
            <span className="mx-1.5 text-slate-600">/</span>
            <span className={warningCount > 0 ? 'font-semibold text-amber-400' : 'text-slate-400'}>
              {warningCount} Warning
            </span>
            <span className="mx-1.5 text-slate-600">/</span>
            <span className="text-emerald-400">{nominalCount} Nominal</span>
          </span>

          <span className="hidden text-slate-600 md:inline" aria-hidden="true">
            ·
          </span>

          <span className="hidden font-mono text-[11px] tabular-nums text-slate-400 md:inline">
            {scope === 'router'
              ? `Warn ${thresholds.routerRxWarnDbm.toFixed(1)} dBm · Crit ${thresholds.routerRxCriticalDbm.toFixed(1)} dBm · Drift ${thresholds.maxDriftDb.toFixed(1)} dB`
              : `OLT Tx Warn +${thresholds.oltTxWarnDbm.toFixed(1)} dBm · ONU Warn ${thresholds.onuRxWarnDbm.toFixed(1)} / Crit ${thresholds.onuRxCriticalDbm.toFixed(1)} dBm`}
          </span>
        </div>

        {/* Right: Interactive filter, live poll, and threshold controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleOnlyAlerts && (
            <button
              type="button"
              onClick={onToggleOnlyAlerts}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                showOnlyAlerts
                  ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>{showOnlyAlerts ? 'Degraded Only' : `Alerts (${totalAlerts})`}</span>
            </button>
          )}

          {onToggleLive && (
            <button
              type="button"
              onClick={onToggleLive}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                liveEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {liveEnabled ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{liveEnabled ? 'Live DDM' : 'Paused'}</span>
            </button>
          )}

          {onPollNow && (
            <button
              type="button"
              disabled={polling}
              onClick={onPollNow}
              title={formattedClock ? `Last optical poll ${formattedClock}` : 'Poll optical telemetry now'}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${polling ? 'animate-spin' : ''}`} />
              <span>Poll</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              drawerOpen
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/40 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Thresholds</span>
          </button>
        </div>
      </div>

      {/* Collapsible Real-Time Optical Threshold Calibration Controls */}
      {drawerOpen && (
        <div className="mt-3 border-t border-slate-800/80 pt-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-slate-300">
              Real-Time Optical Power Alert Thresholds (Synced across MikroTik &amp; OLT views)
            </span>
            <button
              type="button"
              onClick={onResetThresholds}
              className="inline-flex items-center gap-1 text-slate-400 transition-colors hover:text-cyan-300"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {scope === 'router' ? (
              <>
                <label className="block text-[11px] text-slate-400">
                  <span>SFP Rx Warning (dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-28}
                    max={-8}
                    value={thresholds.routerRxWarnDbm}
                    onChange={(e) =>
                      onUpdateThresholds({ routerRxWarnDbm: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-amber-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>SFP Rx Critical (dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-32}
                    max={-12}
                    value={thresholds.routerRxCriticalDbm}
                    onChange={(e) =>
                      onUpdateThresholds({ routerRxCriticalDbm: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-rose-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>Max Baseline Drift (dB)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-12}
                    max={-0.5}
                    value={thresholds.maxDriftDb}
                    onChange={(e) => onUpdateThresholds({ maxDriftDb: Number(e.target.value) })}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>Max Laser Temp (°C)</span>
                  <input
                    type="number"
                    step={1}
                    min={45}
                    max={85}
                    value={thresholds.maxTempC}
                    onChange={(e) => onUpdateThresholds({ maxTempC: Number(e.target.value) })}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block text-[11px] text-slate-400">
                  <span>OLT PON Tx Warn (+dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={7.0}
                    value={thresholds.oltTxWarnDbm}
                    onChange={(e) => onUpdateThresholds({ oltTxWarnDbm: Number(e.target.value) })}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-amber-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>OLT PON Tx Crit (+dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={6.0}
                    value={thresholds.oltTxCriticalDbm}
                    onChange={(e) =>
                      onUpdateThresholds({ oltTxCriticalDbm: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-rose-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>ONU Rx Warn (dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-29}
                    max={-18}
                    value={thresholds.onuRxWarnDbm}
                    onChange={(e) => onUpdateThresholds({ onuRxWarnDbm: Number(e.target.value) })}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-amber-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  <span>ONU Rx Critical (dBm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-33}
                    max={-22}
                    value={thresholds.onuRxCriticalDbm}
                    onChange={(e) =>
                      onUpdateThresholds({ onuRxCriticalDbm: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-1.5 font-mono text-xs text-rose-300 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface OpticalPowerCardAlertProps {
  mode: 'router' | 'olt';
  optical: OpticalSfpTelemetry;
  evaluation: OpticalAlertEvaluation;
  acknowledgedAt?: string;
  onToggleAcknowledge: () => void;
  onInspectDegradedOnus?: () => void;
}

export const OpticalPowerCardAlert: React.FC<OpticalPowerCardAlertProps> = ({
  mode,
  optical,
  evaluation,
  acknowledgedAt,
  onToggleAcknowledge,
  onInspectDegradedOnus,
}) => {
  const isAlert = evaluation.severity !== 'nominal';
  const isCritical = evaluation.severity === 'critical';

  const surfaceCls = !isAlert
    ? 'border-slate-800/80 bg-[#080d18]'
    : acknowledgedAt
      ? 'border-slate-700 bg-slate-900/70'
      : isCritical
        ? 'border-rose-500/50 bg-rose-950/25'
        : 'border-amber-500/45 bg-amber-950/20';

  const labelTone = !isAlert
    ? 'text-emerald-400'
    : acknowledgedAt
      ? 'text-slate-300'
      : isCritical
        ? 'text-rose-300'
        : 'text-amber-300';

  const barTone =
    evaluation.severity === 'critical'
      ? acknowledgedAt
        ? 'bg-rose-500'
        : 'bg-rose-500 motion-safe:animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)]'
      : evaluation.severity === 'warning'
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  const driftSign = optical.driftDb > 0 ? '+' : '';
  const txSign = optical.txPowerDbm >= 0 ? '+' : '';

  return (
    <div
      className={`rounded-lg border p-3 transition-colors duration-200 ${surfaceCls} ${
        isCritical && !acknowledgedAt ? 'shadow-[0_0_18px_-6px_rgba(244,63,94,0.55)]' : ''
      }`}
    >
      {/* Header: Explicit Semantic State Label + Interface Metadata + Acknowledge Control */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          {isCritical && !acknowledgedAt && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
            </span>
          )}
          {isCritical ? (
            <ShieldAlert
              className={`h-3.5 w-3.5 shrink-0 ${labelTone} ${!acknowledgedAt ? 'motion-safe:animate-pulse' : ''}`}
            />
          ) : isAlert ? (
            <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${labelTone}`} />
          ) : (
            <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${labelTone}`} />
          )}
          <span className={`truncate font-semibold ${labelTone}`}>
            {acknowledgedAt && isAlert ? `${evaluation.headline} (Ack)` : evaluation.headline}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            {optical.interfaceName} · {optical.wavelengthNm}nm
          </span>
          {isAlert && (
            <button
              type="button"
              onClick={onToggleAcknowledge}
              className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-300 underline decoration-slate-600 underline-offset-2 transition-colors hover:text-white"
              title={acknowledgedAt ? 'Re-arm alert highlight' : 'Acknowledge laser degradation alert'}
            >
              <BellOff className="h-2.5 w-2.5" />
              <span>{acknowledgedAt ? 'Re-arm' : 'Ack'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Tabular Optical Power Readout */}
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          {mode === 'router' ? (
            <>
              <span className="text-slate-400">
                Rx{' '}
                <strong
                  className={
                    isCritical
                      ? 'text-rose-300'
                      : isAlert
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }
                >
                  {optical.rxPowerDbm.toFixed(1)} dBm
                </strong>
              </span>
              <span className="text-slate-400">
                Tx <strong className="text-slate-200">{txSign}{optical.txPowerDbm.toFixed(1)} dBm</strong>
              </span>
            </>
          ) : (
            <>
              <span className="text-slate-400">
                PON Tx{' '}
                <strong
                  className={
                    isCritical
                      ? 'text-rose-300'
                      : isAlert
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }
                >
                  {txSign}{optical.txPowerDbm.toFixed(1)} dBm
                </strong>
              </span>
              {evaluation.worstOnuRxDbm !== null && evaluation.worstOnuRxDbm !== undefined && (
                <span className="text-slate-400">
                  Worst ONU{' '}
                  <strong
                    className={
                      (evaluation.criticalOnuCount ?? 0) > 0
                        ? 'text-rose-300'
                        : (evaluation.warningOnuCount ?? 0) > 0
                          ? 'text-amber-300'
                          : 'text-slate-200'
                    }
                  >
                    {evaluation.worstOnuRxDbm.toFixed(1)} dBm
                  </strong>
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span
            className={
              optical.driftDb <= -3
                ? 'font-semibold text-amber-300'
                : 'text-slate-400'
            }
          >
            Δ {driftSign}{optical.driftDb.toFixed(1)} dB
          </span>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className={optical.temperatureC >= 68 ? 'font-semibold text-rose-300' : ''}>
            {optical.temperatureC.toFixed(0)}°C
          </span>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          <span>{optical.laserBiasMa.toFixed(0)} mA</span>
        </div>
      </div>

      {/* Threshold Gauge Bar with Critical & Warning Tick Marks (Compositor-Only Transform) */}
      <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${barTone}`}
          style={{ transform: `scaleX(${evaluation.gaugeRatio})` }}
        />
        {/* Critical threshold marker */}
        <span
          aria-hidden="true"
          title="Critical threshold"
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-rose-400/90"
          style={{ left: `${Math.round(evaluation.critTickRatio * 100)}%` }}
        />
        {/* Warning threshold marker */}
        <span
          aria-hidden="true"
          title="Warning threshold"
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-300/90"
          style={{ left: `${Math.round(evaluation.warnTickRatio * 100)}%` }}
        />
      </div>

      {/* Actionable Degradation Reason Line + Quick Filter Link for OLT */}
      {evaluation.reasons.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <p className={`min-w-0 flex-1 leading-snug ${isCritical && !acknowledgedAt ? 'text-rose-200' : 'text-amber-200/90'}`}>
            {evaluation.reasons[0]}
            {evaluation.reasons.length > 1 ? ` · +${evaluation.reasons.length - 1} more` : ''}
          </p>
          {mode === 'olt' && onInspectDegradedOnus && ((evaluation.criticalOnuCount ?? 0) > 0 || (evaluation.warningOnuCount ?? 0) > 0) && (
            <button
              type="button"
              onClick={onInspectDegradedOnus}
              className="shrink-0 font-mono text-[10px] font-semibold text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
            >
              Inspect ONUs &rarr;
            </button>
          )}
        </div>
      )}
    </div>
  );
};
