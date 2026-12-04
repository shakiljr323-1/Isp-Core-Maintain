import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calculator,
  Copy,
  Cpu,
  Play,
  RotateCcw,
  Terminal,
  Wrench,
} from 'lucide-react';
import { AcademyShellType } from '../types';

// ============================================================================
// 1. BUILT-IN IPv4 / IPv6 SUBNET & VLSM CALCULATOR (CCNA 200-301 LAB)
// ============================================================================
function parseIpv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let val = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    val = (val << 8) | n;
  }
  return val >>> 0;
}

function intToIpv4(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

function intToBinaryOctets(num: number): string {
  return [24, 16, 8, 0]
    .map((shift) => ((num >>> shift) & 255).toString(2).padStart(8, '0'))
    .join('.');
}

function classifyIpv4Scope(num: number): string {
  const a = (num >>> 24) & 255;
  const b = (num >>> 16) & 255;
  if (a === 10) return 'RFC 1918 Private (Class A)';
  if (a === 172 && b >= 16 && b <= 31) return 'RFC 1918 Private (Class B)';
  if (a === 192 && b === 168) return 'RFC 1918 Private (Class C)';
  if (a === 100 && b >= 64 && b <= 127) return 'RFC 6598 Shared CGNAT (ISP PPPoE)';
  if (a === 127) return 'Loopback (127.0.0.0/8)';
  if (a === 169 && b === 254) return 'Link-Local APIPA / AWS VPN Tunnel';
  if (a >= 224 && a <= 239) return 'Class D Multicast (OSPF / IPTV)';
  return 'Public Routable IPv4 (BGP / DIA)';
}

function expandIpv6(raw: string): string[] | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  const halves = clean.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  if (halves.length === 1 && left.length !== 8) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;
  const full = [...left, ...Array(missing).fill('0'), ...right];
  if (full.length !== 8) return null;
  for (const h of full) {
    if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
  }
  return full.map((h) => h.padStart(4, '0'));
}

