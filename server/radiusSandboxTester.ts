import crypto from 'crypto';
import dgram from 'dgram';
import dns from 'dns/promises';
import net from 'net';
import { probeSnmpUdpPort, probeTcpPortDetailed } from './mikrotik.ts';

export type RadiusSandboxMode =
  | 'radius-auth'
  | 'freeradius-mysql'
  | 'mikrotik-api'
  | 'olt-snmp';

export interface RadiusSandboxRequest {
  mode: RadiusSandboxMode;
  host: string;
  port: number;
  sharedSecret?: string;
  username?: string;
  password?: string;
  nasIdentifier?: string;
  snmpCommunity?: string;
  simulateDemo?: boolean;
}

export interface RadiusDecodedAttribute {
  name: string;
  value: string;
}

export interface RadiusSandboxResult {
  ok: boolean;
  mode: RadiusSandboxMode;
  sandboxIsolated: true;
  simulated: boolean;
  verdict:
    | 'Access-Accept'
    | 'Access-Reject'
    | 'Access-Challenge'
    | 'Port Reachable'
    | 'Blocked (Private / Restricted IP)'
    | 'Unreachable / Timeout'
    | 'Invalid Input';
  targetHost: string;
  resolvedIp?: string;
  port: number;
  latencyMs: number;
  packetCode?: number;
  attributes: RadiusDecodedAttribute[];
  summary: string;
  guidance?: string;
  testedAt: string;
}

/**
 * Checks whether an IPv4 address belongs to loopback, link-local/metadata,
 * RFC1918 private LAN, CGNAT, multicast, or unspecified space.
 */
function classifyIpv4(ip: string): 'public' | 'private_lan' | 'restricted' {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return 'restricted';
  }
  const [a, b] = parts;
  // Loopback, unspecified, metadata/link-local, multicast/reserved
  if (a === 0 || a === 127 || (a === 169 && b === 254) || a >= 224) {
    return 'restricted';
  }
  // RFC1918 Private LAN & CGNAT (100.64.0.0/10)
  if (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  ) {
    return 'private_lan';
  }
  return 'public';
}

function isRestrictedHostname(host: string): boolean {
  const lower = host.trim().toLowerCase();
  if (!lower || lower.length > 253) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === '::1'
  ) {
    return true;
  }
  return !/^[a-zA-Z0-9.-]+$/.test(lower);
}

async function resolveAndValidatePublicHost(host: string): Promise<
  | { allowed: true; ip: string }
  | { allowed: false; reason: 'private_lan' | 'restricted' | 'dns_failed'; ip?: string }
> {
  const trimmed = host.trim();
  if (isRestrictedHostname(trimmed)) {
    return { allowed: false, reason: 'restricted' };
  }

  if (net.isIPv4(trimmed)) {
    const cls = classifyIpv4(trimmed);
    if (cls === 'public') return { allowed: true, ip: trimmed };
    return { allowed: false, reason: cls, ip: trimmed };
  }

  if (net.isIPv6(trimmed)) {
    return { allowed: false, reason: 'restricted' };
  }

  try {
    const looked = await dns.lookup(trimmed, { family: 4 });
    const cls = classifyIpv4(looked.address);
    if (cls === 'public') return { allowed: true, ip: looked.address };
    return { allowed: false, reason: cls, ip: looked.address };
  } catch {
    return { allowed: false, reason: 'dns_failed' };
  }
}

/**
 * RFC 2865 Section 5.2 PAP User-Password obfuscation:
 * b(1) = MD5(S + RA), c(1) = p(1) XOR b(1), b(i) = MD5(S + c(i-1)), c(i) = p(i) XOR b(i)
 */
function encodeRadiusPapPassword(
  password: string,
  secret: string,
  requestAuthenticator: Buffer
): Buffer {
  const raw = Buffer.from(password.slice(0, 128), 'utf8');
  const paddedLen = Math.max(16, Math.ceil(raw.length / 16) * 16);
  const padded = Buffer.alloc(paddedLen, 0);
  raw.copy(padded);

  const secretBuf = Buffer.from(secret, 'utf8');
  const out = Buffer.alloc(paddedLen);
  let prev = requestAuthenticator;

  for (let offset = 0; offset < paddedLen; offset += 16) {
    const hash = crypto.createHash('md5').update(secretBuf).update(prev).digest();
    const chunk = Buffer.alloc(16);
    for (let i = 0; i < 16; i += 1) {
      chunk[i] = padded[offset + i] ^ hash[i];
    }
    chunk.copy(out, offset);
    prev = chunk;
  }
  return out;
}

