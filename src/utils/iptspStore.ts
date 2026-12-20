export type DidStatus = 'Available' | 'Assigned' | 'Locked';
export type DidOwnerType = 'Unassigned' | 'ISP' | 'IIG' | 'Subscriber' | 'Internal';
export type SipEngine = 'FreeSWITCH' | 'Asterisk';
export type SipStatus = 'Active' | 'Suspended';
export type BillingMode = 'Prepaid' | 'Postpaid';
export type RechargeMethod = 'bKash' | 'Nagad' | 'SSLCommerz' | 'Bank Transfer';
export type CdrStatus = 'Answered' | 'Auto-Cut (৳0)' | 'No Answer' | 'Busy';
export type CdrDirection = 'Outbound' | 'Inbound' | 'On-Net';

export interface DidNumber {
  id: string;
  number: string;
  status: DidStatus;
  ownerType: DidOwnerType;
  assignedTo: string;
  monthlyFeeBdt: number;
  popOrZone: string;
  channels: number;
  createdAt: string;
}

export interface SipExtension {
  id: string;
  extension: string;
  username: string;
  displayName: string;
  domain: string;
  hasPassword: boolean;
  passwordUpdatedAt: string;
  concurrentChannels: number;
  assignedDid: string;
  engine: SipEngine;
  status: SipStatus;
  ownerLabel: string;
  webrtcEnabled: boolean;
  registered: boolean;
  createdAt: string;
}

export interface RateCardRule {
  id: string;
  destKey: 'app_onnet' | 'bd_mobile' | 'bd_pstn' | 'india' | 'intl_usa_uk' | 'intl_gcc';
  label: string;
  prefixPattern: string;
  ratePerMinBdt: number;
  pulseSec: 1 | 60;
  billingMode: BillingMode;
}

export interface VoiceWallet {
  id: string;
  accountName: string;
  accountType: 'Main IPTSP' | 'ISP Reseller' | 'Subscriber';
  billingMode: BillingMode;
  balanceBdt: number;
  creditLimitBdt: number;
  lastRechargeAt: string;
}

export interface RechargeLog {
  id: string;
  walletId: string;
  walletName: string;
  amountBdt: number;
  method: RechargeMethod;
  trxId: string;
  createdAt: string;
}

export interface CdrRecord {
  id: string;
  callId: string;
  caller: string;
  callee: string;
  destinationLabel: string;
  destKey: RateCardRule['destKey'];
  direction: CdrDirection;
  durationSec: number;
  billedSec: number;
  ratePerMinBdt: number;
  costBdt: number;
  status: CdrStatus;
  recorded: boolean;
  walletId: string;
  walletName: string;
  startedAt: string;
}

export interface IvrRoute {
  dtmf: string;
  label: string;
  targetType: 'Ring Group' | 'Queue' | 'Extension' | 'Voicemail';
  target: string;
}

export interface RingGroup {
  id: string;
  name: string;
  strategy: 'Ring All' | 'Round Robin' | 'Hunt';
  extensions: string[];
  timeoutSec: number;
}

export interface CallQueue {
  id: string;
  name: string;
  maxWaitSec: number;
  activeAgents: number;
  mohLabel: string;
  slaPct: number;
}

export interface RecordingItem {
  id: string;
  callId: string;
  caller: string;
  callee: string;
  durationSec: number;
  sizeKb: number;
  recordedAt: string;
}

export interface PbxConfig {
  ivrGreetingBn: string;
  ivrGreetingEn: string;
  recordingEnabled: boolean;
  ivrRoutes: IvrRoute[];
  ringGroups: RingGroup[];
  queues: CallQueue[];
  recordings: RecordingItem[];
}

export interface IptspReseller {
  id: string;
  companyName: string;
  brandedDomain: string;
  didQuota: number;
  didUsed: number;
  markupPct: number;
  walletBalanceBdt: number;
  activeExtensions: number;
  billingMode: BillingMode;
  status: 'Active' | 'Suspended';
  contactPhone: string;
  createdAt: string;
}

export interface VoiceGateway {
  id: string;
  name: string;
  vendor: 'FreeSWITCH SBC' | 'AudioCodes' | 'Grandstream' | 'Cisco' | 'BTCL ICX';
  hostIp: string;
  sipPort: number;
  protocol: 'UDP' | 'TCP' | 'TLS';
  maxChannels: number;
  region: string;
  status: 'Online' | 'Degraded' | 'Offline';
  latencyMs: number;
  failoverPriority?: number;
  jitterBufferMode?: 'Adaptive' | 'Fixed';
  jitterMinMs?: number;
  jitterMaxMs?: number;
  jitterAlertThresholdMs?: number;
  currentJitterMs?: number;
  packetLossThresholdPct?: number;
}

export interface WholesaleSipTrunk {
  id: string;
  trunkName: string;
  corporateClient: string;
  gatewayId: string;
  gatewayName: string;
  remoteIpOrDomain: string;
  authMode: 'IP Auth' | 'Digest Auth';
  username: string;
  hasSecret: boolean;
  allocatedChannels: number;
  activeCalls: number;
  codecs: string;
  didPrefix: string;
  dtmfMode: 'RFC2833' | 'SIP INFO' | 'Inband';
  status: 'Active' | 'Suspended' | 'Pending';
  monthlyFeeBdt: number;
  createdAt: string;
}

