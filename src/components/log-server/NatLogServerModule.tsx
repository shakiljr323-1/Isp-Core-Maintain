import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Crosshair, Settings2, ShieldAlert } from 'lucide-react';
import { ispApi } from '../../api/client';
import type { IspProfile } from '../../types';
import type {
  NatDemoPreset,
  NatLogCollectorConfig,
  NatLogEntry,
  NatLogStorageHealth,
  NatTraceCorrelationResult,
} from './types';
import { ThanaNoticeTracerTab } from './ThanaNoticeTracerTab';
import { LiveNatLogExplorerTab } from './LiveNatLogExplorerTab';
import { SyslogBridgeSetupTab } from './SyslogBridgeSetupTab';

type LogServerTab = 'tracer' | 'explorer' | 'setup';

interface NatLogServerModuleProps {
  token: string;
  companyName?: string;
  ispProfile?: IspProfile;
  actorName?: string;
  onToast?: (msg: string) => void;
}

/**
 * Formats a UTC ISO string into `YYYY-MM-DDTHH:mm:ss` for `<input type="datetime-local">`
 * in either Asia/Dhaka (UTC+6) or UTC.
 */
function isoUtcToDatetimeLocalValue(isoUtc: string, tz: 'Asia/Dhaka' | 'UTC'): string {
  const ms = Date.parse(isoUtc);
  if (Number.isNaN(ms)) return '';
  const offsetMs = tz === 'Asia/Dhaka' ? 6 * 3600 * 1000 : 0;
  const shifted = new Date(ms + offsetMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
}

/**
 * Converts `YYYY-MM-DDTHH:mm:ss` from the user's selected timezone (`Asia/Dhaka` or `UTC`)
 * back into canonical UTC ISO string for API correlation.
 */
function datetimeLocalValueToIsoUtc(localVal: string, tz: 'Asia/Dhaka' | 'UTC'): string {
  if (!localVal) return new Date().toISOString();
  const normalized = localVal.length === 16 ? `${localVal}:00` : localVal;
  const suffix = tz === 'Asia/Dhaka' ? '+06:00' : 'Z';
  const parsed = new Date(`${normalized}${suffix}`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export const NatLogServerModule: React.FC<NatLogServerModuleProps> = ({
  token,
  companyName,
  ispProfile,
  actorName,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<LogServerTab>('tracer');
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [health, setHealth] = useState<NatLogStorageHealth | null>(null);
  const [config, setConfig] = useState<NatLogCollectorConfig | null>(null);
  const [presets, setPresets] = useState<NatDemoPreset[]>([]);
  const [profileState, setProfileState] = useState<IspProfile | undefined>(ispProfile);

  // Thana Notice IP Tracer state
  const [timezoneMode, setTimezoneMode] = useState<'Asia/Dhaka' | 'UTC'>('Asia/Dhaka');
  const [incidentDateTimeLocal, setIncidentDateTimeLocal] = useState<string>(() =>
    isoUtcToDatetimeLocalValue(new Date().toISOString(), 'Asia/Dhaka')
  );
  const [toleranceMinutes, setToleranceMinutes] = useState<number>(5);
  const [publicIp, setPublicIp] = useState<string>('');
  const [sourcePort, setSourcePort] = useState<string>('');
  const [destinationIp, setDestinationIp] = useState<string>('');
  const [requestingAgency, setRequestingAgency] = useState<string>(
    'CTTC Cyber Crime Investigation Unit, DMP'
  );
  const [caseReference, setCaseReference] = useState<string>('');
  const [tracing, setTracing] = useState(false);
  const [traceError, setTraceError] = useState<string | null>(null);
  const [traceResult, setTraceResult] = useState<NatTraceCorrelationResult | null>(null);

  // Live NAT Log Explorer state
  const [logs, setLogs] = useState<NatLogEntry[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotalPages, setLogsTotalPages] = useState(1);
  const [logsLoading, setLogsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [protocolFilter, setProtocolFilter] = useState('ALL');

  // Bridge config / ping actions
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingBridge, setTestingBridge] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await ispApi.getNatLogServerOverview(token);
      setHealth(res.health);
      setConfig(res.config);
      setPresets(res.presets || []);
      if (res.ispProfile) setProfileState(res.ispProfile);
      // Pre-populate first realistic preset so admin can test immediately with 1 click
      if (res.presets && res.presets.length > 0 && !publicIp) {
        const first = res.presets[0];
        setPublicIp(first.publicIp);
        setSourcePort(String(first.sourcePort));
        setDestinationIp(first.destinationIp);
        setRequestingAgency(first.agency);
        setCaseReference(first.caseRef);
        setIncidentDateTimeLocal(isoUtcToDatetimeLocalValue(first.incidentTimestampUtc, 'Asia/Dhaka'));
      }
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to load NAT Log Server overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, [token, onToast, publicIp]);

  const loadLogs = useCallback(
    async (pageNum = 1, search = searchQuery, proto = protocolFilter) => {
      setLogsLoading(true);
      try {
        const res = await ispApi.getNatLogs(token, {
          page: pageNum,
          pageSize: 12,
          search,
          protocol: proto,
        });
        setLogs(res.logs);
        setLogsTotal(res.total);
        setLogsPage(res.page);
        setLogsTotalPages(res.totalPages);
      } catch (err) {
        onToast?.(err instanceof Error ? err.message : 'Failed to fetch live NAT logs.');
      } finally {
        setLogsLoading(false);
      }
    },
    [token, searchQuery, protocolFilter, onToast]
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadLogs(1, searchQuery, protocolFilter);
    }, 180);
    return () => window.clearTimeout(t);
  }, [searchQuery, protocolFilter, loadLogs]);

  const handleTimezoneToggle = (nextTz: 'Asia/Dhaka' | 'UTC') => {
    if (nextTz === timezoneMode) return;
    const utcIso = datetimeLocalValueToIsoUtc(incidentDateTimeLocal, timezoneMode);
    setTimezoneMode(nextTz);
    setIncidentDateTimeLocal(isoUtcToDatetimeLocalValue(utcIso, nextTz));
  };

  const executeTraceWithParams = useCallback(
    async (overrides?: {
      incidentIsoUtc?: string;
      publicIp?: string;
      sourcePort?: number;
      destinationIp?: string;
      agency?: string;
      caseRef?: string;
    }) => {
      setTracing(true);
      setTraceError(null);
      try {
        const isoUtc =
          overrides?.incidentIsoUtc ||
          datetimeLocalValueToIsoUtc(incidentDateTimeLocal, timezoneMode);
        const res = await ispApi.traceNatIncident(token, {
          incidentTimestampUtc: isoUtc,
          timezoneUsed: timezoneMode,
          toleranceMinutes,
          publicIp: overrides?.publicIp ?? publicIp.trim(),
          sourcePort: overrides?.sourcePort ?? Number(sourcePort),
          destinationIp: (overrides?.destinationIp ?? destinationIp).trim() || undefined,
          requestingAgency: (overrides?.agency ?? requestingAgency).trim() || undefined,
          caseReference: (overrides?.caseRef ?? caseReference).trim() || undefined,
        });
        setTraceResult(res.result);
        if (res.result.matched) {
          onToast?.(`Correlated ${res.result.query.publicIp}:${res.result.query.sourcePort} → ${res.result.step2RadacctSession?.pppoeUsername}`);
        }
      } catch (err) {
        setTraceError(err instanceof Error ? err.message : 'Trace execution failed.');
      } finally {
        setTracing(false);
      }
    },
    [
      token,
      incidentDateTimeLocal,
      timezoneMode,
      toleranceMinutes,
      publicIp,
      sourcePort,
      destinationIp,
      requestingAgency,
      caseReference,
      onToast,
    ]
  );

  const handleApplyPreset = (preset: NatDemoPreset) => {
    setPublicIp(preset.publicIp);
    setSourcePort(String(preset.sourcePort));
    setDestinationIp(preset.destinationIp);
    setRequestingAgency(preset.agency);
    setCaseReference(preset.caseRef);
    setIncidentDateTimeLocal(isoUtcToDatetimeLocalValue(preset.incidentTimestampUtc, timezoneMode));
    void executeTraceWithParams({
      incidentIsoUtc: preset.incidentTimestampUtc,
      publicIp: preset.publicIp,
      sourcePort: preset.sourcePort,
      destinationIp: preset.destinationIp,
      agency: preset.agency,
      caseRef: preset.caseRef,
    });
  };

  const handleQuickTraceRow = (row: NatLogEntry) => {
    setActiveTab('tracer');
    setPublicIp(row.publicIp);
    setSourcePort(String(row.publicPort));
    setDestinationIp(row.destinationIp);
    setIncidentDateTimeLocal(isoUtcToDatetimeLocalValue(row.timestampUtc, timezoneMode));
    void executeTraceWithParams({
      incidentIsoUtc: row.timestampUtc,
      publicIp: row.publicIp,
      sourcePort: row.publicPort,
      destinationIp: row.destinationIp,
    });
  };

  const handleSaveConfig = async (
    patch: Partial<NatLogCollectorConfig> & { regenerateApiKey?: boolean }
  ) => {
    setSavingConfig(true);
    try {
      const res = await ispApi.updateNatLogConfig(token, patch);
      setConfig(res.config);
      setHealth(res.health);
      onToast?.(res.message || 'NAT Collector configuration updated.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to save collector configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestBridge = async (overrideUrl?: string) => {
    setTestingBridge(true);
    try {
      const res = await ispApi.testNatLogBridge(token, overrideUrl);
      setHealth(res.health);
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              lastTestStatus: res.test.status,
              lastTestMessage: res.test.message,
            }
          : prev
      );
      onToast?.(res.test.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Bridge connectivity check failed.');
    } finally {
      setTestingBridge(false);
    }
  };

  const resolvedCompanyName =
    companyName || profileState?.companyName || 'SkilCoreOSS Carrier Broadband';

  return (
    <div className="neu-obsidian-canvas rounded-3xl p-4 sm:p-6 lg:p-7 space-y-6">
      {/* Module Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>BTRC IPDR &amp; Law Enforcement Compliance</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300">
              Retention {health?.retentionDays || 180}d
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                health?.collectorStatus === 'Online'
                  ? 'font-mono text-emerald-300'
                  : health?.collectorStatus === 'Offline'
                    ? 'font-mono text-rose-300'
                    : 'font-mono text-amber-300'
              }
            >
              Collector: {health?.collectorStatus || 'Sandbox'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            NAT Log Server &amp; Cyber Crime IP Tracer
          </h2>
        </div>

        {/* Segmented Tab Navigation */}
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
          role="tablist"
          aria-label="NAT Log Server sections"
        >
          {(
            [
              { id: 'tracer', label: 'Thana Notice IP Tracer', icon: Crosshair },
              { id: 'explorer', label: 'Live NAT Log Explorer', icon: Activity },
              { id: 'setup', label: 'Setup & Router Config', icon: Settings2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {loadingOverview && !config ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-800/50" />
          ))}
        </div>
      ) : activeTab === 'tracer' ? (
        <ThanaNoticeTracerTab
          presets={presets}
          companyName={resolvedCompanyName}
          ispLicense="BTRC-NISP-CAT-A-2026"
          ispAddress="NOC Compliance Desk, Dhaka, Bangladesh"
          ispHotline={profileState?.hotline}
          actorName={actorName}
          incidentDateTimeLocal={incidentDateTimeLocal}
          onChangeIncidentDateTimeLocal={setIncidentDateTimeLocal}
          timezoneMode={timezoneMode}
          onChangeTimezoneMode={handleTimezoneToggle}
          toleranceMinutes={toleranceMinutes}
          onChangeToleranceMinutes={setToleranceMinutes}
          publicIp={publicIp}
          onChangePublicIp={setPublicIp}
          sourcePort={sourcePort}
          onChangeSourcePort={setSourcePort}
          destinationIp={destinationIp}
          onChangeDestinationIp={setDestinationIp}
          requestingAgency={requestingAgency}
          onChangeRequestingAgency={setRequestingAgency}
          caseReference={caseReference}
          onChangeCaseReference={setCaseReference}
          tracing={tracing}
          traceError={traceError}
          traceResult={traceResult}
          onRunTrace={() => void executeTraceWithParams()}
          onApplyPreset={handleApplyPreset}
        />
      ) : activeTab === 'explorer' ? (
        <LiveNatLogExplorerTab
          health={health}
          logs={logs}
          total={logsTotal}
          page={logsPage}
          totalPages={logsTotalPages}
          loading={logsLoading}
          search={searchQuery}
          onChangeSearch={setSearchQuery}
          protocolFilter={protocolFilter}
          onChangeProtocolFilter={setProtocolFilter}
          onPageChange={(p) => void loadLogs(p, searchQuery, protocolFilter)}
          onRefresh={() => void loadLogs(logsPage, searchQuery, protocolFilter)}
          onPingBridge={() => void handleTestBridge()}
          testingBridge={testingBridge}
          onQuickTraceRow={handleQuickTraceRow}
        />
      ) : config ? (
        <SyslogBridgeSetupTab
          config={config}
          saving={savingConfig}
          testing={testingBridge}
          onSaveConfig={handleSaveConfig}
          onTestBridge={handleTestBridge}
        />
      ) : null}
    </div>
  );
};