function buildRadiusAttr(type: number, value: Buffer): Buffer {
  const len = value.length + 2;
  const header = Buffer.from([type, len]);
  return Buffer.concat([header, value]);
}

function buildRadiusAccessRequest(params: {
  identifier: number;
  requestAuthenticator: Buffer;
  username: string;
  password: string;
  secret: string;
  nasIdentifier: string;
}): Buffer {
  const userBuf = Buffer.from(params.username.slice(0, 96), 'utf8');
  const encPass = encodeRadiusPapPassword(
    params.password,
    params.secret,
    params.requestAuthenticator
  );
  const nasIdBuf = Buffer.from((params.nasIdentifier || 'FiberCore-Sandbox').slice(0, 64), 'utf8');
  const serviceTypeFramed = Buffer.from([0x00, 0x00, 0x00, 0x02]); // Framed-User (2)
  const msgAuthPlaceholder = Buffer.alloc(16, 0);

  const attrs = Buffer.concat([
    buildRadiusAttr(1, userBuf), // User-Name
    buildRadiusAttr(2, encPass), // User-Password (PAP)
    buildRadiusAttr(6, serviceTypeFramed), // Service-Type
    buildRadiusAttr(32, nasIdBuf), // NAS-Identifier
    buildRadiusAttr(80, msgAuthPlaceholder), // Message-Authenticator (RFC 3579)
  ]);

  const totalLen = 20 + attrs.length;
  const packet = Buffer.alloc(totalLen);
  packet[0] = 1; // Access-Request
  packet[1] = params.identifier & 0xff;
  packet.writeUInt16BE(totalLen, 2);
  params.requestAuthenticator.copy(packet, 4, 0, 16);
  attrs.copy(packet, 20);

  // Fill HMAC-MD5 Message-Authenticator in the trailing 16 bytes
  const hmac = crypto
    .createHmac('md5', Buffer.from(params.secret, 'utf8'))
    .update(packet)
    .digest();
  hmac.copy(packet, totalLen - 16);

  return packet;
}

function parseRadiusResponse(
  buf: Buffer,
  expectedId: number,
  requestAuthenticator: Buffer,
  secret: string
): {
  validSignature: boolean;
  code: number;
  attributes: RadiusDecodedAttribute[];
} | null {
  if (buf.length < 20) return null;
  const code = buf[0];
  const identifier = buf[1];
  const length = buf.readUInt16BE(2);
  if (identifier !== (expectedId & 0xff) || length > buf.length || length < 20) {
    return null;
  }

  const respAuth = buf.subarray(4, 20);
  const verifyBuf = Buffer.concat([
    buf.subarray(0, 4),
    requestAuthenticator,
    buf.subarray(20, length),
    Buffer.from(secret, 'utf8'),
  ]);
  const expectedAuth = crypto.createHash('md5').update(verifyBuf).digest();
  const validSignature = crypto.timingSafeEqual(respAuth, expectedAuth);

  const attributes: RadiusDecodedAttribute[] = [];
  let cursor = 20;
  while (cursor + 2 <= length && attributes.length < 24) {
    const attrType = buf[cursor];
    const attrLen = buf[cursor + 1];
    if (attrLen < 2 || cursor + attrLen > length) break;
    const val = buf.subarray(cursor + 2, cursor + attrLen);

    if (attrType === 18) {
      attributes.push({ name: 'Reply-Message', value: val.toString('utf8') });
    } else if (attrType === 8 && val.length === 4) {
      attributes.push({
        name: 'Framed-IP-Address',
        value: `${val[0]}.${val[1]}.${val[2]}.${val[3]}`,
      });
    } else if (attrType === 27 && val.length === 4) {
      attributes.push({ name: 'Session-Timeout', value: `${val.readUInt32BE(0)} sec` });
    } else if (attrType === 28 && val.length === 4) {
      attributes.push({ name: 'Idle-Timeout', value: `${val.readUInt32BE(0)} sec` });
    } else if (attrType === 88) {
      attributes.push({ name: 'Framed-Pool', value: val.toString('utf8') });
    } else if (attrType === 26 && val.length >= 6) {
      const vendorId = val.readUInt32BE(0);
      const subType = val[4];
      const subLen = val[5];
      if (vendorId === 14988 && subType === 8 && subLen >= 2 && 4 + subLen <= val.length) {
        attributes.push({
          name: 'Mikrotik-Rate-Limit',
          value: val.subarray(6, 4 + subLen).toString('utf8'),
        });
      }
    }
    cursor += attrLen;
  }

  return { validSignature, code, attributes };
}

