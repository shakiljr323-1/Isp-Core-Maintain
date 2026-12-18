import { useCallback, useEffect, useState } from 'react';
import type { MikrotikRouter, OltDevice, OpticalSfpTelemetry, Subscriber } from '../types';

export interface OpticalAlertThresholds {
  /** MikroTik SFP+ uplink Rx power warning threshold (dBm, e.g. -20.0) */
  routerRxWarnDbm: number;
  /** MikroTik SFP+ uplink Rx power critical threshold (dBm, e.g. -24.0) */
  routerRxCriticalDbm: number;
  /** MikroTik SFP+ Tx power low warning threshold (dBm, e.g. -6.5) */
  routerTxWarnDbm: number;
  /** OLT PON SFP Tx power warning threshold (dBm, e.g. +2.5) */
  oltTxWarnDbm: number;
  /** OLT PON SFP Tx power critical threshold (dBm, e.g. +1.5) */
  oltTxCriticalDbm: number;
  /** OLT downstream ONU Rx warning threshold (dBm, e.g. -25.0) */
  onuRxWarnDbm: number;
  /** OLT downstream ONU Rx critical / LOS threshold (dBm, e.g. -28.0) */
  onuRxCriticalDbm: number;
  /** Max allowable negative baseline drift before warning (dB, e.g. -3.0) */
  maxDriftDb: number;
  /** Max transceiver die temperature before thermal warning (°C, e.g. 68) */
  maxTempC: number;
}

export const DEFAULT_OPTICAL_THRESHOLDS: OpticalAlertThresholds = {
  routerRxWarnDbm: -20.0,
  routerRxCriticalDbm: -24.0,
  routerTxWarnDbm: -6.5,
  oltTxWarnDbm: 2.5,
  oltTxCriticalDbm: 1.5,
  onuRxWarnDbm: -25.0,
  onuRxCriticalDbm: -28.0,
  maxDriftDb: -3.0,
  maxTempC: 68,
};

export type OpticalAlertSeverity = 'nominal' | 'warning' | 'critical';

export interface OpticalAlertEvaluation {
  severity: OpticalAlertSeverity;
  headline: string;
  reasons: string[];
  /** Primary metric being monitored against threshold (dBm) */
  primaryDbm: number;
  /** Normalized 0..1 fill ratio for the optical power bar */
  gaugeRatio: number;
  /** Position 0..1 of the warning tick on the bar */
  warnTickRatio: number;
  /** Position 0..1 of the critical tick on the bar */
  critTickRatio: number;
  /** Margin above critical threshold in dB (negative means breached) */
  criticalMarginDb: number;
  /** Additional downstream stats for OLT cards */
  worstOnuRxDbm?: number | null;
  avgOnuRxDbm?: number | null;
  warningOnuCount?: number;
  criticalOnuCount?: number;
}

