import React, { useState } from 'react';
import {
  Activity,
  Calculator,
  ClipboardCheck,
  CloudUpload,
  Navigation,
  Power,
  Radar,
  RefreshCw,
  Smartphone,
  UserPlus,
  Wand2,
  Wifi,
  Wrench,
} from 'lucide-react';
import { ispApi, oltEmsApi } from '../../api/client';
import { useLanguage } from '../../contexts/LanguageContext';
import { enqueueFieldOfflineAction } from '../../hooks/useOfflineSyncQueue';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { FieldAsset, OnuDisconnectReason, Subscriber, WorkspaceData } from '../../types';
import { CashCollectionRoutePanel } from '../CashCollectionRoutePanel';
import { CpeAssetWarrantyPanel } from '../CpeAssetWarrantyPanel';
import { FieldJobProofPanel } from '../FieldJobProofPanel';
import { FieldOpticalCalculatorsSuite } from '../FieldOpticalCalculatorsSuite';
import { disconnectReasonTone, OnuRadarDrawer } from '../OnuRadarDrawer';
import { OpticalMeter } from '../OpticalMeter';
import { SpeedTestWidget } from '../SpeedTestWidget';
import { SplitterBoxManager } from '../SplitterBoxManager';
import { NetworkThroughputChart, OpticalLaserChart } from '../TelemetryCharts';
import { UnconfiguredOnuBanner } from '../UnconfiguredOnuBanner';

interface EngineerPortalProps {
  token: string;
  activeTab: 'optical' | 'splitters' | 'speedcheck';
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onEditFiber: (sub: Subscriber) => void;
  onOpenNewSubscriber?: () => void;
  onOpenAuth?: () => void;
  onLocateOnMap?: (splitterId: string, subId?: string) => void;
  onLocateAssetOnMap?: (assetId: string) => void;
  onCreateFieldAsset?: (payload: Omit<FieldAsset, 'id' | 'updatedAt'>) => Promise<void> | void;
  onUpdateFieldAsset?: (id: string, payload: Partial<FieldAsset>) => Promise<void> | void;
  onOpenTr069?: (sub: Subscriber) => void;
  onOpenTjSplice?: (asset: FieldAsset) => void;
}

