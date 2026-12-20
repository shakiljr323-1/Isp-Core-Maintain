import {
  IigBurstPolicy,
  IigContractTermMonths,
  IigProtectionOption,
  IigQuoteServiceType,
  PublicLocale,
} from '../types';

export type RouterVendorTemplate = 'mikrotik-v7' | 'cisco-iosxr' | 'juniper-junos';

export interface WholesaleMrcInput {
  serviceType: IigQuoteServiceType;
  capacityGbps: number;
  protectionMode: IigProtectionOption;
  contractTermMonths: IigContractTermMonths;
  burstPolicy: IigBurstPolicy;
}

export interface WholesaleMrcEstimate {
  monthlyUsd: number;
  monthlyBdt: number;
  otcUsd: number;
  otcWaived: boolean;
  effectivePerGbpsUsd: number;
  burstCeilingGbps: number;
  fxRateBdtPerUsd: number;
}

const FX_BDT_PER_USD = 120;

export function calculateWholesaleMrc(input: WholesaleMrcInput): WholesaleMrcEstimate {
  const gbps = Math.max(1, Math.min(400, Number(input.capacityGbps) || 10));

  // Base rate curve per Gbps based on service & volume tier
  const basePerGbpsMap: Record<IigQuoteServiceType, number> = {
    'IP Transit': 48,
    IPLC: 145,
    Peering: 22,
    'Anti-DDoS': 64,
  };
  const baseRate = basePerGbpsMap[input.serviceType] ?? 48;

  // Volume curve: 1G -> 1.0x, 10G -> 0.84x, 40G -> 0.72x, 100G -> 0.60x
  let volumeMultiplier = 1.0;
  if (gbps >= 100) volumeMultiplier = 0.6;
  else if (gbps >= 40) volumeMultiplier = 0.72;
  else if (gbps >= 10) volumeMultiplier = 0.84;
  else if (gbps >= 5) volumeMultiplier = 0.92;

  const protectionMultiplier =
    input.protectionMode === 'Diversity Trio'
      ? 1.24
      : input.protectionMode === 'Protected 1+1'
        ? 1.12
        : 1.0;

  const termMultiplier =
    input.contractTermMonths === 36
      ? 0.86
      : input.contractTermMonths === 24
        ? 0.93
        : 1.0;

  const burstMultiplier = input.burstPolicy === '+50% 95th Burst' ? 1.09 : 1.0;

  const rawMonthlyUsd =
    gbps * baseRate * volumeMultiplier * protectionMultiplier * termMultiplier * burstMultiplier;
  const monthlyUsd = Math.max(120, Math.round(rawMonthlyUsd / 5) * 5);
  const monthlyBdt = Math.round(monthlyUsd * FX_BDT_PER_USD);
  const otcWaived = input.contractTermMonths >= 24;
  const otcUsd = otcWaived ? 0 : gbps >= 10 ? 350 : 150;
  const effectivePerGbpsUsd = Number((monthlyUsd / gbps).toFixed(2));
  const burstCeilingGbps =
    input.burstPolicy === '+50% 95th Burst' ? Math.round(gbps * 1.5 * 10) / 10 : gbps;

  return {
    monthlyUsd,
    monthlyBdt,
    otcUsd,
    otcWaived,
    effectivePerGbpsUsd,
    burstCeilingGbps,
    fxRateBdtPerUsd: FX_BDT_PER_USD,
  };
}

export interface LoaDocumentParams {
  referenceId: string;
  companyName: string;
  contactName: string;
  asnNumber: string;
  serviceType: string;
  capacityGbps: number;
  preferredPop: string;
  facility?: string;
  portSpeed?: string;
  issuedDate?: string;
  validUntilDate?: string;
  carrierEntity?: string;
  carrierAsn?: string;
  btrcLicenseNo?: string;
}