export interface IptspState {
  version: number;
  updatedAt: string;
  didPool: DidNumber[];
  sipAccounts: SipExtension[];
  rateCard: RateCardRule[];
  wallets: VoiceWallet[];
  recharges: RechargeLog[];
  cdrLogs: CdrRecord[];
  pbx: PbxConfig;
  resellers: IptspReseller[];
  voiceGateways?: VoiceGateway[];
  sipTrunks?: WholesaleSipTrunk[];
}

export const IPTSP_STORAGE_KEY = 'fibercore_iptsp_manager_v1';

const nowIso = () => new Date().toISOString();

const makeId = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 7)}-${Date.now().toString(36).slice(-4)}`;

export function createDefaultIptspState(): IptspState {
  const ts = nowIso();
  return {
    version: 1,
    updatedAt: ts,
    didPool: [
      { id: 'did-1', number: '09612-700100', status: 'Assigned', ownerType: 'Internal', assignedTo: 'ALOBD Main Hotline', monthlyFeeBdt: 350, popOrZone: 'Mirpur Core POP', channels: 30, createdAt: ts },
      { id: 'did-2', number: '09612-700101', status: 'Assigned', ownerType: 'ISP', assignedTo: 'Uttara Link Broadband', monthlyFeeBdt: 250, popOrZone: 'Uttara POP', channels: 10, createdAt: ts },
      { id: 'did-3', number: '09612-700102', status: 'Assigned', ownerType: 'IIG', assignedTo: 'Chattogram Fiber IIG', monthlyFeeBdt: 500, popOrZone: 'CTG Core POP', channels: 20, createdAt: ts },
      { id: 'did-4', number: '09612-700103', status: 'Assigned', ownerType: 'Subscriber', assignedTo: 'FC-1001 (Rafiqul Islam)', monthlyFeeBdt: 99, popOrZone: 'Banani POP', channels: 2, createdAt: ts },
      { id: 'did-5', number: '09612-700104', status: 'Available', ownerType: 'Unassigned', assignedTo: '', monthlyFeeBdt: 150, popOrZone: 'Stock Pool', channels: 4, createdAt: ts },
      { id: 'did-6', number: '09612-700105', status: 'Available', ownerType: 'Unassigned', assignedTo: '', monthlyFeeBdt: 150, popOrZone: 'Stock Pool', channels: 4, createdAt: ts },
      { id: 'did-7', number: '09612-700106', status: 'Locked', ownerType: 'ISP', assignedTo: 'Reserved (Sylhet Net)', monthlyFeeBdt: 250, popOrZone: 'Sylhet POP', channels: 8, createdAt: ts },
      { id: 'did-8', number: '09612-700107', status: 'Available', ownerType: 'Unassigned', assignedTo: '', monthlyFeeBdt: 99, popOrZone: 'Stock Pool', channels: 2, createdAt: ts },
    ],
    sipAccounts: [
      { id: 'sip-1', extension: '1001', username: 'noc_lead_1001', displayName: 'NOC Lead Desk', domain: 'sip.alobd.com', hasPassword: true, passwordUpdatedAt: ts, concurrentChannels: 4, assignedDid: '09612-700100', engine: 'FreeSWITCH', status: 'Active', ownerLabel: 'Internal NOC', webrtcEnabled: true, registered: true, createdAt: ts },
      { id: 'sip-2', extension: '1002', username: 'sales_desk_1002', displayName: 'Sales & New Line', domain: 'sip.alobd.com', hasPassword: true, passwordUpdatedAt: ts, concurrentChannels: 4, assignedDid: '09612-700100', engine: 'FreeSWITCH', status: 'Active', ownerLabel: 'Internal Sales', webrtcEnabled: true, registered: true, createdAt: ts },
      { id: 'sip-3', extension: '1003', username: 'billing_1003', displayName: 'Billing Support', domain: 'sip.alobd.com', hasPassword: true, passwordUpdatedAt: ts, concurrentChannels: 2, assignedDid: '09612-700100', engine: 'Asterisk', status: 'Active', ownerLabel: 'Accounts', webrtcEnabled: true, registered: true, createdAt: ts },
      { id: 'sip-4', extension: '1004', username: 'uttara_isp_1004', displayName: 'Uttara Link Trunk', domain: 'sip.uttaralink.net', hasPassword: true, passwordUpdatedAt: ts, concurrentChannels: 10, assignedDid: '09612-700101', engine: 'FreeSWITCH', status: 'Active', ownerLabel: 'Uttara Link Broadband', webrtcEnabled: true, registered: true, createdAt: ts },
      { id: 'sip-5', extension: '1005', username: 'fc1001_app', displayName: 'Rafiqul Islam (App)', domain: 'sip.alobd.com', hasPassword: true, passwordUpdatedAt: ts, concurrentChannels: 1, assignedDid: '09612-700103', engine: 'Asterisk', status: 'Active', ownerLabel: 'FC-1001', webrtcEnabled: true, registered: false, createdAt: ts },
    ],
    rateCard: [
      { id: 'rt-1', destKey: 'app_onnet', label: 'App-to-App / On-Net (Ext / 09612)', prefixPattern: '1xxx, 09612', ratePerMinBdt: 0.0, pulseSec: 1, billingMode: 'Prepaid' },
      { id: 'rt-2', destKey: 'bd_mobile', label: 'BD Mobile (GP / Robi / BL / TT)', prefixPattern: '013-019', ratePerMinBdt: 0.45, pulseSec: 1, billingMode: 'Prepaid' },
      { id: 'rt-3', destKey: 'bd_pstn', label: 'BD PSTN / BTCL / Other IPTSP', prefixPattern: '02, 096xx', ratePerMinBdt: 0.30, pulseSec: 60, billingMode: 'Prepaid' },
      { id: 'rt-4', destKey: 'india', label: 'India Mobile & Landline', prefixPattern: '+91, 0091', ratePerMinBdt: 1.80, pulseSec: 60, billingMode: 'Prepaid' },
      { id: 'rt-5', destKey: 'intl_usa_uk', label: 'USA / UK / Canada', prefixPattern: '+1, +44, 001, 0044', ratePerMinBdt: 2.20, pulseSec: 60, billingMode: 'Prepaid' },
      { id: 'rt-6', destKey: 'intl_gcc', label: 'Saudi / UAE / Qatar (GCC)', prefixPattern: '+966, +971, +974', ratePerMinBdt: 6.50, pulseSec: 60, billingMode: 'Postpaid' },
    ],
    wallets: [
      { id: 'wal-main', accountName: 'ALOBD Main IPTSP Pool', accountType: 'Main IPTSP', billingMode: 'Prepaid', balanceBdt: 1245.5, creditLimitBdt: 0, lastRechargeAt: ts },
      { id: 'wal-uttara', accountName: 'Uttara Link Broadband', accountType: 'ISP Reseller', billingMode: 'Prepaid', balanceBdt: 3500.0, creditLimitBdt: 0, lastRechargeAt: ts },
      { id: 'wal-ctg', accountName: 'Chattogram Fiber IIG', accountType: 'ISP Reseller', billingMode: 'Postpaid', balanceBdt: 820.0, creditLimitBdt: 5000, lastRechargeAt: ts },
      { id: 'wal-fc1001', accountName: 'FC-1001 (Rafiqul Islam)', accountType: 'Subscriber', billingMode: 'Prepaid', balanceBdt: 12.5, creditLimitBdt: 0, lastRechargeAt: ts },
    ],
    recharges: [
      { id: 'rc-1', walletId: 'wal-main', walletName: 'ALOBD Main IPTSP Pool', amountBdt: 1000, method: 'bKash', trxId: 'BKH9A2F81', createdAt: new Date(Date.now() - 86400_000 * 2).toISOString() },
      { id: 'rc-2', walletId: 'wal-uttara', walletName: 'Uttara Link Broadband', amountBdt: 3500, method: 'Bank Transfer', trxId: 'EFT-448902', createdAt: new Date(Date.now() - 86400_000).toISOString() },
      { id: 'rc-3', walletId: 'wal-fc1001', walletName: 'FC-1001 (Rafiqul Islam)', amountBdt: 50, method: 'Nagad', trxId: 'NGD77211C', createdAt: new Date(Date.now() - 3600_000 * 5).toISOString() },
    ],
    cdrLogs: [
      { id: 'cdr-1', callId: 'FS-992101', caller: '1001', callee: '01711223344', destinationLabel: 'BD Mobile (GP / Robi / BL / TT)', destKey: 'bd_mobile', direction: 'Outbound', durationSec: 124, billedSec: 124, ratePerMinBdt: 0.45, costBdt: 0.93, status: 'Answered', recorded: true, walletId: 'wal-main', walletName: 'ALOBD Main IPTSP Pool', startedAt: new Date(Date.now() - 3600_000 * 3).toISOString() },
      { id: 'cdr-2', callId: 'FS-992102', caller: '1002', callee: '1001', destinationLabel: 'App-to-App / On-Net (Ext / 09612)', destKey: 'app_onnet', direction: 'On-Net', durationSec: 88, billedSec: 88, ratePerMinBdt: 0, costBdt: 0, status: 'Answered', recorded: true, walletId: 'wal-main', walletName: 'ALOBD Main IPTSP Pool', startedAt: new Date(Date.now() - 3600_000 * 2).toISOString() },
      { id: 'cdr-3', callId: 'FS-992103', caller: '1004', callee: '029876543', destinationLabel: 'BD PSTN / BTCL / Other IPTSP', destKey: 'bd_pstn', direction: 'Outbound', durationSec: 75, billedSec: 120, ratePerMinBdt: 0.30, costBdt: 0.60, status: 'Answered', recorded: false, walletId: 'wal-uttara', walletName: 'Uttara Link Broadband', startedAt: new Date(Date.now() - 3600_000).toISOString() },
      { id: 'cdr-4', callId: 'FS-992104', caller: '1005', callee: '+919830011223', destinationLabel: 'India Mobile & Landline', destKey: 'india', direction: 'Outbound', durationSec: 52, billedSec: 60, ratePerMinBdt: 1.80, costBdt: 1.80, status: 'Answered', recorded: true, walletId: 'wal-fc1001', walletName: 'FC-1001 (Rafiqul Islam)', startedAt: new Date(Date.now() - 1800_000).toISOString() },
    ],
    pbx: {
      ivrGreetingBn: 'আলোবিডি কমিউনিকেশনে স্বাগতম। নতুন সংযোগের জন্য ১, টেকনিক্যাল সাপোর্টের জন্য ২, এবং বিলিংয়ের জন্য ৩ চাপুন।',
      ivrGreetingEn: 'Welcome to ALOBD Communications. Press 1 for Sales, 2 for 24/7 NOC Support, or 3 for Billing.',
      recordingEnabled: true,
      ivrRoutes: [
        { dtmf: '1', label: 'Sales & New Connection', targetType: 'Ring Group', target: 'Sales Ring' },
        { dtmf: '2', label: '24/7 NOC & Fiber Support', targetType: 'Queue', target: 'NOC Emergency Queue' },
        { dtmf: '3', label: 'Billing & Recharge Desk', targetType: 'Extension', target: '1003' },
        { dtmf: '0', label: 'Operator / Reception', targetType: 'Extension', target: '1001' },
      ],
      ringGroups: [
        { id: 'rg-1', name: 'Sales Ring', strategy: 'Ring All', extensions: ['1002', '1001'], timeoutSec: 25 },
        { id: 'rg-2', name: 'NOC 24/7 Escalation', strategy: 'Hunt', extensions: ['1001', '1004'], timeoutSec: 30 },
      ],
      queues: [
        { id: 'q-1', name: 'NOC Emergency Queue', maxWaitSec: 180, activeAgents: 4, mohLabel: 'Bangla Ambient Loop', slaPct: 96 },
        { id: 'q-2', name: 'Billing Helpdesk Queue', maxWaitSec: 240, activeAgents: 2, mohLabel: 'Acoustic Instrumental', slaPct: 91 },
      ],
      recordings: [
        { id: 'rec-1', callId: 'FS-992101', caller: '1001', callee: '01711223344', durationSec: 124, sizeKb: 992, recordedAt: new Date(Date.now() - 3600_000 * 3).toISOString() },
        { id: 'rec-2', callId: 'FS-992102', caller: '1002', callee: '1001', durationSec: 88, sizeKb: 704, recordedAt: new Date(Date.now() - 3600_000 * 2).toISOString() },
        { id: 'rec-3', callId: 'FS-992104', caller: '1005', callee: '+919830011223', durationSec: 52, sizeKb: 416, recordedAt: new Date(Date.now() - 1800_000).toISOString() },
      ],
    },
    resellers: [
      { id: 'irs-1', companyName: 'Uttara Link Broadband', brandedDomain: 'sip.uttaralink.net', didQuota: 50, didUsed: 18, markupPct: 12, walletBalanceBdt: 3500, activeExtensions: 24, billingMode: 'Prepaid', status: 'Active', contactPhone: '01711-889900', createdAt: ts },
      { id: 'irs-2', companyName: 'Chattogram Fiber IIG', brandedDomain: 'voice.ctgfiber.com.bd', didQuota: 120, didUsed: 64, markupPct: 8, walletBalanceBdt: 820, activeExtensions: 71, billingMode: 'Postpaid', status: 'Active', contactPhone: '01819-334455', createdAt: ts },
      { id: 'irs-3', companyName: 'Sylhet Net IPTSP', brandedDomain: 'pbx.sylhetnet.bd', didQuota: 25, didUsed: 3, markupPct: 15, walletBalanceBdt: 0, activeExtensions: 5, billingMode: 'Prepaid', status: 'Suspended', contactPhone: '01715-667788', createdAt: ts },
    ],
    voiceGateways: [
      { id: 'vgw-1', name: 'Mirpur SBC-01 (FreeSWITCH)', vendor: 'FreeSWITCH SBC', hostIp: '103.145.120.20', sipPort: 5060, protocol: 'UDP', maxChannels: 240, region: 'Dhaka North', status: 'Online', latencyMs: 2.4, failoverPriority: 1, jitterBufferMode: 'Adaptive', jitterMinMs: 20, jitterMaxMs: 120, jitterAlertThresholdMs: 30, currentJitterMs: 8.2, packetLossThresholdPct: 1.5 },
      { id: 'vgw-2', name: 'BTCL ICX Primary Trunk GW', vendor: 'BTCL ICX', hostIp: '203.112.194.12', sipPort: 5060, protocol: 'TCP', maxChannels: 180, region: 'National ICX', status: 'Online', latencyMs: 6.1, failoverPriority: 2, jitterBufferMode: 'Adaptive', jitterMinMs: 20, jitterMaxMs: 140, jitterAlertThresholdMs: 35, currentJitterMs: 14.5, packetLossThresholdPct: 2.0 },
      { id: 'vgw-3', name: 'Uttara AudioCodes M1K', vendor: 'AudioCodes', hostIp: '10.100.12.50', sipPort: 5061, protocol: 'TLS', maxChannels: 120, region: 'Uttara POP', status: 'Online', latencyMs: 3.8, failoverPriority: 3, jitterBufferMode: 'Fixed', jitterMinMs: 30, jitterMaxMs: 80, jitterAlertThresholdMs: 25, currentJitterMs: 11.4, packetLossThresholdPct: 1.0 },
      { id: 'vgw-4', name: 'CTG Grandstream Voice GW', vendor: 'Grandstream', hostIp: '10.120.4.18', sipPort: 5060, protocol: 'UDP', maxChannels: 60, region: 'Chattogram', status: 'Degraded', latencyMs: 22.5, failoverPriority: 4, jitterBufferMode: 'Adaptive', jitterMinMs: 40, jitterMaxMs: 180, jitterAlertThresholdMs: 30, currentJitterMs: 38.6, packetLossThresholdPct: 2.5 },
    ],
    sipTrunks: [
      { id: 'trk-1', trunkName: 'TRK-SQUARE-HOSP-01', corporateClient: 'Square Hospital Corporate', gatewayId: 'vgw-1', gatewayName: 'Mirpur SBC-01 (FreeSWITCH)', remoteIpOrDomain: 'pbx.squarehospital.bd', authMode: 'IP Auth', username: 'sq_corp_trunk', hasSecret: false, allocatedChannels: 60, activeCalls: 24, codecs: 'PCMA, PCMU, G.729', didPrefix: '09612-701', dtmfMode: 'RFC2833', status: 'Active', monthlyFeeBdt: 18000, createdAt: ts },
      { id: 'trk-2', trunkName: 'TRK-DHANMONDI-RMG', corporateClient: 'Dhanmondi Garments Ltd', gatewayId: 'vgw-2', gatewayName: 'BTCL ICX Primary Trunk GW', remoteIpOrDomain: '203.76.118.42', authMode: 'Digest Auth', username: 'drmg_sip01', hasSecret: true, allocatedChannels: 30, activeCalls: 11, codecs: 'PCMA, G.729', didPrefix: '09612-702', dtmfMode: 'RFC2833', status: 'Active', monthlyFeeBdt: 9500, createdAt: ts },
      { id: 'trk-3', trunkName: 'TRK-UTTARA-BANK-DR', corporateClient: 'Prime FinTech Bangladesh', gatewayId: 'vgw-3', gatewayName: 'Uttara AudioCodes M1K', remoteIpOrDomain: 'voice.primefintech.bd', authMode: 'Digest Auth', username: 'pft_sbc_tls', hasSecret: true, allocatedChannels: 40, activeCalls: 7, codecs: 'Opus, PCMA', didPrefix: '09612-703', dtmfMode: 'SIP INFO', status: 'Active', monthlyFeeBdt: 14000, createdAt: ts },
      { id: 'trk-4', trunkName: 'TRK-CTG-LOGISTICS', corporateClient: 'Karnaphuli Port Logistics', gatewayId: 'vgw-4', gatewayName: 'CTG Grandstream Voice GW', remoteIpOrDomain: '118.179.55.14', authMode: 'IP Auth', username: 'kpl_ctg_01', hasSecret: false, allocatedChannels: 20, activeCalls: 0, codecs: 'PCMA, PCMU', didPrefix: '09612-704', dtmfMode: 'RFC2833', status: 'Suspended', monthlyFeeBdt: 6500, createdAt: ts },
    ],
  };
}

export function classifyDestination(dialed: string, rateCard: RateCardRule[]): RateCardRule {
  const clean = dialed.replace(/[\s\-()]/g, '');
  const find = (key: RateCardRule['destKey']) =>
    rateCard.find((r) => r.destKey === key) || rateCard[0];

  if (!clean || /^1\d{3}$/.test(clean) || clean.startsWith('09612')) {
    return find('app_onnet');
  }
  if (/^(\+?88)?01[3-9]\d{8}$/.test(clean) || /^01[3-9]/.test(clean)) {
    return find('bd_mobile');
  }
  if (/^(\+91|0091)/.test(clean)) {
    return find('india');
  }
  if (/^(\+1|\+44|001|0044)/.test(clean)) {
    return find('intl_usa_uk');
  }
  if (/^(\+966|\+971|\+974|00966|00971|00974)/.test(clean)) {
    return find('intl_gcc');
  }
  if (/^(02|096|\+?8802)/.test(clean)) {
    return find('bd_pstn');
  }
  return find('bd_mobile');
}

export function computeCallCharge(
  rate: RateCardRule,
  durationSec: number
): { billedSec: number; costBdt: number } {
  if (durationSec <= 0 || rate.ratePerMinBdt <= 0) {
    return { billedSec: Math.max(0, durationSec), costBdt: 0 };
  }
  const billedSec =
    rate.pulseSec === 60
      ? Math.ceil(durationSec / 60) * 60
      : Math.max(1, Math.ceil(durationSec));
  const rawCost = (billedSec / 60) * rate.ratePerMinBdt;
  return { billedSec, costBdt: Math.round(rawCost * 100) / 100 };
}

export function loadIptspState(): IptspState {
  if (typeof window === 'undefined') return createDefaultIptspState();
  try {
    const raw = window.localStorage.getItem(IPTSP_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultIptspState();
      window.localStorage.setItem(IPTSP_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<IptspState>;
    if (!parsed || !Array.isArray(parsed.didPool) || !Array.isArray(parsed.sipAccounts)) {
      const fresh = createDefaultIptspState();
      window.localStorage.setItem(IPTSP_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const fallback = createDefaultIptspState();
    const rawGws =
      Array.isArray(parsed.voiceGateways) && parsed.voiceGateways.length > 0
        ? parsed.voiceGateways
        : fallback.voiceGateways || [];
    const normalizedGws = rawGws.map((gw, idx) => ({
      failoverPriority: idx + 1,
      jitterBufferMode: 'Adaptive' as const,
      jitterMinMs: 20,
      jitterMaxMs: 120,
      jitterAlertThresholdMs: 30,
      currentJitterMs: gw.status === 'Degraded' ? 38.6 : 10.5,
      packetLossThresholdPct: 2.0,
      ...gw,
    }));
    return {
      ...fallback,
      ...parsed,
      pbx: { ...fallback.pbx, ...(parsed.pbx || {}) },
      voiceGateways: normalizedGws,
      sipTrunks: Array.isArray(parsed.sipTrunks) ? parsed.sipTrunks : fallback.sipTrunks,
    };
  } catch {
    return createDefaultIptspState();
  }
}

export function saveIptspState(state: IptspState): IptspState {
  const next: IptspState = { ...state, updatedAt: nowIso() };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(IPTSP_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function addDidLocal(payload: {
  number: string;
  monthlyFeeBdt: number;
  channels: number;
  ownerType?: DidOwnerType;
  assignedTo?: string;
  popOrZone?: string;
}): IptspState {
  const state = loadIptspState();
  const cleanNum = payload.number.trim();
  if (!cleanNum) return state;
  const exists = state.didPool.some((d) => d.number === cleanNum);
  if (exists) return state;
  const assignedTo = (payload.assignedTo || '').trim();
  const ownerType: DidOwnerType = payload.ownerType || (assignedTo ? 'Subscriber' : 'Unassigned');
  const next: DidNumber = {
    id: makeId('did'),
    number: cleanNum,
    status: assignedTo ? 'Assigned' : 'Available',
    ownerType,
    assignedTo,
    monthlyFeeBdt: Math.max(0, Number(payload.monthlyFeeBdt) || 0),
    channels: Math.max(1, Number(payload.channels) || 2),
    popOrZone: (payload.popOrZone || 'Stock Pool').trim(),
    createdAt: nowIso(),
  };
  return saveIptspState({ ...state, didPool: [next, ...state.didPool] });
}

export function updateDidLocal(
  id: string,
  patch: Partial<Pick<DidNumber, 'status' | 'ownerType' | 'assignedTo' | 'monthlyFeeBdt' | 'popOrZone' | 'channels'>>
): IptspState {
  const state = loadIptspState();
  return saveIptspState({
    ...state,
    didPool: state.didPool.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  });
}

export function addSipAccountLocal(payload: {
  extension: string;
  username: string;
  displayName: string;
  domain: string;
  password?: string;
  concurrentChannels: number;
  assignedDid: string;
  engine: SipEngine;
  ownerLabel: string;
}): IptspState {
  const state = loadIptspState();
  const ts = nowIso();
  const next: SipExtension = {
    id: makeId('sip'),
    extension: payload.extension.trim(),
    username: payload.username.trim(),
    displayName: payload.displayName.trim() || payload.username.trim(),
    domain: payload.domain.trim() || 'sip.alobd.com',
    // Password is intentionally never persisted or returned raw.
    hasPassword: Boolean(payload.password && payload.password.trim().length > 0),
    passwordUpdatedAt: ts,
    concurrentChannels: Math.max(1, Number(payload.concurrentChannels) || 2),
    assignedDid: payload.assignedDid.trim(),
    engine: payload.engine === 'Asterisk' ? 'Asterisk' : 'FreeSWITCH',
    status: 'Active',
    ownerLabel: payload.ownerLabel.trim() || 'Internal',
    webrtcEnabled: true,
    registered: true,
    createdAt: ts,
  };
  return saveIptspState({ ...state, sipAccounts: [next, ...state.sipAccounts] });
}

export function updateSipAccountLocal(
  id: string,
  patch: Partial<Pick<SipExtension, 'status' | 'concurrentChannels' | 'assignedDid' | 'engine' | 'registered'>> & {
    password?: string;
  }
): IptspState {
  const state = loadIptspState();
  const { password, ...rest } = patch;
  return saveIptspState({
    ...state,
    sipAccounts: state.sipAccounts.map((s) =>
      s.id === id
        ? {
            ...s,
            ...rest,
            ...(password && password.trim() ? { hasPassword: true, passwordUpdatedAt: nowIso() } : {}),
          }
        : s
    ),
  });
}

export function updateRateCardRuleLocal(
  id: string,
  patch: Partial<Pick<RateCardRule, 'ratePerMinBdt' | 'pulseSec' | 'billingMode'>>
): IptspState {
  const state = loadIptspState();
  return saveIptspState({
    ...state,
    rateCard: state.rateCard.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  });
}

export function rechargeWalletLocal(payload: {
  walletId: string;
  amountBdt: number;
  method: RechargeMethod;
  trxId?: string;
}): IptspState {
  const state = loadIptspState();
  const amount = Math.max(1, Number(payload.amountBdt) || 0);
  const wallet = state.wallets.find((w) => w.id === payload.walletId) || state.wallets[0];
  if (!wallet) return state;
  const ts = nowIso();
  const log: RechargeLog = {
    id: makeId('rc'),
    walletId: wallet.id,
    walletName: wallet.accountName,
    amountBdt: Math.round(amount * 100) / 100,
    method: payload.method,
    trxId: (payload.trxId || `${payload.method.slice(0, 3).toUpperCase()}${Date.now().toString().slice(-6)}`).trim(),
    createdAt: ts,
  };
  return saveIptspState({
    ...state,
    wallets: state.wallets.map((w) =>
      w.id === wallet.id
        ? { ...w, balanceBdt: Math.round((w.balanceBdt + log.amountBdt) * 100) / 100, lastRechargeAt: ts }
        : w
    ),
    recharges: [log, ...state.recharges].slice(0, 60),
  });
}

export function logCdrAndChargeLocal(payload: {
  caller: string;
  callee: string;
  durationSec: number;
  walletId: string;
  status?: CdrStatus;
  recorded?: boolean;
}): { state: IptspState; cdr: CdrRecord } {
  const state = loadIptspState();
  const wallet = state.wallets.find((w) => w.id === payload.walletId) || state.wallets[0];
  const rate = classifyDestination(payload.callee, state.rateCard);
  const { billedSec, costBdt } = computeCallCharge(rate, Math.max(0, Math.round(payload.durationSec)));
  const effectiveCost =
    wallet && wallet.billingMode === 'Prepaid'
      ? Math.min(costBdt, Math.max(0, wallet.balanceBdt))
      : costBdt;
  const callId = `FS-${Math.floor(100000 + Math.random() * 899999)}`;
  const ts = nowIso();
  const recorded = payload.recorded !== undefined ? payload.recorded : state.pbx.recordingEnabled;

  const cdr: CdrRecord = {
    id: makeId('cdr'),
    callId,
    caller: payload.caller.trim() || '1001',
    callee: payload.callee.trim() || '01711000000',
    destinationLabel: rate.label,
    destKey: rate.destKey,
    direction: rate.destKey === 'app_onnet' ? 'On-Net' : 'Outbound',
    durationSec: Math.max(0, Math.round(payload.durationSec)),
    billedSec,
    ratePerMinBdt: rate.ratePerMinBdt,
    costBdt: Math.round(effectiveCost * 100) / 100,
    status: payload.status || 'Answered',
    recorded,
    walletId: wallet?.id || 'wal-main',
    walletName: wallet?.accountName || 'ALOBD Main IPTSP Pool',
    startedAt: ts,
  };

  const nextWallets = state.wallets.map((w) => {
    if (w.id !== cdr.walletId) return w;
    const rawNext = w.balanceBdt - cdr.costBdt;
    return {
      ...w,
      balanceBdt:
        w.billingMode === 'Prepaid'
          ? Math.max(0, Math.round(rawNext * 100) / 100)
          : Math.round(rawNext * 100) / 100,
    };
  });

  const nextRecordings =
    recorded && cdr.durationSec > 0
      ? [
          {
            id: makeId('rec'),
            callId: cdr.callId,
            caller: cdr.caller,
            callee: cdr.callee,
            durationSec: cdr.durationSec,
            sizeKb: Math.max(16, cdr.durationSec * 8),
            recordedAt: ts,
          },
          ...state.pbx.recordings,
        ].slice(0, 40)
      : state.pbx.recordings;

  const next = saveIptspState({
    ...state,
    wallets: nextWallets,
    cdrLogs: [cdr, ...state.cdrLogs].slice(0, 100),
    pbx: { ...state.pbx, recordings: nextRecordings },
  });
  return { state: next, cdr };
}

export function updatePbxLocal(patch: Partial<PbxConfig>): IptspState {
  const state = loadIptspState();
  return saveIptspState({ ...state, pbx: { ...state.pbx, ...patch } });
}

export function addIptspResellerLocal(payload: {
  companyName: string;
  brandedDomain: string;
  didQuota: number;
  markupPct: number;
  walletBalanceBdt: number;
  billingMode: BillingMode;
  contactPhone: string;
}): IptspState {
  const state = loadIptspState();
  const next: IptspReseller = {
    id: makeId('irs'),
    companyName: payload.companyName.trim(),
    brandedDomain: payload.brandedDomain.trim(),
    didQuota: Math.max(1, Number(payload.didQuota) || 10),
    didUsed: 0,
    markupPct: Math.max(0, Number(payload.markupPct) || 0),
    walletBalanceBdt: Math.max(0, Number(payload.walletBalanceBdt) || 0),
    activeExtensions: 0,
    billingMode: payload.billingMode === 'Postpaid' ? 'Postpaid' : 'Prepaid',
    status: 'Active',
    contactPhone: payload.contactPhone.trim(),
    createdAt: nowIso(),
  };
  return saveIptspState({ ...state, resellers: [next, ...state.resellers] });
}

export function updateIptspResellerLocal(
  id: string,
  patch: Partial<Pick<IptspReseller, 'status' | 'didQuota' | 'markupPct' | 'walletBalanceBdt'>>
): IptspState {
  const state = loadIptspState();
  return saveIptspState({
    ...state,
    resellers: state.resellers.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  });
}

export function resetIptspDemoData(): IptspState {
  return saveIptspState(createDefaultIptspState());
}

export function addSipTrunkLocal(payload: {
  trunkName: string;
  corporateClient: string;
  gatewayId: string;
  remoteIpOrDomain: string;
  authMode: 'IP Auth' | 'Digest Auth';
  username: string;
  secret?: string;
  allocatedChannels: number;
  codecs: string;
  didPrefix: string;
  dtmfMode: 'RFC2833' | 'SIP INFO' | 'Inband';
  monthlyFeeBdt: number;
}): IptspState {
  const state = loadIptspState();
  const gateways = state.voiceGateways || createDefaultIptspState().voiceGateways || [];
  const gw = gateways.find((g) => g.id === payload.gatewayId) || gateways[0];
  const trunk: WholesaleSipTrunk = {
    id: makeId('trk'),
    trunkName: payload.trunkName.trim().toUpperCase().replace(/\s+/g, '-'),
    corporateClient: payload.corporateClient.trim(),
    gatewayId: gw?.id || 'vgw-1',
    gatewayName: gw?.name || 'Mirpur SBC-01 (FreeSWITCH)',
    remoteIpOrDomain: payload.remoteIpOrDomain.trim(),
    authMode: payload.authMode,
    username: payload.username.trim(),
    // Secret intentionally never persisted raw in localStorage.
    hasSecret: payload.authMode === 'Digest Auth' && Boolean(payload.secret && payload.secret.trim()),
    allocatedChannels: Math.max(1, Number(payload.allocatedChannels) || 10),
    activeCalls: 0,
    codecs: payload.codecs.trim() || 'PCMA, G.729',
    didPrefix: payload.didPrefix.trim() || '09612-705',
    dtmfMode: payload.dtmfMode,
    status: 'Active',
    monthlyFeeBdt: Math.max(0, Number(payload.monthlyFeeBdt) || 0),
    createdAt: nowIso(),
  };
  return saveIptspState({
    ...state,
    voiceGateways: gateways,
    sipTrunks: [trunk, ...(state.sipTrunks || [])],
  });
}

export function updateSipTrunkLocal(
  id: string,
  patch: Partial<Pick<WholesaleSipTrunk, 'status' | 'gatewayId' | 'allocatedChannels' | 'dtmfMode' | 'codecs'>>
): IptspState {
  const state = loadIptspState();
  const gateways = state.voiceGateways || createDefaultIptspState().voiceGateways || [];
  return saveIptspState({
    ...state,
    voiceGateways: gateways,
    sipTrunks: (state.sipTrunks || []).map((t) => {
      if (t.id !== id) return t;
      const nextGw = patch.gatewayId ? gateways.find((g) => g.id === patch.gatewayId) : undefined;
      return {
        ...t,
        ...patch,
        ...(nextGw ? { gatewayId: nextGw.id, gatewayName: nextGw.name } : {}),
        ...(patch.status === 'Suspended' ? { activeCalls: 0 } : {}),
      };
    }),
  });
}

export function deleteSipTrunkLocal(id: string): IptspState {
  const state = loadIptspState();
  return saveIptspState({
    ...state,
    sipTrunks: (state.sipTrunks || []).filter((t) => t.id !== id),
  });
}

export function updateVoiceGatewayLocal(
  id: string,
  patch: Partial<
    Pick<
      VoiceGateway,
      | 'status'
      | 'failoverPriority'
      | 'jitterBufferMode'
      | 'jitterMinMs'
      | 'jitterMaxMs'
      | 'jitterAlertThresholdMs'
      | 'currentJitterMs'
      | 'packetLossThresholdPct'
    >
  >
): IptspState {
  const state = loadIptspState();
  const gateways = state.voiceGateways || createDefaultIptspState().voiceGateways || [];
  return saveIptspState({
    ...state,
    voiceGateways: gateways.map((gw) =>
      gw.id === id
        ? {
            ...gw,
            ...patch,
          }
        : gw
    ),
  });
}
