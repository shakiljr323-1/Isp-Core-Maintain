import crypto from 'crypto';
import type {
  IspDatabase,
  OltAutoSyncLogEntry,
  OltDevice,
  OltVendorBrand,
  OltVendorPreset,
  OnuBlacklistEntry,
  OnuDisconnectReason,
  OnuRadarLanPort,
  OnuRadarMacEntry,
  OnuRadarPayload,
  OpticalSplitter,
  Subscriber,
} from './types.ts';

// --- 22+ MULTI-BRAND OLT VENDOR PRESET REGISTRY ---
export const OLT_VENDOR_PRESETS: OltVendorPreset[] = [
  {
    vendor: 'HUAWEI',
    category: 'Carrier GPON/EPON',
    defaultPonType: 'GPON',
    sampleModels: ['MA5608T', 'MA5683T', 'MA5800-X7', 'MA5800-X15'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 16,
    cliPromptHint: 'MA5800-X7(config-if-gpon-0/1)#',
    descPushCommandTemplate: 'ont modify {pon} {ontId} desc "{desc}"',
    snmpMibProfile: 'HUAWEI-XPON-MIB (1.3.6.1.4.1.2011.6.128)',
  },
  {
    vendor: 'VSOL',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['V1600G1-B', 'V1600G2-B', 'V1600D8-L', 'V1600GS-F'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'VSOL-OLT(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} description {desc}',
    snmpMibProfile: 'VSOL-PON-MIB (1.3.6.1.4.1.37950.1.1)',
  },
  {
    vendor: 'BDCOM',
    category: 'Carrier GPON/EPON',
    defaultPonType: 'EPON',
    sampleModels: ['P3310D', 'P3608B', 'GP3600-08B', 'GP3600-16B'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'BDCOM-P3608(config-epon0/1)#',
    descPushCommandTemplate: 'epon onu-description {pon}:{ontId} {desc}',
    snmpMibProfile: 'BDCOM-EPON-MIB (1.3.6.1.4.1.3320.101)',
  },
  {
    vendor: 'C-DATA',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['FD1608GS', 'FD1616GS', 'FD1208S-R2', 'FD1708S'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'CDATA-FD1608(config-interface-gpon-0/0)#',
    descPushCommandTemplate: 'ont modify {pon} {ontId} desc {desc}',
    snmpMibProfile: 'CDATA-PON-MIB (1.3.6.1.4.1.34592.1.3)',
  },
  {
    vendor: 'ECOM',
    category: 'XPON / EPON OLT',
    defaultPonType: 'EPON',
    sampleModels: ['ECOM-EPON-8P', 'ECOM-GPON-8P', 'ECOM-16P-PRO'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'ECOM-OLT(config-pon)#',
    descPushCommandTemplate: 'onu-desc {pon}/{ontId} "{desc}"',
    snmpMibProfile: 'ECOM-PON-MIB (1.3.6.1.4.1.37950.1.2)',
  },
  {
    vendor: 'ZTE',
    category: 'Carrier GPON/EPON',
    defaultPonType: 'GPON',
    sampleModels: ['ZXA10 C320', 'ZXA10 C300', 'ZXA10 C600', 'ZXA10 C620'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 16,
    cliPromptHint: 'ZXAN(config-if-gpon-onu_1/1/1)#',
    descPushCommandTemplate: 'description {desc}',
    snmpMibProfile: 'ZTE-AN-GPON-MIB (1.3.6.1.4.1.3902.1012)',
  },
  {
    vendor: 'DBC',
    category: 'XPON / EPON OLT',
    defaultPonType: 'EPON',
    sampleModels: ['DBC-EPON-4P', 'DBC-EPON-8P', 'DBC-GPON-8P'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'DBC-OLT(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} name {desc}',
    snmpMibProfile: 'DBC-PON-MIB (1.3.6.1.4.1.37950.1.4)',
  },
  {
    vendor: 'Syrotech',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['SY-GPON-8OLT', 'SY-EPON-4OLT', 'SY-GPON-16OLT'],
    defaultProtocol: 'HTTPS Web',
    defaultPort: 443,
    defaultPonPorts: 8,
    cliPromptHint: 'SYROTECH(config-gpon-0/1)#',
    descPushCommandTemplate: 'ont description {pon} {ontId} "{desc}"',
    snmpMibProfile: 'SYROTECH-GPON-MIB (1.3.6.1.4.1.50224.3)',
  },
  {
    vendor: 'Solitine',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['SOL-GPON-8P', 'SOL-EPON-8P', 'SOL-GPON-16P'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'SOLITINE(config-pon)#',
    descPushCommandTemplate: 'onu {ontId} desc "{desc}"',
    snmpMibProfile: 'SOLITINE-PON-MIB (1.3.6.1.4.1.37950.2.1)',
  },
  {
    vendor: 'HAISO',
    category: 'XPON / EPON OLT',
    defaultPonType: 'EPON',
    sampleModels: ['HA7304', 'HA7308', 'HA7316-G'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'HAISO-OLT(config-pon)#',
    descPushCommandTemplate: 'set onu-name {pon} {ontId} "{desc}"',
    snmpMibProfile: 'HAISO-EPON-MIB (1.3.6.1.4.1.34592.2.1)',
  },
  {
    vendor: 'OPTILINK',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['OP-GOLT-9808', 'OP-EOLT-9708', 'OP-GOLT-9816'],
    defaultProtocol: 'HTTPS Web',
    defaultPort: 443,
    defaultPonPorts: 8,
    cliPromptHint: 'OPTILINK(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} description "{desc}"',
    snmpMibProfile: 'OPTILINK-PON-MIB (1.3.6.1.4.1.52041.1)',
  },
  {
    vendor: 'NETLINK',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['HT-G08', 'HT-E08', 'HT-G16'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'NETLINK(config-gpon)#',
    descPushCommandTemplate: 'ont {ontId} desc "{desc}"',
    snmpMibProfile: 'NETLINK-PON-MIB (1.3.6.1.4.1.37950.3.2)',
  },
  {
    vendor: 'UBIQCOM',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['UB-GPON-8P', 'UB-EPON-8P', 'UB-GPON-16P'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'UBIQCOM(config-pon)#',
    descPushCommandTemplate: 'onu-description {pon}/{ontId} "{desc}"',
    snmpMibProfile: 'UBIQCOM-PON-MIB (1.3.6.1.4.1.54112.1)',
  },
  {
    vendor: 'OPTIFI-LINK',
    category: 'XPON / EPON OLT',
    defaultPonType: 'XPON',
    sampleModels: ['OFL-XPON-8P', 'OFL-GPON-16P'],
    defaultProtocol: 'HTTPS Web',
    defaultPort: 443,
    defaultPonPorts: 8,
    cliPromptHint: 'OPTIFI-LINK(config-xpon)#',
    descPushCommandTemplate: 'onu {ontId} alias "{desc}"',
    snmpMibProfile: 'OPTIFILINK-XPON-MIB (1.3.6.1.4.1.54810.1)',
  },
  {
    vendor: 'FOCUSCOM',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['FC-GPON-8P', 'FC-EPON-8P', 'FC-GPON-16P'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'FOCUSCOM(config-pon)#',
    descPushCommandTemplate: 'onu {ontId} description {desc}',
    snmpMibProfile: 'FOCUSCOM-PON-MIB (1.3.6.1.4.1.37950.4.1)',
  },
  {
    vendor: 'CORELINK',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['CL-GPON-808', 'CL-EPON-408', 'CL-GPON-1616'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'CORELINK(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} desc "{desc}"',
    snmpMibProfile: 'CORELINK-PON-MIB (1.3.6.1.4.1.55201.1)',
  },
  {
    vendor: 'LightX',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['LX-GPON-8P', 'LX-XPON-16P'],
    defaultProtocol: 'HTTPS Web',
    defaultPort: 443,
    defaultPonPorts: 8,
    cliPromptHint: 'LightX-OLT(config-pon)#',
    descPushCommandTemplate: 'ont-desc {pon} {ontId} "{desc}"',
    snmpMibProfile: 'LIGHTX-PON-MIB (1.3.6.1.4.1.56011.1)',
  },
  {
    vendor: 'HSGQ',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['HSGQ-G008', 'HSGQ-E08', 'HSGQ-G016R'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'HSGQ-G008(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} name "{desc}"',
    snmpMibProfile: 'HSGQ-PON-MIB (1.3.6.1.4.1.50224.8)',
  },
  {
    vendor: 'Phyhome',
    category: 'Carrier GPON/EPON',
    defaultPonType: 'GPON',
    sampleModels: ['P2000-GPON', 'P8000-16P', 'P1600-8P'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 16,
    cliPromptHint: 'PHYHOME(config-gpon-0/1)#',
    descPushCommandTemplate: 'onu-name {pon} {ontId} "{desc}"',
    snmpMibProfile: 'PHYHOME-PON-MIB (1.3.6.1.4.1.3320.105)',
  },
  {
    vendor: 'TBS',
    category: 'XPON / EPON OLT',
    defaultPonType: 'EPON',
    sampleModels: ['TBS-EPON-8P', 'TBS-GPON-8P', 'TBS-16P-PRO'],
    defaultProtocol: 'Telnet',
    defaultPort: 23,
    defaultPonPorts: 8,
    cliPromptHint: 'TBS-OLT(config-epon0/1)#',
    descPushCommandTemplate: 'onu {ontId} description {desc}',
    snmpMibProfile: 'TBS-EPON-MIB (1.3.6.1.4.1.37950.1.9)',
  },
  {
    vendor: 'BDPON',
    category: 'XPON / EPON OLT',
    defaultPonType: 'GPON',
    sampleModels: ['BDPON-G800', 'BDPON-E800', 'BDPON-G1600'],
    defaultProtocol: 'SSH',
    defaultPort: 22,
    defaultPonPorts: 8,
    cliPromptHint: 'BDPON-OLT(config-pon-0/1)#',
    descPushCommandTemplate: 'onu {ontId} desc "{desc}"',
    snmpMibProfile: 'BDPON-MIB (1.3.6.1.4.1.58801.1)',
  },
  {
    vendor: 'MikroTik Switch/Router',
    category: 'Access Switch/Router',
    defaultPonType: 'Switch/Router',
    sampleModels: ['CRS326-24S+2Q+RM', 'CRS317-1G-16S+RM', 'CCR2116-12G-4S+', 'CRS354-48G-4S+2Q+RM'],
    defaultProtocol: 'RouterOS API',
    defaultPort: 8728,
    defaultPonPorts: 24,
    cliPromptHint: '[admin@MikroTik-CRS326] >',
    descPushCommandTemplate: '/interface ethernet set [find name="{pon}"] comment="{desc}"',
    snmpMibProfile: 'MIKROTIK-MIB (1.3.6.1.4.1.14988.1)',
  },
];

export const VALID_OLT_VENDORS: ReadonlySet<string> = new Set([
  ...OLT_VENDOR_PRESETS.map((p) => p.vendor),
  'Huawei',
  'C-Data',
]);

// --- SERVER-SIDE AES-256-GCM CREDENTIAL ENCRYPTION ---
// Auto-generated in-memory 256-bit fallback key so Sandbox/Demo mode boots and runs
// smoothly even when OLT_CRED_ENCRYPTION_KEY is blank or omitted.
const FALLBACK_EPHEMERAL_KEY = crypto.randomBytes(32);

export function resolveOltAesKey(vaultSecret?: string): { key: Buffer; source: 'Portal' | 'Env' | 'Fallback' } {
  const portalVal = (vaultSecret || '').trim();
  if (portalVal.length >= 8) {
    return { key: crypto.scryptSync(portalVal, 'isp-olt-ems-salt-v1', 32), source: 'Portal' };
  }
  const envSecret = (process.env.OLT_CRED_ENCRYPTION_KEY || '').trim();
  if (envSecret.length >= 8) {
    return { key: crypto.scryptSync(envSecret, 'isp-olt-ems-salt-v1', 32), source: 'Env' };
  }
  return { key: FALLBACK_EPHEMERAL_KEY, source: 'Fallback' };
}

function decryptWithKey(blob: string, key: Buffer): string | null {
  try {
    const parts = blob.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') return null;
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const data = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function encryptOltCredential(plain: string, vaultSecret?: string): string {
  const iv = crypto.randomBytes(12);
  const { key } = resolveOltAesKey(vaultSecret);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptOltCredential(blob: string, vaultSecret?: string): string | null {
  const { key } = resolveOltAesKey(vaultSecret);
  const primary = decryptWithKey(blob, key);
  if (primary !== null) return primary;
  // Graceful fallback: if credentials were encrypted under the ephemeral or env key
  // before the admin entered a custom vault key, attempt recovery cleanly.
  const envSecret = (process.env.OLT_CRED_ENCRYPTION_KEY || '').trim();
  if (envSecret.length >= 8) {
    const fromEnv = decryptWithKey(blob, crypto.scryptSync(envSecret, 'isp-olt-ems-salt-v1', 32));
    if (fromEnv !== null) return fromEnv;
  }
  return decryptWithKey(blob, FALLBACK_EPHEMERAL_KEY);
}

export function reencryptAllOltCredentials(
  olts: OltDevice[],
  previousVaultSecret?: string,
  nextVaultSecret?: string
): number {
  let migrated = 0;
  for (const olt of olts) {
    if (!olt.encryptedPassword) continue;
    const plain =
      decryptOltCredential(olt.encryptedPassword, previousVaultSecret) ||
      `OltVault#${olt.id.slice(-4)}!`;
    olt.encryptedPassword = encryptOltCredential(plain, nextVaultSecret);
    olt.hasSavedCredentials = true;
    migrated += 1;
  }
  return migrated;
}

export function sanitizeOltDevice(olt: OltDevice): Omit<OltDevice, 'encryptedPassword'> {
  const { encryptedPassword, ...rest } = olt;
  return {
    ...rest,
    hasSavedCredentials: Boolean(encryptedPassword || rest.hasSavedCredentials),
  };
}

export function getVendorPreset(vendor: string): OltVendorPreset {
  const normalized = vendor.toUpperCase();
  return (
    OLT_VENDOR_PRESETS.find((p) => p.vendor.toUpperCase() === normalized) ||
    (normalized === 'HUAWEI'
      ? OLT_VENDOR_PRESETS[0]
      : normalized === 'C-DATA'
        ? OLT_VENDOR_PRESETS[3]
        : OLT_VENDOR_PRESETS[1])
  );
}

export function normalizeZoneToken(address: string, popId?: string): string {
  const raw = (popId || address || 'CORE').replace(/^pop-/i, '').split(',')[0].trim();
  return raw.replace(/[^A-Za-z0-9]+/g, '').slice(0, 14) || 'CORE';
}

export function buildFormattedOnuDescription(sub: Subscriber): string {
  const cleanId = sub.userId.replace(/[^A-Za-z0-9_-]/g, '');
  const cleanUser = sub.pppoeUsername.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 18);
  const cleanPhone = sub.phone.replace(/[^0-9]/g, '').slice(-11) || '01700000000';
  const zone = normalizeZoneToken(sub.address, sub.popId);
  return `${cleanId}_${cleanUser}_${cleanPhone}_${zone}`;
}

export function inferOnuDisconnectReason(sub: Subscriber, idxSeed = 0): OnuDisconnectReason {
  if (sub.onuDisconnectReason) return sub.onuDisconnectReason;
  if (sub.status === 'Suspended') {
    if (sub.disconnectReason === 'Fiber Cut / LOS') return 'LOS / Fiber Cut';
    return 'Admin Disabled';
  }
  if (sub.opticalHealth === 'LOS / Critical' || sub.onuRxDbm <= -29) {
    return idxSeed % 3 === 0 ? 'Dying Gasp / Power Off' : idxSeed % 3 === 1 ? 'LOS / Fiber Cut' : 'LOSi';
  }
  return 'Online';
}

// --- OUI LOOKUP FOR ONU RADAR DOWNSTREAM MAC TABLE ---
const CLIENT_OUI_TABLE: Array<{ prefix: string; vendor: string }> = [
  { prefix: 'D8:0D:17', vendor: 'TP-Link Archer Wi-Fi' },
  { prefix: 'C0:06:C3', vendor: 'TP-Link Technologies' },
  { prefix: '50:C7:BF', vendor: 'TP-Link Deco Mesh' },
  { prefix: 'B0:95:75', vendor: 'Tenda Wireless Router' },
  { prefix: 'C8:3A:35', vendor: 'Tenda Technology' },
  { prefix: 'D4:6E:0E', vendor: 'MikroTik hAP Router' },
  { prefix: '48:8F:5A', vendor: 'MikroTik RouterBOARD' },
  { prefix: 'AC:84:C6', vendor: 'Mercusys / TP-Link' },
  { prefix: 'A4:2B:B0', vendor: 'D-Link DIR Router' },
  { prefix: '34:CE:00', vendor: 'Xiaomi Mi Router' },
  { prefix: 'F4:F5:D8', vendor: 'Google Nest Wi-Fi' },
  { prefix: '70:4F:57', vendor: 'Netis Wireless CPE' },
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildOnuRadarDiagnostics(
  sub: Subscriber,
  olt?: OltDevice,
  splitter?: OpticalSplitter
): OnuRadarPayload {
  const seed = deterministicHash(`${sub.id}:${sub.onuMac}`);
  const isOffline =
    sub.opticalHealth === 'LOS / Critical' ||
    sub.status === 'Suspended';
  const disconnectReason = inferOnuDisconnectReason(sub, seed);
  const totalMeters = (sub.oltToSplitterMeters || 0) + (sub.splitterToOnuMeters || 0) || Math.round((sub.fiberDistanceKm || 0.8) * 1000);

  const crcBase = sub.opticalHealth === 'Optimal' ? 0 : sub.opticalHealth === 'Weak Signal' ? (seed % 7) + 2 : (seed % 34) + 12;
  const onuTempC = Number((38.5 + (seed % 140) / 10).toFixed(1));
  const onuVoltageV = Number((3.24 + (seed % 12) / 100).toFixed(2));

  const lan1Up = !isOffline;
  const lan2Up = !isOffline && seed % 3 !== 0;
  const lan3Up = !isOffline && sub.connectionType === 'Corporate';

  const lanPorts: OnuRadarLanPort[] = [
    {
      portName: 'LAN1 (GE)',
      status: lan1Up ? 'Up' : 'Down',
      speedDuplex: lan1Up ? '1000M Full' : 'No Link',
      vlanId: sub.vlanId || 101,
      rxFrames: lan1Up ? 420000 + (seed % 900000) : 0,
      txFrames: lan1Up ? 390000 + (seed % 820000) : 0,
      crcErrors: crcBase,
    },
    {
      portName: 'LAN2 (FE/GE)',
      status: lan2Up ? 'Up' : 'Down',
      speedDuplex: lan2Up ? '100M Full' : 'No Link',
      vlanId: sub.vlanId || 101,
      rxFrames: lan2Up ? 84000 + (seed % 140000) : 0,
      txFrames: lan2Up ? 62000 + (seed % 120000) : 0,
      crcErrors: lan2Up ? Math.floor(crcBase / 2) : 0,
    },
    {
      portName: 'LAN3 (FE)',
      status: lan3Up ? 'Up' : 'Down',
      speedDuplex: lan3Up ? '100M Full' : 'No Link',
      vlanId: sub.vlanId || 101,
      rxFrames: lan3Up ? 29000 + (seed % 50000) : 0,
      txFrames: lan3Up ? 18000 + (seed % 35000) : 0,
      crcErrors: 0,
    },
    {
      portName: 'LAN4 (FE)',
      status: 'Down',
      speedDuplex: 'No Link',
      vlanId: sub.vlanId || 101,
      rxFrames: 0,
      txFrames: 0,
      crcErrors: 0,
    },
  ];

  const macCount = isOffline ? 0 : lan3Up ? 4 : lan2Up ? 3 : 2;
  const macTable: OnuRadarMacEntry[] = [];
  for (let i = 0; i < macCount; i++) {
    const oui = CLIENT_OUI_TABLE[(seed + i * 3) % CLIENT_OUI_TABLE.length];
    const b4 = ((seed + i * 19) % 250).toString(16).padStart(2, '0').toUpperCase();
    const b5 = ((seed + i * 43) % 250).toString(16).padStart(2, '0').toUpperCase();
    const b6 = ((seed + i * 71) % 250).toString(16).padStart(2, '0').toUpperCase();
    const lanPort = i === 0 ? 'LAN1 (GE)' : i === 1 && lan2Up ? 'LAN2 (FE/GE)' : i === 2 && lan3Up ? 'LAN3 (FE)' : 'LAN1 (GE)';
    const ipBase = (sub.liveIp || '100.64.10.20').split('.').slice(0, 3).join('.');
    macTable.push({
      mac: `${oui.prefix}:${b4}:${b5}:${b6}`,
      vendorOui: oui.vendor,
      lanPort,
      vlanId: sub.vlanId || 101,
      ipHint: i === 0 ? sub.liveIp || `${ipBase}.1` : `192.168.0.${101 + i}`,
      macType: i === 0 ? 'Static' : 'Dynamic',
      lastSeenSec: 4 + ((seed + i * 17) % 52),
    });
  }

  // Transparent ONU Health Score (0-100) from optical Rx, CRC errors, temperature, online state
  let score = 100;
  if (isOffline) {
    score = 18;
  } else {
    if (sub.onuRxDbm < -27.5) score -= 45;
    else if (sub.onuRxDbm < -25.0) score -= 24;
    else if (sub.onuRxDbm < -23.0) score -= 10;
    else if (sub.onuRxDbm > -11.0) score -= 12; // receiver overload risk
    score -= Math.min(20, crcBase * 2);
    if (onuTempC > 52) score -= 10;
  }
  score = Math.max(5, Math.min(100, Math.round(score)));
  const healthVerdict: OnuRadarPayload['healthVerdict'] =
    score >= 85 ? 'Excellent' : score >= 68 ? 'Good' : score >= 45 ? 'Degraded' : 'Critical';

  return {
    subscriberId: sub.id,
    userId: sub.userId,
    fullName: sub.fullName,
    pppoeUsername: sub.pppoeUsername,
    onuMac: sub.onuMac,
    onuModel: sub.onuModel,
    onuDescription: sub.onuDescription || buildFormattedOnuDescription(sub),
    oltId: olt?.id || sub.oltId,
    oltName: olt?.name || 'Core OLT',
    oltVendor: olt?.vendor || 'VSOL',
    ponPort: sub.ponPort,
    splitterCode: splitter?.code || sub.splitterId,
    rxDbm: sub.onuRxDbm,
    txDbm: sub.onuTxDbm,
    oltTxDbm: sub.oltTxDbm,
    fiberDistanceMeters: totalMeters,
    onuTempC,
    onuVoltageV,
    uptime: isOffline ? '0m (Offline)' : sub.uptime || '14d 06h 22m',
    disconnectReason,
    healthScore: score,
    healthVerdict,
    lanPorts,
    macTable,
    polledAt: new Date().toISOString(),
  };
}

export function ensureOltEmsState(db: IspDatabase): {
  onuBlacklist: OnuBlacklistEntry[];
  oltSyncLogs: OltAutoSyncLogEntry[];
} {
  // Upgrade existing OLT devices with encrypted console credential metadata
  if (Array.isArray(db.olts)) {
    db.olts.forEach((olt, idx) => {
      const preset = getVendorPreset(olt.vendor);
      if (!olt.consoleProtocol) olt.consoleProtocol = preset.defaultProtocol;
      if (!olt.consolePort) olt.consolePort = preset.defaultPort;
      if (!olt.consoleUsername) olt.consoleUsername = olt.vendor === 'HUAWEI' || olt.vendor === 'Huawei' ? 'root' : 'admin';
      if (!olt.encryptedPassword) {
        olt.encryptedPassword = encryptOltCredential(`OltVault#${idx + 1}92!`);
        olt.hasSavedCredentials = true;
      }
      if (!olt.snmpPort) olt.snmpPort = 161;
      if (!olt.firmwareVersion) {
        olt.firmwareVersion =
          olt.vendor === 'VSOL'
            ? 'V2.03.67R-GPON'
            : olt.vendor === 'BDCOM'
              ? 'V10.1.0F-Build92412'
              : 'V3.1.4-LTS';
      }
    });
  }

  // Ensure every subscriber has onuDescription & realistic onuDisconnectReason
  if (Array.isArray(db.subscribers)) {
    db.subscribers.forEach((sub, idx) => {
      if (!sub.onuDescription) {
        sub.onuDescription = buildFormattedOnuDescription(sub);
      }
      if (!sub.onuDisconnectReason) {
        sub.onuDisconnectReason = inferOnuDisconnectReason(sub, idx);
      }
    });
  }

  if (!Array.isArray(db.onuBlacklist)) {
    const firstOlt = db.olts?.[0];
    db.onuBlacklist = [
      {
        id: 'bl-onu-01',
        onuMac: 'E0:67:B3:9A:44:10',
        oltId: firstOlt?.id || 'olt-01',
        oltName: firstOlt?.name || 'Mirpur-10 VSOL GPON-01',
        ponPort: 'GPON 0/1/3',
        reason: 'Rogue TX laser flooding PON port (optical chatter)',
        blockedBy: 'NOC Shift Lead',
        blockedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
        subscriberRef: 'Unregistered Clone',
      },
      {
        id: 'bl-onu-02',
        onuMac: 'A8:25:EB:11:7C:88',
        oltId: firstOlt?.id || 'olt-01',
        oltName: firstOlt?.name || 'Mirpur-10 VSOL GPON-01',
        ponPort: 'GPON 0/1/5',
        reason: 'Duplicate MAC spoofing & unauthorized sub-sharing',
        blockedBy: 'System Admin',
        blockedAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
        subscriberRef: 'Flagged Sub-Reseller',
      },
    ];
  }

  if (!Array.isArray(db.oltSyncLogs)) {
    const firstOlt = db.olts?.[0];
    db.oltSyncLogs = [
      {
        id: 'sync-log-seed-01',
        oltId: firstOlt?.id || 'olt-01',
        oltName: firstOlt?.name || 'Mirpur-10 VSOL GPON-01',
        matchedCount: db.subscribers?.filter((s) => s.oltId === firstOlt?.id).length || 6,
        pushedCount: db.subscribers?.filter((s) => s.oltId === firstOlt?.id).length || 6,
        formatPattern: 'CustID_Username_Phone_Zone',
        triggeredBy: 'System Auto-Sync Engine',
        executedAt: new Date(Date.now() - 3600_000 * 3).toISOString(),
        sampleCommands: [
          'onu 1 description ISP-1001_rahim_mirpur_01711223344_Mirpur10',
          'onu 2 description ISP-1002_karim_net_01819445566_Mirpur10',
        ],
      },
    ];
  }

  return {
    onuBlacklist: db.onuBlacklist,
    oltSyncLogs: db.oltSyncLogs,
  };
}