export function generateLoaDocumentText(params: LoaDocumentParams): string {
  const issued = params.issuedDate || new Date().toISOString().slice(0, 10);
  const validUntil =
    params.validUntilDate ||
    new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const asn = (params.asnNumber || 'AS139XXX').toUpperCase();
  const carrierEntity = params.carrierEntity || 'ALOBD Ltd (IIG Division)';
  const carrierAsn = params.carrierAsn || 'AS138901';
  const btrcLicenseNo = params.btrcLicenseNo || 'BTRC/IIG/2026-0142';
  const portSpeed =
    params.portSpeed || (params.capacityGbps >= 40 ? '100G QSFP28 LR4' : '10G SFP+ LR/SMF');
  const facility =
    params.facility ||
    (params.preferredPop.toLowerCase().includes('singapore')
      ? 'Equinix SG1 / Global Switch Tai Seng'
      : params.preferredPop.toLowerCase().includes('karwan') ||
          params.preferredPop.toLowerCase().includes('dhaka')
        ? 'Dhaka Tier-3 Core MMR (Khawaja Tower / Karwan Bazar)'
        : `${params.preferredPop} Carrier Meet-Me-Room (MMR)`);

  return [
    '========================================================================',
    '           LETTER OF AUTHORIZATION (LOA) — CROSS-CONNECT HANDOFF',
    '========================================================================',
    `Document Reference : ${params.referenceId}-LOA`,
    `Issue Date         : ${issued} UTC`,
    `Valid Through      : ${validUntil} UTC (90 Calendar Days)`,
    `Grantor Carrier    : ${carrierEntity} (${carrierAsn})`,
    `Regulatory License : ${btrcLicenseNo} · BTRC IIG & ITC Carrier`,
    '',
    '1. AUTHORIZED CUSTOMER / PEER ENTITY',
    `   Organization    : ${params.companyName}`,
    `   Technical Lead  : ${params.contactName}`,
    `   Autonomous Sys  : ${asn} (RPKI ROA Verified)`,
    `   Service Class   : ${params.serviceType} (${params.capacityGbps} Gbps Committed)`,
    '',
    '2. DEMARCATION & CROSS-CONNECT SPECIFICATION',
    `   PoP Location    : ${params.preferredPop}`,
    `   Data Center MMR : ${facility}`,
    `   Carrier Cage    : Rack B-14 / Patch Panel ODF-04 (Port 17-18)`,
    `   Optical Media   : Single-Mode Fiber (SMF OS2) — LC/UPC Duplex`,
    `   Interface Spec  : ${portSpeed}`,
    '',
    '3. AUTHORIZATION GRANT',
    `   ${carrierEntity} hereby authorizes ${params.companyName} and the`,
    `   designated Meet-Me-Room (MMR) facility operations team at ${facility}`,
    '   to install a single-mode fiber cross-connect from the customer demarcation',
    '   port to the Grantor optical demarcation panel specified above.',
    '',
    '4. CARRIER NOC & ESCALATION',
    '   24/7 IIG NOC    : noc@alobd.com | +880 9611-677888',
    '   Peering Desk    : peering@alobd.com (AS-SET: AS-ALOBD-IIG)',
    '========================================================================',
  ].join('\n');
}

export interface RouterBgpConfigParams {
  customerName: string;
  customerAsn: string;
  capacityGbps: number;
  preferredPop: string;
  peerIpv4Local?: string;
  peerIpv4Remote?: string;
  peerIpv6Local?: string;
  peerIpv6Remote?: string;
  upstreamAsn?: string;
  rpkiValidatorIp?: string;
}

