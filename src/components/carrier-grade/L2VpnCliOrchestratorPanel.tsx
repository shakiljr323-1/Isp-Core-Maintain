import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Layers, Network, Terminal } from 'lucide-react';
import type { MikrotikRouter } from '../../types';

interface L2VpnCliOrchestratorPanelProps {
  routers: MikrotikRouter[];
}

type L2Protocol = 'VXLAN' | 'EoIP' | 'MPLS VPLS';
type CliPlatform = 'routeros' | 'juniper';

function cleanCli(v: string, fallback: string): string {
  const s = v.replace(/[\r\n;`$"'\\]/g, '').trim();
  return s || fallback;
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

export const L2VpnCliOrchestratorPanel: React.FC<L2VpnCliOrchestratorPanelProps> = ({
  routers,
}) => {
  const [protocol, setProtocol] = useState<L2Protocol>('VXLAN');
  const [platform, setPlatform] = useState<CliPlatform>('routeros');
  const [tenantType, setTenantType] = useState<'Corporate Branch' | 'White-Label Sub-ISP Reseller'>(
    'White-Label Sub-ISP Reseller'
  );
  const [siteAId, setSiteAId] = useState(routers[0]?.id || 'rt-a');
  const [siteBId, setSiteBId] = useState(routers[1]?.id || routers[0]?.id || 'rt-b');
  const [tunnelName, setTunnelName] = useState('l2vpn-reseller-mirpur');
  const [vniOrTunnelId, setVniOrTunnelId] = useState('5100');
  const [vlanId, setVlanId] = useState('2150');
  const [mtu, setMtu] = useState('1500');
  const [copiedSide, setCopiedSide] = useState<'A' | 'B' | null>(null);

  const siteA = routers.find((r) => r.id === siteAId) || {
    identity: 'CORE-POP-GULSHAN',
    host: '103.118.42.10',
  };
  const siteB = routers.find((r) => r.id === siteBId) || {
    identity: 'EDGE-POP-UTTARA',
    host: '103.118.42.22',
  };

  const scripts = useMemo(() => {
    const name = cleanCli(tunnelName, 'l2vpn-p2p');
    const idNum = Math.max(1, Math.min(16777215, Number(vniOrTunnelId) || 5100));
    const vlan = Math.max(2, Math.min(4094, Number(vlanId) || 2150));
    const mtuVal = Math.max(1400, Math.min(9000, Number(mtu) || 1500));
    const ipA = cleanCli(siteA.host, '103.118.42.10');
    const ipB = cleanCli(siteB.host, '103.118.42.22');

    if (platform === 'routeros') {
      if (protocol === 'VXLAN') {
        const buildSide = (localName: string, remoteIp: string) =>
          `# MikroTik RouterOS v7 — ${protocol} Point-to-Point L2VPN (${localName})
# Tenant: ${tenantType} | Service VLAN: ${vlan} | VNI: ${idNum}
/interface vxlan add name="${name}" vni=${idNum} port=4789 mtu=${mtuVal} dont-fragment=disabled
/interface vxlan vteps add interface="${name}" remote-ip=${remoteIp}
/interface bridge add name="br-${name}" vlan-filtering=yes
/interface bridge port add bridge="br-${name}" interface="${name}"
/interface vlan add name="vlan${vlan}-${name}" vlan-id=${vlan} interface="br-${name}"`;
        return {
          siteA: buildSide(siteA.identity, ipB),
          siteB: buildSide(siteB.identity, ipA),
        };
      }

      if (protocol === 'EoIP') {
        const eoipId = Math.min(65535, idNum);
        const buildSide = (localName: string, localIp: string, remoteIp: string) =>
          `# MikroTik RouterOS v7 — EoIP Layer-2 Tunnel (${localName})
# Tenant: ${tenantType} | Service VLAN: ${vlan} | Tunnel-ID: ${eoipId}
/interface eoip add name="${name}" local-address=${localIp} remote-address=${remoteIp} tunnel-id=${eoipId} mtu=${mtuVal} clamp-tcp-mss=yes
/interface bridge add name="br-${name}"
/interface bridge port add bridge="br-${name}" interface="${name}"
/interface vlan add name="vlan${vlan}-${name}" vlan-id=${vlan} interface="br-${name}"`;
        return {
          siteA: buildSide(siteA.identity, ipA, ipB),
          siteB: buildSide(siteB.identity, ipB, ipA),
        };
      }

      // MPLS VPLS
      const buildSide = (localName: string, remoteIp: string) =>
        `# MikroTik RouterOS v7 — MPLS VPLS Pseudowire (${localName})
# Tenant: ${tenantType} | Service VLAN: ${vlan} | VPLS-ID: 1:${idNum}
/interface vpls add name="${name}" remote-peer=${remoteIp} vpls-id=1:${idNum} pw-l2mtu=${mtuVal} disabled=no
/interface bridge add name="br-${name}"
/interface bridge port add bridge="br-${name}" interface="${name}"
/interface vlan add name="vlan${vlan}-${name}" vlan-id=${vlan} interface="br-${name}"`;
      return {
        siteA: buildSide(siteA.identity, ipB),
        siteB: buildSide(siteB.identity, ipA),
      };
    }

    // Juniper BNG / MX Junos
    const buildJunos = (localName: string, localIp: string, remoteIp: string) =>
      `# Juniper MX / BNG — ${protocol} L2VPN Circuit (${localName})
# Tenant: ${tenantType} | VLAN: ${vlan} | ID: ${idNum}
set routing-instances ${name} instance-type ${protocol === 'VXLAN' ? 'evpn' : 'vpls'}
set routing-instances ${name} vlan-id ${vlan}
set routing-instances ${name} route-distinguisher ${localIp}:${idNum}
set routing-instances ${name} vrf-target target:65100:${idNum}
${
  protocol === 'VXLAN'
    ? `set routing-instances ${name} vxlan vni ${idNum}\nset routing-instances ${name} vxlan ingress-node-replication`
    : `set routing-instances ${name} protocols vpls neighbor ${remoteIp} pseudowire-status-tlv`
}`;
    return {
      siteA: buildJunos(siteA.identity, ipA, ipB),
      siteB: buildJunos(siteB.identity, ipB, ipA),
    };
  }, [protocol, platform, tenantType, tunnelName, vniOrTunnelId, vlanId, mtu, siteA, siteB]);

  const copySide = (side: 'A' | 'B', content: string) => {
    void navigator.clipboard.writeText(content);
    setCopiedSide(side);
    window.setTimeout(() => setCopiedSide(null), 1600);
  };

  return (
    <div className="noc-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Layers className="h-4 w-4 text-cyan-400" />
            <span>Point-to-Point L2VPN CLI Orchestrator (VXLAN · EoIP · MPLS VPLS)</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Generate isolated POP-to-POP Layer-2 tunnel scripts for corporate branches or white-label sub-ISP resellers in 1 click
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080d18] p-1">
          {(['VXLAN', 'EoIP', 'MPLS VPLS'] as L2Protocol[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setProtocol(p)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                protocol === p ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Builder Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">POP Router A (Headend)</label>
          <select
            value={siteAId}
            onChange={(e) => setSiteAId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
          >
            {routers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.identity} ({r.host})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">POP Router B (Remote)</label>
          <select
            value={siteBId}
            onChange={(e) => setSiteBId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
          >
            {routers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.identity} ({r.host})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Circuit Target</label>
          <select
            value={tenantType}
            onChange={(e) =>
              setTenantType(
                e.target.value as 'Corporate Branch' | 'White-Label Sub-ISP Reseller'
              )
            }
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
          >
            <option value="White-Label Sub-ISP Reseller">Sub-ISP Reseller</option>
            <option value="Corporate Branch">Corporate Branch</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Interface Name</label>
          <input
            type="text"
            value={tunnelName}
            onChange={(e) => setTunnelName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">
            {protocol === 'VXLAN' ? 'VNI' : protocol === 'EoIP' ? 'Tunnel ID' : 'VPLS ID'} / VLAN
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              value={vniOrTunnelId}
              onChange={(e) => setVniOrTunnelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2 py-2 font-mono text-xs text-white tabular-nums"
            />
            <input
              type="number"
              value={vlanId}
              onChange={(e) => setVlanId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2 py-2 font-mono text-xs text-cyan-300 tabular-nums"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">CLI Target / MTU</label>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as CliPlatform)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2 py-2 text-xs text-white"
            >
              <option value="routeros">RouterOS</option>
              <option value="juniper">Junos</option>
            </select>
            <input
              type="number"
              value={mtu}
              onChange={(e) => setMtu(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2 py-2 font-mono text-xs text-white tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Dual Site-A / Site-B Generated CLI Scripts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(
          [
            { side: 'A' as const, title: `Site A — ${siteA.identity} (${siteA.host})`, code: scripts.siteA },
            { side: 'B' as const, title: `Site B — ${siteB.identity} (${siteB.host})`, code: scripts.siteB },
          ] as const
        ).map((item) => (
          <div
            key={item.side}
            className="rounded-xl border border-slate-800 bg-[#060a12] overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono text-cyan-300">
                <Terminal className="h-3.5 w-3.5" />
                <span>{item.title}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copySide(item.side, item.code)}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                >
                  {copiedSide === item.side ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedSide === item.side ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadText(
                      `${cleanCli(tunnelName, 'l2vpn')}-site-${item.side.toLowerCase()}.${platform === 'routeros' ? 'rsc' : 'conf'}`,
                      item.code
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                >
                  <Download className="h-3 w-3" />
                  <span>Save</span>
                </button>
              </div>
            </div>
            <pre className="overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
              {item.code}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
};
