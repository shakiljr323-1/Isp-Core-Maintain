import type {
  CustomDriverConfig,
  FirewallAuthType,
  FirewallBridgeConfig,
  FirewallDevice,
  FirewallVendorId,
} from './types';

export interface VendorAdapterSpec {
  id: FirewallVendorId;
  label: string;
  shortLabel: string;
  protocol: 'REST API' | 'SSH / CLI' | 'REST API or SSH';
  defaultPort: number;
  defaultAuthType: FirewallAuthType;
  defaultAddressList: string;
  sampleFirmware: string;
  defaultCapabilities: string[];
  description: string;
  buildBlockPreview: (device: Pick<FirewallDevice, 'host' | 'port' | 'addressListName' | 'customDriver'>, targetIp: string) => {
    transport: string;
    endpointOrCommand: string;
    payload?: string;
  };
  buildUnblockPreview: (device: Pick<FirewallDevice, 'host' | 'port' | 'addressListName' | 'customDriver'>, targetIp: string) => {
    transport: string;
    endpointOrCommand: string;
    payload?: string;
  };
}

export const DEFAULT_CUSTOM_DRIVER: CustomDriverConfig = {
  mode: 'rest',
  httpMethod: 'POST',
  blockEndpointUrl: 'https://{{HOST}}:{{PORT}}/api/v1/firewall/block/{{IP}}',
  unblockEndpointUrl: 'https://{{HOST}}:{{PORT}}/api/v1/firewall/unblock/{{IP}}',
  jsonPayloadTemplate: JSON.stringify(
    {
      ip: '{{IP}}',
      group: '{{LIST}}',
      action: 'drop',
      reason: 'ISP_SOC_BLACKLIST',
    },
    null,
    2
  ),
  cliBlockTemplate: 'ipset add {{LIST}} {{IP}} timeout 86400',
  cliUnblockTemplate: 'ipset del {{LIST}} {{IP}}',
};

function interpolateTemplate(
  template: string,
  vars: { ip: string; list: string; host: string; port: number }
): string {
  return template
    .replace(/\{\{IP\}\}/g, vars.ip)
    .replace(/\{\{LIST\}\}/g, vars.list)
    .replace(/\{\{HOST\}\}/g, vars.host)
    .replace(/\{\{PORT\}\}/g, String(vars.port));
}