export function generateRouterBgpConfig(
  vendor: RouterVendorTemplate,
  params: RouterBgpConfigParams
): string {
  const asn = (params.customerAsn || '139201').replace(/^AS/i, '').trim() || '139201';
  const upstreamAsn = (params.upstreamAsn || '138901').replace(/^AS/i, '').trim() || '138901';
  const localV4 = params.peerIpv4Local || '103.133.204.2';
  const remoteV4 = params.peerIpv4Remote || '103.133.204.1';
  const localV6 = params.peerIpv6Local || '2404:6800:10::2';
  const remoteV6 = params.peerIpv6Remote || '2404:6800:10::1';
  const rpkiIp = params.rpkiValidatorIp || '103.133.200.50';
  const maxPrefixes4 = Math.max(1000, params.capacityGbps * 25000);
  const safePeerSlug = params.customerName.replace(/[^A-Za-z0-9]/g, '').slice(0, 14) || 'IIGPEER';

  if (vendor === 'mikrotik-v7') {
    return [
      `# ====================================================================`,
      `# MikroTik RouterOS v7 eBGP + RPKI + BFD Template (${params.preferredPop})`,
      `# Customer: ${params.customerName} (AS${asn}) -> Upstream AS${upstreamAsn} (${params.capacityGbps}G)`,
      `# ====================================================================`,
      `/routing rpki add group=RPKI-IIG address=${rpkiIp} port=8282 refresh-interval=600`,
      ``,
      `/routing filter rule`,
      `add chain=IIG-OUT rule="if (dst in 0.0.0.0/0 && dst-len <= 24) { accept; }"`,
      `add chain=IIG-IN rule="rpki-verify RPKI-IIG; if (rpki invalid) { reject; }"`,
      `add chain=IIG-IN rule="if (bgp-communities includes 65535:666) { set blackhole yes; accept; }"`,
      `add chain=IIG-IN rule="accept"`,
      ``,
      `/routing bgp template`,
      `add name=TPL-IIG-TRANSIT as=${asn} router-id=${localV4} use-bfd=yes multihop=no`,
      ``,
      `/routing bgp connection`,
      `add name="EBGP-${safePeerSlug}-V4" template=TPL-IIG-TRANSIT \\`,
      `    local.address=${localV4} .role=ebgp \\`,
      `    remote.address=${remoteV4}/30 .as=${upstreamAsn} \\`,
      `    input.filter=IIG-IN output.filter=IIG-OUT \\`,
      `    output.redistribute=static address-families=ip`,
      `add name="EBGP-${safePeerSlug}-V6" template=TPL-IIG-TRANSIT \\`,
      `    local.address=${localV6} .role=ebgp \\`,
      `    remote.address=${remoteV6}/126 .as=${upstreamAsn} \\`,
      `    input.filter=IIG-IN output.filter=IIG-OUT address-families=ipv6`,
      ``,
      `# Carrier Communities Reference: ${upstreamAsn}:100 (Pref SG1) | ${upstreamAsn}:200 (Pref ITC) | 65535:666 (RTBH)`,
    ].join('\n');
  }

  if (vendor === 'cisco-iosxr') {
    return [
      `! ====================================================================`,
      `! Cisco IOS-XR eBGP + RPKI + Prefix Limit Template (${params.preferredPop})`,
      `! Customer: ${params.customerName} (AS${asn}) -> Upstream AS${upstreamAsn} (${params.capacityGbps}G)`,
      `! ====================================================================`,
      `router bgp ${asn}`,
      ` bgp router-id ${localV4}`,
      ` rpki server ${rpkiIp}`,
      `  transport tcp port 8282`,
      `  refresh-time 600`,
      ` !`,
      ` address-family ipv4 unicast`,
      `  bgp bestpath origin-as use validity`,
      ` !`,
      ` neighbor ${remoteV4}`,
      `  remote-as ${upstreamAsn}`,
      `  description IIG-UPSTREAM-${params.preferredPop.replace(/\s+/g, '-')}-${params.capacityGbps}G`,
      `  bfd fast-detect`,
      `  bfd multiplier 3`,
      `  bfd minimum-interval 50`,
      `  address-family ipv4 unicast`,
      `   route-policy IIG-IN-V4 in`,
      `   route-policy IIG-OUT-V4 out`,
      `   maximum-prefix ${maxPrefixes4} 85 warning-only`,
      `   soft-reconfiguration inbound always`,
      `  !`,
      ` !`,
      ` neighbor ${remoteV6}`,
      `  remote-as ${upstreamAsn}`,
      `  address-family ipv6 unicast`,
      `   route-policy IIG-IN-V6 in`,
      `   route-policy IIG-OUT-V6 out`,
      `  !`,
      ` !`,
      `route-policy IIG-IN-V4`,
      `  if validation-state is invalid then drop endif`,
      `  if community matches-any (65535:666) then set next-hop 192.0.2.1 endif`,
      `  pass`,
      `end-policy`,
    ].join('\n');
  }

  return [
    `# ====================================================================`,
    `# Juniper JunOS eBGP + RPKI + BFD Template (${params.preferredPop})`,
    `# Customer: ${params.customerName} (AS${asn}) -> Upstream AS${upstreamAsn} (${params.capacityGbps}G)`,
    `# ====================================================================`,
    `set routing-options autonomous-system ${asn}`,
    `set routing-options validation group RPKI-IIG session ${rpkiIp} port 8282`,
    `set routing-options validation group RPKI-IIG session ${rpkiIp} refresh-time 600`,
    ``,
    `set protocols bgp group IIG-TRANSIT-V4 type external`,
    `set protocols bgp group IIG-TRANSIT-V4 peer-as ${upstreamAsn}`,
    `set protocols bgp group IIG-TRANSIT-V4 bfd-liveness-detection minimum-interval 50`,
    `set protocols bgp group IIG-TRANSIT-V4 bfd-liveness-detection multiplier 3`,
    `set protocols bgp group IIG-TRANSIT-V4 neighbor ${remoteV4} description "IIG-${params.preferredPop}-${params.capacityGbps}G"`,
    `set protocols bgp group IIG-TRANSIT-V4 neighbor ${remoteV4} import RPKI-VALIDATE-IN`,
    `set protocols bgp group IIG-TRANSIT-V4 neighbor ${remoteV4} export ANNOUNCE-CUSTOMER-PREFIXES`,
    `set protocols bgp group IIG-TRANSIT-V4 neighbor ${remoteV4} family inet unicast prefix-limit maximum ${maxPrefixes4}`,
    ``,
    `set protocols bgp group IIG-TRANSIT-V6 type external`,
    `set protocols bgp group IIG-TRANSIT-V6 peer-as ${upstreamAsn}`,
    `set protocols bgp group IIG-TRANSIT-V6 neighbor ${remoteV6} family inet6 unicast`,
    ``,
    `# RTBH Blackhole Community 65535:666 & FlowSpec ${upstreamAsn}:999 ready`,
  ].join('\n');
}

export interface DistrictNttnCoverageEntry {
  district: string;
  division:
    | 'Dhaka'
    | 'Chattogram'
    | 'Rajshahi'
    | 'Khulna'
    | 'Sylhet'
    | 'Rangpur'
    | 'Barishal'
    | 'Mymensingh';
  nttnPop: string;
  distanceKm: number;
  readiness: 'Live DWDM + Dark Fiber' | 'Live GPON + Metro Ring' | 'Dual-Path Metro Fiber';
  leadTimeDays: number;
  corridor: string;
  zones: string;
}