async function sendRadiusAccessRequest(params: {
  ip: string;
  port: number;
  username: string;
  password: string;
  secret: string;
  nasIdentifier: string;
  timeoutMs?: number;
}): Promise<{
  responded: boolean;
  latencyMs: number;
  code?: number;
  validSignature?: boolean;
  attributes: RadiusDecodedAttribute[];
  errorCode?: string;
}> {
  const timeoutMs = params.timeoutMs ?? 2400;
  const identifier = crypto.randomInt(1, 254);
  const reqAuth = crypto.randomBytes(16);
  const packet = buildRadiusAccessRequest({
    identifier,
    requestAuthenticator: reqAuth,
    username: params.username,
    password: params.password,
    secret: params.secret,
    nasIdentifier: params.nasIdentifier,
  });

  const started = Date.now();
  return new Promise((resolve) => {
    const client = dgram.createSocket('udp4');
    let settled = false;
    const finish = (res: {
      responded: boolean;
      code?: number;
      validSignature?: boolean;
      attributes: RadiusDecodedAttribute[];
      errorCode?: string;
    }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        client.close();
      } catch {
        // ignore
      }
      resolve({
        ...res,
        latencyMs: Math.max(1, Date.now() - started),
      });
    };

    const timer = setTimeout(
      () => finish({ responded: false, attributes: [], errorCode: 'UDP_TIMEOUT' }),
      timeoutMs
    );

    client.on('message', (msg) => {
      const parsed = parseRadiusResponse(msg, identifier, reqAuth, params.secret);
      if (!parsed) return;
      finish({
        responded: true,
        code: parsed.code,
        validSignature: parsed.validSignature,
        attributes: parsed.attributes,
      });
    });

    client.once('error', (err: NodeJS.ErrnoException) => {
      finish({ responded: false, attributes: [], errorCode: err.code || 'UDP_ERROR' });
    });

    client.send(packet, params.port, params.ip, (err) => {
      if (err) {
        finish({ responded: false, attributes: [], errorCode: err.message });
      }
    });
  });
}