export const SubnetCalculatorLab: React.FC<{ onCopy?: (msg: string) => void }> = ({ onCopy }) => {
  const [ipMode, setIpMode] = useState<'ipv4' | 'ipv6'>('ipv4');
  const [ipv4Input, setIpv4Input] = useState('103.148.220.65');
  const [ipv4Cidr, setIpv4Cidr] = useState(26);
  const [vlsmSplit, setVlsmSplit] = useState<2 | 4 | 8>(4);

  const [ipv6Input, setIpv6Input] = useState('2406:d400:10::1');
  const [ipv6Prefix, setIpv6Prefix] = useState(48);

  const ipv4Calc = useMemo(() => {
    const ipInt = parseIpv4ToInt(ipv4Input);
    if (ipInt === null) return null;
    const mask = ipv4Cidr === 0 ? 0 : (0xffffffff << (32 - ipv4Cidr)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const totalAddresses = Math.pow(2, 32 - ipv4Cidr);
    const usableHosts =
      ipv4Cidr === 32 ? 1 : ipv4Cidr === 31 ? 2 : Math.max(0, totalAddresses - 2);
    const firstUsable =
      ipv4Cidr >= 31 ? intToIpv4(network) : intToIpv4((network + 1) >>> 0);
    const lastUsable =
      ipv4Cidr >= 31 ? intToIpv4(broadcast) : intToIpv4((broadcast - 1) >>> 0);

    const extraBits = Math.log2(vlsmSplit);
    const childCidr = ipv4Cidr + extraBits;
    const children: Array<{ index: number; cidr: string; range: string; hosts: number }> = [];
    if (childCidr <= 30) {
      const childSize = Math.pow(2, 32 - childCidr);
      for (let i = 0; i < vlsmSplit; i++) {
        const cNet = (network + i * childSize) >>> 0;
        const cBcast = (cNet + childSize - 1) >>> 0;
        children.push({
          index: i + 1,
          cidr: `${intToIpv4(cNet)}/${childCidr}`,
          range: `${intToIpv4((cNet + 1) >>> 0)} – ${intToIpv4((cBcast - 1) >>> 0)}`,
          hosts: Math.max(0, childSize - 2),
        });
      }
    }

    return {
      network: intToIpv4(network),
      broadcast: intToIpv4(broadcast),
      mask: intToIpv4(mask),
      wildcard: intToIpv4(wildcard),
      binaryMask: intToBinaryOctets(mask),
      firstUsable,
      lastUsable,
      totalAddresses,
      usableHosts,
      scope: classifyIpv4Scope(network),
      children,
      childCidr,
    };
  }, [ipv4Input, ipv4Cidr, vlsmSplit]);

  const ipv6Calc = useMemo(() => {
    const groups = expandIpv6(ipv6Input);
    if (!groups) return null;
    const bits = groups.map((g) => parseInt(g, 16).toString(2).padStart(16, '0')).join('');
    const netBits = bits.slice(0, ipv6Prefix).padEnd(128, '0');
    const lastBits = bits.slice(0, ipv6Prefix).padEnd(128, '1');
    const bitsToGroups = (b: string) =>
      Array.from({ length: 8 }, (_, idx) =>
        parseInt(b.slice(idx * 16, (idx + 1) * 16), 2)
          .toString(16)
          .padStart(4, '0')
      ).join(':');

    const slash64Count =
      ipv6Prefix <= 64 ? BigInt(2) ** BigInt(64 - ipv6Prefix) : BigInt(0);
    const slash56Count =
      ipv6Prefix <= 56 ? BigInt(2) ** BigInt(56 - ipv6Prefix) : BigInt(0);

    return {
      expanded: groups.join(':'),
      networkPrefix: `${bitsToGroups(netBits)}/${ipv6Prefix}`,
      lastAddress: bitsToGroups(lastBits),
      slash64Count: slash64Count.toLocaleString(),
      slash56Count: slash56Count.toLocaleString(),
    };
  }, [ipv6Input, ipv6Prefix]);

  const copySummary = () => {
    const text =
      ipMode === 'ipv4' && ipv4Calc
        ? `${ipv4Calc.network}/${ipv4Cidr} | Mask ${ipv4Calc.mask} | Wildcard ${ipv4Calc.wildcard} | Usable ${ipv4Calc.firstUsable} - ${ipv4Calc.lastUsable} (${ipv4Calc.usableHosts} hosts)`
        : ipv6Calc
          ? `${ipv6Calc.networkPrefix} | /64 Customer Subnets: ${ipv6Calc.slash64Count}`
          : '';
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    onCopy?.('Subnet specification copied to clipboard.');
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Calculator className="h-4 w-4 text-cyan-400" />
            <span>Interactive IPv4 / IPv6 Subnet & VLSM Calculator</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Plan POP point-to-point /30s, corporate DIA /29–/28 blocks, CGNAT pools, and APNIC IPv6 /48–/56 customer delegations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setIpMode('ipv4')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                ipMode === 'ipv4'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              IPv4 CIDR & VLSM
            </button>
            <button
              type="button"
              onClick={() => setIpMode('ipv6')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                ipMode === 'ipv6'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              IPv6 Prefix Planner
            </button>
          </div>
          <button
            type="button"
            onClick={copySummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/50 hover:text-white whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Result
          </button>
        </div>
      </div>

      {ipMode === 'ipv4' ? (
        <div className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-400">IPv4 Address</label>
              <input
                type="text"
                value={ipv4Input}
                onChange={(e) => setIpv4Input(e.target.value)}
                placeholder="103.148.220.65"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setIpv4Input('103.148.220.0');
                    setIpv4Cidr(24);
                  }}
                  className="underline decoration-slate-700 hover:text-cyan-300"
                >
                  Public /24
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setIpv4Input('100.64.10.1');
                    setIpv4Cidr(22);
                  }}
                  className="underline decoration-slate-700 hover:text-cyan-300"
                >
                  CGNAT /22
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setIpv4Input('172.16.99.1');
                    setIpv4Cidr(30);
                  }}
                  className="underline decoration-slate-700 hover:text-cyan-300"
                >
                  P2P /30
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>CIDR Prefix</span>
                <span className="font-mono text-cyan-300 tabular-nums">/{ipv4Cidr}</span>
              </div>
              <input
                type="range"
                min={8}
                max={32}
                value={ipv4Cidr}
                onChange={(e) => setIpv4Cidr(Number(e.target.value))}
                className="mt-3 w-full accent-cyan-400"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
                <span>/8</span>
                <span>/16</span>
                <span>/24</span>
                <span>/30</span>
                <span>/32</span>
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-400">VLSM Sub-Split</label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {([2, 4, 8] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setVlsmSplit(cnt)}
                    className={`rounded-lg border py-2 font-mono text-xs font-semibold transition-colors ${
                      vlsmSplit === cnt
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ÷{cnt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {ipv4Calc ? (
            <>
              <div className="grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-4">
                <div>
                  <div className="text-[11px] text-slate-500">Network ID</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                    {ipv4Calc.network}/{ipv4Cidr}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Broadcast Address</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums">
                    {ipv4Calc.broadcast}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Subnet Mask</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums">
                    {ipv4Calc.mask}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">OSPF / ACL Wildcard</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                    {ipv4Calc.wildcard}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[11px] text-slate-500">Usable Host Range</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                    {ipv4Calc.firstUsable} — {ipv4Calc.lastUsable}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Usable / Total IPs</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                    {ipv4Calc.usableHosts.toLocaleString()} / {ipv4Calc.totalAddresses.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">RFC Allocation Scope</div>
                  <div className="mt-0.5 text-xs font-medium text-slate-300">{ipv4Calc.scope}</div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-950/90 px-3 py-2 font-mono text-[11px] text-slate-400">
                Binary Mask: <span className="text-slate-200">{ipv4Calc.binaryMask}</span>
              </div>

              {ipv4Calc.children.length > 0 && (
                <div className="border-t border-slate-800/80 pt-4">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-medium text-slate-300">
                      VLSM Breakdown ({vlsmSplit} equal /{ipv4Calc.childCidr} subnets)
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {ipv4Calc.children[0].hosts.toLocaleString()} hosts each
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                          <th className="py-1.5 pr-3 font-medium">Block</th>
                          <th className="py-1.5 pr-3 font-medium">Subnet CIDR</th>
                          <th className="py-1.5 pr-3 font-medium">Usable Host Range</th>
                          <th className="py-1.5 text-right font-medium">Usable Hosts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                        {ipv4Calc.children.map((ch) => (
                          <tr key={ch.index} className="text-slate-300">
                            <td className="py-1.5 pr-3 text-slate-500">#{ch.index}</td>
                            <td className="py-1.5 pr-3 font-semibold text-cyan-300">{ch.cidr}</td>
                            <td className="py-1.5 pr-3">{ch.range}</td>
                            <td className="py-1.5 text-right tabular-nums">{ch.hosts.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              Enter a valid IPv4 address (for example: 103.148.220.65).
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-7">
              <label className="block text-xs font-medium text-slate-400">IPv6 Address / Prefix</label>
              <input
                type="text"
                value={ipv6Input}
                onChange={(e) => setIpv6Input(e.target.value)}
                placeholder="2406:d400:10::1"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>IPv6 Prefix Length</span>
                <span className="font-mono text-cyan-300 tabular-nums">/{ipv6Prefix}</span>
              </div>
              <input
                type="range"
                min={32}
                max={128}
                step={4}
                value={ipv6Prefix}
                onChange={(e) => setIpv6Prefix(Number(e.target.value))}
                className="mt-3 w-full accent-cyan-400"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
                <span>/32 (LIR)</span>
                <span>/48 (Site)</span>
                <span>/56 (Home)</span>
                <span>/64 (LAN)</span>
                <span>/128</span>
              </div>
            </div>
          </div>

          {ipv6Calc ? (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] text-slate-500">Expanded 128-Bit Address</div>
                <div className="mt-0.5 break-all font-mono text-xs text-slate-200">{ipv6Calc.expanded}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Network Prefix</div>
                <div className="mt-0.5 break-all font-mono text-xs font-semibold text-cyan-300">
                  {ipv6Calc.networkPrefix}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">End Address in Block</div>
                <div className="mt-0.5 break-all font-mono text-xs text-slate-300">
                  {ipv6Calc.lastAddress}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] text-slate-500">Available /64 LANs</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                    {ipv6Calc.slash64Count}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Available /56 Delegations</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                    {ipv6Calc.slash56Count}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              Enter a valid IPv6 address (for example: 2406:d400:10::1).
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. PRACTICE CLI TERMINAL SANDBOX (MIKROTIK ROUTEROS v7 / CISCO IOS / LINUX)
// ============================================================================
interface TerminalLine {
  id: number;
  kind: 'prompt' | 'output' | 'success' | 'error';
  text: string;
}

const QUICK_COMMANDS: Record<AcademyShellType, string[]> = {
  mikrotik: [
    '/ip address print',
    '/interface pppoe-server server print',
    '/routing bgp session print',
    '/ip firewall filter print',
    '/queue tree print',
    '/system resource print',
  ],
  cisco: [
    'show vlan brief',
    'show ip ospf neighbor',
    'show etherchannel summary',
    'show ip route',
    'show interfaces trunk',
  ],
  linux: [
    'systemctl status freeradius',
    'freeradius -XC',
    'radtest mirpur_user01 pass1234 127.0.0.1 0 testing123',
    'ss -tulnp',
    'ufw status verbose',
    'aws s3 ls s3://isp-core-dr-backups-sg/daily/',
  ],
};

function evaluateSimulatedCommand(
  shell: AcademyShellType,
  rawCmd: string,
  customRulesCount: { mikrotik: number; cisco: number; linux: number }
): { output: string; status: 'output' | 'success' | 'error'; mutated?: boolean } {
  const cmd = rawCmd.trim();
  const lower = cmd.toLowerCase();

  if (!cmd) return { output: '', status: 'output' };
  if (lower === 'help' || lower === '?') {
    if (shell === 'mikrotik') {
      return {
        status: 'output',
        output: [
          'MikroTik RouterOS v7.16.2 Practice Sandbox Commands:',
          '  /ip address print                    - Display interface IPv4 bindings',
          '  /interface pppoe-server server print - Inspect active BRAS PPPoE services',
          '  /routing bgp session print           - Check IIG & BDIX BGP peering state',
          '  /routing ospf neighbor print         - Verify regional POP OSPF adjacencies',
          '  /ip firewall raw print               - Inspect stateless DDoS raw drops',
          '  /ip firewall filter print            - Inspect active input/forward rules',
          '  /queue tree print                    - View PCQ subscriber queue hierarchy',
          '  /ip ipsec active-peers print         - Verify AWS Site-to-Site IPsec tunnels',
          '  /system resource print               - Check CCR2216 CPU, RAM & uptime',
          '  Any /ip, /routing, /ppp, /interface, /queue add|set|disable command is accepted.',
        ].join('\n'),
      };
    }
    if (shell === 'cisco') {
      return {
        status: 'output',
        output: [
          'Cisco IOS XE 17.9 Practice Sandbox Commands:',
          '  show vlan brief                      - Display VLAN database & access ports',
          '  show interfaces trunk                - Verify 802.1Q trunking & allowed VLANs',
          '  show etherchannel summary            - Check LACP (802.3ad) uplink bundles',
          '  show ip ospf neighbor                - Inspect OSPF FULL / EXSTART adjacencies',
          '  show ip route                        - View core RIB routing table',
          '  show running-config                  - Print active distribution switch config',
          '  enable | configure terminal | vlan <id> | interface <port> | ping <ip>',
        ].join('\n'),
      };
    }
    return {
      status: 'output',
      output: [
        'Linux RHEL 9 / Ubuntu 24.04 ISP Server Sandbox Commands:',
        '  systemctl status freeradius          - Inspect AAA daemon health',
        '  freeradius -XC                       - Dry-run FreeRADIUS config validation',
        '  radtest <user> <pass> 127.0.0.1 0 <secret> - Test live Access-Accept',
        '  ss -tulnp                            - List open TCP/UDP server sockets',
        '  ufw status verbose                   - Audit firewall rules',
        '  sshd -t                              - Validate OpenSSH hardening syntax',
        '  journalctl -u freeradius -n 25       - Tail recent RADIUS authentication logs',
        '  aws s3 ls s3://isp-core-dr-backups-sg/daily/ - Inspect AWS S3 DR backups',
      ].join('\n'),
    };
  }

  // --- MIKROTIK ROUTEROS v7 ---
  if (shell === 'mikrotik') {
    if (lower.startsWith('/ip address print')) {
      return {
        status: 'output',
        output: `Flags: D - DYNAMIC
Columns: ADDRESS, NETWORK, INTERFACE
 #   ADDRESS            NETWORK        INTERFACE
 0   10.255.0.1/32      10.255.0.1     lo-router-id
 1   103.148.220.2/30   103.148.220.0  sfp28-1-IIG-PRIMARY
 2   103.4.145.18/30    103.4.145.16   sfp28-2-BDIX-IX
 3   172.16.99.1/24     172.16.99.0    vlan99-olt-mgmt
 4   100.64.10.1/21     100.64.8.0     vlan201-olt-pon1`,
      };
    }
    if (lower.includes('pppoe-server') && lower.includes('print')) {
      return {
        status: 'output',
        output: `Flags: X - disabled
 0   service-name="CORE-BRAS-01" interface=vlan201-olt-pon1 max-mtu=1480 max-mru=1480
     default-profile=ISP-30M one-session-per-host=yes authentication=pap,chap,mschap2
 1   service-name="CORE-BRAS-02" interface=vlan202-olt-pon2 max-mtu=1480 max-mru=1480
     default-profile=ISP-50M one-session-per-host=yes authentication=pap,chap,mschap2`,
      };
    }
    if (lower.includes('bgp') && lower.includes('print')) {
      return {
        status: 'output',
        output: `Flags: E - established
 0 E name="IIG-SUMMIT-1" remote.address=103.148.220.1 .as=45123 local.as=138920
     uptime=41d12h18m prefix-count=948210 input.filter=IIG-IN output.filter=IIG-OUT
 1 E name="BDIX-IX-DHK"  remote.address=103.4.145.17 .as=38193 local.as=138920
     uptime=63d04h09m prefix-count=14280  input.filter=BDIX-IN
 2 E name="AWS-VGW-1"    remote.address=169.254.42.1 .as=64512 local.as=65001
     uptime=18d07h55m prefix-count=6      output.network=LOCAL-MGMT-NETS`,
      };
    }
    if (lower.includes('ospf') && lower.includes('print')) {
      return {
        status: 'output',
        output: `Flags: V - virtual; D - dynamic
 0 D instance=ospf-v2-core area=backbone address=10.254.1.2 router-id=10.255.0.2
     state="Full" state-changes=4 adjacency=29d18h11m bfd=up
 1 D instance=ospf-v2-core area=backbone address=10.254.1.6 router-id=10.255.0.3
     state="Full" state-changes=2 adjacency=54d02h40m bfd=up`,
      };
    }
    if (lower.includes('firewall filter print') || lower.includes('firewall raw print')) {
      return {
        status: 'output',
        output: `Flags: X - disabled, I - invalid; D - dynamic
 0    ;;; Block Open DNS/NTP/SSDP Amplification (raw)
      chain=prerouting action=drop protocol=udp in-interface-list=WAN dst-port=53,123,1900
 1    ;;; Drop Blacklisted SSH/Winbox Scanners
      chain=input action=drop protocol=tcp src-address-list=BRUTE_BLACKLIST dst-port=22,8291
 2    ;;; Allow Normal SYN Rate
      chain=forward action=accept tcp-flags=syn connection-state=new protocol=tcp limit=400,200:packet
      [+${customRulesCount.mikrotik} lab rule(s) committed in this sandbox session]`,
      };
    }
    if (lower.includes('queue tree print') || lower.includes('queue type print')) {
      return {
        status: 'output',
        output: `Flags: X - disabled, I - invalid
 0   name="ISP-DOWN-PCQ" parent=global packet-mark=sub-down-pkt queue=PCQ-DOWN max-limit=10G
 1   name="ISP-UP-PCQ"   parent=global packet-mark=sub-up-pkt   queue=PCQ-UP   max-limit=10G
 2   name="BDIX-CACHE"   parent=global packet-mark=bdix-pkt     queue=default  max-limit=20G`,
      };
    }
    if (lower.includes('ipsec') && lower.includes('print')) {
      return {
        status: 'output',
        output: `Flags: R - RESPONDER; N - NATT-PEER
 #    ID                   STATE        UPTIME      PH2-TOTAL REMOTE-ADDRESS  DYNAMIC-ADDRESS
 0    54.169.10.22         established  18d07h55m           2 54.169.10.22`,
      };
    }
    if (lower.includes('system resource print')) {
      return {
        status: 'output',
        output: `                   uptime: 63d14h22m19s
                  version: 7.16.2 (stable)
               board-name: CCR2216-1G-12XS-2XQ
                 cpu-load: 9%
              free-memory: 13.8GiB / 16.0GiB
             architecture: arm64`,
      };
    }
    if (
      lower.startsWith('/ip ') ||
      lower.startsWith('/ppp ') ||
      lower.startsWith('/routing ') ||
      lower.startsWith('/interface ') ||
      lower.startsWith('/queue ') ||
      lower.startsWith('/radius ')
    ) {
      return {
        status: 'success',
        mutated: true,
        output: `[RouterOS v7] Configuration committed cleanly (0 syntax errors). Run corresponding "print" command to inspect state.`,
      };
    }
    if (lower.startsWith('ping ')) {
      const host = cmd.split(/\s+/)[1] || '1.1.1.1';
      return {
        status: 'output',
        output: `  SEQ HOST                                     SIZE TTL TIME       STATUS
    0 ${host.padEnd(40)}   56  58 1ms420us
    1 ${host.padEnd(40)}   56  58 1ms390us
    2 ${host.padEnd(40)}   56  58 1ms440us
    sent=3 received=3 packet-loss=0% min-rtt=1ms390us avg-rtt=1ms416us`,
      };
    }
    return {
      status: 'error',
      output: `bad command name ${cmd.split(/\s+/)[0]} (type "help" for valid RouterOS v7 lab commands)`,
    };
  }

  // --- CISCO IOS XE ---
  if (shell === 'cisco') {
    if (lower.startsWith('show vlan')) {
      return {
        status: 'output',
        output: `VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi1/0/24
99   MGMT_OLT                         active    Te1/0/1, Te1/0/2, Po1
201  SUBSCRIBER_PPPOE_PON1            active    Te1/0/1, Te1/0/2, Po1
202  SUBSCRIBER_PPPOE_PON2            active    Te1/0/1, Te1/0/2, Po1`,
      };
    }
    if (lower.startsWith('show ip ospf neighbor') || lower.startsWith('sh ip ospf nei')) {
      return {
        status: 'output',
        output: `Neighbor ID     Pri   State           Dead Time   Address         Interface
10.255.0.1        0   FULL/  -        00:00:36    10.254.1.1      TenGigabitEthernet1/0/1
10.255.0.3        0   FULL/  -        00:00:33    10.254.1.6      TenGigabitEthernet1/0/2`,
      };
    }
    if (lower.startsWith('show etherchannel')) {
      return {
        status: 'output',
        output: `Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------------------
1      Po1(SU)         LACP      Te1/0/1(P)  Te1/0/2(P)`,
      };
    }
    if (lower.startsWith('show interfaces trunk') || lower.startsWith('sh int trunk')) {
      return {
        status: 'output',
        output: `Port        Mode             Encapsulation  Status        Native vlan
Po1         on               802.1q         trunking      1

Port        Vlans allowed on trunk
Po1         99,201-202`,
      };
    }
    if (lower.startsWith('show ip route') || lower.startsWith('sh ip route')) {
      return {
        status: 'output',
        output: `Codes: L - local, C - connected, S - static, O - OSPF, B - BGP
Gateway of last resort is 103.148.220.1 to network 0.0.0.0

B*    0.0.0.0/0 [20/0] via 103.148.220.1, 41d12h
C     10.254.1.0/30 is directly connected, TenGigabitEthernet1/0/1
O     10.255.0.1/32 [110/11] via 10.254.1.1, 29d18h, TenGigabitEthernet1/0/1
C     172.16.99.0/24 is directly connected, Vlan99`,
      };
    }
    if (lower.startsWith('show run')) {
      return {
        status: 'output',
        output: `hostname DIST-SW-DHK-01
interface Port-channel1
 switchport trunk allowed vlan 99,201-202
 switchport mode trunk
 spanning-tree guard root
!
interface Vlan99
 ip address 172.16.99.1 255.255.255.0
! [${customRulesCount.cisco} custom IOS config statement(s) applied]`,
      };
    }
    if (
      lower === 'enable' ||
      lower.startsWith('conf') ||
      lower === 'end' ||
      lower === 'exit' ||
      lower.startsWith('vlan ') ||
      lower.startsWith('name ') ||
      lower.startsWith('interface ') ||
      lower.startsWith('switchport ') ||
      lower.startsWith('channel-group ') ||
      lower.startsWith('spanning-tree ') ||
      lower.startsWith('ip address ') ||
      lower === 'no shutdown'
    ) {
      return {
        status: 'success',
        mutated: true,
        output: `[Cisco IOS] Accepted: "${cmd}"`,
      };
    }
    if (lower.startsWith('ping ')) {
      const host = cmd.split(/\s+/)[1] || '10.255.0.1';
      return {
        status: 'output',
        output: `Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to ${host}, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms`,
      };
    }
    return {
      status: 'error',
      output: `% Invalid input detected at '^' marker. Type "help" for supported Cisco IOS commands.`,
    };
  }

  // --- LINUX RHEL/UBUNTU ---
  if (lower.includes('systemctl status')) {
    const svc = cmd.split(/\s+/).pop() || 'freeradius';
    return {
      status: 'success',
      output: `● ${svc}.service - ISP Production Service (${svc})
     Loaded: loaded (/lib/systemd/system/${svc}.service; enabled)
     Active: active (running) since Mon 2026-11-02 04:12:08 +06; 32 days ago
   Main PID: 2184 (${svc})
     Memory: 142.6M   CPU: 14min 22.811s`,
    };
  }
  if (lower.includes('freeradius -xc')) {
    return {
      status: 'success',
      output: `FreeRADIUS Version 3.2.3
rlm_sql (sql): Initialising connection pool (16 connections to MariaDB 127.0.0.1:3306)
Configuration appears to be OK`,
    };
  }
  if (lower.startsWith('radtest ')) {
    return {
      status: 'success',
      output: `Sent Access-Request Id 42 from 0.0.0.0:41289 to 127.0.0.1:1812 length 78
Received Access-Accept Id 42 from 127.0.0.1:1812 to 127.0.0.1:41289 length 64
        Mikrotik-Rate-Limit = "30M/30M 45M/45M 25M/25M 15/15 8"
        Framed-Pool = "PPPOE-POOL-01"`,
    };
  }
  if (lower.includes('ss -tulnp')) {
    return {
      status: 'output',
      output: `Netid State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
udp   UNCONN 0      0      10.255.0.10:1812    0.0.0.0:*         users:(("freeradius",pid=2184))
udp   UNCONN 0      0      10.255.0.10:1813    0.0.0.0:*         users:(("freeradius",pid=2184))
udp   UNCONN 0      0      10.255.0.10:514     0.0.0.0:*         users:(("rsyslogd",pid=912))
tcp   LISTEN 0      511    0.0.0.0:443         0.0.0.0:*         users:(("nginx",pid=1408))
tcp   LISTEN 0      128    10.255.0.10:22      0.0.0.0:*         users:(("sshd",pid=880))`,
    };
  }
  if (lower.includes('ufw status')) {
    return {
      status: 'output',
      output: `Status: active
Default: deny (incoming), allow (outgoing)
To                         Action      From
--                         ------      ----
1812:1813/udp              ALLOW IN    10.255.0.0/24
514/udp                    ALLOW IN    10.255.0.0/24
22/tcp                     ALLOW IN    172.16.99.0/24
443/tcp                    ALLOW IN    Anywhere`,
    };
  }
  if (lower.includes('sshd -t')) {
    return {
      status: 'success',
      output: `sshd: configuration syntax OK (PermitRootLogin=no, PasswordAuthentication=no)`,
    };
  }
  if (lower.includes('journalctl')) {
    return {
      status: 'output',
      output: `Dec 04 02:49:11 aaa-dhk-01 freeradius[2184]: Auth: Login OK: [mirpur_u104] (from client BRAS-M10 port 15728641)
Dec 04 02:49:44 aaa-dhk-01 freeradius[2184]: Acct: Interim-Update received for [gulshan_corp02] In=14.2GB Out=2.8GB`,
    };
  }
  if (lower.includes('aws s3')) {
    return {
      status: 'success',
      output: `2026-12-04 02:00:12   18.4 MiB ccr2216-dhk-core-01.rsc.enc
2026-12-04 02:00:19   14.2 MiB olt-vsol-mirpur-01.cfg.enc
2026-12-04 02:01:05  128.6 MiB isp-billing-snapshot-2026-12-04.sql.gz.enc`,
    };
  }
  if (
    lower.startsWith('sudo ') ||
    lower.startsWith('ufw ') ||
    lower.startsWith('ln ') ||
    lower.startsWith('sed ') ||
    lower.startsWith('systemctl ')
  ) {
    return {
      status: 'success',
      mutated: true,
      output: `[Linux] Command executed with exit code 0 (${customRulesCount.linux + 1} session ops).`,
    };
  }
  return {
    status: 'error',
    output: `bash: ${cmd.split(/\s+/)[0]}: command not simulated here (type "help" to list supported Linux/RADIUS/AWS lab commands)`,
  };
}

export const PracticeCliSandbox: React.FC<{
  defaultShell: AcademyShellType;
  externalCommand?: { shell: AcademyShellType; cmd: string; seq: number } | null;
}> = ({ defaultShell, externalCommand }) => {
  const [shell, setShell] = useState<AcademyShellType>(defaultShell);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);
  const [customCount, setCustomCount] = useState({ mikrotik: 0, cisco: 0, linux: 0 });
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 1,
      kind: 'output',
      text: 'ISP Academy Interactive CLI Sandbox ready. Type "help" or click any quick-run lab command below.',
    },
  ]);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const lineIdRef = useRef(2);

  useEffect(() => {
    setShell(defaultShell);
  }, [defaultShell]);

  const promptPrefix =
    shell === 'mikrotik'
      ? '[admin@CCR2216-DHK-CORE] >'
      : shell === 'cisco'
        ? 'DIST-SW-DHK-01#'
        : 'sysengr@aaa-dhk-01:~$';

  const runBatchCommands = (targetShell: AcademyShellType, rawBlock: string) => {
    const cmds = rawBlock
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    if (cmds.length === 0) return;

    const pfx =
      targetShell === 'mikrotik'
        ? '[admin@CCR2216-DHK-CORE] >'
        : targetShell === 'cisco'
          ? 'DIST-SW-DHK-01#'
          : 'sysengr@aaa-dhk-01:~$';

    const appended: TerminalLine[] = [];
    let nextCounts = { ...customCount };
    for (const c of cmds) {
      if (c.toLowerCase() === 'clear') {
        setLines([]);
        return;
      }
      appended.push({ id: lineIdRef.current++, kind: 'prompt', text: `${pfx} ${c}` });
      const res = evaluateSimulatedCommand(targetShell, c, nextCounts);
      if (res.mutated) {
        nextCounts = { ...nextCounts, [targetShell]: nextCounts[targetShell] + 1 };
      }
      if (res.output) {
        appended.push({ id: lineIdRef.current++, kind: res.status, text: res.output });
      }
    }
    setCustomCount(nextCounts);
    setLines((prev) => [...prev.slice(-80), ...appended]);
    setHistory((prev) => [...cmds.reverse(), ...prev].slice(0, 40));
    setHistIdx(-1);
  };

  useEffect(() => {
    if (externalCommand && externalCommand.cmd) {
      setShell(externalCommand.shell);
      runBatchCommands(externalCommand.shell, externalCommand.cmd);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCommand?.seq]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [lines]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    runBatchCommands(shell, input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      const next = Math.min(history.length - 1, histIdx + 1);
      setHistIdx(next);
      setInput(history[next] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput('');
      } else {
        const next = histIdx - 1;
        setHistIdx(next);
        setInput(history[next] || '');
      }
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#080d18]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span>Practice CLI Terminal Sandbox</span>
          <span className="text-slate-600">·</span>
          <span className="font-normal text-slate-400">Safe offline simulator (zero impact on live routers)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-slate-900 p-0.5">
            {([
              { id: 'mikrotik', label: 'MikroTik v7' },
              { id: 'cisco', label: 'Cisco IOS' },
              { id: 'linux', label: 'Linux Shell' },
            ] as Array<{ id: AcademyShellType; label: string }>).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShell(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  shell === tab.id
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setLines([
                { id: lineIdRef.current++, kind: 'output', text: 'Terminal cleared. Type "help" for commands.' },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      {/* Quick-Run Suggested Commands */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/70 bg-slate-950/60 px-4 py-2">
        <span className="mr-1 text-[11px] text-slate-500">Quick run:</span>
        {QUICK_COMMANDS[shell].map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => runBatchCommands(shell, cmd)}
            className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <Play className="h-2.5 w-2.5 text-emerald-400" />
            <span className="max-w-[230px] truncate">{cmd}</span>
          </button>
        ))}
      </div>

      {/* Terminal Output */}
      <div
        ref={outputRef}
        className="h-64 overflow-y-auto bg-[#050912] px-4 py-3 font-mono text-xs leading-relaxed"
      >
        {lines.map((line) => (
          <pre
            key={line.id}
            className={`mb-1.5 whitespace-pre-wrap break-words ${
              line.kind === 'prompt'
                ? 'font-semibold text-cyan-300'
                : line.kind === 'success'
                  ? 'text-emerald-300'
                  : line.kind === 'error'
                    ? 'text-rose-400'
                    : 'text-slate-300'
            }`}
          >
            {line.text}
          </pre>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-800 bg-[#070c16] px-4 py-2.5"
      >
        <span className="shrink-0 font-mono text-xs font-semibold text-emerald-400">
          {promptPrefix}
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Type a ${shell.toUpperCase()} command (e.g., help)...`}
          className="min-w-0 flex-1 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
        >
          Run
        </button>
      </form>
    </div>
  );
};

