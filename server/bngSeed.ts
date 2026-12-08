import type { CoreBngRouterNode } from './types.ts';

function poolRangeFromCidr(cidr: string): string {
  const [base] = cidr.split('/');
  const octets = (base || '100.64.10.0').split('.').map((n) => Number(n) || 0);
  if (octets.length !== 4) return '100.64.10.2-100.64.10.254';
  const prefix = `${octets[0]}.${octets[1]}.${octets[2]}`;
  return `${prefix}.2-${prefix}.254`;
}

function safeSlug(val: string): string {
  return (
    val
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'zone'
  );
}

export function generateBngWireguardRadiusScript(
  router: CoreBngRouterNode,
  vpsPublicKey = '9xK2pL7vR4qM8nT1wY5zA3bC6dE0fG2hJ4kM6nP8qR0=',
  radiusSecretOverride?: string
): { filename: string; language: string; script: string } {
  const slug = safeSlug(router.name);
  const [wgHost, wgPortRaw] = (router.wireguardEndpoint || 'vpn.skilcoreoss.com:51820').split(':');
  const wgPort = Number(wgPortRaw) || router.wireguardListenPort || 51820;
  const effectiveRadiusSecret =
    (radiusSecretOverride || '').replace(/[\r\n"\\]/g, '').trim() || 'REPLACE_WITH_TENANT_RADIUS_SECRET';

  if (router.vendor === 'MikroTik CCR') {
    const lines: string[] = [
      `# ========================================================================`,
      `# SkilCoreOSS 1-Click Local MikroTik WireGuard + RADIUS + Zone BNG Script`,
      `# Core Router: ${router.name} (${router.model})`,
      `# Topology: ${router.deploymentTopology} | NAS-ID: ${router.nasIdentifier}`,
      `# ========================================================================`,
      ``,
      `# 1. System Identity`,
      `/system identity set name="${router.nasIdentifier}"`,
      ``,
    ];

    if (router.wireguardEnabled) {
      lines.push(
        `# 2. WireGuard Management & RADIUS Tunnel (Zero Public IP Required)`,
        `/interface wireguard add name=wg-skilcore-oss listen-port=${router.wireguardListenPort || 51820} comment="SkilCoreOSS Management & RADIUS Tunnel"`,
        `/ip address add address=${router.wireguardTunnelIp}/24 interface=wg-skilcore-oss comment="SkilCoreOSS WG Tunnel IP"`,
        `/interface wireguard peers add interface=wg-skilcore-oss public-key="${vpsPublicKey}" endpoint-address=${wgHost} endpoint-port=${wgPort} allowed-address=10.99.0.0/24,${router.radiusServerIp}/32 persistent-keepalive=25s comment="SkilCoreOSS Cloud Core"`,
        ``
      );
    }

    lines.push(
      `# 3. RADIUS AAA + CoA (Port ${router.coaPort}) Binding`,
      `/radius add service=ppp,hotspot address=${router.radiusServerIp} secret="${effectiveRadiusSecret}" authentication-port=${router.radiusAuthPort} accounting-port=${router.radiusAcctPort} src-address=${router.wireguardEnabled ? router.wireguardTunnelIp : router.mgmtIp} timeout=3000ms comment="SkilCoreOSS-Primary-RADIUS"`,
      `/radius incoming set accept=yes port=${router.coaPort}`,
      `/ppp aaa set use-radius=yes accounting=yes interim-update=5m`,
      ``
    );

    if (router.zones.length > 0) {
      lines.push(`# 4. Manual Zone-Wise VLAN, IP Pool & PPPoE Service Tagging (${router.zones.length} Zones)`);
      for (const z of router.zones) {
        const zSlug = safeSlug(z.zoneName);
        const vlanIface = `vlan${z.vlanId}-${zSlug}`;
        const poolName = `pool-${zSlug}`;
        const range = poolRangeFromCidr(z.ipPoolCidr);
        lines.push(
          `# Zone: ${z.zoneName} [${z.category}] | Owner: ${z.billingOwnerLabel}`,
          `/interface vlan add name="${vlanIface}" vlan-id=${z.vlanId} interface="${router.uplinkInterface}" comment="${z.category}: ${z.zoneName}"`,
          `/ip pool add name="${poolName}" ranges=${range}`,
          `/interface pppoe-server server add service-name="${z.pppoeServiceName}" interface="${vlanIface}" default-profile=default-encryption one-session-per-host=yes disabled=${z.status === 'Active' ? 'no' : 'yes'} comment="Auto-Billing: ${z.billingOwnerLabel}"`,
          ``
        );
      }
    }

    lines.push(`/log info "[SkilCoreOSS] WireGuard + RADIUS + ${router.zones.length} BNG zones applied cleanly."`);

    return {
      filename: `${slug}-wg-radius-zones.rsc`,
      language: 'RouterOS v7 (.rsc)',
      script: lines.join('\n'),
    };
  }

  if (router.vendor === 'Juniper MX') {
    const lines: string[] = [
      `# ========================================================================`,
      `# SkilCoreOSS Juniper MX Central Core BNG — RADIUS + VLAN Zone Config`,
      `# Router: ${router.name} (${router.model}) | NAS-ID: ${router.nasIdentifier}`,
      `# ========================================================================`,
      `configure private`,
      `set access radius-server ${router.radiusServerIp} port ${router.radiusAuthPort} accounting-port ${router.radiusAcctPort} secret "${effectiveRadiusSecret}" source-address ${router.mgmtIp} timeout 5 retry 3`,
      `set access profile SKILCORE-BNG-PROFILE authentication-order radius`,
      `set access profile SKILCORE-BNG-PROFILE radius authentication-server ${router.radiusServerIp}`,
      `set access profile SKILCORE-BNG-PROFILE radius accounting-server ${router.radiusServerIp}`,
      `set access profile SKILCORE-BNG-PROFILE accounting order radius`,
      `set access profile SKILCORE-BNG-PROFILE accounting update-interval 10`,
      `set access radius-options dynamic-requests port ${router.coaPort}`,
      ``,
    ];
    for (const z of router.zones) {
      const zSlug = safeSlug(z.zoneName).toUpperCase();
      lines.push(
        `# Zone: ${z.zoneName} [${z.category}] -> Service: ${z.pppoeServiceName} | VLAN ${z.vlanId}`,
        `set interfaces ${router.uplinkInterface} unit ${z.vlanId} vlan-id ${z.vlanId} description "${z.category} - ${z.zoneName}"`,
        `set access address-assignment pool POOL-${zSlug} family inet network ${z.ipPoolCidr}`,
        `set dynamic-profiles PPPOE-${zSlug} interfaces pp0 unit "$junos-interface-unit" pppoe-options service-name "${z.pppoeServiceName}"`,
        ``
      );
    }
    lines.push(`commit check`, `commit and-quit comment "SkilCoreOSS BNG Zone Sync (${router.zones.length} zones)"`);

    return {
      filename: `${slug}-junos-bng-zones.conf`,
      language: 'Juniper Junos (.conf)',
      script: lines.join('\n'),
    };
  }

  if (router.vendor === 'Huawei NE/ME') {
    const lines: string[] = [
      `# ========================================================================`,
      `# SkilCoreOSS Huawei NE/ME BNG — RADIUS + BAS VLAN Zone Configuration`,
      `# Router: ${router.name} (${router.model}) | NAS-ID: ${router.nasIdentifier}`,
      `# ========================================================================`,
      `system-view`,
      `radius-server group skilcore-oss`,
      ` radius-server authentication ${router.radiusServerIp} ${router.radiusAuthPort}`,
      ` radius-server accounting ${router.radiusServerIp} ${router.radiusAcctPort}`,
      ` radius-server shared-key-cipher ${effectiveRadiusSecret}`,
      ` radius-server nas-ip-address ${router.mgmtIp}`,
      `quit`,
      `radius-server authorization ${router.radiusServerIp} shared-key-cipher ${effectiveRadiusSecret}`,
      ``,
    ];
    for (const z of router.zones) {
      const zSlug = safeSlug(z.zoneName);
      lines.push(
        `# Zone: ${z.zoneName} [${z.category}] | VLAN ${z.vlanId} | Service: ${z.pppoeServiceName}`,
        `ip pool pool-${zSlug} bas local`,
        ` gateway ${z.ipPoolCidr}`,
        `quit`,
        `interface ${router.uplinkInterface}.${z.vlanId}`,
        ` description ${z.category}_${zSlug}`,
        ` user-vlan ${z.vlanId}`,
        ` bas`,
        `  access-type layer2-subscriber default-domain authentication ${z.pppoeServiceName}`,
        ` quit`,
        `quit`,
        ``
      );
    }
    lines.push(`commit`, `return`);

    return {
      filename: `${slug}-huawei-bng-zones.cfg`,
      language: 'Huawei VRP (.cfg)',
      script: lines.join('\n'),
    };
  }

  // Cisco ASR / IOS-XR
  const lines: string[] = [
    `! ========================================================================`,
    `! SkilCoreOSS Cisco ASR / IOS-XR BNG — RADIUS + PPPoE VLAN Zone Config`,
    `! Router: ${router.name} (${router.model}) | NAS-ID: ${router.nasIdentifier}`,
    `! ========================================================================`,
    `configure terminal`,
    `radius-server host ${router.radiusServerIp} auth-port ${router.radiusAuthPort} acct-port ${router.radiusAcctPort}`,
    ` key ${effectiveRadiusSecret}`,
    `!`,
    `aaa group server radius SKILCORE-RADIUS`,
    ` server ${router.radiusServerIp} auth-port ${router.radiusAuthPort} acct-port ${router.radiusAcctPort}`,
    `!`,
    `dynamic-template type ppp SKILCORE-PPPOE-TMPL`,
    ` ppp authentication pap chap`,
    ` accounting aaa list default type session periodic-interval 5`,
    `!`,
  ];
  for (const z of router.zones) {
    lines.push(
      `! Zone: ${z.zoneName} [${z.category}] -> Service: ${z.pppoeServiceName} | VLAN ${z.vlanId}`,
      `interface ${router.uplinkInterface}.${z.vlanId}`,
      ` description ${z.category} - ${z.zoneName}`,
      ` encapsulation dot1q ${z.vlanId}`,
      ` pppoe enable bba-group ${safeSlug(z.pppoeServiceName)}`,
      `!`,
      `pool vrf default ipv4 POOL-${safeSlug(z.zoneName).toUpperCase()}`,
      ` network ${z.ipPoolCidr}`,
      `!`
    );
  }
  lines.push(`commit`, `end`);

  return {
    filename: `${slug}-cisco-bng-zones.cfg`,
    language: 'Cisco IOS-XR (.cfg)',
    script: lines.join('\n'),
  };
}

export function createSeedCoreBngNodes(): CoreBngRouterNode[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'bng-ccr2216-core-01',
      name: 'DHAKA-CENTRAL-CCR2216-BNG01',
      vendor: 'MikroTik CCR',
      model: 'CCR2216-1G-12XS-2XQ (RouterOS v7.16)',
      deploymentTopology: 'Central Core BNG',
      mgmtIp: '103.145.22.10',
      nasIdentifier: 'BNG-DHK-CORE-01',
      radiusServerIp: '103.191.240.18',
      radiusAuthPort: 1812,
      radiusAcctPort: 1813,
      coaPort: 3799,
      radiusSecretMasked: 'skl_rad_••••82C1',
      wireguardEnabled: true,
      wireguardTunnelIp: '10.99.0.10',
      wireguardEndpoint: 'vpn.skilcoreoss.com:51820',
      wireguardListenPort: 51820,
      uplinkInterface: 'sfp28-1-olt-trunk',
      status: 'Online',
      cpuPct: 24,
      updatedAt: nowIso,
      zones: [
        {
          id: 'zone-gulshan-pop',
          zoneName: 'Gulshan-2 & Banani Direct POP',
          category: 'Own POP',
          pppoeServiceName: 'svc-gulshan-fttx',
          vlanId: 210,
          ipPoolCidr: '100.64.210.0/22',
          billingOwnerLabel: 'Direct Retail Billing (HQ)',
          autoBillingEnabled: true,
          activeSessions: 2140,
          liveThroughputMbps: 4820,
          monthlyRevenueBdt: 2568000,
          status: 'Active',
          createdAt: nowIso,
        },
        {
          id: 'zone-uttara-reseller',
          zoneName: 'Uttara Sector-7 MAC Partner (SkyLink)',
          category: 'MAC Reseller',
          pppoeServiceName: 'mac-skylink-uttara7',
          vlanId: 314,
          ipPoolCidr: '100.64.114.0/23',
          billingOwnerLabel: 'Reseller Wallet: SkyLink Zone',
          autoBillingEnabled: true,
          activeSessions: 785,
          liveThroughputMbps: 1640,
          monthlyRevenueBdt: 628000,
          status: 'Active',
          createdAt: nowIso,
        },
        {
          id: 'zone-motijheel-corp',
          zoneName: 'Motijheel Bank & Corporate DIA Ring',
          category: 'Corporate Client',
          pppoeServiceName: 'corp-dia-motijheel',
          vlanId: 405,
          ipPoolCidr: '103.145.24.0/26',
          billingOwnerLabel: 'Corporate Mushak 6.3 Billing',
          autoBillingEnabled: true,
          activeSessions: 48,
          liveThroughputMbps: 3450,
          monthlyRevenueBdt: 1480000,
          status: 'Active',
          createdAt: nowIso,
        },
      ],
    },
    {
      id: 'bng-juniper-mx204-01',
      name: 'MIRPUR-CARRIER-MX204-BNG01',
      vendor: 'Juniper MX',
      model: 'Juniper MX204 Universal Routing Platform',
      deploymentTopology: 'Central Core BNG',
      mgmtIp: '103.145.22.21',
      nasIdentifier: 'BNG-MX204-MIRPUR',
      radiusServerIp: '103.191.240.18',
      radiusAuthPort: 1812,
      radiusAcctPort: 1813,
      coaPort: 3799,
      radiusSecretMasked: 'skl_rad_••••41F9',
      wireguardEnabled: false,
      wireguardTunnelIp: '10.99.0.21',
      wireguardEndpoint: 'vpn.skilcoreoss.com:51820',
      wireguardListenPort: 51820,
      uplinkInterface: 'ae0',
      status: 'Online',
      cpuPct: 19,
      updatedAt: nowIso,
      zones: [
        {
          id: 'zone-mirpur-pop',
          zoneName: 'Mirpur-10 & Pallabi Metro POP',
          category: 'Own POP',
          pppoeServiceName: 'svc-mirpur-gpon',
          vlanId: 220,
          ipPoolCidr: '100.64.220.0/22',
          billingOwnerLabel: 'Direct Retail Billing (Mirpur)',
          autoBillingEnabled: true,
          activeSessions: 3290,
          liveThroughputMbps: 7150,
          monthlyRevenueBdt: 3619000,
          status: 'Active',
          createdAt: nowIso,
        },
        {
          id: 'zone-savar-mac',
          zoneName: 'Savar EPZ MAC Reseller (FastWave)',
          category: 'MAC Reseller',
          pppoeServiceName: 'mac-fastwave-savar',
          vlanId: 332,
          ipPoolCidr: '100.64.132.0/23',
          billingOwnerLabel: 'Reseller Wallet: FastWave',
          autoBillingEnabled: true,
          activeSessions: 612,
          liveThroughputMbps: 1290,
          monthlyRevenueBdt: 489600,
          status: 'Active',
          createdAt: nowIso,
        },
      ],
    },
    {
      id: 'bng-huawei-ne40e-ctg',
      name: 'CTG-AGRABAD-NE40E-BNG01',
      vendor: 'Huawei NE/ME',
      model: 'Huawei NetEngine NE40E-M2K-B',
      deploymentTopology: 'Hybrid Core + Access',
      mgmtIp: '103.145.28.12',
      nasIdentifier: 'BNG-NE40E-CTG',
      radiusServerIp: '103.191.240.18',
      radiusAuthPort: 1812,
      radiusAcctPort: 1813,
      coaPort: 3799,
      radiusSecretMasked: 'skl_rad_••••77B4',
      wireguardEnabled: false,
      wireguardTunnelIp: '10.99.0.28',
      wireguardEndpoint: 'vpn.skilcoreoss.com:51820',
      wireguardListenPort: 51820,
      uplinkInterface: 'Eth-Trunk1',
      status: 'Online',
      cpuPct: 31,
      updatedAt: nowIso,
      zones: [
        {
          id: 'zone-ctg-port-corp',
          zoneName: 'Chattogram Port & EPZ Corporate Fiber',
          category: 'Corporate Client',
          pppoeServiceName: 'corp-ctg-epz',
          vlanId: 450,
          ipPoolCidr: '103.145.29.0/25',
          billingOwnerLabel: 'Corporate Mushak 6.3 (CTG)',
          autoBillingEnabled: true,
          activeSessions: 74,
          liveThroughputMbps: 4120,
          monthlyRevenueBdt: 2150000,
          status: 'Active',
          createdAt: nowIso,
        },
      ],
    },
  ];
}