export const EngineerPortal: React.FC<EngineerPortalProps> = ({
  token,
  activeTab,
  data,
  onRefresh,
  onNotify,
  onEditFiber,
  onOpenNewSubscriber,
  onOpenAuth,
  onLocateOnMap,
  onLocateAssetOnMap,
  onCreateFieldAsset,
  onUpdateFieldAsset,
  onOpenTr069,
  onOpenTjSplice,
}) => {
  const subscribers = data.subscribers || [];
  const olts = data.olts || [];
  const splitters = data.splitters || [];
  const speedTests = data.speedTests || [];
  const fieldAssets = data.fieldAssets || [];

  const { t } = useLanguage();
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [engrView, setEngrView] = useState<'console' | 'job-proof' | 'calculators'>('console');
  const [healthFilter, setHealthFilter] = useState<'All' | 'Optimal' | 'Weak Signal' | 'LOS / Critical'>('All');
  const [pollingSubId, setPollingSubId] = useState<string | null>(null);
  const [pollingOltId, setPollingOltId] = useState<string | null>(null);
  const [syncingDescs, setSyncingDescs] = useState(false);
  const [radarSub, setRadarSub] = useState<Subscriber | null>(null);

  function resolveDisconnectReason(s: Subscriber): OnuDisconnectReason {
    if (s.onuDisconnectReason) return s.onuDisconnectReason;
    if (s.status === 'Suspended') {
      return s.disconnectReason === 'Fiber Cut / LOS' ? 'LOS / Fiber Cut' : 'Admin Disabled';
    }
    if (s.opticalHealth === 'LOS / Critical' || s.onuRxDbm <= -29) return 'LOS / Fiber Cut';
    return 'Online';
  }

  async function handleAutoSyncDescs() {
    if (!token) {
      onNotify('Sign in as Field Engineer to run 1-Click Auto-Sync ONU Descriptions.');
      onOpenAuth?.();
      return;
    }
    setSyncingDescs(true);
    try {
      const res = await oltEmsApi.autoSyncOnuDescriptions(token, 'ALL');
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Auto-Sync failed');
    } finally {
      setSyncingDescs(false);
    }
  }

  async function handleInstallFieldApp() {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') onNotify('OLT EMS Field App installed on your device!');
      return;
    }
    onNotify(
      isIOS
        ? 'On iOS Safari: tap Share → "Add to Home Screen" to install OLT EMS Field App.'
        : 'In Chrome/Edge: open the browser menu (⋮) → "Install app" for standalone OLT EMS Field App mode.'
    );
  }

  const optimalCount = subscribers.filter((s) => s.opticalHealth === 'Optimal').length;
  const weakCount = subscribers.filter((s) => s.opticalHealth === 'Weak Signal').length;
  const losCount = subscribers.filter((s) => s.opticalHealth === 'LOS / Critical').length;
  const totalFiberKm = subscribers.reduce((sum, s) => sum + s.fiberDistanceKm, 0);

  async function handlePollSingleOnu(sub: Subscriber) {
    if (!token) {
      onNotify('Sign in as Engineer / NOC to poll ONU laser power.');
      onOpenAuth?.();
      return;
    }
    setPollingSubId(sub.id);
    try {
      const updated = await ispApi.pollSubscriberLaser(token, sub.id);
      onNotify(
        `ONU ${updated.userId} laser polled: Rx ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Laser poll failed');
    } finally {
      setPollingSubId(null);
    }
  }

  async function handlePollOlt(oltId: string) {
    if (!token) {
      onNotify('Sign in as Engineer / NOC to poll OLT SNMP telemetry.');
      onOpenAuth?.();
      return;
    }
    setPollingOltId(oltId);
    try {
      const res = await ispApi.pollOlt(token, oltId);
      onNotify(`Polled ${res.olt.name}: updated ${res.updatedCount} ONU laser readings.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'OLT poll failed');
    } finally {
      setPollingOltId(null);
    }
  }

  async function handleRebootOnu(sub: Subscriber) {
    if (!token) {
      onNotify('Sign in as Engineer / NOC to reboot ONU hardware.');
      onOpenAuth?.();
      return;
    }
    setPollingSubId(sub.id);
    try {
      const res = await ispApi.rebootOnu(token, sub.id);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ONU reboot failed');
    } finally {
      setPollingSubId(null);
    }
  }

  if (activeTab === 'speedcheck') {
    return (
      <SpeedTestWidget
        token={token}
        subscribers={subscribers}
        recentTests={speedTests}
        onTestRecorded={onRefresh}
      />
    );
  }

  if (activeTab === 'splitters') {
    return (
      <SplitterBoxManager
        mode="engineer"
        token={token}
        role="engineer"
        olts={olts}
        splitters={splitters}
        subscribers={subscribers}
        fieldAssets={fieldAssets}
        onRefresh={onRefresh}
        onNotify={onNotify}
        onOpenAuth={onOpenAuth}
        onEditSubscriber={onEditFiber}
        onOpenNewSubscriber={onOpenNewSubscriber}
        onLocateOnMap={onLocateOnMap ? (spId) => onLocateOnMap(spId) : undefined}
        onLocateAssetOnMap={onLocateAssetOnMap}
        onCreateFieldAsset={onCreateFieldAsset}
        onUpdateFieldAsset={onUpdateFieldAsset}
        onOpenTjSplice={onOpenTjSplice}
      />
    );
  }

  const filteredSubs = subscribers.filter(
    (s) => healthFilter === 'All' || s.opticalHealth === healthFilter
  );

  return (
    <div className="space-y-6">
      {/* Field Engineer OLT EMS & Optical Calculator Switcher + PWA Install */}
      <div className="noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1220] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEngrView('console')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              engrView === 'console'
                ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Optical &amp; ONU EMS Console</span>
          </button>
          <button
            type="button"
            onClick={() => setEngrView('job-proof')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              engrView === 'job-proof'
                ? 'border border-amber-500/40 bg-amber-500/15 text-amber-200'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>{t('eng.proofTab')}</span>
          </button>
          <button
            type="button"
            onClick={() => setEngrView('calculators')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              engrView === 'calculators'
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Optical Power &amp; PON Splitter Calculators</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const targetSub = subscribers[0]?.userId || 'FC-1001';
              enqueueFieldOfflineAction({
                kind: 'Fiber Cut Update',
                targetRef: targetSub,
                detail: 'Field splice inspection logged in local queue (auto-replays online).',
              });
              onNotify(`Queued field inspection for ${targetSub} — check Offline Queue widget.`);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            <span>Queue Field Update</span>
          </button>
          <button
            type="button"
            disabled={syncingDescs}
            onClick={() => void handleAutoSyncDescs()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap"
          >
            <Wand2 className={`h-3.5 w-3.5 ${syncingDescs ? 'animate-spin' : ''}`} />
            <span>{syncingDescs ? 'Syncing...' : 'Auto-Sync ONU Descriptions'}</span>
          </button>
          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleInstallFieldApp()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Install OLT EMS App</span>
            </button>
          )}
        </div>
      </div>

      {engrView === 'calculators' ? (
        <FieldOpticalCalculatorsSuite />
      ) : engrView === 'job-proof' ? (
        <FieldJobProofPanel
          token={token}
          subscribers={subscribers}
          tickets={data.tickets || []}
          inventory={data.inventoryItems || []}
          onRefresh={onRefresh}
          onNotify={onNotify}
          onOpenAuth={onOpenAuth}
        />
      ) : (
        <>
          <UnconfiguredOnuBanner
            discoveredOnus={data.discoveredOnus || []}
            packages={data.packages || []}
            token={token || null}
            onRefresh={onRefresh}
            onRequireAuth={onOpenAuth}
          />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Optimal ONU Lasers</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {optimalCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">-14.0 to -24.0 dBm</div>
        </div>
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">High Attenuation / Weak</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {weakCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">-24.1 to -27.5 dBm</div>
        </div>
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">LOS / Critical Fiber</div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {losCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">&le; -27.5 dBm (Splice Check)</div>
        </div>
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Active Drop Fiber Distance</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {totalFiberKm.toFixed(2)} km
          </div>
          <div className="mt-1 text-xs text-slate-400">Across {splitters.length} GPS splitters</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <OpticalLaserChart
            subscribers={subscribers}
            onSelectSubscriber={(sub) => onEditFiber(sub)}
          />
        </div>
        <div className="lg:col-span-6">
          <NetworkThroughputChart
            subscribers={subscribers}
            routers={data.routers || []}
            speedTests={speedTests}
            title="PON Uplink & Line Speed Telemetry"
            subtitle="Live bandwidth utilization & recorded field speed probes"
          />
        </div>
      </div>

      <div className="noc-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
            {(['All', 'Optimal', 'Weak Signal', 'LOS / Critical'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHealthFilter(h)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  healthFilter === h ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenNewSubscriber && (
              <button
                type="button"
                onClick={onOpenNewSubscriber}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Customer (GPS)</span>
              </button>
            )}
            {onLocateOnMap && splitters[0] && (
              <button
                type="button"
                onClick={() => onLocateOnMap(splitters[0].id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>GIS Fiber Map</span>
              </button>
            )}
            {olts.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => handlePollOlt(o.id)}
                disabled={pollingOltId === o.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
              >
                <Activity className="h-3.5 w-3.5 text-cyan-400" />
                <span>{pollingOltId === o.id ? 'Polling...' : `Poll ${o.name}`}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">User ID / Address</th>
                <th className="py-2.5 pr-3 font-medium">ONU Hardware & MAC</th>
                <th className="py-2.5 pr-3 font-medium">OLT & Splitter Location</th>
                <th className="py-2.5 pr-3 font-medium">Laser Power (dBm) & Distance</th>
                <th className="py-2.5 pr-3 font-medium">Health</th>
                <th className="py-2.5 text-right font-medium">Diagnostics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSubs.map((s) => {
                const sp = splitters.find((item) => item.id === s.splitterId);
                const olt = olts.find((item) => item.id === s.oltId);
                return (
                  <tr key={s.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-3">
                      <div className="font-mono font-bold text-cyan-300">{s.userId}</div>
                      <div className="font-medium text-slate-100">{s.fullName}</div>
                      <div className="text-slate-400">{s.address}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-200">{s.onuModel}</div>
                      <div className="font-mono text-slate-400">{s.onuMac}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-slate-200">
                        {olt?.name} ({s.ponPort})
                      </div>
                      <div className="text-slate-400">
                        {sp?.code} · Port #{s.splitterPort} · {sp?.poleNumber}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <OpticalMeter
                        compact
                        rxDbm={s.onuRxDbm}
                        txDbm={s.onuTxDbm}
                        oltTxDbm={s.oltTxDbm}
                        fiberDistanceKm={s.fiberDistanceKm}
                        health={s.opticalHealth}
                      />
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`font-semibold ${
                          s.opticalHealth === 'Optimal'
                            ? 'text-emerald-400'
                            : s.opticalHealth === 'Weak Signal'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {s.opticalHealth}
                      </span>
                      <div className={`mt-0.5 text-[11px] font-medium ${disconnectReasonTone(resolveDisconnectReason(s))}`}>
                        {resolveDisconnectReason(s)}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRadarSub(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
                          title="Open ONU Radar & Downstream MAC Table"
                        >
                          <Radar className="h-3 w-3" />
                          <span>Radar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePollSingleOnu(s)}
                          disabled={pollingSubId === s.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${pollingSubId === s.id ? 'animate-spin' : ''}`}
                          />
                          <span>Laser</span>
                        </button>
                        {onOpenTr069 && (
                          <button
                            type="button"
                            onClick={() => onOpenTr069(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                            title="Remote Customer Wi-Fi Router (TR-069 ACS)"
                          >
                            <Wifi className="h-3 w-3" />
                            <span>TR-069</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditFiber(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
                        >
                          <Wrench className="h-3 w-3" />
                          <span>Fiber</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRebootOnu(s)}
                          disabled={pollingSubId === s.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                          title="Send OMCI ONU Reboot"
                        >
                          <Power className="h-3 w-3" />
                          <span>Reboot</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <CashCollectionRoutePanel
        token={token || null}
        subscribers={subscribers}
        canVerifySettlement={false}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
      <CpeAssetWarrantyPanel
        token={token || null}
        subscribers={subscribers}
        onNotify={onNotify}
      />
        </>
      )}

      <OnuRadarDrawer
        subscriber={radarSub}
        token={token}
        canReboot
        canBlacklist={false}
        onClose={() => setRadarSub(null)}
        onReboot={handleRebootOnu}
        onLocateOnMap={
          onLocateOnMap ? (sub) => onLocateOnMap(sub.splitterId, sub.id) : undefined
        }
        onNotify={onNotify}
      />
    </div>
  );
};