const STORAGE_KEY = 'fibercore_optical_thresholds_v1';
const ACK_STORAGE_KEY = 'fibercore_optical_alert_acks_v1';
const SYNC_EVENT = 'fibercore:optical-thresholds-changed';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function stableSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function loadOpticalThresholds(): OpticalAlertThresholds {
  if (typeof window === 'undefined') return DEFAULT_OPTICAL_THRESHOLDS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPTICAL_THRESHOLDS;
    const parsed = JSON.parse(raw) as Partial<OpticalAlertThresholds>;
    return {
      routerRxWarnDbm: Number.isFinite(parsed.routerRxWarnDbm)
        ? Number(parsed.routerRxWarnDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.routerRxWarnDbm,
      routerRxCriticalDbm: Number.isFinite(parsed.routerRxCriticalDbm)
        ? Number(parsed.routerRxCriticalDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.routerRxCriticalDbm,
      routerTxWarnDbm: Number.isFinite(parsed.routerTxWarnDbm)
        ? Number(parsed.routerTxWarnDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.routerTxWarnDbm,
      oltTxWarnDbm: Number.isFinite(parsed.oltTxWarnDbm)
        ? Number(parsed.oltTxWarnDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.oltTxWarnDbm,
      oltTxCriticalDbm: Number.isFinite(parsed.oltTxCriticalDbm)
        ? Number(parsed.oltTxCriticalDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.oltTxCriticalDbm,
      onuRxWarnDbm: Number.isFinite(parsed.onuRxWarnDbm)
        ? Number(parsed.onuRxWarnDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.onuRxWarnDbm,
      onuRxCriticalDbm: Number.isFinite(parsed.onuRxCriticalDbm)
        ? Number(parsed.onuRxCriticalDbm)
        : DEFAULT_OPTICAL_THRESHOLDS.onuRxCriticalDbm,
      maxDriftDb: Number.isFinite(parsed.maxDriftDb)
        ? Number(parsed.maxDriftDb)
        : DEFAULT_OPTICAL_THRESHOLDS.maxDriftDb,
      maxTempC: Number.isFinite(parsed.maxTempC)
        ? Number(parsed.maxTempC)
        : DEFAULT_OPTICAL_THRESHOLDS.maxTempC,
    };
  } catch {
    return DEFAULT_OPTICAL_THRESHOLDS;
  }
}

export function saveOpticalThresholds(next: OpticalAlertThresholds): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
  } catch {
    // ignore quota errors
  }
}

export function useOpticalAlertThresholds() {
  const [thresholds, setThresholds] = useState<OpticalAlertThresholds>(() =>
    loadOpticalThresholds()
  );
  const [ackedMap, setAckedMap] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(ACK_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const onSync = (ev: Event) => {
      const custom = ev as CustomEvent<OpticalAlertThresholds>;
      if (custom.detail) {
        setThresholds(custom.detail);
      } else {
        setThresholds(loadOpticalThresholds());
      }
    };
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, []);

  const updateThresholds = useCallback(
    (patch: Partial<OpticalAlertThresholds>) => {
      setThresholds((prev) => {
        const merged: OpticalAlertThresholds = {
          ...prev,
          ...patch,
        };
        // Keep warning thresholds logically above critical thresholds
        if (merged.routerRxCriticalDbm >= merged.routerRxWarnDbm) {
          merged.routerRxCriticalDbm = Number((merged.routerRxWarnDbm - 1).toFixed(1));
        }
        if (merged.oltTxCriticalDbm >= merged.oltTxWarnDbm) {
          merged.oltTxCriticalDbm = Number((merged.oltTxWarnDbm - 0.5).toFixed(1));
        }
        if (merged.onuRxCriticalDbm >= merged.onuRxWarnDbm) {
          merged.onuRxCriticalDbm = Number((merged.onuRxWarnDbm - 1).toFixed(1));
        }
        saveOpticalThresholds(merged);
        return merged;
      });
    },
    []
  );

  const resetThresholds = useCallback(() => {
    setThresholds(DEFAULT_OPTICAL_THRESHOLDS);
    saveOpticalThresholds(DEFAULT_OPTICAL_THRESHOLDS);
  }, []);

  const toggleAcknowledge = useCallback((deviceKey: string) => {
    setAckedMap((prev) => {
      const next = { ...prev };
      if (next[deviceKey]) {
        delete next[deviceKey];
      } else {
        next[deviceKey] = new Date().toISOString();
      }
      try {
        window.localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  return {
    thresholds,
    updateThresholds,
    resetThresholds,
    ackedMap,
    toggleAcknowledge,
  };
}

/**
 * Fallback SFP telemetry when a MikroTik router card renders before the first
 * `/api/mikrotik/throughput` poll completes (or when signed out in preview).
 */
export function buildFallbackRouterOptical(
  router: Pick<MikrotikRouter, 'id' | 'status' | 'routerRole'>,
  index: number,
  totalRouters: number
): OpticalSfpTelemetry {
  const seed = stableSeed(router.id);
  const baselineRx = Number((-12.4 - seed * 3.2).toFixed(2));
  const baselineTx = Number((-2.1 - seed * 0.9).toFixed(2));
  const isDegraded = router.status !== 'Connected';
  const isAging = !isDegraded && totalRouters > 1 && index === 1;
  const rxDrift = isDegraded ? -11.4 : isAging ? -6.9 : -0.45;
  const txDrift = isDegraded ? -4.6 : isAging ? -1.8 : -0.15;
  const rxPowerDbm = Number((baselineRx + rxDrift).toFixed(2));
  const txPowerDbm = Number((baselineTx + txDrift).toFixed(2));
  return {
    interfaceName:
      router.routerRole === 'Core BGP' ? 'sfp28-1-IIG-UPLINK' : 'sfp-sfpplus1-OLT',
    rxPowerDbm,
    txPowerDbm,
    baselineRxDbm: baselineRx,
    baselineTxDbm: baselineTx,
    driftDb: Number((rxPowerDbm - baselineRx).toFixed(2)),
    temperatureC: Number((isDegraded ? 70.4 : isAging ? 61.8 : 42.5 + seed * 8.0).toFixed(1)),
    laserBiasMa: Number((isDegraded ? 58.6 : isAging ? 44.2 : 21.0 + seed * 6.5).toFixed(1)),
    wavelengthNm: 1310,
  };
}

/**
 * Fallback OLT optical telemetry computed directly from the OLT device record
 * and its downstream subscribers before the live poll responds.
 */
export function buildFallbackOltOptical(
  olt: Pick<OltDevice, 'id' | 'ponType' | 'txPowerDbm' | 'status' | 'totalPonPorts'>,
  oltSubs: Subscriber[],
  index: number
): OpticalSfpTelemetry {
  const seed = stableSeed(olt.id);
  const onuRxValues = oltSubs
    .map((s) => s.onuRxDbm)
    .filter((v): v is number => Number.isFinite(v));
  const avgOnuRx =
    onuRxValues.length > 0
      ? Number((onuRxValues.reduce((a, b) => a + b, 0) / onuRxValues.length).toFixed(2))
      : null;
  const worstOnuRx = onuRxValues.length > 0 ? Number(Math.min(...onuRxValues).toFixed(2)) : null;
  const warningOnuCount = onuRxValues.filter((v) => v <= -25 && v > -28).length;
  const criticalOnuCount = onuRxValues.filter((v) => v <= -28).length;

  const baselineTx = Number((olt.txPowerDbm || 4.8).toFixed(2));
  const drift =
    olt.status !== 'Online'
      ? -3.4
      : criticalOnuCount > 0
        ? -1.85
        : warningOnuCount > 0
          ? -0.95
          : -0.15;
  const liveTx = Number((baselineTx + drift).toFixed(2));

  return {
    interfaceName: `${olt.ponType} 0/1/${(index % Math.max(1, olt.totalPonPorts || 8)) + 1}`,
    rxPowerDbm: worstOnuRx ?? Number((-19.2 + drift).toFixed(2)),
    txPowerDbm: liveTx,
    baselineRxDbm: -19.2,
    baselineTxDbm: baselineTx,
    driftDb: Number((liveTx - baselineTx).toFixed(2)),
    temperatureC: Number(
      (olt.status !== 'Online' ? 66.5 : criticalOnuCount > 0 ? 59.4 : 44.2 + seed * 8.5).toFixed(1)
    ),
    laserBiasMa: Number(
      (olt.status !== 'Online' ? 54.0 : criticalOnuCount > 0 ? 41.2 : 24.5 + seed * 7.5).toFixed(1)
    ),
    wavelengthNm: olt.ponType === 'GPON' ? 1490 : 1310,
    worstOnuRxDbm: worstOnuRx,
    avgOnuRxDbm: avgOnuRx,
    warningOnuCount,
    criticalOnuCount,
  };
}

/**
 * Evaluate MikroTik SFP/SFP+ DDM optical readings against real-time thresholds.
 * Scale for gauge: -32 dBm (0%) -> -6 dBm (100%).
 */
function mergeSeverity(
  current: OpticalAlertSeverity,
  next: OpticalAlertSeverity
): OpticalAlertSeverity {
  if (current === 'critical' || next === 'critical') return 'critical';
  if (current === 'warning' || next === 'warning') return 'warning';
  return 'nominal';
}

export function evaluateRouterOpticalAlert(
  optical: OpticalSfpTelemetry,
  thresholds: OpticalAlertThresholds
): OpticalAlertEvaluation {
  const reasons: string[] = [];
  let severity: OpticalAlertSeverity = 'nominal';

  if (optical.rxPowerDbm <= thresholds.routerRxCriticalDbm) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(
      `SFP Rx ${optical.rxPowerDbm.toFixed(1)} dBm breached critical floor (${thresholds.routerRxCriticalDbm.toFixed(1)} dBm)`
    );
  } else if (optical.rxPowerDbm <= thresholds.routerRxWarnDbm) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `SFP Rx ${optical.rxPowerDbm.toFixed(1)} dBm below warning threshold (${thresholds.routerRxWarnDbm.toFixed(1)} dBm)`
    );
  }

  if (optical.txPowerDbm <= thresholds.routerTxWarnDbm - 2.0) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(
      `SFP Tx laser ${optical.txPowerDbm.toFixed(1)} dBm critically weak (diode aging)`
    );
  } else if (optical.txPowerDbm <= thresholds.routerTxWarnDbm) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `SFP Tx ${optical.txPowerDbm.toFixed(1)} dBm below ${thresholds.routerTxWarnDbm.toFixed(1)} dBm`
    );
  }

  if (optical.driftDb <= thresholds.maxDriftDb - 2.5) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(`Rapid optical attenuation drift ${optical.driftDb.toFixed(1)} dB from baseline`);
  } else if (optical.driftDb <= thresholds.maxDriftDb) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `Laser drift ${optical.driftDb.toFixed(1)} dB exceeds ${thresholds.maxDriftDb.toFixed(1)} dB limit`
    );
  }

  if (optical.temperatureC >= thresholds.maxTempC + 4) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(`Transceiver thermal alarm ${optical.temperatureC.toFixed(1)}°C`);
  } else if (optical.temperatureC >= thresholds.maxTempC) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `SFP die temp ${optical.temperatureC.toFixed(1)}°C ≥ ${thresholds.maxTempC}°C`
    );
  }

  const minScale = -32;
  const maxScale = -6;
  const norm = (v: number) => clamp((v - minScale) / (maxScale - minScale), 0.04, 1);

  const headline =
    severity === 'critical'
      ? 'Critical SFP Laser Degradation'
      : severity === 'warning'
        ? 'Optical Degradation Warning'
        : 'SFP Optical Power Nominal';

  return {
    severity,
    headline,
    reasons,
    primaryDbm: optical.rxPowerDbm,
    gaugeRatio: norm(optical.rxPowerDbm),
    warnTickRatio: norm(thresholds.routerRxWarnDbm),
    critTickRatio: norm(thresholds.routerRxCriticalDbm),
    criticalMarginDb: Number((optical.rxPowerDbm - thresholds.routerRxCriticalDbm).toFixed(1)),
  };
}

