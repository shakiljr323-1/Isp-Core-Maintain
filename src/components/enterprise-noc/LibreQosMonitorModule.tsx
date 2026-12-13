import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  Gamepad2,
  Gauge,
  RefreshCw,
  Sliders,
  Terminal,
  Zap,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type { BufferbloatGrade, LibreQosNodeMetric, LibreQosOverviewPayload } from './types';

interface LibreQosMonitorModuleProps {
  token: string;
  onToast?: (msg: string) => void;
}

type QoeTab = 'monitor' | 'linux-setup';

function gradeColor(grade: BufferbloatGrade): string {
  if (grade === 'A+') return 'text-emerald-400';
  if (grade === 'A') return 'text-cyan-300';
  if (grade === 'B') return 'text-amber-300';
  return 'text-rose-400';
}

function downloadText(filename: string, content: string) {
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

export const LibreQosMonitorModule: React.FC<LibreQosMonitorModuleProps> = ({
  token,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<QoeTab>('monitor');
  const [overview, setOverview] = useState<LibreQosOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [savingNodeId, setSavingNodeId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [draftEngine, setDraftEngine] = useState<LibreQosNodeMetric['qdiscEngine']>('CAKE diffserv4');
  const [draftXdp, setDraftXdp] = useState(true);
  const [draftDown, setDraftDown] = useState('4000');
  const [draftUp, setDraftUp] = useState('1500');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await ispApi.getLibreQosOverview(token);
      setOverview(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load LibreQoS QoE metrics.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleRunProbe = async (nodeId?: string) => {
    setProbing(true);
    try {
      const res = await ispApi.probeLibreQos(token, nodeId);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'QoE probe failed.');
    } finally {
      setProbing(false);
    }
  };

  const openTuneRow = (node: LibreQosNodeMetric) => {
    if (editingNodeId === node.id) {
      setEditingNodeId(null);
      return;
    }
    setEditingNodeId(node.id);
    setDraftEngine(node.qdiscEngine);
    setDraftXdp(node.xdpEnabled);
    setDraftDown(String(node.ceilingDownMbps));
    setDraftUp(String(node.ceilingUpMbps));
  };

  const handleSaveNodeTuning = async (nodeId: string) => {
    setSavingNodeId(nodeId);
    try {
      const res = await ispApi.updateLibreQosNode(token, nodeId, {
        qdiscEngine: draftEngine,
        xdpEnabled: draftXdp,
        ceilingDownMbps: Number(draftDown),
        ceilingUpMbps: Number(draftUp),
      });
      setOverview(res.overview);
      setEditingNodeId(null);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to update shaper node.');
    } finally {
      setSavingNodeId(null);
    }
  };

  const gamingAverages = useMemo(() => {
    const nodes = overview?.nodes || [];
    const n = Math.max(1, nodes.length);
    return {
      valorant: Math.round(nodes.reduce((s, x) => s + x.gamingPings.valorantSgMs, 0) / n),
      pubg: Math.round(nodes.reduce((s, x) => s + x.gamingPings.pubgSgMs, 0) / n),
      cs2: Math.round(nodes.reduce((s, x) => s + x.gamingPings.cs2SgMs, 0) / n),
      freeFire: Math.round(nodes.reduce((s, x) => s + x.gamingPings.freeFireMs, 0) / n),
    };
  }, [overview?.nodes]);

  const linuxSetupGuide = useMemo(() => {
    const nicIsp = overview?.bridgeInterfaces.ispSideNic.split(' ')[0] || 'ens1f0';
    const nicNet = overview?.bridgeInterfaces.internetSideNic.split(' ')[0] || 'ens1f1';
    const networkJson = JSON.stringify(
      Object.fromEntries(
        (overview?.nodes || []).map((n) => [
          n.nodeName,
          {
            downloadBandwidthMbps: n.ceilingDownMbps,
            uploadBandwidthMbps: n.ceilingUpMbps,
          },
        ])
      ),
      null,
      2
    );

    const installScript = `# Ubuntu 24.04 LTS — Inline Transparent eBPF-XDP + CAKE Bridge (LibreQoS)
# Place inline between Core BNG (MikroTik/Juniper) and Upstream Edge Router
sudo apt update && sudo apt install -y python3-pip clang llvm libelf-dev linux-tools-common bpftool

# 1. Disable NIC offloading on bridge pair for accurate CAKE pacing
sudo ethtool -K ${nicIsp} gro off gso off tso off
sudo ethtool -K ${nicNet} gro off gso off tso off

# 2. Configure /etc/lqos.conf
cat << 'EOF' | sudo tee /etc/lqos.conf
[bridge]
use_xdp_bridge = true
to_internet = "${nicNet}"
to_network = "${nicIsp}"

[queues]
default_sqm = "cake diffserv4"
upstream_bandwidth_capacity_download_mbps = ${overview?.bridgeInterfaces.maxCircuitMbps || 10000}
upstream_bandwidth_capacity_upload_mbps = ${overview?.bridgeInterfaces.maxCircuitMbps || 10000}
EOF

# 3. Start LibreQoS eBPF-XDP Daemon & Scheduler
sudo systemctl enable --now lqosd lqos_scheduler`;

    return { installScript, networkJson };
  }, [overview]);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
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
              <Gauge className="h-3.5 w-3.5" />
              <span>CAKE / eBPF-XDP Active Queue Management</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {overview ? `${overview.summary.xdpActiveNodes}/${overview.summary.totalNodes} XDP Accelerated` : 'Loading...'}
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            LibreQoS · Gaming Ping &amp; Bufferbloat QoE Monitor
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monitor'}
              onClick={() => setActiveTab('monitor')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'monitor' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Live QoE &amp; CAKE Nodes</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'linux-setup'}
              onClick={() => setActiveTab('linux-setup')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'linux-setup' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Linux Bridge Setup Guide</span>
            </button>
          </div>

          <button
            type="button"
            disabled={probing}
            onClick={() => void handleRunProbe()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
            <span>{probing ? 'Probing...' : 'Run QoE Probe'}</span>
          </button>
        </div>
      </div>

      {loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5">
          <div className="text-xs text-rose-200">{loadError}</div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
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
        activeTab === 'monitor' ? (
          <div className="space-y-6">
            {/* 4 Primary QoE KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
                <div className="text-xs text-slate-400">Overall Bufferbloat Score</div>
                <div className={`mt-2 font-mono text-3xl font-bold ${gradeColor(overview.summary.overallGrade)}`}>
                  {overview.summary.overallGrade}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  CAKE diffserv4 prioritizes gaming &amp; VoIP packets
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
                <div className="text-xs text-slate-400">Loaded Latency &amp; Jitter</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                  {overview.summary.avgLoadedLatencyMs} ms
                  <span className="ml-2 text-xs font-normal text-slate-400">
                    ± {overview.summary.avgJitterMs} ms
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Measured under peak evening download saturation
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
                <div className="text-xs text-slate-400">TCP Retransmission Rate</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-300">
                  {overview.summary.avgRetransmitPct}%
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Target &lt; 0.50% for zero packet-loss gaming
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
                <div className="text-xs text-slate-400">Active Shaped Throughput</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-300">
                  {overview.summary.totalShapedGbps} Gbps
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Inline transparent bridge · zero NAT overhead
                </div>
              </div>
            </div>

            {/* Gaming Ping Summary Bar */}
            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                <Gamepad2 className="h-4 w-4 text-amber-300" />
                <span>Live Gaming Server RTT (Singapore &amp; Regional)</span>
              </div>
              <div className="flex flex-wrap items-center gap-5 font-mono text-xs tabular-nums">
                <span className="text-slate-300">
                  Valorant SG: <strong className="text-emerald-400">{gamingAverages.valorant} ms</strong>
                </span>
                <span className="text-slate-300">
                  PUBG SG: <strong className="text-emerald-400">{gamingAverages.pubg} ms</strong>
                </span>
                <span className="text-slate-300">
                  CS2 SG: <strong className="text-cyan-300">{gamingAverages.cs2} ms</strong>
                </span>
                <span className="text-slate-300">
                  Free Fire: <strong className="text-emerald-400">{gamingAverages.freeFire} ms</strong>
                </span>
              </div>
            </div>

            {/* Per-Node CAKE / eBPF-XDP Telemetry Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#090f1d]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800/90 bg-[#060a14] text-[11px] font-semibold text-slate-400">
                      <th className="px-4 py-3">AP / PON / POP Node</th>
                      <th className="px-4 py-3">Shaper Engine</th>
                      <th className="px-4 py-3 text-right">Throughput / Cap</th>
                      <th className="px-4 py-3 text-right">Idle → Loaded RTT</th>
                      <th className="px-4 py-3 text-right">Jitter / Retx</th>
                      <th className="px-4 py-3 text-center">Grade</th>
                      <th className="px-4 py-3 text-right">Tune</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {overview.nodes.map((node) => {
                      const isEditing = editingNodeId === node.id;
                      return (
                        <React.Fragment key={node.id}>
                          <tr className="hover:bg-slate-800/30">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{node.nodeName}</div>
                              <div className="text-[11px] text-slate-400">
                                {node.nodeType} · {node.popName} · {node.activeSubscribers} subs
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-mono text-slate-200">{node.qdiscEngine}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {node.xdpEnabled ? 'eBPF-XDP Active' : 'Standard Kernel TC'}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              <div className="text-white">
                                ↓{node.downlinkMbps} / ↑{node.uplinkMbps} Mbps
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Cap {node.ceilingDownMbps} / {node.ceilingUpMbps} Mbps
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              <div className="text-slate-200">
                                {node.idleLatencyMs} → {node.loadedLatencyMs} ms
                              </div>
                              <div className="text-[11px] text-amber-300">
                                +{node.bufferbloatDeltaMs} ms bloat
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              <div className="text-slate-200">{node.jitterMs} ms</div>
                              <div className="text-[11px] text-slate-400">{node.tcpRetransmitPct}% retx</div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`font-mono text-base font-bold ${gradeColor(node.bufferbloatGrade)}`}>
                                {node.bufferbloatGrade}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openTuneRow(node)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200 whitespace-nowrap cursor-pointer"
                              >
                                <Sliders className="h-3 w-3" />
                                <span>{isEditing ? 'Close' : 'Tune CAKE'}</span>
                              </button>
                            </td>
                          </tr>

                          {isEditing && (
                            <tr className="bg-[#060a14]">
                              <td colSpan={7} className="px-5 py-4">
                                <div className="grid gap-3 sm:grid-cols-5 items-end">
                                  <label className="space-y-1">
                                    <span className="text-[11px] font-medium text-slate-400">Queue Discipline</span>
                                    <select
                                      value={draftEngine}
                                      onChange={(e) =>
                                        setDraftEngine(e.target.value as LibreQosNodeMetric['qdiscEngine'])
                                      }
                                      className="w-full rounded-lg border border-slate-700 bg-[#0b1120] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                                    >
                                      <option value="CAKE diffserv4">CAKE diffserv4 (Gaming QoS)</option>
                                      <option value="CAKE besteffort">CAKE besteffort</option>
                                      <option value="fq_codel">fq_codel</option>
                                    </select>
                                  </label>

                                  <label className="space-y-1">
                                    <span className="text-[11px] font-medium text-slate-400">Downlink Ceiling (Mbps)</span>
                                    <input
                                      type="number"
                                      min={100}
                                      max={40000}
                                      value={draftDown}
                                      onChange={(e) => setDraftDown(e.target.value)}
                                      className="w-full rounded-lg border border-slate-700 bg-[#0b1120] px-2.5 py-2 font-mono text-xs tabular-nums text-white focus:border-amber-400 focus:outline-none"
                                    />
                                  </label>

                                  <label className="space-y-1">
                                    <span className="text-[11px] font-medium text-slate-400">Uplink Ceiling (Mbps)</span>
                                    <input
                                      type="number"
                                      min={50}
                                      max={20000}
                                      value={draftUp}
                                      onChange={(e) => setDraftUp(e.target.value)}
                                      className="w-full rounded-lg border border-slate-700 bg-[#0b1120] px-2.5 py-2 font-mono text-xs tabular-nums text-white focus:border-amber-400 focus:outline-none"
                                    />
                                  </label>

                                  <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 text-xs text-slate-200 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={draftXdp}
                                      onChange={(e) => setDraftXdp(e.target.checked)}
                                      className="h-4 w-4 rounded accent-amber-400"
                                    />
                                    <span>eBPF-XDP FastPath</span>
                                  </label>

                                  <button
                                    type="button"
                                    disabled={savingNodeId === node.id}
                                    onClick={() => void handleSaveNodeTuning(node.id)}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Zap className="h-3.5 w-3.5" />
                                    <span>{savingNodeId === node.id ? 'Applying...' : 'Apply Shaper'}</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: LibreQoS Linux Bridge Server Setup Guide */
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#060a14] px-5 py-3">
                <span className="font-mono text-xs font-semibold text-amber-200">
                  Ubuntu 24.04 Inline eBPF-XDP + CAKE Bridge Deployment (lqos.conf)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('install', linuxSetupGuide.installScript)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                  >
                    {copiedKey === 'install' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'install' ? 'Copied' : 'Copy Script'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadText('install-libreqos-bridge.sh', linuxSetupGuide.installScript)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .sh</span>
                  </button>
                </div>
              </div>
              <pre className="overflow-x-auto bg-[#050811] p-5 font-mono text-xs leading-relaxed text-emerald-200">
                {linuxSetupGuide.installScript}
              </pre>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#060a14] px-5 py-3">
                <span className="font-mono text-xs font-semibold text-cyan-200">
                  /opt/libreqos/src/network.json (Auto-Generated from Your Nodes)
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('netjson', linuxSetupGuide.networkJson)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400 hover:text-cyan-200 cursor-pointer"
                >
                  {copiedKey === 'netjson' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'netjson' ? 'Copied' : 'Copy network.json'}</span>
                </button>
              </div>
              <pre className="overflow-x-auto bg-[#050811] p-5 font-mono text-xs leading-relaxed text-slate-200">
                {linuxSetupGuide.networkJson}
              </pre>
            </div>
          </div>
        )
      ) : null}
    </div>
  );
};
