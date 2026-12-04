import type {
  AcademyCertificationRecord,
  AcademyChecklistProgress,
  AcademyGuide,
  AcademyQuizQuestion,
} from './types.ts';

export function createDefaultAcademyGuides(): AcademyGuide[] {
  const now = new Date().toISOString();
  return [
    // =========================================================================
    // 1. ADVANCE MIKROTIK (MTCNA, MTCRE & ISP SETUP) — Non-duplicative core labs
    // =========================================================================
    {
      id: 'acad-mt-01',
      trackId: 'mikrotik',
      title: 'PPPoE Concentrator + RADIUS CoA & MTU 1480 Tuning',
      category: 'MTCNA / Access BRAS',
      contentType: 'lab_guide',
      difficulty: 'Intermediate',
      summary:
        'Deploy a production-grade MikroTik BRAS PPPoE server over QinQ/VLAN access interfaces with RADIUS accounting, CoA port 3799, and MSS clamping to eliminate HTTPS fragmentation.',
      shellType: 'mikrotik',
      cliCommands: `/ip pool add name=PPPOE-POOL-01 ranges=100.64.10.2-100.64.15.254
/ppp profile add name=ISP-30M local-address=100.64.10.1 remote-address=PPPOE-POOL-01 dns-server=1.1.1.1,8.8.8.8 change-tcp-mss=yes rate-limit="30M/30M 45M/45M 25M/25M 15/15 8"
/interface pppoe-server server add service-name=CORE-BRAS-01 interface=vlan201-olt-pon1 default-profile=ISP-30M max-mtu=1480 max-mru=1480 one-session-per-host=yes disabled=no
/ppp aaa set use-radius=yes accounting=yes interim-update=5m
/radius incoming set accept=yes port=3799`,
      steps: [
        'Use CGNAT space (100.64.0.0/10) for residential PPPoE pools to preserve public IPv4 blocks for corporate DIA.',
        'Enable one-session-per-host=yes to stop duplicate credential sharing across the same OLT broadcast domain.',
        'Enable change-tcp-mss=yes (or mangle MSS to 1440) so banking apps and WhatsApp calls never stall over 1480-byte PPPoE frames.',
        'Verify RADIUS CoA incoming port 3799 so billing expiry immediately drops or rate-limits active sessions.',
      ],
      tags: ['RouterOS v7', 'PPPoE', 'RADIUS CoA', 'BRAS'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-mt-02',
      trackId: 'mikrotik',
      title: 'MTCRE Multi-Area OSPF & RouterOS v7 BGP Route Filters',
      category: 'MTCRE / Core Routing',
      contentType: 'cli_snippet',
      difficulty: 'Advanced',
      summary:
        'Configure point-to-point OSPF links with BFD sub-second failover between regional POPs and apply RouterOS v7 filter syntax to set BGP Local-Pref and AS-Path prepending.',
      shellType: 'mikrotik',
      cliCommands: `/routing ospf instance add name=ospf-v2-core version=2 router-id=10.255.0.1
/routing ospf area add name=backbone area-id=0.0.0.0 instance=ospf-v2-core
/routing ospf interface-template add area=backbone interfaces=vlan10-pop-ring type=ptp cost=10 use-bfd=yes
/routing filter rule add chain=IIG-IN rule="if (dst in 0.0.0.0/0) { set bgp-local-pref 200; accept; }"
/routing filter rule add chain=IIG-OUT rule="if (dst in 103.148.220.0/22 && dst-len<=24) { set bgp-path-prepend 2; accept; }"
/routing bgp session print`,
      steps: [
        'Always bind router-id to a dedicated Loopback bridge interface (never a physical interface IP that can flap).',
        'Set OSPF network type to ptp on L2 fiber/NTTN point-to-point links to skip DR/BDR election delays.',
        'In RouterOS v7, all BGP peers require explicit input.filter / output.filter chains (default behavior is discard).',
      ],
      tags: ['OSPF', 'BGP v7', 'BFD', 'MTCRE'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-mt-03',
      trackId: 'mikrotik',
      title: 'CRS3xx Bridge VLAN Filtering (HW Offload) & PCQ Fair Queues',
      category: 'Switching & QoS',
      contentType: 'lab_guide',
      difficulty: 'Intermediate',
      summary:
        'Isolate OLT management VLAN 99 from subscriber PPPoE VLANs 201-208 at wire speed using CRS3xx hardware offloading, paired with PCQ queue trees for peak-hour fairness.',
      shellType: 'mikrotik',
      cliCommands: `/interface bridge add name=br-core vlan-filtering=no
/interface bridge port add bridge=br-core interface=sfp-sfpplus1 hw=yes
/interface bridge port add bridge=br-core interface=sfp-sfpplus2 hw=yes
/interface bridge vlan add bridge=br-core tagged=br-core,sfp-sfpplus1,sfp-sfpplus2 vlan-ids=99,201-208
/interface bridge set br-core vlan-filtering=yes
/queue type add name=PCQ-DOWN kind=pcq pcq-classifier=dst-address pcq-rate=30M
/queue type add name=PCQ-UP kind=pcq pcq-classifier=src-address pcq-rate=30M
/queue tree print`,
      steps: [
        'Add management VLAN 99 to br-core tagged list BEFORE enabling vlan-filtering=yes (use Safe Mode!).',
        'Confirm H-flag (Hardware Offloaded) on bridge ports via /interface bridge port print.',
        'Pair PCQ with packet marks only for non-FastTracked subscriber traffic.',
      ],
      tags: ['VLAN', 'CRS3xx', 'PCQ', 'Safe Mode'],
      updatedBy: 'Head of Operations',
      updatedAt: now,
    },

    // =========================================================================
    // 2. CCNA (200-301) — Cisco Switching, SVI, OSPF & Troubleshooting
    // =========================================================================
    {
      id: 'acad-ccna-01',
      trackId: 'ccna',
      title: 'Cisco IOS Trunking, LACP EtherChannel & SVI Inter-VLAN Routing',
      category: 'CCNA Switching',
      contentType: 'lab_guide',
      difficulty: 'Intermediate',
      summary:
        'Aggregate dual 10G uplinks between Cisco distribution switches and OLT aggregation racks using LACP (802.3ad) with strict allowed-VLAN pruning and Rapid-PVST+ root guard.',
      shellType: 'cisco',
      cliCommands: `enable
configure terminal
vlan 99
 name MGMT_OLT
vlan 201
 name SUBSCRIBER_PPPOE_PON1
interface range TenGigabitEthernet1/0/1 - 2
 channel-group 1 mode active
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport trunk allowed vlan 99,201
 spanning-tree guard root
interface Vlan99
 ip address 172.16.99.1 255.255.255.0
 no shutdown
end
show vlan brief`,
      steps: [
        'Use mode active (LACP) on both sides rather than mode on so miswired fiber pairs never cause L2 loops.',
        'Prune unused VLANs on trunk ports with switchport trunk allowed vlan to reduce broadcast chatter.',
        'Verify bundle status with show etherchannel summary (look for SU and P flags).',
      ],
      tags: ['Cisco IOS', 'LACP', 'VLAN', 'STP'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-ccna-02',
      trackId: 'ccna',
      title: 'Cisco OSPF Neighbor Stuck-State & MTU Mismatch SOP',
      category: 'Routing Troubleshooting',
      contentType: 'sop',
      difficulty: 'Intermediate',
      summary:
        'Rapid NOC triage playbook when a Cisco core router neighbor stalls in EXSTART/EXCHANGE or INIT state across an NTTN carrier circuit.',
      shellType: 'cisco',
      cliCommands: `show ip ospf neighbor
show ip ospf interface brief
show ip route ospf
show interfaces GigabitEthernet0/0/0 | include MTU|errors`,
      steps: [
        'Stuck in INIT: Check unidirectional fiber Rx/Tx or ACL blocking IP protocol 89 / multicast 224.0.0.5.',
        'Stuck in 2WAY on broadcast links: Normal between DROTHERs; check priority if no DR exists.',
        'Stuck in EXSTART / EXCHANGE: Almost always an L3 MTU mismatch (1500 vs 1492/9000) or duplicate Router-ID.',
        'Verify identical Area ID, Hello/Dead timers (10s/40s), and authentication hash on both peers.',
      ],
      tags: ['OSPF', 'EXSTART', 'MTU', 'NOC SOP'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },

    // =========================================================================
    // 3. LINUX SERVER ADMIN (RHCSA/RHCE & HARDENING)
    // =========================================================================
    {
      id: 'acad-lnx-01',
      trackId: 'linux',
      title: 'FreeRADIUS 3 + MariaDB SQL Accounting & radtest Verification',
      category: 'AAA / RADIUS Server',
      contentType: 'cli_snippet',
      difficulty: 'Advanced',
      summary:
        'Enable SQL module integration in FreeRADIUS on RHEL/Ubuntu, open UDP 1812/1813 strictly to BRAS subnets, and test live Access-Accept responses.',
      shellType: 'linux',
      cliCommands: `sudo ln -s /etc/freeradius/3.0/mods-available/sql /etc/freeradius/3.0/mods-enabled/sql
sudo freeradius -XC
sudo systemctl enable --now freeradius
sudo ufw allow from 10.255.0.0/24 to any port 1812:1813 proto udp
radtest mirpur_user01 pass1234 127.0.0.1 0 testing123
sudo journalctl -u freeradius -n 25 --no-pager`,
      steps: [
        'Always validate syntax with freeradius -XC before restarting production AAA daemons.',
        'Restrict UDP 1812 (Auth) and 1813 (Acct) strictly to your MikroTik BRAS loopback IPs — never 0.0.0.0/0.',
        'Check radacct table growth and set monthly MySQL partitioning to keep login latency under 10ms.',
      ],
      tags: ['FreeRADIUS', 'RHCE', 'MariaDB', 'AAA'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-lnx-02',
      trackId: 'linux',
      title: 'Rsyslog BTRC NAT Collector, Nginx FTP Cache & SSH Hardening',
      category: 'Syslog, Nginx & Hardening',
      contentType: 'lab_guide',
      difficulty: 'Intermediate',
      summary:
        'Configure UDP/TCP 514 remote syslog ingestion for MikroTik NAT IPDR logs, tune Nginx worker connections for local BDIX FTP/media caching, and harden OpenSSH with Fail2ban.',
      shellType: 'linux',
      cliCommands: `sudo sed -i 's/^#PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sudo sed -i 's/^#PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo sshd -t && sudo systemctl reload sshd
sudo systemctl status rsyslog nginx fail2ban
sudo ss -tulnp
sudo ufw status verbose`,
      steps: [
        'Deploy Ed25519 SSH keys to all NOC/System Engineers before disabling PasswordAuthentication.',
        'Configure logrotate with compress + 180-day retention on /var/log/mikrotik-nat/ for regulatory IPDR compliance.',
        'Enable sendfile on; tcp_nopush on; and open_file_cache in Nginx for high-throughput local FTP/media downloads.',
      ],
      tags: ['Rsyslog', 'Nginx', 'SSH', 'Fail2ban'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },

    // =========================================================================
    // 4. WINDOWS SERVER 2022 ADMIN — Interactive Enterprise Checklists
    // =========================================================================
    {
      id: 'acad-win-01',
      trackId: 'windows',
      title: 'Active Directory (AD DS) & DNS Enterprise Deployment Checklist',
      category: 'AD DS & DNS',
      contentType: 'checklist',
      difficulty: 'Intermediate',
      summary:
        'Production commissioning checklist for ISP Corporate Office Domain Controllers (Primary + Secondary DC) on Windows Server 2022 with redundant AD-integrated DNS zones.',
      shellType: 'linux',
      steps: [
        'Assign static IPv4 & IPv6 on NIC, set hostname (DC01-DHK), and configure local NIC primary DNS to peer DC and secondary to 127.0.0.1.',
        'Install AD-Domain-Services & DNS roles via Server Manager or Install-WindowsFeature AD-Domain-Services -IncludeManagementTools.',
        'Promote forest root domain (corp.aloisp.local) with Forest/Domain Functional Level Windows Server 2016+ and secure DSRM password in vault.',
        'Create Reverse Lookup PTR zones for all internal NOC, Office, and Management VLAN subnets.',
        'Configure DNS Conditional Forwarders / upstream resolvers (1.1.1.1, 8.8.8.8) and enable DNS Scavenging (7-day No-Refresh / Refresh).',
        'Verify replication health and SYSVOL share with dcdiag /v and repadmin /replsummary.',
      ],
      tags: ['Windows Server 2022', 'AD DS', 'DNS', 'Checklist'],
      updatedBy: 'Head of Operations',
      updatedAt: now,
    },
    {
      id: 'acad-win-02',
      trackId: 'windows',
      title: 'DHCP Hot-Standby Failover & Group Policy Hardening Checklist',
      category: 'DHCP & GPO Security',
      contentType: 'checklist',
      difficulty: 'Intermediate',
      summary:
        'Zero-downtime DHCP scope failover for corporate offices/call-center workstations plus baseline GPO restrictions against USB malware and unauthorized RDP.',
      steps: [
        'Authorize both DC01 and DC02 in Active Directory DHCP Management before activating scopes.',
        'Configure DHCP Failover in Load Balance (50/50) or Hot Standby (5% reserve) mode with MCLT set to 1 hour and Shared Secret enabled.',
        'Add IP reservations for IP-PBX phones, network printers, and NVR surveillance cameras outside dynamic ranges.',
        'Link Baseline Security GPO: disable SMBv1, enforce NLA for Remote Desktop, and set Account Lockout Threshold to 5 invalid attempts (15 min).',
        'Enable Windows Defender Credential Guard & Audit Account Logon Events forwarded to central Syslog.',
      ],
      tags: ['DHCP Failover', 'GPO', 'SMBv1', 'Hardening'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },

    // =========================================================================
    // 5. CLOUD COMPUTING WITH AWS — Hybrid ISP Guides
    // =========================================================================
    {
      id: 'acad-aws-01',
      trackId: 'aws',
      title: 'Automated MikroTik & OLT Offsite Backup to Amazon S3 Lifecycle',
      category: 'Cloud Backup & DR',
      contentType: 'lab_guide',
      difficulty: 'Intermediate',
      summary:
        'Ship encrypted nightly .rsc/.backup files and PostgreSQL/JSON billing snapshots to a versioned Amazon S3 bucket in ap-southeast-1 (Singapore) with Glacier archival.',
      shellType: 'linux',
      cliCommands: `aws s3 mb s3://isp-core-dr-backups-sg --region ap-southeast-1
aws s3api put-bucket-versioning --bucket isp-core-dr-backups-sg --versioning-configuration Status=Enabled
aws s3 sync /opt/isp-backups/ s3://isp-core-dr-backups-sg/daily/ --sse AES256 --storage-class STANDARD_IA
aws s3 ls s3://isp-core-dr-backups-sg/daily/ --human-readable`,
      steps: [
        'Use a dedicated IAM user/role with least-privilege s3:PutObject and s3:ListBucket only — block s3:DeleteObject via Object Lock / MFA Delete to survive ransomware.',
        'Attach an S3 Lifecycle rule: transition to Standard-IA after 30 days and Glacier Instant Retrieval after 90 days.',
        'Run quarterly restore drills to confirm encrypted backups unpack cleanly on standby hardware.',
      ],
      tags: ['AWS S3', 'Disaster Recovery', 'IAM', 'Singapore Region'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-aws-02',
      trackId: 'aws',
      title: 'AWS Site-to-Site IPsec VPN (BGP) to On-Premise MikroTik Core',
      category: 'Hybrid Cloud Networking',
      contentType: 'sop',
      difficulty: 'Advanced',
      summary:
        'Establish dual-tunnel IKEv2 IPsec with dynamic eBGP between your Dhaka Core CCR2216 and an AWS VPC Virtual Private Gateway for cloud billing and secondary RADIUS.',
      shellType: 'mikrotik',
      cliCommands: `/ip ipsec profile add name=AWS-IKEV2 hash-algorithm=sha256 enc-algorithm=aes-256 dh-group=modp2048 lifetime=8h
/ip ipsec peer add name=AWS-TUNNEL-1 address=54.169.10.22 profile=AWS-IKEV2 exchange-mode=ike2
/ip address add address=169.254.42.2/30 interface=gre-aws-1
/routing bgp connection add name=AWS-VGW-1 local.role=ebgp local.as=65001 remote.address=169.254.42.1 remote.as=64512 output.network=LOCAL-MGMT-NETS
/ip ipsec active-peers print`,
      steps: [
        'Configure BOTH AWS Tunnel 1 and Tunnel 2 so AWS automatic endpoint maintenance never interrupts RADIUS or Billing sync.',
        'Clamp TCP MSS to 1379 bytes across IPsec tunnels to prevent MTU blackholing inside VPC subnets.',
        'Enable AWS Route Propagation on private VPC route tables so on-prem POP subnets automatically learn failover paths.',
      ],
      tags: ['AWS VPC', 'IPsec IKEv2', 'Hybrid BGP', 'VPN Gateway'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },

    // =========================================================================
    // 6. IT SECURITY & ETHICAL HACKING — Blue-Team ISP Defense (Non-duplicative)
    // =========================================================================
    {
      id: 'acad-sec-01',
      trackId: 'security',
      title: 'RouterOS Raw & Filter DDoS Mitigation (SYN Flood / DNS-Amp / Bogons)',
      category: 'DDoS & Edge Defense',
      contentType: 'cli_snippet',
      difficulty: 'Advanced',
      summary:
        'Drop spoofed bogon sources, TCP SYN floods, and open DNS/NTP amplification traffic inside /ip firewall raw before connection tracking consumes router CPU.',
      shellType: 'mikrotik',
      cliCommands: `/ip firewall raw add chain=prerouting in-interface-list=WAN protocol=udp dst-port=53,123,1900 action=drop comment="Block Open DNS/NTP/SSDP Amplification"
/ip firewall raw add chain=prerouting protocol=tcp tcp-flags=syn,fin action=drop comment="Drop Invalid TCP Flags"
/ip firewall filter add chain=forward protocol=tcp tcp-flags=syn connection-state=new limit=400,200:packet action=accept comment="Allow Normal SYN Rate"
/ip firewall filter add chain=forward protocol=tcp tcp-flags=syn connection-state=new action=drop comment="Drop Excess SYN Flood"
/ip firewall filter print`,
      steps: [
        'Place stateless amplification drops in /ip firewall raw (prerouting) so conntrack tables never exhaust RAM during volumetric floods.',
        'Disable /ip dns allow-remote-requests=no or strictly block WAN UDP/TCP 53 on input chain.',
        'Enable syncookies=yes under /ip settings for RouterOS kernel-level SYN flood resilience.',
      ],
      tags: ['DDoS', 'Firewall Raw', 'SYN Flood', 'DNS-Amp'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-sec-02',
      trackId: 'security',
      title: 'SSH / Winbox Brute-Force Blacklist & Port Security Audit Checklist',
      category: 'Management Plane Hardening',
      contentType: 'checklist',
      difficulty: 'Intermediate',
      summary:
        'Multi-stage address-list tarpit/blacklist against automated SSH/Winbox/API scanners plus mandatory ISP management-plane audit checklist.',
      shellType: 'mikrotik',
      cliCommands: `/ip firewall filter add chain=input protocol=tcp dst-port=22,8291 src-address-list=BRUTE_BLACKLIST action=drop comment="Drop Blacklisted Scanners"
/ip firewall filter add chain=input protocol=tcp dst-port=22,8291 connection-state=new src-address-list=BRUTE_STAGE2 action=add-src-to-address-list address-list=BRUTE_BLACKLIST address-list-timeout=1d
/ip firewall filter add chain=input protocol=tcp dst-port=22,8291 connection-state=new action=add-src-to-address-list address-list=BRUTE_STAGE2 address-list-timeout=1m
/ip service disable telnet,ftp,www,api`,
      steps: [
        'Disable legacy insecure services on every MikroTik POP router: telnet (23), ftp (21), plain HTTP www (80), and unencrypted API (8728) from WAN.',
        'Restrict Winbox (8291) and SSH (22) via /ip service address= to Management VLAN / NOC VPN subnet only.',
        'Rotate SNMP community strings away from public/private and upgrade OLT/Router SNMP polling to SNMPv3 AuthPriv where supported.',
        'Disable MAC-Telnet / MAC-Winbox and RoMON on customer-facing OLT access ports to prevent L2 lateral movement.',
        'Audit /user print monthly to remove departed technicians and enforce 16+ character passphrases.',
      ],
      tags: ['Brute Force', 'Winbox Hardening', 'Audit Checklist', 'Blue Team'],
      updatedBy: 'Head of Operations',
      updatedAt: now,
    },

    // =========================================================================
    // 7. COMPTIA A+ & FIELD TROUBLESHOOTING — Hardware, RJ45 & Field SOP
    // (Optical Power Calculator & 12-Core TIA-598 already live in optical-toolkit!)
    // =========================================================================
    {
      id: 'acad-fld-01',
      trackId: 'field_aplus',
      title: 'CompTIA A+ Server/Workstation Hardware & PSU/RAM Fault Isolation SOP',
      category: 'CompTIA A+ Hardware',
      contentType: 'sop',
      difficulty: 'Foundational',
      summary:
        'Systematic L1 hardware diagnostics for NOC monitoring stations, OLT management PCs, and POP rack servers experiencing no-POST, thermal throttling, or NIC drops.',
      steps: [
        'Power Rail Check: Verify AC wall outlet, UPS output voltage (220-230V AC), and PSU green standby LED before swapping motherboards.',
        'No-POST / Beep Code Isolation: Reseat DDR4/DDR5 RAM modules one stick at a time; clear CMOS jumper if BIOS hung after power surge.',
        'Storage & Thermal Triage: Check SMART reallocated sectors (smartctl -a /dev/sda) and verify rack intake temp stays below 27°C.',
        'NIC Link Negotiation Check: Inspect bent RJ45 pins, verify 1000BASE-T Full-Duplex (no 100Mbps half-duplex fallback), and test with known-good Cat6 patch cord.',
      ],
      tags: ['CompTIA A+', 'POST Diagnostics', 'Hardware', 'Field SOP'],
      updatedBy: 'System Engineer',
      updatedAt: now,
    },
    {
      id: 'acad-fld-02',
      trackId: 'field_aplus',
      title: 'Field Fiber Patch, Connector Hygiene & CPE Link-Down Checklist',
      category: 'Field Patch & CPE Triage',
      contentType: 'checklist',
      difficulty: 'Foundational',
      summary:
        'Pre-escalation field technician checklist for dirty SC/APC ferrules, bent drop cables, Ethernet negotiation faults, and CPE router WAN isolation (pair with Field Optical Calculator for dBm budget).',
      steps: [
        'Inspect SC/APC (Green) vs SC/UPC (Blue) connector match — never mate green angled APC directly into a blue flat UPC adapter (causes >4 dB loss + reflections).',
        'Clean both patch cord ferrule and OLT/ONU adapter port using a one-click 2.5mm dry fiber cleaner before re-measuring Rx power.',
        'Check minimum fiber bend radius (>30mm) inside TJ-Box and customer wall rosette to eliminate macro-bend attenuation.',
        'Test Cat5e/Cat6 patch cord between ONU LAN1 and Wi-Fi router WAN using cable tester (verify all 8 pins 1-to-8 for Gigabit; pins 1,2,3,6 minimum for 100M).',
        'Bypass customer Wi-Fi router and dial PPPoE directly from field laptop/tester to isolate CPE WAN port failure vs POP-side RADIUS fault.',
      ],
      tags: ['SC/APC', 'Patch Hygiene', 'CPE Triage', 'Field Checklist'],
      updatedBy: 'Head of Operations',
      updatedAt: now,
    },
  ];
}

export function createDefaultAcademyQuizQuestions(): AcademyQuizQuestion[] {
  return [
    // 1. MikroTik (3 questions)
    {
      id: 'aq-mt-1',
      trackId: 'mikrotik',
      prompt: 'Which TCP MSS clamping value is optimal for standard PPPoE connections running at MTU 1480 over IPv4?',
      options: ['1440 bytes', '1500 bytes', '1280 bytes', '1492 bytes'],
      correctOptionIndex: 0,
      explanation: 'IPv4 header (20B) + TCP header (20B) = 40 bytes overhead. 1480 - 40 = 1440 bytes maximum segment size.',
    },
    {
      id: 'aq-mt-2',
      trackId: 'mikrotik',
      prompt: 'In RouterOS v7, what happens when a BGP connection is established without configuring output.filter-chain?',
      options: [
        'No prefixes are advertised (default discard policy)',
        'All connected routes are automatically advertised',
        'Only default route 0.0.0.0/0 is advertised',
        'The BGP session cannot reach Established state',
      ],
      correctOptionIndex: 0,
      explanation: 'RouterOS v7 enforces RFC 8212 secure default behavior: without explicit filter rules, BGP discards announcements.',
    },
    {
      id: 'aq-mt-3',
      trackId: 'mikrotik',
      prompt: 'Which UDP port must be enabled under /radius incoming to allow instant billing CoA disconnect or speed change?',
      options: ['UDP 3799', 'UDP 1812', 'TCP 8728', 'UDP 161'],
      correctOptionIndex: 0,
      explanation: 'RFC 5176 Change of Authorization (CoA) and Packet of Disconnect (PoD) use UDP port 3799 on MikroTik.',
    },

    // 2. CCNA (3 questions)
    {
      id: 'aq-ccna-1',
      trackId: 'ccna',
      prompt: 'How many usable host IPv4 addresses are available inside a /28 corporate customer subnet?',
      options: ['14 usable hosts', '16 usable hosts', '6 usable hosts', '30 usable hosts'],
      correctOptionIndex: 0,
      explanation: 'A /28 has 2^(32-28) = 16 total addresses minus network and broadcast = 14 usable hosts.',
    },
    {
      id: 'aq-ccna-2',
      trackId: 'ccna',
      prompt: 'Two Cisco core routers over an NTTN link remain stuck in OSPF EXSTART/EXCHANGE state. What is the most probable root cause?',
      options: [
        'Interface IP MTU mismatch between peers',
        'OSPF Hello timer mismatch',
        'Missing passive-interface command',
        'Spanning-Tree root bridge election',
      ],
      correctOptionIndex: 0,
      explanation: 'MTU mismatches prevent DBD (Database Description) packets from completing negotiation, stalling peers in EXSTART/EXCHANGE.',
    },
    {
      id: 'aq-ccna-3',
      trackId: 'ccna',
      prompt: 'Which EtherChannel protocol is IEEE 802.3ad vendor-neutral and compatible between Cisco switches and MikroTik CRS switches?',
      options: ['LACP (mode active / passive)', 'PAgP (mode desirable / auto)', 'VTP v3', 'CDP'],
      correctOptionIndex: 0,
      explanation: 'LACP (IEEE 802.3ad) is the open standard supported across Cisco, MikroTik, Huawei, and Linux bonding.',
    },

    // 3. Linux (3 questions)
    {
      id: 'aq-lnx-1',
      trackId: 'linux',
      prompt: 'Which command validates FreeRADIUS 3 configuration syntax and prints full debug output without starting a background daemon?',
      options: ['freeradius -XC', 'systemctl reload freeradius', 'radtest -v', 'journalctl -f'],
      correctOptionIndex: 0,
      explanation: 'freeradius -XC runs configuration check (-C) in foreground debug mode (-X) so syntax or SQL errors surface immediately.',
    },
    {
      id: 'aq-lnx-2',
      trackId: 'linux',
      prompt: 'Which modern Linux command displays all listening TCP and UDP sockets along with owning process names?',
      options: ['ss -tulnp', 'df -hT', 'lsblk -f', 'dig +short'],
      correctOptionIndex: 0,
      explanation: 'ss -tulnp lists TCP (-t), UDP (-u), Listening (-l), numeric ports (-n), and processes (-p).',
    },
    {
      id: 'aq-lnx-3',
      trackId: 'linux',
      prompt: 'Before restarting sshd after disabling PasswordAuthentication in /etc/ssh/sshd_config, which safety command checks config syntax?',
      options: ['sshd -t', 'ssh-keygen -R', 'ufw reload', 'chmod 777 /etc/ssh'],
      correctOptionIndex: 0,
      explanation: 'sshd -t tests configuration file validity without interrupting existing SSH admin sessions.',
    },

    // 4. Windows Server 2022 (3 questions)
    {
      id: 'aq-win-1',
      trackId: 'windows',
      prompt: 'On a dual-DC Windows Server 2022 network, how should DC01 NIC DNS settings be configured for reliable AD replication?',
      options: [
        'Primary DNS = DC02 IP, Secondary DNS = 127.0.0.1 (loopback)',
        'Primary DNS = 8.8.8.8, Secondary DNS = 1.1.1.1',
        'Primary DNS = 127.0.0.1 only with no secondary',
        'Leave DNS blank and use DHCP',
      ],
      correctOptionIndex: 0,
      explanation: 'Pointing primary DNS to a partner DC and secondary to 127.0.0.1 prevents AD islanding during reboots.',
    },
    {
      id: 'aq-win-2',
      trackId: 'windows',
      prompt: 'Which Windows Server 2022 command quickly summarizes Active Directory replication errors across all domain controllers?',
      options: ['repadmin /replsummary', 'ipconfig /flushdns', 'netstat -an', 'gpupdate /force'],
      correctOptionIndex: 0,
      explanation: 'repadmin /replsummary reports replication deltas, failure counts, and source/destination DC status.',
    },
    {
      id: 'aq-win-3',
      trackId: 'windows',
      prompt: 'In Windows DHCP Failover, what does MCLT (Maximum Client Lead Time) control?',
      options: [
        'Additional lease time granted when communication with the partner DHCP server is interrupted',
        'Maximum number of VLANs a Windows server can route',
        'Minimum length of Active Directory passwords',
        'DNS cache TTL for external queries',
      ],
      correctOptionIndex: 0,
      explanation: 'MCLT defines the temporary lease window a surviving DHCP failover node can safely hand out during partner outage.',
    },

    // 5. AWS Cloud (3 questions)
    {
      id: 'aq-aws-1',
      trackId: 'aws',
      prompt: 'Which S3 feature protects offsite MikroTik & billing backups from deletion even if an admin IAM key is compromised by ransomware?',
      options: [
        'S3 Versioning + Object Lock (Compliance Mode)',
        'S3 Public Read ACL',
        'AWS CloudFront Edge Caching',
        'EC2 Auto Scaling Group',
      ],
      correctOptionIndex: 0,
      explanation: 'S3 Object Lock in Compliance Mode prevents any user (even root) from deleting or overwriting backup objects before retention expires.',
    },
    {
      id: 'aq-aws-2',
      trackId: 'aws',
      prompt: 'Why should an ISP configure BOTH tunnels of an AWS Site-to-Site IPsec VPN connection with eBGP?',
      options: [
        'AWS periodically performs endpoint maintenance on one tunnel at a time, so dual tunnels prevent downtime',
        'Single tunnels only support IPv6 traffic',
        'AWS blocks UDP traffic unless two tunnels are active',
        'BGP requires at least 4 tunnels to establish',
      ],
      correctOptionIndex: 0,
      explanation: 'AWS guarantees VPN SLA only when both redundant endpoints are configured for automatic failover.',
    },
    {
      id: 'aq-aws-3',
      trackId: 'aws',
      prompt: 'Which AWS region typically offers the lowest network latency (~32–42ms) for Bangladesh ISP cloud backups and secondary RADIUS?',
      options: ['ap-southeast-1 (Singapore)', 'us-east-1 (N. Virginia)', 'eu-west-2 (London)', 'sa-east-1 (Sao Paulo)'],
      correctOptionIndex: 0,
      explanation: 'Bangladesh submarine cables (SEA-ME-WE 4/5) connect directly into Singapore IX/Equinix SG hubs.',
    },

    // 6. IT Security & Ethical Hacking (3 questions)
    {
      id: 'aq-sec-1',
      trackId: 'security',
      prompt: 'Why should volumetric UDP DNS/NTP amplification drop rules be placed in MikroTik /ip firewall raw instead of /ip firewall filter?',
      options: [
        'Raw prerouting drops packets before connection tracking consumes CPU and RAM',
        'Filter rules cannot inspect UDP ports',
        'Raw rules automatically encrypt traffic with IPsec',
        'Filter rules only apply to IPv6',
      ],
      correctOptionIndex: 0,
      explanation: 'Bypassing conntrack in /ip firewall raw protects router memory and CPU during high-PPS DDoS floods.',
    },
    {
      id: 'aq-sec-2',
      trackId: 'security',
      prompt: 'Which management protocol on a core MikroTik router is most dangerous if left exposed on WAN interface 0.0.0.0/0?',
      options: [
        'Telnet (23), Plain HTTP (80), and unrestricted Winbox (8291)',
        'ICMP Echo Reply rate-limited to 5/sec',
        'BGP TCP 179 with MD5 auth restricted to IIG peer IP',
        'BDIX peering over dedicated VLAN',
      ],
      correctOptionIndex: 0,
      explanation: 'Management services must never be open to the public internet; restrict to Management VLAN or encrypted VPN.',
    },
    {
      id: 'aq-sec-3',
      trackId: 'security',
      prompt: 'What is the primary purpose of disabling MAC-Winbox / Neighbor Discovery on subscriber-facing OLT ports?',
      options: [
        'Prevent L2 discovery and lateral management attacks from compromised customer CPEs',
        'Increase PPPoE download speeds by 50%',
        'Fix fiber optical attenuation',
        'Enable IPv6 SLAAC',
      ],
      correctOptionIndex: 0,
      explanation: 'Exposing L2 discovery/MAC-Winbox toward access ports lets compromised hosts enumerate and brute-force core routers.',
    },

    // 7. CompTIA A+ & Field Troubleshooting (3 questions)
    {
      id: 'aq-fld-1',
      trackId: 'field_aplus',
      prompt: 'What happens if a field technician plugs a green SC/APC fiber patch cord directly into a blue SC/UPC adapter?',
      options: [
        'Severe insertion loss (>4 dB), high back-reflection, and possible ceramic ferrule damage',
        'Link negotiates at 10G automatically',
        'Zero signal loss because both use 2.5mm ferrules',
        'It converts GPON to EPON',
      ],
      correctOptionIndex: 0,
      explanation: 'APC has an 8-degree angled polish while UPC is flat; mating them creates an air gap causing high loss and reflections.',
    },
    {
      id: 'aq-fld-2',
      trackId: 'field_aplus',
      prompt: 'In T568B RJ45 Ethernet wiring, which exact pin colors occupy Pins 1, 2, 3, and 6 (the 100BASE-TX data pairs)?',
      options: [
        'White-Orange (1), Orange (2), White-Green (3), Green (6)',
        'White-Blue (1), Blue (2), White-Brown (3), Brown (6)',
        'Orange (1), Green (2), Blue (3), Brown (6)',
        'White-Green (1), Green (2), White-Brown (3), Brown (6)',
      ],
      correctOptionIndex: 0,
      explanation: 'T568B uses Orange pair on 1-2 and Green pair split across 3 and 6 (with Blue on 4-5 and Brown on 7-8).',
    },
    {
      id: 'aq-fld-3',
      trackId: 'field_aplus',
      prompt: 'An ONU shows solid green PON light and healthy Rx optical power, yet the customer Wi-Fi router cannot authenticate PPPoE. What is the fastest field isolation step?',
      options: [
        'Plug field laptop directly into ONU LAN1 and dial the PPPoE credentials to isolate CPE WAN failure',
        'Replace the street-level 1:16 optical splitter immediately',
        'Re-splice the main OLT uplink fiber',
        'Reboot the national BGP core router',
      ],
      correctOptionIndex: 0,
      explanation: 'Bypassing the customer Wi-Fi router immediately separates CPE router/cable faults from OLT/RADIUS issues.',
    },
  ];
}

export function createDefaultAcademyCertifications(): AcademyCertificationRecord[] {
  const now = Date.now();
  return [
    {
      id: 'acert-01',
      staffId: 'stf-noc-01',
      staffName: 'Sadia Afrin',
      employeeCode: 'NOC-01',
      role: 'noc',
      trackId: 'mikrotik',
      scorePct: 100,
      passingPct: 70,
      correctCount: 3,
      totalQuestions: 3,
      passed: true,
      completedAt: new Date(now - 3 * 86400_000).toISOString(),
    },
    {
      id: 'acert-02',
      staffId: 'stf-noc-01',
      staffName: 'Sadia Afrin',
      employeeCode: 'NOC-01',
      role: 'noc',
      trackId: 'ccna',
      scorePct: 100,
      passingPct: 70,
      correctCount: 3,
      totalQuestions: 3,
      passed: true,
      completedAt: new Date(now - 2 * 86400_000).toISOString(),
    },
    {
      id: 'acert-03',
      staffId: 'stf-eng-01',
      staffName: 'Rafiqul Islam',
      employeeCode: 'ENG-04',
      role: 'engineer',
      trackId: 'field_aplus',
      scorePct: 100,
      passingPct: 70,
      correctCount: 3,
      totalQuestions: 3,
      passed: true,
      completedAt: new Date(now - 4 * 86400_000).toISOString(),
    },
    {
      id: 'acert-04',
      staffId: 'stf-eng-01',
      staffName: 'Rafiqul Islam',
      employeeCode: 'ENG-04',
      role: 'engineer',
      trackId: 'mikrotik',
      scorePct: 67,
      passingPct: 70,
      correctCount: 2,
      totalQuestions: 3,
      passed: false,
      completedAt: new Date(now - 1 * 86400_000).toISOString(),
    },
  ];
}

export function createDefaultAcademyChecklistProgress(): AcademyChecklistProgress[] {
  return [];
}