export const FIREWALL_VENDOR_ADAPTERS: Record<FirewallVendorId, VendorAdapterSpec> = {
  fortigate: {
    id: 'fortigate',
    label: 'FortiGate (FortiOS)',
    shortLabel: 'FortiGate',
    protocol: 'REST API',
    defaultPort: 8443,
    defaultAuthType: 'bearer_token',
    defaultAddressList: 'ddos-drop-list',
    sampleFirmware: 'FortiOS v7.4.5 (build 2702)',
    defaultCapabilities: ['FortiOS REST v2', 'DoS Policy Engine', 'GeoIP Filter', 'Hardware NP7 Offload', 'Syslog CEF'],
    description: 'Uses FortiOS CMDB REST API (/api/v2/cmdb/firewall/address & addrgrp) with Bearer API Admin token.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS POST (Bearer Token)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/v2/cmdb/firewall/addrgrp/${encodeURIComponent(d.addressListName)}/member`,
      payload: JSON.stringify({ name: `SOC_${ip.replace(/\//g, '_')}`, subnet: ip.includes('/') ? ip : `${ip}/32` }, null, 2),
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS DELETE (Bearer Token)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/v2/cmdb/firewall/addrgrp/${encodeURIComponent(d.addressListName)}/member/SOC_${encodeURIComponent(ip.replace(/\//g, '_'))}`,
    }),
  },

  opnsense: {
    id: 'opnsense',
    label: 'OPNsense',
    shortLabel: 'OPNsense',
    protocol: 'REST API',
    defaultPort: 443,
    defaultAuthType: 'api_key_secret',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'OPNsense 25.1.3-amd64 (FreeBSD 14.2)',
    defaultCapabilities: ['PF Alias REST API', 'Suricata IPS', 'SYN Proxy', 'GeoIP Aliases', 'NetFlow / Syslog'],
    description: 'Uses OPNsense Firewall Alias Util REST API with API Key + Secret (HTTP Basic) and instant pf table sync.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS POST (API Key + Secret)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/firewall/alias_util/add/${encodeURIComponent(d.addressListName)}`,
      payload: JSON.stringify({ address: ip }, null, 2),
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS POST (API Key + Secret)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/firewall/alias_util/delete/${encodeURIComponent(d.addressListName)}`,
      payload: JSON.stringify({ address: ip }, null, 2),
    }),
  },

  pfsense: {
    id: 'pfsense',
    label: 'pfSense',
    shortLabel: 'pfSense',
    protocol: 'REST API',
    defaultPort: 443,
    defaultAuthType: 'api_key_secret',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'pfSense Plus 24.11-RELEASE',
    defaultCapabilities: ['pfSense REST API v2', 'pfBlockerNG Alias', 'Snort / Suricata IPS', 'State Table Limiter'],
    description: 'Updates pfSense firewall alias tables via pfSense REST API v2 and triggers immediate filter reload.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS POST (API Key + Secret)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/v2/firewall/alias/entry`,
      payload: JSON.stringify({ name: d.addressListName, address: [ip], apply: true }, null, 2),
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS DELETE (API Key + Secret)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/v2/firewall/alias/entry`,
      payload: JSON.stringify({ name: d.addressListName, address: [ip], apply: true }, null, 2),
    }),
  },

  mikrotik_v7: {
    id: 'mikrotik_v7',
    label: 'MikroTik RouterOS v7',
    shortLabel: 'MikroTik v7',
    protocol: 'REST API',
    defaultPort: 443,
    defaultAuthType: 'basic_auth',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'RouterOS 7.16.2 (CCR2216-1G-12XS-2XQ)',
    defaultCapabilities: ['RouterOS v7 REST API', 'RAW Prerouting Drop', 'BGP RTBH Blackhole', 'SYN Cookie FastTrack'],
    description: 'Pushes directly into /ip/firewall/address-list via RouterOS v7 native REST API for line-rate RAW table drops.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS PUT (Basic Auth)',
      endpointOrCommand: `https://${d.host}:${d.port}/rest/ip/firewall/address-list`,
      payload: JSON.stringify({ list: d.addressListName, address: ip, comment: 'ISP_SOC_AUTO_BLOCK' }, null, 2),
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS POST (Basic Auth)',
      endpointOrCommand: `https://${d.host}:${d.port}/rest/ip/firewall/address-list/remove`,
      payload: JSON.stringify({ '.id': `*[list=${d.addressListName} && address=${ip}]` }, null, 2),
    }),
  },

  sophos_xg: {
    id: 'sophos_xg',
    label: 'Sophos XG/XGS',
    shortLabel: 'Sophos XGS',
    protocol: 'REST API',
    defaultPort: 4444,
    defaultAuthType: 'basic_auth',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'SFOS 21.0.1 MR-1-Build277',
    defaultCapabilities: ['Sophos XML/REST API', 'Xstream FastPath', 'IPS Signature Engine', 'DoS Spoof Guard'],
    description: 'Syncs blocked hosts into Sophos XGS IP Host Group via port 4444 API Controller.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS POST (Basic Auth)',
      endpointOrCommand: `https://${d.host}:${d.port}/webconsole/APIController`,
      payload: `<Set operation="add"><IPHostGroup><Name>${d.addressListName}</Name><HostList><Host>${ip}</Host></HostList></IPHostGroup></Set>`,
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS POST (Basic Auth)',
      endpointOrCommand: `https://${d.host}:${d.port}/webconsole/APIController`,
      payload: `<Remove><IPHost><Name>SOC_${ip}</Name></IPHost></Remove>`,
    }),
  },

  cisco_asa: {
    id: 'cisco_asa',
    label: 'Cisco ASA/FTD',
    shortLabel: 'Cisco FTD',
    protocol: 'REST API',
    defaultPort: 443,
    defaultAuthType: 'bearer_token',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'Cisco FTD 7.4.2 / ASA 9.20(2)',
    defaultCapabilities: ['FMC/FDM REST API', 'Shun / Threat Defense', 'Snort 3 IPS', 'BGP FlowSpec'],
    description: 'Uses Cisco FDM/ASA REST API to inject network objects into the designated block object-group.',
    buildBlockPreview: (d, ip) => ({
      transport: 'HTTPS POST (Bearer Token)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/fdm/latest/object/networkgroups/${encodeURIComponent(d.addressListName)}`,
      payload: JSON.stringify({ type: 'networkobject', subType: ip.includes('/') ? 'NETWORK' : 'HOST', value: ip }, null, 2),
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'HTTPS DELETE (Bearer Token)',
      endpointOrCommand: `https://${d.host}:${d.port}/api/fdm/latest/object/networkgroups/${encodeURIComponent(d.addressListName)}/members/${encodeURIComponent(ip)}`,
    }),
  },

  juniper_srx: {
    id: 'juniper_srx',
    label: 'Juniper SRX',
    shortLabel: 'Juniper SRX',
    protocol: 'SSH / CLI',
    defaultPort: 22,
    defaultAuthType: 'ssh_credentials',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'Junos OS 23.4R2-S2 (SRX4600)',
    defaultCapabilities: ['Junos NETCONF / SSH', 'Screen DDoS Options', 'Dynamic Address Feed', 'BGP RTBH'],
    description: 'Executes atomic Junos prefix-list updates over SSH/NETCONF and commits confirmed.',
    buildBlockPreview: (d, ip) => ({
      transport: 'SSH / NETCONF',
      endpointOrCommand: `set policy-options prefix-list ${d.addressListName} ${ip.includes('/') ? ip : `${ip}/32`} && commit comment "ISP_SOC_BLOCK"`,
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'SSH / NETCONF',
      endpointOrCommand: `delete policy-options prefix-list ${d.addressListName} ${ip.includes('/') ? ip : `${ip}/32`} && commit comment "ISP_SOC_UNBLOCK"`,
    }),
  },

  linux_nftables: {
    id: 'linux_nftables',
    label: 'Linux nftables/iptables',
    shortLabel: 'Linux nftables',
    protocol: 'SSH / CLI',
    defaultPort: 22,
    defaultAuthType: 'ssh_credentials',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'Ubuntu 24.04 LTS · Linux 6.8 · nftables 1.0.9',
    defaultCapabilities: ['nftables Set Drop', 'XDP / eBPF Fast Drop', 'SYNPROXY Kernel', 'Fail2Ban / Syslog'],
    description: 'Inserts IP/CIDR entries directly into high-speed Linux nftables sets via key-authenticated SSH.',
    buildBlockPreview: (d, ip) => ({
      transport: 'SSH (nftables CLI)',
      endpointOrCommand: `nft add element inet filter ${d.addressListName} { ${ip} }`,
    }),
    buildUnblockPreview: (d, ip) => ({
      transport: 'SSH (nftables CLI)',
      endpointOrCommand: `nft delete element inet filter ${d.addressListName} { ${ip} }`,
    }),
  },

  custom: {
    id: 'custom',
    label: 'Custom / Other Brand (Generic REST API or SSH)',
    shortLabel: 'Custom Driver',
    protocol: 'REST API or SSH',
    defaultPort: 443,
    defaultAuthType: 'bearer_token',
    defaultAddressList: 'ISP_BLACKLIST',
    sampleFirmware: 'Custom Appliance Driver v1.0',
    defaultCapabilities: ['Custom Template Driver', 'Dynamic {{IP}} Injection', 'Bridge Agent Compatible'],
    description: 'Define your own HTTP Method, Block/Unblock Endpoint URLs with {{IP}}, JSON body, or SSH CLI template.',
    buildBlockPreview: (d, ip) => {
      const driver = d.customDriver || DEFAULT_CUSTOM_DRIVER;
      const vars = { ip, list: d.addressListName, host: d.host, port: d.port };
      if (driver.mode === 'ssh') {
        return {
          transport: 'Custom SSH Command',
          endpointOrCommand: interpolateTemplate(driver.cliBlockTemplate, vars),
        };
      }
      return {
        transport: `Custom HTTP ${driver.httpMethod}`,
        endpointOrCommand: interpolateTemplate(driver.blockEndpointUrl, vars),
        payload: interpolateTemplate(driver.jsonPayloadTemplate, vars),
      };
    },
    buildUnblockPreview: (d, ip) => {
      const driver = d.customDriver || DEFAULT_CUSTOM_DRIVER;
      const vars = { ip, list: d.addressListName, host: d.host, port: d.port };
      if (driver.mode === 'ssh') {
        return {
          transport: 'Custom SSH Command',
          endpointOrCommand: interpolateTemplate(driver.cliUnblockTemplate, vars),
        };
      }
      return {
        transport: 'Custom HTTP DELETE/POST',
        endpointOrCommand: interpolateTemplate(driver.unblockEndpointUrl, vars),
      };
    },
  },
};

