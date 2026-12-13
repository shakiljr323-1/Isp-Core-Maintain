import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Globe,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type {
  DnsProfileTier,
  PowerDnsOverviewPayload,
  RpzCategory,
} from './types';

interface PowerDnsRpzModuleProps {
  token: string;
  onToast?: (msg: string) => void;
}

type DnsTab = 'rpz-blocker' | 'adfree-upsell' | 'linux-config';

const RPZ_CATEGORIES: RpzCategory[] = [
  'BTRC Directive',
  'Gambling / Betting',
  'Phishing / Scam',
  'Malware / C2',
  'Adult / Content',
];

function downloadFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const PowerDnsRpzModule: React.FC<PowerDnsRpzModuleProps> = ({
  token,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<DnsTab>('rpz-blocker');
  const [overview, setOverview] = useState<PowerDnsOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Blocker form state
  const [rawDomains, setRawDomains] = useState('');
  const [category, setCategory] = useState<RpzCategory>('BTRC Directive');
  const [sourceRef, setSourceRef] = useState('BTRC-DIR-2026');
  const [domainSearch, setDomainSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Subscriber upsell state
  const [subSearch, setSubSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | DnsProfileTier>('ALL');
  const [updatingSubId, setUpdatingSubId] = useState<string | null>(null);

  // Config generator state
  const [configSubTab, setConfigSubTab] = useState<'recursor' | 'lua' | 'rpz'>('recursor');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await ispApi.getPowerDnsOverview(token);
      setOverview(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load PowerDNS + RPZ Manager.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleAddDomains = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawDomains.trim()) return;
    setBusy(true);
    try {
      const res = await ispApi.addPowerDnsRpzDomains(token, {
        rawDomains,
        category,
        sourceRef,
      });
      setOverview(res.overview);
      setRawDomains('');
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to add RPZ domains.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setRawDomains((prev) => (prev.trim() ? `${prev.trim()}\n${text.trim()}` : text.trim()));
      onToast?.(`Loaded domain list from ${file.name}. Click "Block Domains" to commit to RPZ.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleDomain = async (id: string) => {
    setBusy(true);
    try {
      const res = await ispApi.togglePowerDnsRpzDomain(token, id);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to update domain status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDomain = async (id: string) => {
    setBusy(true);
    try {
      const res = await ispApi.deletePowerDnsRpzDomain(token, id);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to remove domain.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchSubscriberDns = async (subscriberId: string, nextTier: DnsProfileTier) => {
    setUpdatingSubId(subscriberId);
    try {
      const res = await ispApi.updateSubscriberDnsTier(token, subscriberId, nextTier);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to switch subscriber DNS tier.');
    } finally {
      setUpdatingSubId(null);
    }
  };

  const filteredDomains = useMemo(() => {
    const q = domainSearch.trim().toLowerCase();
    return (overview?.domains || []).filter((d) => {
      if (categoryFilter !== 'ALL' && d.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        d.domain.toLowerCase().includes(q) ||
        d.sourceRef.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [overview?.domains, domainSearch, categoryFilter]);

  const filteredSubscribers = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return (overview?.subscriberProfiles || []).filter((s) => {
      if (tierFilter !== 'ALL' && s.dnsProfile !== tierFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.liveIp.toLowerCase().includes(q)
      );
    });
  }, [overview?.subscriberProfiles, subSearch, tierFilter]);

  const generatedConfigs = useMemo(() => {
    const settings = overview?.serverSettings || {
      primaryDnsIp: '103.148.92.53',
      adFreeDnsIp: '103.148.92.54',
      upstreamForwarders: '1.1.1.1; 8.8.8.8; 9.9.9.9',
      rpzZoneName: 'btrc-compliance.rpz',
    };
    const activeDomains = (overview?.domains || []).filter((d) => d.enabled);

    const recursorConf = `# /etc/powerdns/recursor.conf — Carrier ISP PowerDNS Recursor + RPZ
local-address=127.0.0.1, ${settings.primaryDnsIp}, ${settings.adFreeDnsIp}
local-port=53
allow-from=127.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 172.16.0.0/12, 192.168.0.0/16
forward-zones-recurse=.=${settings.upstreamForwarders}
threads=4
max-cache-entries=2000000
packetcache-ttl=3600
dnssec=process-no-validate
lua-config-file=/etc/powerdns/rpz.lua
webserver=yes
webserver-address=127.0.0.1
webserver-port=8082`;

    const rpzLua = `-- /etc/powerdns/rpz.lua — Zero-CPU Router Offload RPZ Loader
-- 1. Mandatory BTRC / Gambling / Phishing / Malware Compliance Zone (Network-Wide)
rpzFile("/etc/powerdns/zones/${settings.rpzZoneName}", {
  policyName = "BTRC-Compliance-RPZ",
  defpol = Policy.NXDOMAIN
})

-- 2. Premium Ad-Free & Family Safe DNS Zone (Served on ${settings.adFreeDnsIp} via PPPoE RADIUS DNS-Server)
rpzFile("/etc/powerdns/zones/adfree-family-safe.rpz", {
  policyName = "ISP-AdFree-Safe-DNS",
  defpol = Policy.NXDOMAIN
})`;

    const rpzEntries = activeDomains
      .map(
        (d) =>
          `${d.domain.replace(/^\*\./, '')}   CNAME .\n*.${d.domain.replace(/^\*\./, '')}   CNAME . ; [${d.category} | ${d.sourceRef}]`
      )
      .join('\n');

    const rpzZoneFile = `; /etc/powerdns/zones/${settings.rpzZoneName}
$TTL 300
@ IN SOA ns1.isp.local. noc.isp.local. (
  ${new Date().toISOString().slice(0, 10).replace(/-/g, '')}01 ; Serial
  3600       ; Refresh
  600        ; Retry
  604800     ; Expire
  300 )      ; Minimum TTL
  IN NS localhost.

; --- Active BTRC & Security Blocked Domains (${activeDomains.length}) ---
${rpzEntries || '; No active domains configured yet'}`;

    return { recursorConf, rpzLua, rpzZoneFile };
  }, [overview]);

  const copyConfig = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="neu-obsidian-canvas rounded-3xl p-4 sm:p-6 lg:p-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Carrier DNS Filtering &amp; Revenue Add-On</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300 tabular-nums">
              Standard {overview?.serverSettings.primaryDnsIp || '103.148.92.53'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-emerald-300 tabular-nums">
              Ad-Free {overview?.serverSettings.adFreeDnsIp || '103.148.92.54'}
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            PowerDNS + RPZ · BTRC Compliance &amp; Ad-Free DNS
          </h2>
        </div>

        {/* Segmented Tabs */}
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
          role="tablist"
        >
          {(
            [
              { id: 'rpz-blocker', label: 'BTRC & RPZ Domain Blocker', icon: Ban },
              { id: 'adfree-upsell', label: 'Ad-Free / Safe DNS Add-On', icon: Sparkles },
              { id: 'linux-config', label: 'PowerDNS + RPZ Configs', icon: FileCode2 },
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
                  active ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error / Loading / Content */}
      {loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5">
          <div className="text-xs text-rose-200">{loadError}</div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : loading && !overview ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-800/50" />
          ))}
        </div>
      ) : overview ? (
        <>
          {/* KPI Telemetry Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
              <div className="text-xs text-slate-400">Active RPZ Blocked Domains</div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                {overview.summary.activeBlockedDomains}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Zero router CPU overhead · DNS-layer NXDOMAIN
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
              <div className="text-xs text-slate-400">Blocked Queries (24h)</div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-300">
                {overview.summary.totalBlockedQueries24h.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Cache Hit {overview.summary.recursorCacheHitPct}% · {overview.summary.avgDnsResolveMs} ms avg
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
              <div className="text-xs text-slate-400">Ad-Free &amp; Safe DNS Subscribers</div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {overview.summary.adFreeSubscribersCount}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Routed to {overview.serverSettings.adFreeDnsIp} via PPPoE DNS
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
              <div className="text-xs text-slate-400">Premium DNS Add-On MRR</div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-300">
                ৳{overview.summary.adFreeMonthlyRevenueBdt.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                +৳100 / month per Ad-Free &amp; Family Safe subscriber
              </div>
            </div>
          </div>

          {/* TAB 1: BTRC / Regulatory Domain Blocker */}
          {activeTab === 'rpz-blocker' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddDomains}
                className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Add or Bulk-Upload Restricted Domains (RPZ)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Enter one or multiple domains (one per line or comma-separated) to enforce network-wide DNS blocking without touching MikroTik firewall CPU.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import TXT / CSV</span>
                    <input
                      type="file"
                      accept=".txt,.csv"
                      onChange={handleBulkCsvUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <textarea
                      rows={3}
                      required
                      value={rawDomains}
                      onChange={(e) => setRawDomains(e.target.value)}
                      placeholder={'betting-mirror.com\nfake-bkash-offer.xyz\n*.phishing-domain.top'}
                      className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-3 lg:col-span-4">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-400">Category</span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as RpzCategory)}
                        className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        {RPZ_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-400">BTRC / Notice Reference</span>
                      <input
                        type="text"
                        value={sourceRef}
                        onChange={(e) => setSourceRef(e.target.value)}
                        placeholder="BTRC-CIR-2026-119"
                        className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="flex items-end lg:col-span-2">
                    <button
                      type="submit"
                      disabled={busy || !rawDomains.trim()}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Block Domains</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Domain Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={domainSearch}
                    onChange={(e) => setDomainSearch(e.target.value)}
                    placeholder="Search blocked domains or BTRC reference..."
                    className="w-full rounded-xl border border-slate-800 bg-[#090f1d] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-[#090f1d] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                >
                  <option value="ALL">All Categories</option>
                  {RPZ_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Blocked Domains Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#090f1d]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800/90 bg-[#060a14] text-[11px] font-semibold text-slate-400">
                        <th className="px-4 py-3">Domain Pattern (RPZ)</th>
                        <th className="px-4 py-3">Category &amp; Reference</th>
                        <th className="px-4 py-3 text-right">24h Blocked Queries</th>
                        <th className="px-4 py-3">State</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredDomains.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                            No blocked domains match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredDomains.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-800/30">
                            <td className="px-4 py-3 font-mono font-semibold text-white">
                              {d.domain}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-slate-200">{d.category}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {d.sourceRef} · {d.addedBy}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200">
                              {d.blockedQueries24h.toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1.5 font-semibold ${
                                  d.enabled ? 'text-emerald-400' : 'text-slate-500'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{d.enabled ? 'Enforced' : 'Paused'}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleToggleDomain(d.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                                >
                                  {d.enabled ? (
                                    <>
                                      <PauseCircle className="h-3.5 w-3.5" />
                                      <span>Pause</span>
                                    </>
                                  ) : (
                                    <>
                                      <PlayCircle className="h-3.5 w-3.5" />
                                      <span>Enable</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteDomain(d.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                                  aria-label={`Remove ${d.domain}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Premium Ad-Free / Family Safe DNS Add-on */}
          {activeTab === 'adfree-upsell' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder="Search subscriber name, PPPoE ID, phone, or IP..."
                    className="w-full rounded-xl border border-slate-800 bg-[#090f1d] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1">
                  {(['ALL', 'Ad-Free & Safe DNS', 'Standard DNS'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierFilter(tier)}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                        tierFilter === tier ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tier === 'ALL' ? 'All Subscribers' : tier}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#090f1d]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800/90 bg-[#060a14] text-[11px] font-semibold text-slate-400">
                        <th className="px-4 py-3">Subscriber &amp; PPPoE ID</th>
                        <th className="px-4 py-3">POP &amp; Package</th>
                        <th className="px-4 py-3">Assigned DNS Profile</th>
                        <th className="px-4 py-3 text-right">Ads / Trackers Blocked (24h)</th>
                        <th className="px-4 py-3 text-right">Toggle Add-On (+৳100/mo)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredSubscribers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                            No subscribers match this DNS filter.
                          </td>
                        </tr>
                      ) : (
                        filteredSubscribers.map((sub) => {
                          const isPremium = sub.dnsProfile === 'Ad-Free & Safe DNS';
                          const isSaving = updatingSubId === sub.subscriberId;
                          return (
                            <tr key={sub.subscriberId} className="hover:bg-slate-800/30">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-white">{sub.fullName}</div>
                                <div className="font-mono text-[11px] text-slate-400">
                                  {sub.userId} · {sub.liveIp}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="text-slate-200">{sub.packageName}</div>
                                <div className="text-[11px] text-slate-400">{sub.popName}</div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-semibold ${
                                    isPremium ? 'text-emerald-400' : 'text-slate-400'
                                  }`}
                                >
                                  {isPremium ? (
                                    <Sparkles className="h-3.5 w-3.5" />
                                  ) : (
                                    <Globe className="h-3.5 w-3.5" />
                                  )}
                                  <span>{sub.dnsProfile}</span>
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200">
                                {isPremium ? sub.adsBlocked24h.toLocaleString() : '—'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() =>
                                    void handleSwitchSubscriberDns(
                                      sub.subscriberId,
                                      isPremium ? 'Standard DNS' : 'Ad-Free & Safe DNS'
                                    )
                                  }
                                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                                    isPremium
                                      ? 'border border-slate-700 text-slate-300 hover:border-rose-400 hover:text-rose-200'
                                      : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                                  }`}
                                >
                                  {isSaving
                                    ? 'Syncing...'
                                    : isPremium
                                      ? 'Switch to Standard'
                                      : 'Enable Ad-Free DNS'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Linux PowerDNS Recursor + RPZ Config Generator */}
          {activeTab === 'linux-config' && (
            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#060a14] px-5 py-3">
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090f1d] p-0.5">
                  {(
                    [
                      { id: 'recursor', label: 'recursor.conf' },
                      { id: 'lua', label: 'rpz.lua' },
                      { id: 'rpz', label: 'btrc-compliance.rpz' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setConfigSubTab(item.id)}
                      className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                        configSubTab === item.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const content =
                        configSubTab === 'recursor'
                          ? generatedConfigs.recursorConf
                          : configSubTab === 'lua'
                            ? generatedConfigs.rpzLua
                            : generatedConfigs.rpzZoneFile;
                      void copyConfig(configSubTab, content);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                  >
                    {copiedKey === configSubTab ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === configSubTab ? 'Copied!' : 'Copy File'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const map = {
                        recursor: { name: 'recursor.conf', text: generatedConfigs.recursorConf },
                        lua: { name: 'rpz.lua', text: generatedConfigs.rpzLua },
                        rpz: { name: 'btrc-compliance.rpz', text: generatedConfigs.rpzZoneFile },
                      };
                      const picked = map[configSubTab];
                      downloadFile(picked.name, picked.text);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <pre className="max-h-[460px] overflow-auto bg-[#050811] p-5 font-mono text-xs leading-relaxed text-emerald-200">
                {configSubTab === 'recursor'
                  ? generatedConfigs.recursorConf
                  : configSubTab === 'lua'
                    ? generatedConfigs.rpzLua
                    : generatedConfigs.rpzZoneFile}
              </pre>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
