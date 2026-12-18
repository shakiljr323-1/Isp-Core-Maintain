import React, { useState } from 'react';
import { Activity, CreditCard, Film, Languages, LayoutDashboard, LifeBuoy, MapPin, Receipt, RefreshCw, Tv, Wifi, Zap } from 'lucide-react';
import { ispApi } from '../../api/client';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  BillingTransaction,
  LiveTvChannelItem,
  LiveTvServerConfig,
  MediaAccessStatus,
  MediaCatalogItem,
  MediaServerConfig,
  Subscriber,
  SupportTicket,
  WorkspaceData,
} from '../../types';
import { ClientCsatFeedbackCard } from '../ClientCsatFeedbackCard';
import { ClientGrowthHub } from '../ClientGrowthHub';
import { ClientMediaHub } from '../ClientMediaHub';
import { ClientReferralCard } from '../ClientReferralCard';
import { ClientSelfServiceHub } from '../ClientSelfServiceHub';
import { EnterpriseNavKey } from '../EnterpriseSidebar';
import { LiveTvHub } from '../LiveTvHub';
import { OpticalMeter } from '../OpticalMeter';
import { PwaCustomerInstallCard } from '../PwaCustomerInstallCard';
import { SpeedTestWidget } from '../SpeedTestWidget';
import { SubscriberTelemetryAndTr069Panel } from '../SubscriberTelemetryAndTr069Panel';
import { NetworkThroughputChart } from '../TelemetryCharts';

interface ClientPortalProps {
  token: string;
  data: WorkspaceData;
  activeNav?: EnterpriseNavKey;
  onSelectNav?: (key: EnterpriseNavKey) => void;
  onRefresh: () => void | Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPayBill: (userId: string) => void;
  onOpenInvoice?: (sub: Subscriber, tx?: BillingTransaction | null) => void;
}

const FALLBACK_MEDIA_SERVER: MediaServerConfig = {
  enabled: true,
  serverName: 'AloFlix BDIX Cinema & FTP',
  engine: 'Jellyfin',
  serverUrl: 'https://media.alobd.net',
  ftpUrl: 'https://ftp.alobd.net/movies',
  status: 'Online',
  bdixBoostMbps: 100,
  bdixTagline: 'Up to 100 Mbps Buffer-Free Local Streaming',
  activeStreams: 142,
  latencyMs: 2,
  storageTb: 96,
  totalTitles: 4820,
  lastCheckedAt: new Date().toISOString(),
};

const FALLBACK_LIVE_TV_SERVER: LiveTvServerConfig = {
  enabled: true,
  serverName: 'AloTV BDIX Live IPTV',
  engine: 'HLS / M3U8 Playlist',
  playlistUrl: 'https://tv.alobd.net/playlist.m3u8',
  epgXmlUrl: 'https://tv.alobd.net/epg.xml',
  serverIpOrCidr: '103.133.200.20/32',
  managedByTeam: 'NOC Operations Team',
  proxyEnabled: true,
  status: 'Online',
  bdixBoostMbps: 50,
  activeViewers: 386,
  latencyMs: 3,
  totalChannels: 8,
  lastCheckedAt: new Date().toISOString(),
};