// ============================================================================
// 3. COMPTIA A+ HARDWARE & RJ45 T568A/B FIELD LAB (ZERO DUPLICATION WITH OPTICAL TOOLKIT)
// ============================================================================
const T568B_PINS = [
  { pin: 1, label: 'White-Orange', bg: 'repeating-linear-gradient(45deg,#f8fafc,#f8fafc 4px,#f97316 4px,#f97316 8px)', role: 'TX+ (100M/1G)' },
  { pin: 2, label: 'Orange', bg: '#f97316', role: 'TX- (100M/1G)' },
  { pin: 3, label: 'White-Green', bg: 'repeating-linear-gradient(45deg,#f8fafc,#f8fafc 4px,#16a34a 4px,#16a34a 8px)', role: 'RX+ (100M/1G)' },
  { pin: 4, label: 'Blue', bg: '#2563eb', role: 'BI_D3+ (1G / PoE+)' },
  { pin: 5, label: 'White-Blue', bg: 'repeating-linear-gradient(45deg,#f8fafc,#f8fafc 4px,#2563eb 4px,#2563eb 8px)', role: 'BI_D3- (1G / PoE+)' },
  { pin: 6, label: 'Green', bg: '#16a34a', role: 'RX- (100M/1G)' },
  { pin: 7, label: 'White-Brown', bg: 'repeating-linear-gradient(45deg,#f8fafc,#f8fafc 4px,#78350f 4px,#78350f 8px)', role: 'BI_D4+ (1G / PoE-)' },
  { pin: 8, label: 'Brown', bg: '#78350f', role: 'BI_D4- (1G / PoE-)' },
];