export const VENDOR_LIST: VendorAdapterSpec[] = Object.values(FIREWALL_VENDOR_ADAPTERS);

export const AUTH_TYPE_OPTIONS: Array<{ value: FirewallAuthType; label: string; hint: string }> = [
  { value: 'bearer_token', label: 'Bearer Token', hint: 'Single API token (FortiGate, Cisco FTD, Custom REST)' },
  { value: 'api_key_secret', label: 'API Key + Secret', hint: 'Key & Secret pair (OPNsense, pfSense)' },
  { value: 'basic_auth', label: 'Basic Auth', hint: 'Username & Password (MikroTik v7 REST, Sophos XGS)' },
  { value: 'ssh_credentials', label: 'SSH Credentials', hint: 'Username + Password / Private Key (Juniper SRX, Linux nftables)' },
];

export function generateBridgeEnvFile(bridgeConfig: FirewallBridgeConfig, devices: FirewallDevice[]): string {
  const lines = [
    '# Universal Multi-Vendor Firewall Bridge (.env)',
    '# Place alongside firewall-bridge.js on your local NOC Linux/Ubuntu server.',
    'BRIDGE_BIND_HOST=127.0.0.1',
    'BRIDGE_HTTP_PORT=8790',
    `BRIDGE_SIGNING_SECRET=${bridgeConfig.bridgeSecret}`,
    `SYSLOG_UDP_PORT=${bridgeConfig.syslogUdpPort}`,
    `PORTAL_THREAT_WEBHOOK_URL=${bridgeConfig.portalWebhookUrl}`,
    `ALLOW_SELF_SIGNED_LAN_TLS=${bridgeConfig.allowInsecureLanTls ? 'true' : 'false'}`,
    '',
    '# Per-device local credentials (kept strictly on your local NOC LAN — never leave your network):',
  ];

  devices.forEach((dev) => {
    const envPrefix = `FW_${dev.id.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}`;
    lines.push(`# ${dev.name} (${FIREWALL_VENDOR_ADAPTERS[dev.vendor].label} @ ${dev.host}:${dev.port})`);
    if (dev.authType === 'bearer_token') {
      lines.push(`${envPrefix}_TOKEN=REPLACE_WITH_${dev.vendor.toUpperCase()}_TOKEN`);
    } else if (dev.authType === 'api_key_secret') {
      lines.push(`${envPrefix}_API_KEY=REPLACE_WITH_API_KEY`);
      lines.push(`${envPrefix}_API_SECRET=REPLACE_WITH_API_SECRET`);
    } else if (dev.authType === 'basic_auth') {
      lines.push(`${envPrefix}_USERNAME=${dev.credentialsSummary.username || 'noc-api'}`);
      lines.push(`${envPrefix}_PASSWORD=REPLACE_WITH_PASSWORD`);
    } else {
      lines.push(`${envPrefix}_SSH_USER=${dev.credentialsSummary.username || 'noc-ssh'}`);
      lines.push(`${envPrefix}_SSH_KEY_PATH=/etc/isp-firewall-bridge/keys/${dev.id}.pem`);
    }
  });

  return lines.join('\n');
}