export const ClientPortal: React.FC<ClientPortalProps> = ({
  token,
  data,
  activeNav = 'client-overview',
  onSelectNav,
  onRefresh,
  onNotify,
  onOpenPayBill,
  onOpenInvoice,
}) => {
  const sub = data.subscriber;
  const splitter = data.splitter;
  const transactions = data.transactions || [];
  const speedTests = data.speedTests || [];
  const tickets: SupportTicket[] = data.tickets || [];
  const ispProfile = data.ispProfile;
  const { lang, toggleLang } = useLanguage();
  const isBn = lang === 'bn';
  const [polling, setPolling] = useState(false);
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('Line Unblock');
  const [ticketMessage, setTicketMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);

  if (!sub) {
    return (
      <div className="noc-card rounded-xl p-8 text-center text-sm text-slate-400">
        Loading subscriber portal...
      </div>
    );
  }

  async function handlePollMyLaser() {
    if (!sub) return;
    setPolling(true);
    try {
      const updated = await ispApi.pollSubscriberLaser(token, sub.id);
      onNotify(`Live ONU laser check: ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to poll ONU laser');
    } finally {
      setPolling(false);
    }
  }

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketMessage.trim()) return;
    setSendingTicket(true);
    try {
      const created = await ispApi.createTicket(token, {
        category: ticketCategory,
        message: ticketMessage.trim(),
      });
      onNotify(`Support ticket ${created.ticketNo} submitted to ${ispProfile?.companyName || 'AloBD NOC'}.`);
      setTicketMessage('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit ticket');
    } finally {
      setSendingTicket(false);
    }
  }

  const daysRemaining = (() => {
    const dueTime = new Date(`${sub.nextBillingDate}T00:00:00Z`).getTime();
    if (Number.isNaN(dueTime)) return 0;
    return Math.ceil((dueTime - Date.now()) / 86400000);
  })();

  const mediaServer: MediaServerConfig = data.mediaServer || FALLBACK_MEDIA_SERVER;
  const mediaCatalog: MediaCatalogItem[] = data.mediaCatalog || [];
  const liveTvServer: LiveTvServerConfig = data.liveTvServer || FALLBACK_LIVE_TV_SERVER;
  const liveTvChannels: LiveTvChannelItem[] = data.liveTvChannels || [];
  const mediaAccess: MediaAccessStatus = (() => {
    if (data.role === 'client' && data.mediaAccess && data.subscriber?.userId === sub.userId) {
      return data.mediaAccess;
    }
    if (sub.status === 'Suspended') {
      return {
        allowed: false,
        billingState: 'Suspended',
        notice: 'Renew Package to Unlock FTP/Movie Server',
        detail:
          'Your broadband line is currently suspended. Clear your due balance to immediately unlock BDIX Movie & FTP streaming.',
      };
    }
    if (sub.status === 'Due' || (sub.dueAmount > 0 && daysRemaining < 0)) {
      return {
        allowed: false,
        billingState: 'Expired',
        notice: 'Renew Package to Unlock FTP/Movie Server',
        detail: `Your billing cycle has an unpaid invoice of ৳${sub.dueAmount.toLocaleString()}. Renew your package to unlock Movie & FTP Server access.`,
      };
    }
    return {
      allowed: true,
      billingState: 'Active',
      notice: '',
      detail: 'Active broadband subscription verified. Direct BDIX Jellyfin streaming and FTP downloads unlocked.',
    };
  })();

  const handleAsyncRefresh = async () => {
    await Promise.resolve(onRefresh());
  };

  const clientTabs: Array<{
    key: EnterpriseNavKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'client-overview',
      label: isBn ? 'আমার সংযোগ ও বিল' : 'My Connection & Pay',
      icon: LayoutDashboard,
    },
    {
      key: 'client-growth',
      label: isBn ? 'লাইন ফিক্স, রেফারেল ও টার্বো' : 'Fix Line, Referral & Turbo',
      icon: Zap,
    },
    {
      key: 'client-media',
      label: isBn ? 'মুভি ও FTP সার্ভার' : 'Movie & FTP Server',
      icon: Film,
    },
    {
      key: 'client-livetv',
      label: isBn ? 'লাইভ টিভি (IPTV)' : 'Live TV (BDIX)',
      icon: Tv,
    },
    {
      key: 'client-speedtest',
      label: isBn ? 'স্পিড ও অপটিক্যাল dBm' : 'Speed & Optical dBm',
      icon: Activity,
    },
    {
      key: 'client-invoices',
      label: isBn ? 'ইনভয়েস ও বিল হিস্ট্রি' : 'Invoices & Ledger',
      icon: Receipt,
    },
  ];

  const renderClientTabBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1222] p-1">
        {clientTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.key || (tab.key === 'client-overview' && !clientTabs.some((t) => t.key === activeNav));
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectNav?.(tab.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-cyan-500 font-semibold text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5 text-xs text-slate-400">
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
          title="Switch Client Portal Language (বাংলা / English)"
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{isBn ? 'English' : 'বাংলা'}</span>
        </button>
        <span className="font-mono font-semibold text-slate-200">{sub.userId}</span>
        <span aria-hidden="true">·</span>
        <span className={sub.status === 'Active' ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
          {sub.status}
        </span>
      </div>
    </div>
  );

  if (activeNav === 'client-growth') {
    return (
      <div className="space-y-6">
        {renderClientTabBar()}
        <ClientGrowthHub
          token={token}
          subscriber={sub}
          onOpenPayBill={onOpenPayBill}
          onRefresh={handleAsyncRefresh}
          onNotify={onNotify}
        />
      </div>
    );
  }

  if (activeNav === 'client-media') {
    return (
      <div className="space-y-6">
        {renderClientTabBar()}
        <ClientMediaHub
          token={token}
          subscriber={sub}
          mediaServer={mediaServer}
          mediaCatalog={mediaCatalog}
          mediaAccess={mediaAccess}
          liveTvServer={liveTvServer}
          liveTvChannels={liveTvChannels}
          variant="full"
          onOpenPayBill={onOpenPayBill}
          onOpenLiveTv={() => onSelectNav?.('client-livetv')}
          onRefresh={handleAsyncRefresh}
          onToast={onNotify}
        />
      </div>
    );
  }

  if (activeNav === 'client-livetv') {
    return (
      <div className="space-y-6">
        {renderClientTabBar()}
        <LiveTvHub
          token={token}
          subscriber={sub}
          liveTvServer={liveTvServer}
          liveTvChannels={liveTvChannels}
          mediaAccess={mediaAccess}
          onOpenPayBill={onOpenPayBill}
          onRefresh={handleAsyncRefresh}
          onToast={onNotify}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {renderClientTabBar()}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">
            {isBn ? 'গ্রাহক ইউজার আইডি' : 'Subscriber User ID'}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100">{sub.userId}</div>
          <div className="mt-1 text-xs text-slate-400">
            {sub.connectionType} · <span className={sub.status === 'Active' ? 'text-emerald-400' : 'text-amber-400'}>{sub.status}</span> · {isBn ? 'আপটাইম' : 'Uptime'} {sub.uptime}
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">
            {isBn ? 'প্যাকেজ স্পিড ও লাইভ ট্রাফিক' : 'Subscribed Speed & Live Traffic'}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {sub.speedMbps} Mbps
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
            {sub.packageName} · Live {sub.currentRxMbps}/{sub.currentTxMbps} Mbps
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">
            {isBn ? 'বকেয়া বিল ও মেয়াদ' : 'Due & Expiry Countdown'}
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              sub.dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            ৳{sub.dueAmount.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
            {daysRemaining >= 0 ? `${daysRemaining}d left (${sub.nextBillingDate})` : `Overdue ${Math.abs(daysRemaining)}d (${sub.nextBillingDate})`}
          </div>
        </div>

        <div className="noc-card flex flex-col justify-between rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Online Bill Payment</div>
          <button
            type="button"
            onClick={() => onOpenPayBill(sub.userId)}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E2136E] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <CreditCard className="h-4 w-4" />
            <span>Pay with bKash / Nagad / Rocket</span>
          </button>
          <div className="mt-1.5 text-center text-[11px] text-slate-400">
            Instant MikroTik auto-renewal
          </div>
        </div>
      </div>

      {/* Customer Installable PWA App, Self-Line Diagnostics & 1-Click Wi-Fi/PPPoE Changer */}
      {activeNav !== 'client-invoices' && (
        <PwaCustomerInstallCard
          token={token}
          subscriber={sub}
          daysRemaining={daysRemaining}
          onRefresh={handleAsyncRefresh}
          onNotify={onNotify}
        />
      )}

      {/* Monthly GB Usage Chart, Plan Upgrade/Vacation Pause & Home Wi-Fi Control */}
      {activeNav !== 'client-invoices' && (
        <ClientSelfServiceHub
          token={token}
          subscriber={sub}
          packages={data.packages || []}
          onRefresh={handleAsyncRefresh}
          onNotify={onNotify}
        />
      )}

      {/* Prominent ISP Movie & FTP Media Server Card & Latest Showcase */}
      {activeNav !== 'client-speedtest' && activeNav !== 'client-invoices' && (
        <ClientMediaHub
          token={token}
          subscriber={sub}
          mediaServer={mediaServer}
          mediaCatalog={mediaCatalog}
          mediaAccess={mediaAccess}
          variant="card"
          onOpenPayBill={onOpenPayBill}
          onOpenFullHub={() => onSelectNav?.('client-media')}
          onOpenLiveTv={() => onSelectNav?.('client-livetv')}
          onRefresh={handleAsyncRefresh}
          onToast={onNotify}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <OpticalMeter
            rxDbm={sub.onuRxDbm}
            txDbm={sub.onuTxDbm}
            oltTxDbm={sub.oltTxDbm}
            fiberDistanceKm={sub.fiberDistanceKm}
            health={sub.opticalHealth}
          />

          <div className="noc-card rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-cyan-400" />
                <span className="text-sm font-bold text-slate-100">
                  Fiber Route & Connection Details
                </span>
              </div>
              <button
                type="button"
                onClick={handlePollMyLaser}
                disabled={polling}
                className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
              >
                <RefreshCw className={`h-3 w-3 ${polling ? 'animate-spin' : ''}`} />
                <span>Refresh Laser</span>
              </button>
            </div>
            <dl className="mt-3 divide-y divide-slate-800/70 text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">MikroTik Gateway</dt>
                <dd className="font-mono font-semibold text-slate-100">{data.routerName}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">PPPoE / Static IP</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {sub.staticIp || sub.pppoeUsername}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Splitter Box & Port</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {splitter ? `${splitter.code} · Port #${sub.splitterPort}` : `Port #${sub.splitterPort}`}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Splitter Location</dt>
                <dd className="max-w-[220px] text-right text-slate-300">
                  {splitter?.locationAddress || sub.address}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Total Fiber Length</dt>
                <dd className="font-mono font-bold text-cyan-300 tabular-nums">
                  {(sub.oltToSplitterMeters + sub.splitterToOnuMeters).toLocaleString()}m ({sub.fiberDistanceKm.toFixed(2)} km)
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <SpeedTestWidget
            token={token}
            fixedSubscriber={sub}
            recentTests={speedTests}
            onTestRecorded={onRefresh}
          />
          <NetworkThroughputChart
            subscribers={[sub]}
            speedTests={speedTests}
            planCeilingMbps={sub.speedMbps}
            title="My Fiber Speed & Throughput Trend"
            subtitle={`Comparing live speed probes against your ${sub.speedMbps} Mbps plan ceiling`}
          />
        </div>
      </div>

      <div className="noc-card rounded-xl p-6">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Wifi className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">My Payment & Billing Ledger</h3>
        </div>
        {transactions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No transactions recorded yet for {sub.userId}.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">TrxID</th>
                  <th className="py-2 pr-3 font-medium">Gateway / Type</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount</th>
                  <th className="py-2 pr-3 font-medium text-right">Date</th>
                  <th className="py-2 text-right font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">{tx.trxId}</td>
                    <td className="py-2.5 pr-3 text-slate-200">
                      {tx.gateway} · {tx.type}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">{tx.reason}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-400 tabular-nums">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 text-right">
                      {onOpenInvoice && (
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(sub, tx)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                        >
                          <Receipt className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmitTicket}
          className="noc-card rounded-xl p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <LifeBuoy className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Selfcare Ticket / Line Unblock
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Request Category</label>
              <select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs font-medium text-slate-100"
              >
                <option value="Line Unblock">Request Temporary Line Unblock</option>
                <option value="Slow Speed">Slow Speed / Latency Issue</option>
                <option value="LOS / Fiber Cut">Red LOS / Fiber Cut</option>
                <option value="Billing Query">Billing / Package Upgrade Query</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Message</label>
              <textarea
                rows={3}
                required
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe your request or issue..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={sendingTicket}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              {sendingTicket ? 'Submitting...' : 'Submit Support Request'}
            </button>
            {ispProfile && (
              <div className="pt-1 text-center text-[11px] text-slate-400">
                24/7 Hotline: <span className="font-mono font-semibold text-slate-200">{ispProfile.hotline}</span> ·{' '}
                {ispProfile.supportEmail}
              </div>
            )}
          </div>
        </form>

        <div className="noc-card rounded-xl p-6 lg:col-span-7">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-bold text-slate-100">
            My Support Tickets
          </h3>
          {tickets.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No support tickets submitted.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-800/70">
              {tickets.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300">{t.ticketNo}</span> · {t.category}
                    </div>
                    <div className="mt-0.5 text-slate-400">{t.message}</div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      t.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Refer-a-Friend ৳200 Reward Card (Bilingual) */}
      <ClientReferralCard token={token} subscriber={sub} onNotify={onNotify} />

      {/* TR-069 Connected Wi-Fi Devices, 7-Day Optical/Speed History & CSAT Rating */}
      <SubscriberTelemetryAndTr069Panel
        token={token || null}
        subscriber={sub}
        isClientView
        onNotify={onNotify}
      />

      <ClientCsatFeedbackCard
        token={token}
        subscriber={sub}
        recentTickets={tickets}
        onNotify={onNotify}
      />
    </div>
  );
};