/**
 * Evaluate OLT PON laser Tx output + downstream ONU Rx optical thresholds.
 * Scale for gauge: -32 dBm (0%) -> -10 dBm (100%) for downstream ONU Rx, or
 * 0 dBm -> +8 dBm when evaluating OLT Tx directly.
 */
export function evaluateOltOpticalAlert(
  olt: Pick<OltDevice, 'txPowerDbm' | 'status'>,
  oltSubs: Subscriber[],
  optical: OpticalSfpTelemetry,
  thresholds: OpticalAlertThresholds
): OpticalAlertEvaluation {
  const reasons: string[] = [];
  let severity: OpticalAlertSeverity = 'nominal';

  const onuRxList = oltSubs
    .map((s) => s.onuRxDbm)
    .filter((v): v is number => Number.isFinite(v));
  const warningOnuCount = onuRxList.filter(
    (v) => v <= thresholds.onuRxWarnDbm && v > thresholds.onuRxCriticalDbm
  ).length;
  const criticalOnuCount = onuRxList.filter((v) => v <= thresholds.onuRxCriticalDbm).length;
  const worstOnuRxDbm =
    onuRxList.length > 0
      ? Number(Math.min(...onuRxList).toFixed(2))
      : optical.worstOnuRxDbm ?? null;
  const avgOnuRxDbm =
    onuRxList.length > 0
      ? Number((onuRxList.reduce((a, b) => a + b, 0) / onuRxList.length).toFixed(2))
      : optical.avgOnuRxDbm ?? null;

  const txDbm = Number.isFinite(optical.txPowerDbm) ? optical.txPowerDbm : olt.txPowerDbm;

  if (txDbm <= thresholds.oltTxCriticalDbm) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(
      `OLT PON Tx +${txDbm.toFixed(1)} dBm dropped below critical +${thresholds.oltTxCriticalDbm.toFixed(1)} dBm`
    );
  } else if (txDbm <= thresholds.oltTxWarnDbm) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `OLT PON Tx +${txDbm.toFixed(1)} dBm below +${thresholds.oltTxWarnDbm.toFixed(1)} dBm laser warn floor`
    );
  }

  if (criticalOnuCount > 0) {
    severity = mergeSeverity(severity, 'critical');
    reasons.push(
      `${criticalOnuCount} ONU${criticalOnuCount === 1 ? '' : 's'} below ${thresholds.onuRxCriticalDbm.toFixed(1)} dBm (worst ${worstOnuRxDbm?.toFixed(1)} dBm)`
    );
  } else if (warningOnuCount > 0) {
    severity = mergeSeverity(severity, 'warning');
    reasons.push(
      `${warningOnuCount} ONU${warningOnuCount === 1 ? '' : 's'} degraded below ${thresholds.onuRxWarnDbm.toFixed(1)} dBm`
    );
  }

  if (optical.driftDb <= thresholds.maxDriftDb) {
    severity = mergeSeverity(
      severity,
      optical.driftDb <= thresholds.maxDriftDb - 1.5 ? 'critical' : 'warning'
    );
    reasons.push(`PON SFP laser output drifted ${optical.driftDb.toFixed(1)} dB from baseline`);
  }

  if (optical.temperatureC >= thresholds.maxTempC) {
    severity = mergeSeverity(
      severity,
      optical.temperatureC >= thresholds.maxTempC + 4 ? 'critical' : 'warning'
    );
    reasons.push(`PON SFP module temp ${optical.temperatureC.toFixed(1)}°C`);
  }

  // Gauge reflects OLT PON Tx laser health (0 dBm .. +8 dBm)
  const minTx = 0;
  const maxTx = 8;
  const normTx = (v: number) => clamp((v - minTx) / (maxTx - minTx), 0.04, 1);

  const headline =
    severity === 'critical'
      ? 'Critical OLT Laser / LOS Alert'
      : severity === 'warning'
        ? 'PON Laser Degradation Warning'
        : 'PON Optical Budget Nominal';

  return {
    severity,
    headline,
    reasons,
    primaryDbm: txDbm,
    gaugeRatio: normTx(txDbm),
    warnTickRatio: normTx(thresholds.oltTxWarnDbm),
    critTickRatio: normTx(thresholds.oltTxCriticalDbm),
    criticalMarginDb: Number((txDbm - thresholds.oltTxCriticalDbm).toFixed(1)),
    worstOnuRxDbm,
    avgOnuRxDbm,
    warningOnuCount,
    criticalOnuCount,
  };
}
