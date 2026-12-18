import crypto from 'crypto';
import dgram from 'dgram';
import fs from 'fs';
import net from 'net';
import path from 'path';

export type EnterpriseCurrency = 'USD' | 'SGD' | 'EUR' | 'AED' | 'BDT';
export type DataResidencyRegion = 'BD-DHAKA' | 'APAC-SG' | 'EU-FRANKFURT' | 'MENA-UAE';
export type SsoProviderType = 'oidc' | 'saml2';
export type HardwareProbeProtocol = 'HTTP-LookingGlass' | 'TCP-Socket' | 'UDP-SNMP' | 'UDP-RADIUS';

export interface EnterprisePaymentOrder {
  id: string;
  invoiceRef: string;
  customerName: string;
  customerEmail: string;
  circuitCode: string;
  currency: EnterpriseCurrency;
  amount: number;
  method: 'Stripe Checkout' | 'SWIFT MT103 Wire';
  mode: 'live' | 'sandbox';
  status: 'Pending' | 'Paid (Stripe Verified)' | 'Settled (SWIFT MT103)' | 'Expired';
  stripeSessionId?: string;
  checkoutUrl?: string;
  swiftBic?: string;
  swiftUetr?: string;
  valueDate?: string;
  paidAt?: string;
  createdAt: string;
  createdBy: string;
}