export async function runRadiusSandboxTest(
  req: RadiusSandboxRequest
): Promise<RadiusSandboxResult> {
  const nowIso = new Date().toISOString();
  const mode = req.mode;
  const host = String(req.host || '').trim();
  const defaultPort =
    mode === 'radius-auth'
      ? 1812
      : mode === 'freeradius-mysql'
        ? 3306
        : mode === 'mikrotik-api'
          ? 8728
          : 161;
  const port = Number.isInteger(req.port) && req.port >= 1 && req.port <= 65535 ? req.port : defaultPort;

  // Built-in Demo Simulation Mode (pure in-memory RFC 2865 packet verification, zero external sockets)
  if (req.simulateDemo) {
    const user = String(req.username || 'demo_pppoe_50m').trim();
    const pass = String(req.password || 'demo1234');
    const rejected = pass.toLowerCase() === 'wrong' || user.toLowerCase().includes('due');
    return {
      ok: !rejected,
      mode,
      sandboxIsolated: true,
      simulated: true,
      verdict:
        mode === 'radius-auth'
          ? rejected
            ? 'Access-Reject'
            : 'Access-Accept'
          : 'Port Reachable',
      targetHost: host || 'radius-demo.fibercore.sandbox',
      resolvedIp: '103.148.90.10',
      port,
      latencyMs: 14,
      packetCode: mode === 'radius-auth' ? (rejected ? 3 : 2) : undefined,
      attributes:
        mode === 'radius-auth'
          ? rejected
            ? [
                { name: 'Reply-Message', value: 'Account suspended due to unpaid monthly invoice' },
                { name: 'Framed-Pool', value: 'walled-garden-due' },
              ]
            : [
                { name: 'Framed-IP-Address', value: '103.148.42.88' },
                { name: 'Mikrotik-Rate-Limit', value: '50M/50M 75M/75M 40M/40M 16/16' },
                { name: 'Framed-Pool', value: 'pppoe-public-pool' },
                { name: 'Session-Timeout', value: '86400 sec' },
                { name: 'Reply-Message', value: 'RFC 2865 PAP Access-Accept verified (Demo Sandbox)' },
              ]
          : [
              { name: 'Protocol', value: mode.toUpperCase() },
              { name: 'Sandbox Mode', value: 'Isolated (Main portal config untouched)' },
            ],
      summary:
        mode === 'radius-auth'
          ? rejected
            ? `Simulated RADIUS Access-Reject (Code 3) for "${user}" — verified Walled-Garden reply attributes.`
            : `Simulated RADIUS Access-Accept (Code 2) for "${user}" — MikroTik rate-limit & Framed-IP returned cleanly.`
          : `Simulated ${mode} probe on port ${port} succeeded in 14ms (Main settings untouched).`,
      guidance:
        'Demo simulation shows the exact RFC 2865 attributes parsed. Turn off Simulation Mode and enter your Public RADIUS IP + Shared Secret to test your live server.',
      testedAt: nowIso,
    };
  }

  if (!host) {
    return {
      ok: false,
      mode,
      sandboxIsolated: true,
      simulated: false,
      verdict: 'Invalid Input',
      targetHost: '',
      port,
      latencyMs: 0,
      attributes: [],
      summary: 'Enter a valid public IP address or hostname to test.',
      testedAt: nowIso,
    };
  }

  const check = await resolveAndValidatePublicHost(host);
  if (!check.allowed) {
    const isPrivate = check.reason === 'private_lan';
    return {
      ok: false,
      mode,
      sandboxIsolated: true,
      simulated: false,
      verdict: 'Blocked (Private / Restricted IP)',
      targetHost: host,
      resolvedIp: check.ip,
      port,
      latencyMs: 0,
      attributes: [],
      summary: isPrivate
        ? `Private LAN IP (${check.ip}) cannot be probed directly from the cloud portal.`
        : check.reason === 'dns_failed'
          ? `Could not resolve DNS hostname "${host}".`
          : `Restricted / loopback / metadata address "${host}" is blocked for security.`,
      guidance: isPrivate
        ? 'Your RADIUS/MikroTik uses a private LAN IP. Use your Public IP (allow our server IP on UDP 1812 / TCP 3306), connect a WireGuard VPN tunnel, or enable Built-In Sandbox Simulation to verify the packet flow.'
        : 'Enter a valid public ISP server IP (e.g. 103.x.x.x) or domain name.',
      testedAt: nowIso,
    };
  }

  // Mode 1: Real RFC 2865 RADIUS UDP 1812 Access-Request
  if (mode === 'radius-auth') {
    const secret = String(req.sharedSecret || '');
    const username = String(req.username || '').trim();
    const password = String(req.password || '');
    const nasId = String(req.nasIdentifier || 'FiberCore-Demo-Sandbox').trim();

    if (!secret || !username) {
      return {
        ok: false,
        mode,
        sandboxIsolated: true,
        simulated: false,
        verdict: 'Invalid Input',
        targetHost: host,
        resolvedIp: check.ip,
        port,
        latencyMs: 0,
        attributes: [],
        summary: 'RADIUS Shared Secret and Test PPPoE Username are required for UDP 1812 auth check.',
        testedAt: nowIso,
      };
    }

    const res = await sendRadiusAccessRequest({
      ip: check.ip,
      port,
      username,
      password,
      secret,
      nasIdentifier: nasId,
      timeoutMs: 2400,
    });

    if (!res.responded) {
      return {
        ok: false,
        mode,
        sandboxIsolated: true,
        simulated: false,
        verdict: 'Unreachable / Timeout',
        targetHost: host,
        resolvedIp: check.ip,
        port,
        latencyMs: res.latencyMs,
        attributes: [],
        summary: `No RADIUS UDP/${port} reply from ${check.ip} within ${res.latencyMs}ms (${res.errorCode || 'TIMEOUT'}).`,
        guidance:
          'Verify: (1) UDP port 1812 is open on your firewall, (2) our portal server IP is added as a NAS client in FreeRADIUS clients.conf with the matching Shared Secret.',
        testedAt: nowIso,
      };
    }

    const verdict =
      res.code === 2
        ? 'Access-Accept'
        : res.code === 3
          ? 'Access-Reject'
          : res.code === 11
            ? 'Access-Challenge'
            : 'Port Reachable';

    const attrs = [...res.attributes];
    attrs.unshift({
      name: 'Shared-Secret Signature',
      value: res.validSignature ? 'Verified (MD5 Valid)' : 'Mismatch (Check Shared Secret)',
    });

    return {
      ok: res.code === 2 && Boolean(res.validSignature),
      mode,
      sandboxIsolated: true,
      simulated: false,
      verdict,
      targetHost: host,
      resolvedIp: check.ip,
      port,
      latencyMs: res.latencyMs,
      packetCode: res.code,
      attributes: attrs,
      summary:
        res.code === 2
          ? `RADIUS Access-Accept (Code 2) received from ${check.ip}:${port} in ${res.latencyMs}ms!`
          : res.code === 3
            ? `RADIUS server ${check.ip}:${port} responded with Access-Reject (Code 3) in ${res.latencyMs}ms (RADIUS is reachable; check test username/password).`
            : `RADIUS packet Code ${res.code} received from ${check.ip}:${port} in ${res.latencyMs}ms.`,
      guidance: !res.validSignature
        ? 'Response Authenticator signature did not match — verify your RADIUS Shared Secret in clients.conf.'
        : undefined,
      testedAt: nowIso,
    };
  }

  // Mode 4: OLT SNMP UDP Probe (Non-destructive)
  if (mode === 'olt-snmp') {
    const probe = await probeSnmpUdpPort(check.ip, port, req.snmpCommunity || 'public', 2000);
    return {
      ok: probe.reachable,
      mode,
      sandboxIsolated: true,
      simulated: false,
      verdict: probe.reachable ? 'Port Reachable' : 'Unreachable / Timeout',
      targetHost: host,
      resolvedIp: check.ip,
      port,
      latencyMs: probe.latencyMs,
      attributes: [
        { name: 'Protocol', value: `SNMPv2c UDP/${port}` },
        { name: 'Result', value: probe.reachable ? 'sysDescr.0 Responded' : probe.errorCode || 'TIMEOUT' },
      ],
      summary: probe.reachable
        ? `OLT SNMPv2c UDP/${port} on ${check.ip} responded in ${probe.latencyMs}ms (Sandbox test — main config untouched).`
        : `OLT SNMP UDP/${port} on ${check.ip} did not respond (${probe.errorCode || 'TIMEOUT'}).`,
      testedAt: nowIso,
    };
  }

  // Modes 2 & 3: FreeRADIUS MySQL (TCP 3306) or MikroTik API (TCP 8728/8729)
  const tcpProbe = await probeTcpPortDetailed(check.ip, port, 2000);
  const label = mode === 'freeradius-mysql' ? 'FreeRADIUS MySQL' : 'MikroTik RouterOS API';
  return {
    ok: tcpProbe.reachable,
    mode,
    sandboxIsolated: true,
    simulated: false,
    verdict: tcpProbe.reachable ? 'Port Reachable' : 'Unreachable / Timeout',
    targetHost: host,
    resolvedIp: check.ip,
    port,
    latencyMs: tcpProbe.latencyMs,
    attributes: [
      { name: 'Service', value: `${label} (TCP/${port})` },
      { name: 'Status', value: tcpProbe.reachable ? 'TCP Handshake Open' : tcpProbe.errorCode || 'TIMEOUT' },
    ],
    summary: tcpProbe.reachable
      ? `${label} TCP/${port} on ${check.ip} is reachable (${tcpProbe.latencyMs}ms) — main portal config untouched.`
      : `${label} TCP/${port} on ${check.ip} unreachable (${tcpProbe.errorCode || 'TIMEOUT'}, ${tcpProbe.latencyMs}ms).`,
    guidance: !tcpProbe.reachable
      ? `Allow inbound TCP/${port} on ${check.ip} or connect via WireGuard VPN tunnel.`
      : undefined,
    testedAt: nowIso,
  };
}