const T568A_PINS = [
  T568B_PINS[2],
  T568B_PINS[5],
  T568B_PINS[0],
  T568B_PINS[3],
  T568B_PINS[4],
  T568B_PINS[1],
  T568B_PINS[6],
  T568B_PINS[7],
].map((p, idx) => ({ ...p, pin: idx + 1 }));

const SYMPTOM_DIAGNOSTICS = [
  {
    id: 'no-post',
    symptom: 'POP PC / Server: Fans Spin, No Video & Beep Code',
    cause: 'Unseated DDR4/DDR5 RAM, faulty DIMM slot, or corrupted CMOS after mains surge.',
    actions: [
      'Disconnect AC power, hold power button 10s, and reseat RAM modules one stick at a time.',
      'Clean gold RAM contacts with isopropyl alcohol; test single DIMM in slot A2.',
      'Clear CMOS battery/jumper and verify 12V/5V/3.3V PSU rails before replacing board.',
    ],
  },
  {
    id: '100m-fallback',
    symptom: 'ONU LAN to Router Negotiates 100 Mbps Instead of 1 Gbps',
    cause: 'Broken/uncrimped pin on pairs 4-5 (Blue) or 7-8 (Brown), or Cat5 cable exceeding 100m.',
    actions: [
      'Gigabit (1000BASE-T) requires all 8 pins intact; 100BASE-TX only needs pins 1, 2, 3, and 6.',
      'Re-crimp both RJ45 ends to T568B standard and confirm 1-to-8 continuity on cable tester.',
      'Inspect ONU LAN port for bent pins or forced 100M half-duplex setting on customer router.',
    ],
  },
  {
    id: 'pppoe-timeout',
    symptom: 'ONU PON Solid Green, Good Optical dBm, But PPPoE Fails',
    cause: 'Customer router WAN port failure, VLAN tag mismatch on OLT UNI port, or wrong PPPoE secret.',
    actions: [
      'Plug field laptop directly into ONU LAN1 and dial customer PPPoE credentials to isolate Wi-Fi router.',
      'Confirm OLT UNI port VLAN mode (transparent vs tagged VLAN 201) matches BRAS interface.',
      'Check NOC Session Log for MAC-Bind lock or Account Expired status.',
    ],
  },
];