export const BANGLADESH_64_DISTRICTS: DistrictNttnCoverageEntry[] = [
  // Dhaka Division (13)
  { district: 'Dhaka', division: 'Dhaka', nttnPop: 'Karwan Bazar & Gulshan Core MMR', distanceKm: 0.4, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 2, corridor: 'Dhaka Metro Ring + SMW-5 Backhaul', zones: 'Motijheel, Gulshan, Uttara, Mirpur, Dhanmondi, DEPZ Savar' },
  { district: 'Gazipur', division: 'Dhaka', nttnPop: 'Gazipur Hi-Tech City NTTN Node', distanceKm: 1.8, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Dhaka-Mymensingh Fiber Trunk', zones: 'Kaliakoir Hi-Tech Park, Tongi, Joydebpur, Sreepur' },
  { district: 'Narayanganj', division: 'Dhaka', nttnPop: 'Adamjee EPZ & Chasara Hub', distanceKm: 1.2, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 2, corridor: 'Dhaka-Chattogram Optical Corridor', zones: 'Chasara, Adamjee EPZ, Fatullah, Sonargaon' },
  { district: 'Narsingdi', division: 'Dhaka', nttnPop: 'Narsingdi Sadar OLT-POP', distanceKm: 2.5, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Dhaka-Sylhet Backbone', zones: 'Sadar, Madhabdi, Palash, Bhairab Bridge' },
  { district: 'Manikganj', division: 'Dhaka', nttnPop: 'Manikganj Aricha Fiber Hub', distanceKm: 3.1, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Paturia-Dhaka Ring', zones: 'Sadar, Singair, Saturia, Paturia' },
  { district: 'Munshiganj', division: 'Dhaka', nttnPop: 'Mawa Padma Optical Bridge Node', distanceKm: 2.4, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 4, corridor: 'Padma Bridge OPGW Trunk', zones: 'Sadar, Muktarpur, Sreenagar, Mawa' },
  { district: 'Tangail', division: 'Dhaka', nttnPop: 'Tangail Elenga Transit Hub', distanceKm: 2.2, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'North Bengal Jamuna DWDM', zones: 'Sadar, Mirzapur, Elenga, Madhupur' },
  { district: 'Kishoreganj', division: 'Dhaka', nttnPop: 'Kishoreganj & Bhairab Junction', distanceKm: 3.4, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Bhairab-Mymensingh Ring', zones: 'Sadar, Bhairab, Kuliarchar, Bajitpur' },
  { district: 'Faridpur', division: 'Dhaka', nttnPop: 'Faridpur Goalanda Core PoP', distanceKm: 2.1, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Padma-Khulna Southern Spine', zones: 'Sadar, Bhanga Junction, Boalmari, Madhukhali' },
  { district: 'Gopalganj', division: 'Dhaka', nttnPop: 'Gopalganj Hi-Tech Park PoP', distanceKm: 2.6, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Bhanga-Khulna Expressway', zones: 'Sadar, Tungipara, Kotalipara, Muksudpur' },
  { district: 'Madaripur', division: 'Dhaka', nttnPop: 'Madaripur Shibchar Padma Node', distanceKm: 2.3, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Padma-Barishal OPGW Trunk', zones: 'Sadar, Shibchar, Kalkini, Tekerhat' },
  { district: 'Rajbari', division: 'Dhaka', nttnPop: 'Rajbari Goalanda Optical PoP', distanceKm: 3.0, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Daulatdia-Kushtia Ring', zones: 'Sadar, Pangsha, Goalanda, Baliakandi' },
  { district: 'Shariatpur', division: 'Dhaka', nttnPop: 'Shariatpur Zajira Bridge Node', distanceKm: 2.8, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Padma South Ring', zones: 'Sadar, Naria, Zajira, Bhedarganj' },

  // Chattogram Division (11)
  { district: 'Chattogram', division: 'Chattogram', nttnPop: 'Agrabad & CEPZ Subsea Core MMR', distanceKm: 0.6, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 2, corridor: 'SMW-4 / SMW-5 / Benapole-Ctg Ring', zones: 'Agrabad, GEC, CEPZ, KEPZ, Halishahar, Mirsharai EZ' },
  { district: "Cox's Bazar", division: 'Chattogram', nttnPop: "Cox's Bazar SMW-4 Landing Gateway", distanceKm: 0.9, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'SEA-ME-WE-4 & SEA-ME-WE-6 CLS', zones: 'Jhilongja CLS, Kolatoli, Teknaf, Maheshkhali' },
  { district: 'Cumilla', division: 'Chattogram', nttnPop: 'Cumilla EPZ & Akhaura-Dhk PoP', distanceKm: 1.5, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Dhaka-Chattogram-Agartala ITC', zones: 'Kandirpar, Cumilla EPZ, Paduar Bazar, Chauddagram' },
  { district: 'Brahmanbaria', division: 'Chattogram', nttnPop: 'Akhaura Cross-Border ITC Gateway', distanceKm: 1.1, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Akhaura-Agartala ITC Border', zones: 'Sadar, Akhaura Land Port, Ashuganj, Nabinagar' },
  { district: 'Feni', division: 'Chattogram', nttnPop: 'Feni Mohipal Highway DWDM', distanceKm: 1.9, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Dhaka-Chattogram Express', zones: 'Sadar, Mohipal, Chhagalnaiya, Sonagazi' },
  { district: 'Noakhali', division: 'Chattogram', nttnPop: 'Maijdee & Chowmuhani NTTN Hub', distanceKm: 2.3, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Feni-Lakshmipur Southern Loop', zones: 'Maijdee, Chowmuhani, Begumganj, Chatkhil' },
  { district: 'Chandpur', division: 'Chattogram', nttnPop: 'Chandpur Sadar Meghna Hub', distanceKm: 2.7, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Cumilla-Chandpur River Trunk', zones: 'Sadar, Hajiganj, Matlab, Faridganj' },
  { district: 'Lakshmipur', division: 'Chattogram', nttnPop: 'Lakshmipur Sadar Ring Node', distanceKm: 3.1, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Noakhali-Bhola Ferry Loop', zones: 'Sadar, Raipur, Ramganj, Ramgati' },
  { district: 'Rangamati', division: 'Chattogram', nttnPop: 'Rangamati Hill Fiber Terminal', distanceKm: 4.2, readiness: 'Live GPON + Metro Ring', leadTimeDays: 7, corridor: 'Chattogram-CHT Microwave + Fiber', zones: 'Sadar, Kaptai, Baghaichhari, Kawkhali' },
  { district: 'Bandarban', division: 'Chattogram', nttnPop: 'Bandarban Sadar Hill PoP', distanceKm: 4.4, readiness: 'Live GPON + Metro Ring', leadTimeDays: 7, corridor: 'Dohazari-Bandarban Spur', zones: 'Sadar, Lama, Alikadam, Naikhyongchhari' },
  { district: 'Khagrachhari', division: 'Chattogram', nttnPop: 'Khagrachhari Dighinala Node', distanceKm: 4.0, readiness: 'Live GPON + Metro Ring', leadTimeDays: 7, corridor: 'Feni-Ramgarh Optical Spur', zones: 'Sadar, Ramgarh Land Port, Matiranga, Panchhari' },

  // Rajshahi Division (8)
  { district: 'Rajshahi', division: 'Rajshahi', nttnPop: 'Bangabandhu Silicon City NTTN PoP', distanceKm: 1.0, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Jamuna-Rajshahi-Chapai ITC', zones: 'Shaheb Bazar, Silicon City Hi-Tech Park, Kazla, Katakhali' },
  { district: 'Bogura', division: 'Rajshahi', nttnPop: 'Bogura Satmatha North Core Hub', distanceKm: 1.4, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'North Bengal Main Spine', zones: 'Satmatha, Sherpur, Dupchanchia, Kahaloo' },
  { district: 'Sirajganj', division: 'Rajshahi', nttnPop: 'Sirajganj Jamuna Bridge Gateway', distanceKm: 1.6, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Jamuna Bridge Dual-OPGW', zones: 'Sadar, Hatikumrul, Ullapara, Shahjadpur' },
  { district: 'Pabna', division: 'Rajshahi', nttnPop: 'Ishwardi EPZ & Rooppur Optical PoP', distanceKm: 1.9, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Pabna-Kushtia Hardinge Bridge', zones: 'Sadar, Ishwardi EPZ, Paksey, Santhia' },
  { district: 'Natore', division: 'Rajshahi', nttnPop: 'Natore Bonpara Junction PoP', distanceKm: 2.2, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Hatikumrul-Rajshahi Trunk', zones: 'Sadar, Bonpara, Singra, Lalpur' },
  { district: 'Naogaon', division: 'Rajshahi', nttnPop: 'Naogaon Sadar Transit Hub', distanceKm: 2.8, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Bogura-Rajshahi Western Loop', zones: 'Sadar, Atrai, Mohadevpur, Patnitala' },
  { district: 'Chapainawabganj', division: 'Rajshahi', nttnPop: 'Sonamasjid Land Port PoP', distanceKm: 3.1, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Rajshahi-Maldah Spur', zones: 'Sadar, Shibganj, Rohanpur, Nachole' },
  { district: 'Joypurhat', division: 'Rajshahi', nttnPop: 'Joypurhat Hili Corridor Node', distanceKm: 2.9, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Bogura-Dinajpur Rail Fiber', zones: 'Sadar, Panchbibi, Akkelpur, Kalai' },

  // Khulna Division (10)
  { district: 'Khulna', division: 'Khulna', nttnPop: 'Shib Bari & Mongla Port Core PoP', distanceKm: 1.1, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Khulna-Benapole-Dhaka Ring', zones: 'Shib Bari, Sonadanga, Khalishpur, Mongla EPZ' },
  { district: 'Jashore', division: 'Khulna', nttnPop: 'Sheikh Hasina Software Park & Benapole ITC', distanceKm: 0.9, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 2, corridor: 'Benapole-Petrapole ITC + STP', zones: 'Bejpara, Software Tech Park, Benapole ITC, Noapara' },
  { district: 'Kushtia', division: 'Khulna', nttnPop: 'Kushtia Majampur Optical Hub', distanceKm: 2.0, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Lalon Shah Bridge DWDM', zones: 'Majampur, Bheramara, Kumarkhali, Daulatpur' },
  { district: 'Satkhira', division: 'Khulna', nttnPop: 'Satkhira Bhomra Port Node', distanceKm: 2.5, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Khulna-Bhomra Border Ring', zones: 'Sadar, Bhomra Port, Kaliganj, Tala' },
  { district: 'Bagerhat', division: 'Khulna', nttnPop: 'Mongla EPZ & Bagerhat PoP', distanceKm: 2.3, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Khulna-Mongla Port Fiber', zones: 'Sadar, Mongla EPZ, Fakirhat, Rampal' },
  { district: 'Jhenaidah', division: 'Khulna', nttnPop: 'Jhenaidah Arappur Junction PoP', distanceKm: 2.1, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Kushtia-Jashore Express', zones: 'Sadar, Kaliganj, Shailkupa, Kotchandpur' },
  { district: 'Chuadanga', division: 'Khulna', nttnPop: 'Darshana & Chuadanga Node', distanceKm: 2.7, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Rail Optical West Corridor', zones: 'Sadar, Darshana Port, Alamdanga, Jibannagar' },
  { district: 'Magura', division: 'Khulna', nttnPop: 'Magura Sadar Modhumoti Node', distanceKm: 2.6, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Faridpur-Jashore Ring', zones: 'Sadar, Mohammadpur, Shalikha, Sreepur' },
  { district: 'Meherpur', division: 'Khulna', nttnPop: 'Meherpur Mujibnagar Terminal', distanceKm: 3.3, readiness: 'Live GPON + Metro Ring', leadTimeDays: 6, corridor: 'Chuadanga-Kushtia Western Spur', zones: 'Sadar, Gangni, Mujibnagar' },
  { district: 'Narail', division: 'Khulna', nttnPop: 'Narail Kalna Bridge Optical PoP', distanceKm: 2.4, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Padma-Jashore Kalna Link', zones: 'Sadar, Lohagara, Kalia' },

  // Sylhet Division (4)
  { district: 'Sylhet', division: 'Sylhet', nttnPop: 'Sylhet Hi-Tech Park & Tamabil ITC', distanceKm: 1.0, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Dhaka-Sylhet-Tamabil ITC', zones: 'Zindabazar, Companiganj Hi-Tech Park, Shahjalal Upashahar, Tamabil' },
  { district: 'Moulvibazar', division: 'Sylhet', nttnPop: 'Sreemangal & Moulvibazar Hub', distanceKm: 2.0, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Sylhet-Shaistaganj Ring', zones: 'Sadar, Sreemangal, Kulaura, Barlekha' },
  { district: 'Habiganj', division: 'Sylhet', nttnPop: 'Habiganj & Shahjibazar Gas-Corridor PoP', distanceKm: 2.2, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Bhairab-Sylhet Highway Trunk', zones: 'Sadar, Shaistaganj, Madhabpur Industrial, Nabiganj' },
  { district: 'Sunamganj', division: 'Sylhet', nttnPop: 'Sunamganj Chhatak Optical Node', distanceKm: 3.2, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Sylhet-Sunamganj Haor Trunk', zones: 'Sadar, Chhatak, Jagannathpur, Tahirpur' },

  // Rangpur Division (8)
  { district: 'Rangpur', division: 'Rangpur', nttnPop: 'Rangpur Jahaj Company Core Hub', distanceKm: 1.3, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Bogura-Rangpur-Banglabandha ITC', zones: 'Jahaj Company, Uttara EPZ corridor, Pirganj, Mithapukur' },
  { district: 'Dinajpur', division: 'Rangpur', nttnPop: 'Dinajpur Hili & Sadar NTTN PoP', distanceKm: 1.8, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Hili-Saidpur Fiber Ring', zones: 'Sadar, Parbatipur, Birampur, Hili Land Port' },
  { district: 'Nilphamari', division: 'Rangpur', nttnPop: 'Uttara EPZ & Saidpur Airport PoP', distanceKm: 1.5, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Rangpur-Saidpur-Panchagarh Link', zones: 'Uttara EPZ, Saidpur, Sadar, Jaldhaka' },
  { district: 'Panchagarh', division: 'Rangpur', nttnPop: 'Banglabandha ITC Border Node', distanceKm: 2.0, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Banglabandha-Siliguri ITC', zones: 'Sadar, Tetulia, Banglabandha Port, Debiganj' },
  { district: 'Thakurgaon', division: 'Rangpur', nttnPop: 'Thakurgaon Sadar Trunk PoP', distanceKm: 2.6, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Dinajpur-Panchagarh Spine', zones: 'Sadar, Pirganj, Ranisankail, Baliadangi' },
  { district: 'Gaibandha', division: 'Rangpur', nttnPop: 'Gaibandha Gobindaganj Hub', distanceKm: 2.5, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Bogura-Rangpur Main Route', zones: 'Sadar, Gobindaganj, Palashbari, Sundarganj' },
  { district: 'Kurigram', division: 'Rangpur', nttnPop: 'Kurigram Teesta Bridge Node', distanceKm: 3.4, readiness: 'Live GPON + Metro Ring', leadTimeDays: 6, corridor: 'Rangpur-Kurigram Eastern Spur', zones: 'Sadar, Ulipur, Nageshwari, Chilmari' },
  { district: 'Lalmonirhat', division: 'Rangpur', nttnPop: 'Burimari Port & Lalmonirhat PoP', distanceKm: 3.0, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Teesta-Burimari Transit Spur', zones: 'Sadar, Patgram, Burimari Land Port, Hatibandha' },

  // Barishal Division (6)
  { district: 'Barishal', division: 'Barishal', nttnPop: 'Barishal Nathullabad & Kuakata Ring', distanceKm: 1.4, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Padma-Barishal-Kuakata SMW-5', zones: 'Nathullabad, Sadar Road, BSCIC, Babuganj' },
  { district: 'Patuakhali', division: 'Barishal', nttnPop: 'Kuakata SMW-5 CLS & Payra Port', distanceKm: 0.8, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'SEA-ME-WE-5 International Landing', zones: 'Kuakata CLS, Kalapara, Payra Port, Sadar' },
  { district: 'Bhola', division: 'Barishal', nttnPop: 'Bhola Sadar Submarine/River Spur', distanceKm: 3.6, readiness: 'Live GPON + Metro Ring', leadTimeDays: 6, corridor: 'Barishal-Bhola-Lakshmipur Link', zones: 'Sadar, Char Fasson, Lalmohan, Borhanuddin' },
  { district: 'Pirojpur', division: 'Barishal', nttnPop: 'Pirojpur Bekutia Bridge Hub', distanceKm: 2.7, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Barishal-Bagerhat Coastal Link', zones: 'Sadar, Mathbaria, Bhandaria, Nesarabad' },
  { district: 'Jhalokati', division: 'Barishal', nttnPop: 'Jhalokati Gabkhan PoP', distanceKm: 2.2, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Barishal-Pirojpur Trunk', zones: 'Sadar, Nalchity, Rajapur, Kathalia' },
  { district: 'Barguna', division: 'Barishal', nttnPop: 'Barguna Amtali Kuakata Spur', distanceKm: 2.9, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Patuakhali-Kuakata Coastal Ring', zones: 'Sadar, Amtali, Patharghata, Betagi' },

  // Mymensingh Division (4)
  { district: 'Mymensingh', division: 'Mymensingh', nttnPop: 'Mymensingh Charpara & Valuka Core', distanceKm: 1.3, readiness: 'Live DWDM + Dark Fiber', leadTimeDays: 3, corridor: 'Dhaka-Valuka-Mymensingh DWDM', zones: 'Charpara, Valuka Industrial, Trishal, Muktagacha' },
  { district: 'Jamalpur', division: 'Mymensingh', nttnPop: 'Jamalpur Economic Zone PoP', distanceKm: 2.3, readiness: 'Dual-Path Metro Fiber', leadTimeDays: 4, corridor: 'Mymensingh-Jamalpur-Tangail Loop', zones: 'Sadar, Sarishabari, Dewanganj, Islampur' },
  { district: 'Netrokona', division: 'Mymensingh', nttnPop: 'Netrokona Sadar Optical PoP', distanceKm: 2.9, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Mymensingh-Sunamganj Spur', zones: 'Sadar, Durgapur, Kendua, Mohanganj' },
  { district: 'Sherpur', division: 'Mymensingh', nttnPop: 'Sherpur Nakugaon Border PoP', distanceKm: 3.1, readiness: 'Live GPON + Metro Ring', leadTimeDays: 5, corridor: 'Jamalpur-Sherpur Northern Spur', zones: 'Sadar, Nalitabari, Sreebardi, Nakla' },
];

export const PUBLIC_LOCALE_STORAGE_KEY = 'fibercore_public_locale_v1';
const PORTAL_LANG_STORAGE_KEY = 'fibercore_portal_lang';

export function getStoredPublicLocale(): PublicLocale {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(PUBLIC_LOCALE_STORAGE_KEY);
    if (val === 'bn' || val === 'en') return val;
    const portalVal = window.localStorage.getItem(PORTAL_LANG_STORAGE_KEY);
    return portalVal === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function setStoredPublicLocale(locale: PublicLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUBLIC_LOCALE_STORAGE_KEY, locale);
    window.localStorage.setItem(PORTAL_LANG_STORAGE_KEY, locale);
  } catch {
    // ignore storage failures
  }
  try {
    document.documentElement.lang = locale;
    window.dispatchEvent(new CustomEvent('alobd-locale-change', { detail: locale }));
  } catch {
    // ignore DOM event failures
  }
}

export interface PublicI18nCopy {
  navClientPortal: string;
  navStatus: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  subdomainPreviewTitle: string;
  subdomainPreviewBadge: string;
  iigPortalBtnLabel: string;
  iigShareRoutesLabel: string;
  iigCoverageEyebrow: string;
  iigCoverageTitle: string;
  iigCoverageSubtitle: string;
  iigMaintEyebrow: string;
  iigMaintTitle: string;
  iigMaintSubtitle: string;
  iigCalcTitle: string;
  iigLoaPreviewBtn: string;
}

export const PUBLIC_I18N: Record<PublicLocale, PublicI18nCopy> = {
  en: {
    navClientPortal: 'Client Portal',
    navStatus: 'Status',
    heroEyebrow: 'ALOBD Ltd · Carrier-Grade ISP OSS/BSS & Internal ERP Platform',
    heroHeadline: 'Run Every POP, OLT, FTTx Fiber Core & Internal ERP Under Your Own Domain.',
    heroSubtitle:
      'Unify Multi-MikroTik and Juniper core automation, keyless Esri/OSM FTTx GIS fiber mapping, multi-vendor OLT optical telemetry, Zero-TrxID bKash billing, and Staff HR/CBAS Sequential Approvals inside one white-label platform.',
    heroPrimaryCta: 'Get /head & /system Demo Password via Email',
    heroSecondaryCta: 'Open Internal Staff ERP (/staff-erp)',
    subdomainPreviewTitle: 'White-Label Tenant Subdomain Preview',
    subdomainPreviewBadge: 'SSL Included · Zero Shared Branding',
    iigPortalBtnLabel: 'Open Multinational IIG Portal',
    iigShareRoutesLabel: 'Shareable Carrier Routes',
    iigCoverageEyebrow: '64-District NTTN & IIG Last-Mile Availability',
    iigCoverageTitle: 'National District, Thana & Hi-Tech Park Fiber Coverage Finder',
    iigCoverageSubtitle:
      'Search any of Bangladesh’s 64 districts, EPZs, or land-port ITC junctions to check nearest DWDM PoP proximity, optical readiness, and installation lead time.',
    iigMaintEyebrow: 'Subsea & ITC Operations Transparency',
    iigMaintTitle: 'Planned Maintenance Calendar & Incident RFO Archive',
    iigMaintSubtitle:
      'Scheduled SMW-4/SMW-5/ITC engineering windows and verified Root Cause & Reason for Outage (RFO) reports published by our 24/7 IIG NOC.',
    iigCalcTitle: 'Interactive Wholesale MRC & OTC Estimator',
    iigLoaPreviewBtn: 'Preview LOA & BGP Config',
  },
  bn: {
    navClientPortal: 'ক্লায়েন্ট পোর্টাল',
    navStatus: 'নেটওয়ার্ক স্ট্যাটাস',
    heroEyebrow: 'ALOBD Ltd · ক্যারিয়ার-গ্রেড আইএসপি OSS/BSS ও ইন্টারনাল ERP প্ল্যাটফর্ম',
    heroHeadline: 'আপনার নিজস্ব ডোমেইনে প্রতিটি POP, OLT, FTTx ফাইবার কোর এবং স্টাফ ERP পরিচালনা করুন।',
    heroSubtitle:
      'মাল্টি-মাইক্রোটিক ও জুনিপার কোর অটোমেশন, কী-লেস FTTx জিআইএস ফাইবার ম্যাপ, মাল্টি-ভেন্ডর OLT অপটিক্যাল টেলিমেট্রি, জিরো-TrxID বিকাশ/নগদ বিলিং এবং স্টাফ HR ও CBAS অনুমোদন সব এক হোয়াইট-লেবেল প্ল্যাটফর্মে।',
    heroPrimaryCta: 'ইমেইলে /head ও /system ডেমো পাসওয়ার্ড নিন',
    heroSecondaryCta: 'ইন্টারনাল স্টাফ ERP খুলুন (/staff-erp)',
    subdomainPreviewTitle: 'হোয়াইট-লেবেল সাবডোমেইন প্রিভিউ',
    subdomainPreviewBadge: 'ফ্রি SSL · নিজস্ব ব্র্যান্ডিং',
    iigPortalBtnLabel: 'মাল্টিন্যাশনাল IIG পোর্টাল খুলুন',
    iigShareRoutesLabel: 'শেয়ারযোগ্য ক্যারিয়ার লিংক',
    iigCoverageEyebrow: '৬৪ জেলায় NTTN ও IIG ফাইবার কাভারেজ যাচাই',
    iigCoverageTitle: 'জেলা, থানা, EPZ ও হাই-টেক পার্ক ফাইবার কাভারেজ ফাইন্ডার',
    iigCoverageSubtitle:
      'বাংলাদেশের ৬৪ জেলার যেকোনো এলাকা, ইপিজেড বা স্থলবন্দর ITC পয়েন্টে নিকটস্থ DWDM পপ দূরত্ব ও সংযোগের লিড-টাইম মুহূর্তেই দেখুন।',
    iigMaintEyebrow: 'সাবমেরিন ও ITC অপারেশন স্বচ্ছতা',
    iigMaintTitle: 'পূর্বনির্ধারিত মেইনটেন্যান্স ক্যালেন্ডার ও RFO আর্কাইভ',
    iigMaintSubtitle:
      'আমাদের ২৪/৭ IIG NOC থেকে প্রকাশিত সাবমেরিন ক্যাবল ও ITC মেইনটেন্যান্স শিডিউল এবং ভেরিফায়েড RFO রিপোর্টসমূহ।',
    iigCalcTitle: 'হোলসেল ব্যান্ডউইথ MRC ও OTC ক্যালকুলেটর',
    iigLoaPreviewBtn: 'LOA ও BGP কনফিগ দেখুন',
  },
};