export interface EnterpriseSsoConfig {
  enabled: boolean;
  providerType: SsoProviderType;
  providerName: string;
  issuerUrl: string;
  clientId: string;
  allowedDomains: string[];
  defaultRoleKey: string;
  enforceMfa: boolean;
  discoveredEndpoints?: {
    authorizationEndpoint: string;
    tokenEndpoint: string;
    jwksUri: string;
    checkedAt: string;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface EnterpriseHardwareConnector {
  id: string;
  nodeName: string;
  vendor: string;
  popLocation: string;
  protocol: HardwareProbeProtocol;
  hostOrUrl: string;
  port: number;
  status: 'Online' | 'Degraded' | 'Unreachable' | 'Untested';
  lastRttMs: number | null;
  lastProbeDetail: string;
  lastCheckedAt: string;
}

export interface EnterpriseMsaContract {
  id: string;
  contractCode: string;
  customerCompany: string;
  country: string;
  serviceScope: string;
  slaCommitmentPct: string;
  dataResidency: DataResidencyRegion;
  monthlyCommitUsd: number;
  termMonths: number;
  status: 'Draft' | 'Sent for Acceptance' | 'Signed & Active';
  signedByName?: string;
  signedByTitle?: string;
  signedByEmail?: string;
  signedAt?: string;
  acceptanceSha256?: string;
  createdAt: string;
}

export interface CompliancePostureConfig {
  primaryRegion: DataResidencyRegion;
  failoverRegion: DataResidencyRegion;
  auditRetentionDays: number;
  gdprDpaAccepted: boolean;
  iso27001ControlsActive: boolean;
  soc2Type2LoggingActive: boolean;
  updatedAt: string;
}

export interface ImmutableAuditEntry {
  seq: number;
  id: string;
  timestamp: string;
  actor: string;
  category: 'Payment' | 'Enterprise SSO' | 'Hardware Probe' | 'MSA Contract' | 'Compliance';
  action: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface MultinationalEnterpriseStore {
  paymentOrders: EnterprisePaymentOrder[];
  ssoConfig: EnterpriseSsoConfig;
  hardwareConnectors: EnterpriseHardwareConnector[];
  msaContracts: EnterpriseMsaContract[];
  compliancePosture: CompliancePostureConfig;
  auditLedger: ImmutableAuditEntry[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'multinational-enterprise.json');

const SSO_STATE_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  process.env.LICENSE_SIGNING_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function computeAuditHash(
  seq: number,
  timestamp: string,
  actor: string,
  category: string,
  action: string,
  detail: string,
  prevHash: string
): string {
  return crypto
    .createHash('sha256')
    .update(`${seq}|${timestamp}|${actor}|${category}|${action}|${detail}|${prevHash}`)
    .digest('hex');
}

function createSeedStore(): MultinationalEnterpriseStore {
  const now = new Date().toISOString();
  const genesisPrev = '0'.repeat(64);
  const genesisHash = computeAuditHash(
    1,
    now,
    'SYSTEM_BOOT',
    'Compliance',
    'Initialize Hash-Chained Ledger',
    'Initialized ISO 27001 / SOC 2 tamper-evident audit chain',
    genesisPrev
  );

  return {
    paymentOrders: [
      {
        id: 'ent-pay-01',
        invoiceRef: 'INV-INTL-2026-8801',
        customerName: 'Apex Cloud SG Pte Ltd',
        customerEmail: 'ap-treasury@apexcloud.sg',
        circuitCode: 'CIR-IPLC-SG1-100G',
        currency: 'USD',
        amount: 18500,
        method: 'SWIFT MT103 Wire',
        mode: 'live',
        status: 'Settled (SWIFT MT103)',
        swiftBic: 'DBSSSGSGXXX',
        swiftUetr: '97ed4827-7bf6-4497-9619-9a0b919f7012',
        valueDate: '2026-12-12',
        paidAt: '2026-12-12T10:30:00.000Z',
        createdAt: '2026-12-01T08:00:00.000Z',
        createdBy: 'Treasury Controller',
      },
    ],
    ssoConfig: {
      enabled: false,
      providerType: 'oidc',
      providerName: 'Microsoft Entra ID / Okta OIDC',
      issuerUrl: process.env.OIDC_ISSUER_URL?.trim() || '',
      clientId: process.env.OIDC_CLIENT_ID?.trim() || '',
      allowedDomains: ['fibercore-iig.net'],
      defaultRoleKey: 'iig_partner_client',
      enforceMfa: true,
      updatedAt: now,
      updatedBy: 'SYSTEM',
    },
    hardwareConnectors: [
      {
        id: 'hw-conn-frr-sg1',
        nodeName: 'SG1-Border-BGP-01 (Equinix SG1)',
        vendor: 'Juniper MX960 / FRR',
        popLocation: 'Singapore Equinix SG1',
        protocol: 'TCP-Socket',
        hostOrUrl: '1.1.1.1',
        port: 443,
        status: 'Untested',
        lastRttMs: null,
        lastProbeDetail: 'Click "Probe Live" to run real TCP/SNMP/Looking Glass reachability verification.',
        lastCheckedAt: now,
      },
      {
        id: 'hw-conn-radius-core',
        nodeName: 'Dhaka-Core-FreeRADIUS-01',
        vendor: 'FreeRADIUS AAA Cluster',
        popLocation: 'Dhaka Mohakhali Core PoP',
        protocol: 'UDP-RADIUS',
        hostOrUrl: '127.0.0.1',
        port: 1812,
        status: 'Untested',
        lastRttMs: null,
        lastProbeDetail: 'Ready for UDP/1812 AAA health verification.',
        lastCheckedAt: now,
      },
    ],
    msaContracts: [
      {
        id: 'msa-2026-sg-01',
        contractCode: 'MSA-IIG-2026-0041',
        customerCompany: 'Apex Cloud SG Pte Ltd',
        country: 'Singapore',
        serviceScope: '100G Protected IP Transit + SMW-5 IPLC',
        slaCommitmentPct: '99.99%',
        dataResidency: 'APAC-SG',
        monthlyCommitUsd: 18500,
        termMonths: 36,
        status: 'Signed & Active',
        signedByName: 'Kenneth Tan',
        signedByTitle: 'VP Global Infrastructure',
        signedByEmail: 'ktan@apexcloud.sg',
        signedAt: '2026-12-02T06:45:00.000Z',
        acceptanceSha256: crypto
          .createHash('sha256')
          .update('MSA-IIG-2026-0041|Apex Cloud SG Pte Ltd|99.99%|APAC-SG')
          .digest('hex'),
        createdAt: '2026-12-01T09:00:00.000Z',
      },
    ],
    compliancePosture: {
      primaryRegion: 'BD-DHAKA',
      failoverRegion: 'APAC-SG',
      auditRetentionDays: 365,
      gdprDpaAccepted: true,
      iso27001ControlsActive: true,
      soc2Type2LoggingActive: true,
      updatedAt: now,
    },
    auditLedger: [
      {
        seq: 1,
        id: 'audit-chain-1',
        timestamp: now,
        actor: 'SYSTEM_BOOT',
        category: 'Compliance',
        action: 'Initialize Hash-Chained Ledger',
        detail: 'Initialized ISO 27001 / SOC 2 tamper-evident audit chain',
        prevHash: genesisPrev,
        entryHash: genesisHash,
      },
    ],
    updatedAt: now,
  };
}

export function loadMultinationalStore(): MultinationalEnterpriseStore {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<MultinationalEnterpriseStore>;
      const seed = createSeedStore();
      return {
        paymentOrders: Array.isArray(parsed.paymentOrders) ? parsed.paymentOrders : seed.paymentOrders,
        ssoConfig: parsed.ssoConfig ? { ...seed.ssoConfig, ...parsed.ssoConfig } : seed.ssoConfig,
        hardwareConnectors: Array.isArray(parsed.hardwareConnectors)
          ? parsed.hardwareConnectors
          : seed.hardwareConnectors,
        msaContracts: Array.isArray(parsed.msaContracts) ? parsed.msaContracts : seed.msaContracts,
        compliancePosture: parsed.compliancePosture
          ? { ...seed.compliancePosture, ...parsed.compliancePosture }
          : seed.compliancePosture,
        auditLedger:
          Array.isArray(parsed.auditLedger) && parsed.auditLedger.length > 0
            ? parsed.auditLedger
            : seed.auditLedger,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fall back to seed
  }
  const initial = createSeedStore();
  saveMultinationalStore(initial);
  return initial;
}

export function saveMultinationalStore(store: MultinationalEnterpriseStore): void {
  ensureDir();
  store.updatedAt = new Date().toISOString();
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

export function appendImmutableAuditEntry(
  store: MultinationalEnterpriseStore,
  entry: Omit<ImmutableAuditEntry, 'seq' | 'id' | 'timestamp' | 'prevHash' | 'entryHash'>
): ImmutableAuditEntry {
  const last = store.auditLedger[store.auditLedger.length - 1];
  const seq = (last?.seq || 0) + 1;
  const prevHash = last?.entryHash || '0'.repeat(64);
  const timestamp = new Date().toISOString();
  const entryHash = computeAuditHash(
    seq,
    timestamp,
    entry.actor,
    entry.category,
    entry.action,
    entry.detail,
    prevHash
  );
  const record: ImmutableAuditEntry = {
    seq,
    id: `audit-chain-${seq}-${Date.now()}`,
    timestamp,
    actor: entry.actor,
    category: entry.category,
    action: entry.action,
    detail: entry.detail,
    prevHash,
    entryHash,
  };
  store.auditLedger.push(record);
  if (store.auditLedger.length > 500) {
    store.auditLedger = store.auditLedger.slice(-500);
  }
  return record;
}

export function verifyImmutableAuditChain(ledger: ImmutableAuditEntry[]): {
  valid: boolean;
  checkedEntries: number;
  brokenAtSeq?: number;
} {
  if (ledger.length === 0) return { valid: true, checkedEntries: 0 };
  for (let i = 0; i < ledger.length; i += 1) {
    const item = ledger[i];
    if (i > 0 && item.prevHash !== ledger[i - 1].entryHash) {
      return { valid: false, checkedEntries: i + 1, brokenAtSeq: item.seq };
    }
    const recomputed = computeAuditHash(
      item.seq,
      item.timestamp,
      item.actor,
      item.category,
      item.action,
      item.detail,
      item.prevHash
    );
    if (recomputed !== item.entryHash) {
      return { valid: false, checkedEntries: i + 1, brokenAtSeq: item.seq };
    }
  }
  return { valid: true, checkedEntries: ledger.length };
}

export function getStripeRuntimeStatus() {
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const oidcSecret = process.env.OIDC_CLIENT_SECRET?.trim() || '';
  return {
    stripeLiveConfigured: Boolean(stripeSecret),
    stripeWebhookConfigured: Boolean(webhookSecret),
    oidcSecretConfigured: Boolean(oidcSecret),
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  };
}

export async function createStripeOrSandboxOrder(params: {
  invoiceRef: string;
  customerName: string;
  customerEmail: string;
  circuitCode: string;
  currency: EnterpriseCurrency;
  amount: number;
  appBaseUrl: string;
  actorName: string;
}): Promise<EnterprisePaymentOrder> {
  const store = loadMultinationalStore();
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const id = `ent-pay-${Date.now().toString(36)}`;
  const currencyLower = params.currency.toLowerCase();
  const unitAmount = Math.max(100, Math.round(params.amount * 100));

  let mode: 'live' | 'sandbox' = 'sandbox';
  let stripeSessionId = `cs_sandbox_${Date.now().toString(36)}`;
  let checkoutUrl = '';

  if (stripeKey) {
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${params.appBaseUrl}/iig-portal?stripe_status=success&order=${encodeURIComponent(id)}`);
    form.set('cancel_url', `${params.appBaseUrl}/iig-portal?stripe_status=cancel&order=${encodeURIComponent(id)}`);
    form.set('customer_email', params.customerEmail);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', currencyLower);
    form.set('line_items[0][price_data][unit_amount]', String(unitAmount));
    form.set(
      'line_items[0][price_data][product_data][name]',
      `${params.invoiceRef} · ${params.circuitCode}`
    );
    form.set('metadata[orderId]', id);
    form.set('metadata[invoiceRef]', params.invoiceRef);
    form.set('metadata[customerName]', params.customerName);

    const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    const stripeJson = (await stripeResp.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!stripeResp.ok || !stripeJson.id) {
      throw new Error(stripeJson.error?.message || `Stripe Checkout failed (${stripeResp.status}).`);
    }
    mode = 'live';
    stripeSessionId = stripeJson.id;
    checkoutUrl = stripeJson.url || '';
  }

  const order: EnterprisePaymentOrder = {
    id,
    invoiceRef: params.invoiceRef.trim(),
    customerName: params.customerName.trim(),
    customerEmail: params.customerEmail.trim(),
    circuitCode: params.circuitCode.trim(),
    currency: params.currency,
    amount: Math.round(params.amount * 100) / 100,
    method: 'Stripe Checkout',
    mode,
    status: 'Pending',
    stripeSessionId,
    checkoutUrl: checkoutUrl || undefined,
    createdAt: new Date().toISOString(),
    createdBy: params.actorName,
  };

  store.paymentOrders.unshift(order);
  appendImmutableAuditEntry(store, {
    actor: params.actorName,
    category: 'Payment',
    action: `Create ${mode === 'live' ? 'Live Stripe' : 'Sandbox'} Checkout`,
    detail: `${order.invoiceRef} (${order.currency} ${order.amount}) for ${order.customerName}`,
  });
  saveMultinationalStore(store);
  return order;
}

export function verifyStripeWebhookSignature(rawBody: string, sigHeader: string): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  if (!secret || !sigHeader) return false;

  const parts = sigHeader.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1='));
  if (!timestampPart || v1Parts.length === 0) return false;

  const timestamp = timestampPart.slice(2);
  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');

  return v1Parts.some((entry) => {
    const candidate = entry.slice(3);
    const candBuf = Buffer.from(candidate, 'utf8');
    return expectedBuf.length === candBuf.length && crypto.timingSafeEqual(expectedBuf, candBuf);
  });
}

// SSRF Protection: block private, loopback, link-local, and cloud metadata endpoints for user-supplied HTTP URLs
export function assertSafeExternalHttpsUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Enterprise external URL must use HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith('.internal') ||
    host.endsWith('.local')
  ) {
    throw new Error('Blocked private/loopback/metadata host for security (SSRF protection).');
  }
  return parsed;
}

export async function discoverOidcMetadata(issuerUrl: string) {
  const parsed = assertSafeExternalHttpsUrl(issuerUrl);
  const base = parsed.toString().replace(/\/+$/, '');
  const discoveryUrl = `${base}/.well-known/openid-configuration`;
  const resp = await fetch(discoveryUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`OIDC discovery endpoint returned HTTP ${resp.status}.`);
  }
  const json = (await resp.json()) as {
    authorization_endpoint?: string;
    token_endpoint?: string;
    jwks_uri?: string;
  };
  if (!json.authorization_endpoint || !json.token_endpoint) {
    throw new Error('OIDC discovery response missing authorization_endpoint or token_endpoint.');
  }
  return {
    authorizationEndpoint: json.authorization_endpoint,
    tokenEndpoint: json.token_endpoint,
    jwksUri: json.jwks_uri || '',
    checkedAt: new Date().toISOString(),
  };
}

export function signSsoStateToken(payload: { nonce: string; returnTo: string }): string {
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 600_000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SSO_STATE_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySsoStateToken(token: string): { nonce: string; returnTo: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SSO_STATE_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      nonce?: string;
      returnTo?: string;
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { nonce: parsed.nonce || '', returnTo: parsed.returnTo || '/iig-portal' };
  } catch {
    return null;
  }
}

export function generateSamlSpMetadataXml(appBaseUrl: string): string {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const entityId = process.env.SAML_ENTITY_ID?.trim() || `${cleanBase}/api/auth/sso/saml-metadata`;
  const acsUrl = `${cleanBase}/api/auth/sso/callback`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${entityId.replace(/"/g, '&quot;')}">
  <SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</NameIDFormat>
    <AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${acsUrl.replace(/"/g, '&quot;')}" index="1" isDefault="true" />
  </SPSSODescriptor>
</EntityDescriptor>`;
}

export async function probeHardwareConnectorLive(
  connector: EnterpriseHardwareConnector
): Promise<{ status: EnterpriseHardwareConnector['status']; rttMs: number | null; detail: string }> {
  const start = Date.now();
  const hostTrimmed = connector.hostOrUrl.trim().toLowerCase();
  if (hostTrimmed.startsWith('169.254.') || hostTrimmed.includes('169.254.169.254')) {
    return {
      status: 'Unreachable',
      rttMs: null,
      detail: 'Blocked cloud link-local metadata address (SSRF protection).',
    };
  }

  if (connector.protocol === 'HTTP-LookingGlass') {
    try {
      const url = assertSafeExternalHttpsUrl(connector.hostOrUrl);
      const resp = await fetch(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      const rtt = Date.now() - start;
      return {
        status: resp.ok ? 'Online' : 'Degraded',
        rttMs: rtt,
        detail: `HTTP ${resp.status} from ${url.hostname} in ${rtt}ms`,
      };
    } catch (err) {
      return {
        status: 'Unreachable',
        rttMs: null,
        detail: err instanceof Error ? err.message : 'HTTPS Looking Glass probe failed.',
      };
    }
  }

  if (connector.protocol === 'TCP-Socket') {
    const host = connector.hostOrUrl.trim();
    const port = Math.max(1, Math.min(65535, Number(connector.port) || 443));
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;
      const done = (
        status: EnterpriseHardwareConnector['status'],
        rttMs: number | null,
        detail: string
      ) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ status, rttMs, detail });
      };
      socket.setTimeout(3500);
      socket.connect(port, host, () => {
        const rtt = Date.now() - start;
        done('Online', rtt, `TCP handshake to ${host}:${port} succeeded in ${rtt}ms`);
      });
      socket.on('timeout', () => {
        done('Unreachable', null, `TCP connect to ${host}:${port} timed out after 3500ms`);
      });
      socket.on('error', (err) => {
        done('Unreachable', null, `TCP connect error (${host}:${port}): ${err.message}`);
      });
    });
  }

  // UDP SNMP / RADIUS reachability send check
  const host = connector.hostOrUrl.trim();
  const port = Math.max(1, Math.min(65535, Number(connector.port) || 1812));
  return new Promise((resolve) => {
    const client = dgram.createSocket('udp4');
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      client.close();
      resolve({
        status: 'Degraded',
        rttMs: Date.now() - start,
        detail: `UDP probe packet dispatched to ${host}:${port} (no ICMP unreachable; verify daemon listening on target host).`,
      });
    }, 1500);

    client.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      client.close();
      resolve({
        status: 'Unreachable',
        rttMs: null,
        detail: `UDP socket error (${host}:${port}): ${err.message}`,
      });
    });

    const probePayload = Buffer.from([0x30, 0x05, 0x02, 0x01, 0x01, 0x04, 0x00]);
    client.send(probePayload, port, host, (err) => {
      if (err && !settled) {
        settled = true;
        clearTimeout(timer);
        client.close();
        resolve({
          status: 'Unreachable',
          rttMs: null,
          detail: `Failed to send UDP probe to ${host}:${port}: ${err.message}`,
        });
      }
    });
  });
}