export const FieldHardwareDiagnosticsLab: React.FC<{
  onOpenOpticalToolkit?: () => void;
}> = ({ onOpenOpticalToolkit }) => {
  const [wiring, setWiring] = useState<'T568B' | 'T568A'>('T568B');
  const [selectedSymptom, setSelectedSymptom] = useState(SYMPTOM_DIAGNOSTICS[0].id);

  const pins = wiring === 'T568B' ? T568B_PINS : T568A_PINS;
  const diag = SYMPTOM_DIAGNOSTICS.find((s) => s.id === selectedSymptom) || SYMPTOM_DIAGNOSTICS[0];

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0c1424] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>RJ45 Pinout Verifier & CompTIA A+ Fault Isolation Tree</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Copper patch-cord standards and L1 hardware triage. Need Fiber Optical Power Budget or 12-Core TIA-598 colors? Jump straight to the dedicated toolkit.
          </p>
        </div>
        {onOpenOpticalToolkit && (
          <button
            type="button"
            onClick={onOpenOpticalToolkit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <span>Open Field Optical Calculator</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* RJ45 Visualizer */}
        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Ethernet RJ45 Connector Pinout (Clip Facing Away)
            </span>
            <div className="flex items-center rounded-lg bg-slate-900 p-0.5">
              {(['T568B', 'T568A'] as const).map((std) => (
                <button
                  key={std}
                  type="button"
                  onClick={() => setWiring(std)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    wiring === std ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {std} {std === 'T568B' ? '(ISP Standard)' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {pins.map((p) => (
              <div
                key={p.pin}
                className="flex flex-col items-center rounded-lg border border-slate-800 bg-slate-950 p-2 text-center"
              >
                <span className="font-mono text-[10px] font-bold text-slate-400">Pin {p.pin}</span>
                <div
                  className="my-2 h-12 w-3.5 rounded-sm border border-slate-700"
                  style={{ background: p.bg }}
                />
                <span className="text-[10px] font-medium leading-tight text-slate-200">{p.label}</span>
                <span className="mt-1 font-mono text-[9px] text-slate-500">{p.role.split(' ')[0]}</span>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-slate-400">
            Straight-through patch (ONU ↔ Router / Switch ↔ PC): crimp <strong className="text-slate-200">T568B on both ends</strong>.
            Gigabit requires all 4 twisted pairs (1–8); 100 Mbps uses only pins 1, 2, 3, and 6.
          </p>
        </div>

        {/* Fault Isolation Tree */}
        <div className="lg:col-span-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
            <span>Interactive Symptom Diagnostics</span>
          </div>
          <div className="space-y-1.5">
            {SYMPTOM_DIAGNOSTICS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedSymptom(item.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  selectedSymptom === item.id
                    ? 'border-cyan-500/50 bg-cyan-500/10 font-medium text-cyan-200'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.symptom}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs">
            <div className="font-semibold text-amber-300">Probable Root Cause</div>
            <p className="mt-1 text-slate-300">{diag.cause}</p>
            <div className="mt-2.5 font-semibold text-emerald-300">Field Resolution Steps</div>
            <ol className="mt-1 list-decimal space-y-1 pl-4 text-slate-300">
              {diag.actions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