export function generateFirewallBridgeScript(bridgeConfig: FirewallBridgeConfig): string {
  return `#!/usr/bin/env node
/**
 * Universal Multi-Vendor Firewall & DDoS Local Bridge Agent (firewall-bridge.js)
 * Zero third-party dependencies — requires Node.js 18+
 *
 * Architecture:
 *   [Cloud ISP Portal] --(HTTPS + HMAC-SHA256 via Cloudflare Tunnel)--> [This Local Bridge]
 *      -> Translates commands into FortiGate, OPNsense, pfSense, MikroTik v7, Sophos, Cisco,
 *         Juniper SRX, Linux nftables, or Custom REST/SSH calls on private LAN (192.168.x.x / 10.x.x.x).
 *      -> Listens on UDP ${bridgeConfig.syslogUdpPort} for firewall IPS/DDoS syslog alerts & forwards to portal.
 *
 * Run:
 *   1. Save .env alongside this file
 *   2. node --env-file=.env firewall-bridge.js
 *   3. cloudflared tunnel --url http://127.0.0.1:8790
 */

const http = require('node:http');
const https = require('node:https');
const dgram = require('node:dgram');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');

const BIND_HOST = process.env.BRIDGE_BIND_HOST || '127.0.0.1';
const HTTP_PORT = Number(process.env.BRIDGE_HTTP_PORT || 8790);
const SIGNING_SECRET = process.env.BRIDGE_SIGNING_SECRET || '${bridgeConfig.bridgeSecret}';
const SYSLOG_PORT = Number(process.env.SYSLOG_UDP_PORT || ${bridgeConfig.syslogUdpPort});
const PORTAL_WEBHOOK = process.env.PORTAL_THREAT_WEBHOOK_URL || '${bridgeConfig.portalWebhookUrl}';
const ALLOW_SELF_SIGNED = process.env.ALLOW_SELF_SIGNED_LAN_TLS === 'true';

const IPV4_CIDR_RE = /^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}(\\/([0-9]|[1-2][0-9]|3[0-2]))?$/;

function verifySignature(rawBody, signatureHeader) {
  if (!signatureHeader || !SIGNING_SECRET) return false;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(rawBody).digest('hex');
  const provided = String(signatureHeader).replace(/^sha256=/, '').trim();
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getDeviceEnvPrefix(deviceId) {
  return 'FW_' + String(deviceId || '').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
}

function lanRequest(urlStr, method, headers, bodyObj) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const transport = parsed.protocol === 'http:' ? http : https;
    const payload = bodyObj ? (typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj)) : null;
    const req = transport.request(
      parsed,
      {
        method,
        rejectUnauthorized: !ALLOW_SELF_SIGNED,
        timeout: 8000,
        headers: {
          'Content-Type': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let out = '';
        res.on('data', (chunk) => (out += chunk));
        res.on('end', () => resolve({ statusCode: res.statusCode || 500, body: out.slice(0, 1024) }));
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('LAN firewall request timed out'));
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function runSafeSsh(host, port, user, keyPath, remoteCommand) {
  return new Promise((resolve, reject) => {
    const args = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=6', '-p', String(port || 22)];
    if (keyPath) args.push('-i', keyPath);
    args.push(\`\${user}@\${host}\`, remoteCommand);
    execFile('ssh', args, { timeout: 10000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve({ statusCode: 200, body: (stdout || 'OK').trim() });
    });
  });
}

async function dispatchVendorCommand(cmd) {
  const { action, cidr, device } = cmd;
  if (!IPV4_CIDR_RE.test(String(cidr || ''))) {
    throw new Error('Rejected invalid IPv4/CIDR target.');
  }
  const safeList = String(device.addressListName || 'ISP_BLACKLIST').replace(/[^a-zA-Z0-9._-]/g, '');
  const prefix = getDeviceEnvPrefix(device.id);
  const base = \`https://\${device.host}:\${device.port}\`;

  if (device.vendor === 'fortigate') {
    const token = process.env[\`\${prefix}_TOKEN\`];
    const headers = { Authorization: \`Bearer \${token}\` };
    const memberName = \`SOC_\${cidr.replace(/\\//g, '_')}\`;
    if (action === 'block') {
      return lanRequest(\`\${base}/api/v2/cmdb/firewall/addrgrp/\${safeList}/member\`, 'POST', headers, {
        name: memberName,
        subnet: cidr.includes('/') ? cidr : \`\${cidr}/32\`,
      });
    }
    return lanRequest(\`\${base}/api/v2/cmdb/firewall/addrgrp/\${safeList}/member/\${memberName}\`, 'DELETE', headers);
  }

  if (device.vendor === 'opnsense') {
    const auth = Buffer.from(\`\${process.env[\`\${prefix}_API_KEY\`]}:\${process.env[\`\${prefix}_API_SECRET\`]}\`).toString('base64');
    const op = action === 'block' ? 'add' : 'delete';
    return lanRequest(\`\${base}/api/firewall/alias_util/\${op}/\${safeList}\`, 'POST', { Authorization: \`Basic \${auth}\` }, { address: cidr });
  }

  if (device.vendor === 'pfsense') {
    const auth = Buffer.from(\`\${process.env[\`\${prefix}_API_KEY\`]}:\${process.env[\`\${prefix}_API_SECRET\`]}\`).toString('base64');
    const method = action === 'block' ? 'POST' : 'DELETE';
    return lanRequest(\`\${base}/api/v2/firewall/alias/entry\`, method, { Authorization: \`Basic \${auth}\` }, { name: safeList, address: [cidr], apply: true });
  }

  if (device.vendor === 'mikrotik_v7') {
    const auth = Buffer.from(\`\${process.env[\`\${prefix}_USERNAME\`]}:\${process.env[\`\${prefix}_PASSWORD\`]}\`).toString('base64');
    if (action === 'block') {
      return lanRequest(\`\${base}/rest/ip/firewall/address-list\`, 'PUT', { Authorization: \`Basic \${auth}\` }, { list: safeList, address: cidr, comment: 'ISP_SOC_BLOCK' });
    }
    return lanRequest(\`\${base}/rest/ip/firewall/address-list/remove\`, 'POST', { Authorization: \`Basic \${auth}\` }, { '.id': \`*[list=\${safeList} && address=\${cidr}]\` });
  }

  if (device.vendor === 'sophos_xg') {
    const auth = Buffer.from(\`\${process.env[\`\${prefix}_USERNAME\`]}:\${process.env[\`\${prefix}_PASSWORD\`]}\`).toString('base64');
    const xml = action === 'block'
      ? \`<Set operation="add"><IPHostGroup><Name>\${safeList}</Name><HostList><Host>\${cidr}</Host></HostList></IPHostGroup></Set>\`
      : \`<Remove><IPHost><Name>SOC_\${cidr}</Name></IPHost></Remove>\`;
    return lanRequest(\`\${base}/webconsole/APIController\`, 'POST', { Authorization: \`Basic \${auth}\`, 'Content-Type': 'application/xml' }, xml);
  }

  if (device.vendor === 'cisco_asa') {
    const token = process.env[\`\${prefix}_TOKEN\`];
    const headers = { Authorization: \`Bearer \${token}\` };
    if (action === 'block') {
      return lanRequest(\`\${base}/api/fdm/latest/object/networkgroups/\${safeList}\`, 'POST', headers, {
        type: 'networkobject',
        subType: cidr.includes('/') ? 'NETWORK' : 'HOST',
        value: cidr,
      });
    }
    return lanRequest(\`\${base}/api/fdm/latest/object/networkgroups/\${safeList}/members/\${encodeURIComponent(cidr)}\`, 'DELETE', headers);
  }

  if (device.vendor === 'linux_nftables') {
    const op = action === 'block' ? 'add' : 'delete';
    return runSafeSsh(device.host, device.port, process.env[\`\${prefix}_SSH_USER\`] || 'root', process.env[\`\${prefix}_SSH_KEY_PATH\`], \`nft \${op} element inet filter \${safeList} { \${cidr} }\`);
  }

  if (device.vendor === 'juniper_srx') {
    const op = action === 'block' ? 'set' : 'delete';
    const ipWithMask = cidr.includes('/') ? cidr : \`\${cidr}/32\`;
    return runSafeSsh(device.host, device.port, process.env[\`\${prefix}_SSH_USER\`] || 'noc', process.env[\`\${prefix}_SSH_KEY_PATH\`], \`configure; \${op} policy-options prefix-list \${safeList} \${ipWithMask}; commit and-quit\`);
  }

  if (device.vendor === 'custom' && device.customDriver) {
    const sub = (s) => String(s || '').replace(/\\{\\{IP\\}\\}/g, cidr).replace(/\\{\\{LIST\\}\\}/g, safeList).replace(/\\{\\{HOST\\}\\}/g, device.host).replace(/\\{\\{PORT\\}\\}/g, String(device.port));
    if (device.customDriver.mode === 'ssh') {
      const tpl = action === 'block' ? device.customDriver.cliBlockTemplate : device.customDriver.cliUnblockTemplate;
      return runSafeSsh(device.host, device.port, process.env[\`\${prefix}_SSH_USER\`] || 'admin', process.env[\`\${prefix}_SSH_KEY_PATH\`], sub(tpl));
    }
    const url = sub(action === 'block' ? device.customDriver.blockEndpointUrl : device.customDriver.unblockEndpointUrl);
    const headers = process.env[\`\${prefix}_TOKEN\`] ? { Authorization: \`Bearer \${process.env[\`\${prefix}_TOKEN\`]}\` } : {};
    const body = action === 'block' ? sub(device.customDriver.jsonPayloadTemplate) : null;
    return lanRequest(url, action === 'block' ? (device.customDriver.httpMethod || 'POST') : 'DELETE', headers, body);
  }

  throw new Error(\`Unsupported vendor driver: \${device.vendor}\`);
}

// 1. Signed HTTP Command Server (exposed locally to Cloudflare Tunnel)
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, service: 'universal-firewall-bridge', syslogUdpPort: SYSLOG_PORT, time: new Date().toISOString() }));
  }

  if (req.method === 'POST' && req.url === '/command') {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 65536) req.destroy();
    });
    req.on('end', async () => {
      if (!verifySignature(raw, req.headers['x-firewall-signature'])) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false, error: 'Invalid HMAC signature' }));
      }
      try {
        const cmd = JSON.parse(raw);
        const result = await dispatchVendorCommand(cmd);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, result }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(HTTP_PORT, BIND_HOST, () => {
  console.log(\`[FirewallBridge] Listening on http://\${BIND_HOST}:\${HTTP_PORT}\`);
});

// 2. UDP Syslog Collector for IPS / DDoS Drop Alerts
const udp = dgram.createSocket('udp4');
udp.on('message', (msg, rinfo) => {
  const line = msg.toString('utf8').trim();
  if (!/(drop|block|dos|syn|flood|ips|alert|reject)/i.test(line)) return;
  const payload = JSON.stringify({
    sourceHost: rinfo.address,
    rawSyslog: line.slice(0, 600),
    receivedAt: new Date().toISOString(),
  });
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('hex');
  if (PORTAL_WEBHOOK.startsWith('https://')) {
    lanRequest(PORTAL_WEBHOOK, 'POST', { 'X-Firewall-Signature': \`sha256=\${sig}\` }, payload).catch(() => {});
  }
});
udp.bind(SYSLOG_PORT, '0.0.0.0', () => {
  console.log(\`[FirewallBridge] Listening for Firewall IPS Syslog on UDP :\${SYSLOG_PORT}\`);
});
`;
}
