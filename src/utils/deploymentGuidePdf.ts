import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface DeploymentGuideConfig {
  companyName?: string;
  portalDomain?: string;
  supportHotline?: string;
  supportEmail?: string;
  vpsIpPlaceholder?: string;
  generatedDate?: string;
}

export function downloadCompleteSetupGuidePdf(config: DeploymentGuideConfig = {}): string {
  const company = (config.companyName || 'SkilCoreOSS / FiberCore').trim();
  const domain = (config.portalDomain || 'skilcoreoss.com').trim().replace(/^https?:\/\//, '');
  const hotline = (config.supportHotline || '+880 1700-000000').trim();
  const email = (config.supportEmail || 'noc@skilcoreoss.com').trim();
  const dateStr = config.generatedDate || new Date().toISOString().slice(0, 10);

  // A4 Portrait Technical Handbook (210 x 297 mm)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const W = 210;
  const H = 297;
  const M = 14;
  const TOTAL_PAGES = 8;

  const C = {
    navy: [10, 18, 34] as [number, number, number],
    slateDark: [15, 23, 42] as [number, number, number],
    slate: [51, 65, 85] as [number, number, number],
    muted: [100, 116, 139] as [number, number, number],
    border: [203, 213, 225] as [number, number, number],
    surface: [248, 250, 252] as [number, number, number],
    codeBg: [15, 23, 42] as [number, number, number],
    codeText: [226, 232, 240] as [number, number, number],
    amber: [217, 119, 6] as [number, number, number],
    amberBg: [254, 243, 199] as [number, number, number],
    cyan: [2, 132, 199] as [number, number, number],
    emerald: [5, 150, 105] as [number, number, number],
    emeraldBg: [209, 250, 229] as [number, number, number],
  };

  const drawPageChrome = (pageNum: number, chapterLabel: string, title: string, subtitle: string) => {
    // Top bar
    doc.setFillColor(...C.navy);
    doc.rect(0, 0, W, 28, 'F');
    doc.setFillColor(...C.cyan);
    doc.rect(0, 28, W, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(56, 189, 248);
    doc.text(chapterLabel.toUpperCase(), M, 9);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(title, M, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(subtitle, M, 23.5);

    // Footer
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.25);
    doc.line(M, H - 12, W - M, H - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.muted);
    doc.text(`${company} · Master Hosting, Domain & MikroTik Engineering Playbook`, M, H - 7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...C.cyan);
    doc.text(`Page ${pageNum} of ${TOTAL_PAGES}`, W - M, H - 7, { align: 'right' });
  };

  const drawSectionHeading = (y: number, num: string, text: string): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...C.cyan);
    doc.text(num, M, y);
    doc.setTextColor(...C.slateDark);
    doc.text(text, M + 8, y);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.25);
    doc.line(M, y + 2, W - M, y + 2);
    return y + 7;
  };

  const drawCodeBlock = (y: number, label: string, lines: string[]): number => {
    const lineH = 4.1;
    const boxH = 8 + lines.length * lineH + 3;
    doc.setFillColor(...C.codeBg);
    doc.roundedRect(M, y, W - M * 2, boxH, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(56, 189, 248);
    doc.text(label, M + 4, y + 5);

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.codeText);
    lines.forEach((line, idx) => {
      doc.text(line, M + 4, y + 10 + idx * lineH);
    });
    return y + boxH + 5;
  };

  const drawCallout = (
    y: number,
    title: string,
    body: string,
    tone: 'amber' | 'emerald' = 'amber'
  ): number => {
    const bodyLines = doc.splitTextToSize(body, W - M * 2 - 8);
    const boxH = 8 + bodyLines.length * 4 + 3;
    doc.setFillColor(...(tone === 'amber' ? C.amberBg : C.emeraldBg));
    doc.roundedRect(M, y, W - M * 2, boxH, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...(tone === 'amber' ? C.amber : C.emerald));
    doc.text(title, M + 4, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C.slateDark);
    doc.text(bodyLines, M + 4, y + 10.5);
    return y + boxH + 5;
  };

  // =========================================================================
  // PAGE 1: COVER + COMPLETE ROLE & PORTAL ARCHITECTURE
  // =========================================================================
  doc.setFillColor(...C.navy);
  doc.rect(0, 0, W, 62, 'F');
  doc.setFillColor(...C.amber);
  doc.rect(0, 62, W, 1.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(251, 191, 36);
  doc.text('COMPLETE DEPLOYMENT, HOSTING, DOMAIN & MIKROTIK PLAYBOOK', M, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text(`${company} Master Guide`, M, 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  const intro = doc.splitTextToSize(
    'Step-by-step manual covering VPS Server Hosting, Multi-Tenant Domain & SSL DNS, Zero-Downtime MikroTik Core BNG & FreeRADIUS integration, 22+ Brand OLT EMS, Payment/SMS Vaults, and Daily Operations for all 12 ISP Roles & 4 Vendor Roles.',
    W - M * 2
  );
  doc.text(intro, M, 37);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Platform Host: ${domain}  |  Support: ${hotline}  |  ${email}  |  Updated: ${dateStr}`, M, 56);

  let y = 72;
  y = drawSectionHeading(y, '01.', 'Complete Multi-Role Portal Architecture (12 ISP Roles + 4 Vendor Roles)');

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Portal / Role', 'URL Route', 'Who Uses It & Core Responsibilities']],
    body: [
      ['Public SaaS Storefront', '/', 'Prospective ISPs: Pricing tiers, ROI calculator, 48h Email Demo, Single Reseller order'],
      ['Master Owner Console', '/master-owner', 'SaaS Owner + 4 Vendor Roles (Accounts, Marketing, Installer, Helpdesk) + 2FA'],
      ['Head Ops / ISP MD', '/head', 'Multi-POP P&L, Churn Radar, Client Approvals, Audit Trail, Monthly Cron, POS Branding'],
      ['System Admin & BNG', '/system', 'MikroTik Pool, Live RADIUS Sandbox, BDIX/IIG Routing, CGNAT, RPZ DNS, Vault Keys'],
      ['24/7 NOC Engineering', '/noc', '22+ Brand OLT EMS, 1-Click Auto-Sync ONU, Keyless GIS Fiber Map, OTDR, Outage Broadcast'],
      ['Field Engineer / Splicer', '/engr', 'POP-Locked Jobs, Offline Sync Queue, Splitter Calculator, Optical Power & Stock Deduct'],
      ['MAC & Corporate B2B (x4)', '/marketing & /engr', 'MAC Marketing, MAC Engineer, Corporate Marketing, Corporate Engineer (Feasibility -> UAT -> BGP)'],
      ['Reseller / Call Center', '/reseller /callcenter', 'Prepaid Wallet + Credit Freeze; Caller Optical Lookup, 24h/48h Grace Unlock, Push Dispatch'],
      ['ABX Staff Biometric ERP', '/staff-erp', 'ZKTeco/Hikvision ADMS Attendance, Mobile GPS, HR Payroll, Serial CBAS (Admin->Accounts->DGM)'],
      ['Client & Corporate Self-Care', '/client /corporate-client', 'Home Subscriber Pay/Wi-Fi; Corporate DIA SLA Uptime, Bandwidth & Bilingual Mushak 6.3 PDF'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 42 },
      1: { font: 'courier', textColor: C.cyan, cellWidth: 34 },
    },
  });

  // Footer on Page 1
  doc.setDrawColor(...C.border);
  doc.line(M, H - 12, W - M, H - 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.muted);
  doc.text(`${company} · Master Hosting, Domain & MikroTik Engineering Playbook`, M, H - 7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.cyan);
  doc.text(`Page 1 of ${TOTAL_PAGES}`, W - M, H - 7, { align: 'right' });

  // =========================================================================
  // PAGE 2: VPS HOSTING & PRODUCTION SERVER DEPLOYMENT
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    2,
    'Chapter 01 · Server Hosting & Deployment',
    'How to Host the Platform on Your Own VPS or Cloud Server',
    'Production Node.js 20 LTS setup, PM2 background service, required firewall ports & encrypted backups'
  );

  y = 37;
  y = drawSectionHeading(y, '1.1', 'Recommended VPS Sizing & Operating System');

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Deployment Scale', 'vCPU & RAM', 'Storage', 'Recommended OS & Runtime']],
    body: [
      ['Starter (1–5 ISPs / <5k ONUs)', '2 vCPU · 4 GB RAM', '50 GB NVMe', 'Ubuntu 22.04 / 24.04 LTS · Node.js 20 LTS'],
      ['Growth SaaS (5–30 ISPs / <30k ONUs)', '4 vCPU · 8 GB RAM', '100 GB NVMe', 'Ubuntu 24.04 LTS · Node.js 20 + PM2 + Nginx'],
      ['National Carrier (30+ ISPs / FreeRADIUS)', '8 vCPU · 16 GB RAM', '250 GB NVMe', 'Ubuntu 24.04 + Dedicated FreeRADIUS + WireGuard'],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '1.2', 'Step-by-Step Ubuntu VPS Installation Commands');

  y = drawCodeBlock(y, 'LINUX TERMINAL (SSH AS ROOT / SUDO USER)', [
    '# 1. Update OS and install Node.js 20 LTS, Nginx, Certbot & PM2',
    'sudo apt update && sudo apt upgrade -y',
    'curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -',
    'sudo apt install -y nodejs nginx certbot python3-certbot-nginx ufw',
    'sudo npm install -g pm2',
    '',
    '# 2. Upload or clone your project folder into /var/www/skilcore-oss',
    'cd /var/www/skilcore-oss',
    'npm install --include=dev',
    'npm run build          # Compiles the production React bundle into /dist',
    '',
    '# 3. Start backend & built frontend on Port 3000 with PM2 auto-restart',
    'NODE_ENV=production PORT=3000 pm2 start "npx tsx server.ts" --name skilcore-oss',
    'pm2 save && pm2 startup',
  ]);

  y = drawSectionHeading(y, '1.3', 'Required Server Firewall Ports (UFW & Cloud Security Group)');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Port / Protocol', 'Service', 'Rule / Access Scope']],
    body: [
      ['TCP 80 & 443', 'Nginx HTTPS & Let\'s Encrypt SSL', 'Open to Public (0.0.0.0/0) — Serves web portals & webhooks'],
      ['TCP 3000', 'Internal Node.js App (server.ts)', 'Keep localhost only (127.0.0.1); proxied safely via Nginx'],
      ['TCP 8728 / 8729', 'MikroTik RouterOS API / API-SSL', 'Outbound from VPS to client MikroTik IP or WireGuard tunnel'],
      ['UDP 1812 / 1813', 'FreeRADIUS Auth & Accounting', 'Allow only from client MikroTik public/VPN IPs'],
      ['UDP 51820', 'WireGuard VPN Hub (Optional)', 'Allows routers behind CGNAT / private IP to link cleanly'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: { 0: { font: 'courier', fontStyle: 'bold', cellWidth: 34, textColor: C.cyan } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  drawCallout(
    y,
    'Zero-Config Keys & Automatic Database Persistence',
    'All data persists automatically inside data/portal-db.json (or PostgreSQL/Firestore if configured). You do NOT need to manually edit .env for SSLCommerz, Resend Email, ADMS Biometric, or Telegram — configure them live inside /master-owner -> Secrets & Gateways.',
    'emerald'
  );

  // =========================================================================
  // PAGE 3: DOMAIN, WILDCARD SUBDOMAINS, CLOUDFLARE & NGINX SSL
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    3,
    'Chapter 02 · Domain, DNS & White-Label SSL',
    'How to Connect Your Main Domain & Client Custom Domains',
    'Serve unlimited white-label ISP subdomains (*.yourdomain.com) and client CNAME domains on 1 server'
  );

  y = 37;
  y = drawSectionHeading(y, '2.1', 'How Multi-Tenant Custom Domain Routing Works');
  const domainNote = doc.splitTextToSize(
    `When a browser visits https://portal.clientisp.com or https://alpha.${domain}, the server inspects the HTTP Host header and automatically loads that ISP's logo, brand colors, database slice, custom pricing, and SSL portal — zero duplicate servers required.`,
    W - M * 2
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...C.slate);
  doc.text(domainNote, M, y);
  y += domainNote.length * 4.2 + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['DNS Record Type', 'Host / Name', 'Target / Value', 'Purpose']],
    body: [
      ['A Record', '@', 'YOUR_VPS_PUBLIC_IP', `Main SaaS homepage (${domain})`],
      ['A Record', '*', 'YOUR_VPS_PUBLIC_IP', `Wildcard subdomains (client1.${domain})`],
      ['CNAME (Client DNS)', 'portal', `${domain}`, 'Client custom domain: portal.clientisp.com'],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 34 },
      1: { font: 'courier', cellWidth: 26, textColor: C.cyan },
      2: { font: 'courier', cellWidth: 46 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '2.2', 'Nginx Reverse Proxy + SSL Configuration (/etc/nginx/sites-available/skilcore)');

  y = drawCodeBlock(y, 'NGINX CONFIGURATION (COPY & SAVE AS /etc/nginx/sites-available/skilcore)', [
    'server {',
    '    listen 80;',
    `    server_name ${domain} *.${domain} portal.clientisp.com;`,
    '    client_max_body_size 25M;   # Supports CSV migrations, firmware & KYC uploads',
    '',
    '    location / {',
    '        proxy_pass http://127.0.0.1:3000;',
    '        proxy_http_version 1.1;',
    '        proxy_set_header Upgrade $http_upgrade;',
    '        proxy_set_header Connection "upgrade";',
    '        proxy_set_header Host $host;',
    '        proxy_set_header X-Real-IP $remote_addr;',
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '        proxy_set_header X-Forwarded-Proto $scheme;',
    '        proxy_read_timeout 120s;',
    '    }',
    '}',
    '',
    '# Enable site & install free Auto-Renewing HTTPS SSL:',
    'sudo ln -s /etc/nginx/sites-available/skilcore /etc/nginx/sites-enabled/',
    'sudo nginx -t && sudo systemctl reload nginx',
    `sudo certbot --nginx -d ${domain} -d www.${domain}`,
  ]);

  drawCallout(
    y,
    'Step 3 in Master Owner Console: Activate Client Branding',
    'Once the client adds CNAME (portal -> yourdomain.com) in Cloudflare or cPanel, open /master-owner -> Tenants & Licenses -> Add/Edit Tenant, enter "portal.clientisp.com" in Custom Domain, upload their logo, and generate their Domain-Locked License Key.',
    'amber'
  );

  // =========================================================================
  // PAGE 4: ZERO-DOWNTIME MIKROTIK CORE BNG & FREERADIUS SETUP
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    4,
    'Chapter 03 · MikroTik Core BNG & FreeRADIUS',
    'How to Connect MikroTik Routers Without Dropping Live Users',
    'Idempotent RouterOS v6/v7 terminal script, WireGuard VPN for private IPs & RADIUS PPPoE sync'
  );

  y = 37;
  y = drawSectionHeading(y, '3.1', 'Zero-Downtime MikroTik Onboarding Workflow');
  const mikSteps = [
    '1. Open /system -> Core BNG & MikroTik Router Pool -> Click "+ Add MikroTik Router" and enter Router Name, POP Zone, and Management IP (or WireGuard VPN IP).',
    '2. Generate the 1-Click Idempotent RouterOS Script inside the portal, or use the standardized production script below inside Winbox -> New Terminal.',
    '3. Notice: This script NEVER touches existing PPPoE active sessions, bridge ports, or NAT rules. It only creates a scoped API group/user and locks API port 8728 to your server IP.',
    '4. Click "Test Connection & Sync" in /system (or test safely inside Live RADIUS/MikroTik Sandbox Tester) to pull live CPU, RAM, active PPPoE count, and interface graphs.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...C.slateDark);
  mikSteps.forEach((s) => {
    const lines = doc.splitTextToSize(s, W - M * 2);
    doc.text(lines, M, y);
    y += lines.length * 4 + 2;
  });

  y += 2;
  y = drawSectionHeading(y, '3.2', 'Copy-Paste MikroTik RouterOS v6 / v7 Terminal Commands');

  y = drawCodeBlock(y, 'WINBOX -> NEW TERMINAL (SAFE IDEMPOTENT SETUP)', [
    '# A. Create scoped API permission group & automation user',
    '/user group add name=oss-api policy=read,write,api,test,sensitive,!ftp,!reboot',
    '/user add name=oss_sync group=oss-api password="CHANGE_STRONG_API_PASS" comment="SkilCoreOSS API"',
    '',
    '# B. Enable RouterOS API & restrict exclusively to your VPS / WireGuard IP',
    '/ip service set api disabled=no port=8728 address=YOUR_VPS_PUBLIC_IP/32',
    '/ip service set api-ssl disabled=no port=8729 address=YOUR_VPS_PUBLIC_IP/32',
    '',
    '# C. Optional: FreeRADIUS PPPoE Auth & Accounting (CoA / Auto-Disconnect on expiry)',
    '/radius add service=ppp,hotspot address=YOUR_VPS_PUBLIC_IP secret="YOUR_RADIUS_SECRET" timeout=3000ms',
    '/radius incoming set accept=yes port=3799',
    '/ppp aaa set use-radius=yes accounting=yes interim-update=00:05:00',
    '',
    '# D. Optional: Walled Garden Redirect for Expired PPPoE Pool (pppoe-expired -> Payment Portal)',
    '/ip firewall address-list add list=EXPIRED_USERS address=10.99.0.0/16 comment="Suspended Pool"',
    '/ip firewall nat add chain=dstnat src-address-list=EXPIRED_USERS protocol=tcp dst-port=80 action=redirect to-ports=8080',
  ]);

  y = drawSectionHeading(y, '3.3', 'What If the MikroTik Has No Public IP (Behind Upstream NAT)?');
  drawCallout(
    y,
    'Use WireGuard Tunnel (RouterOS v7 Built-In) or SSTP/L2TP Bridge',
    'On RouterOS v7, create a WireGuard peer pointing to YOUR_VPS_PUBLIC_IP:51820 (e.g. Tunnel IP 10.200.10.2/24 on MikroTik, Server 10.200.10.1/24). Register 10.200.10.2 in /system -> MikroTik Router Pool. Your portal will talk to the router over encrypted WireGuard with <5ms overhead.',
    'emerald'
  );

  // =========================================================================
  // PAGE 5: 22+ BRAND OLT EMS & KEYLESS FTTX FIBER GIS SETUP
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    5,
    'Chapter 04 · 22+ Brand OLT EMS & FTTx Fiber GIS',
    'OLT Onboarding, 1-Click ONU Auto-Naming & Optical GIS Mapping',
    'Monitor GPON/EPON Rx dBm, Dying Gasp vs Fiber Cut alarms, and map Splitters without Google Maps fees'
  );

  y = 37;
  y = drawSectionHeading(y, '4.1', 'Supported Multi-Vendor OLT Matrix (22+ Hardware Profiles)');

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['OLT Brand Family', 'Models Supported', 'Management Protocol', 'Auto-Telemetry Features']],
    body: [
      ['VSOL / C-DATA / BDCOM', 'V1600G/D, FD16xx, P3310/GP3600', 'SNMP v2c/v3 + Telnet/SSH', 'Rx/Tx dBm, ONU MAC, Temperature, Port State'],
      ['Huawei / ZTE Carrier', 'MA5608T/MA5800, C300/C320/C600', 'SNMP + Encrypted CLI', 'GPON Optical Budget, Dying Gasp vs LOSi'],
      ['FiberHome / Raisecom / Others', 'AN5516, ISCOM, Syrotech, Netlink', 'SNMP + Web/SSH Vault', '1-Click Console Login + Auto-Sync ONU Labels'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '4.2', 'Step-by-Step OLT & ONU Setup Inside /noc');
  const oltSteps = [
    'Step 1 (Set Encryption Key): Ensure Master Owner -> Secrets & Gateways has a 256-bit OLT Encryption Key saved (auto-generated on first boot).',
    'Step 2 (Add OLT Chassis): Open /noc -> OLT & ONU Optical Monitor -> Click "+ Add OLT". Choose Vendor Brand, OLT Management IP, SNMP Read Community (e.g. public), and Console SSH/Telnet user & password.',
    'Step 3 (1-Click Auto-Sync ONU Descriptions): Click "Auto-Sync ONU Descriptions". The system correlates PPPoE active MAC / Serial numbers and renames every ONU across your OLT ports to: CustID_Username_Phone_Zone.',
    'Step 4 (Optical Power Alerts): Any ONU dropping below -27.5 dBm triggers an amber warning; -40 dBm with Dying Gasp indicates subscriber power off, while LOS without Dying Gasp dispatches a Fiber Cut ticket to /engr.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...C.slateDark);
  oltSteps.forEach((s) => {
    const lines = doc.splitTextToSize(s, W - M * 2);
    doc.text(lines, M, y);
    y += lines.length * 4 + 2;
  });

  y += 2;
  y = drawSectionHeading(y, '4.3', 'Keyless FTTx Fiber GIS & Field Offline Sync');
  drawCallout(
    y,
    'Zero Google Maps API Costs + Field Offline Queue',
    'Our FTTx GIS Map runs natively on Esri Satellite & OpenStreetMap layers with zero paid API keys. Drop OLT nodes, TJ Boxes, and 1:8 / 1:16 / 1:32 Splitters directly on coordinates, trace cumulative dB loss to the ONU, and let field splicers work offline in basements — queued jobs auto-sync to /noc when signal returns.',
    'emerald'
  );

  // =========================================================================
  // PAGE 6: PAYMENT WEBHOOKS, BANGLADESH SMS, RESEND EMAIL & ADMS BIOMETRIC
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    6,
    'Chapter 05 · Gateways, Webhooks, SMS & Biometric ADMS',
    'Zero-Code Secrets Vault: Payments, Email, SMS, WhatsApp & ZKTeco',
    'Configure all production integrations safely inside /master-owner -> Secrets & Gateways without touching code'
  );

  y = 37;
  y = drawSectionHeading(y, '5.1', 'Production Gateway & Webhook Endpoint Reference');

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Integration', 'Where to Configure', 'Endpoint / Callback / Notes']],
    body: [
      ['SSLCommerz / bKash / Nagad', '/master-owner or /system Vault', `IPN URL: https://${domain}/api/billing/webhook (HMAC verified)`],
      ['Bangladesh SMS Gateways', 'Tenant Vault -> SMS Provider', 'Supports BulkSMSBD, SSL Wireless, GreenWeb, MiMSMS, AlphaSMS'],
      ['Resend Automated Email', 'Secrets Vault -> Resend API Key', 'Sends 48h Demo Passwords & Monthly Mushak 6.3 Corporate Invoices'],
      ['ZKTeco / Hikvision ADMS', 'Secrets Vault -> ADMS Secret', `Push URL: https://${domain}/api/ops/adms/cdata (Header/Secret)`],
      ['Telegram & WhatsApp Alerts', 'Secrets Vault -> Messaging', 'Instant NOC Fiber Cut alerts, Reseller Top-up & Field Push Dispatch'],
      ['Live RADIUS / Hardware Test', '/system -> RADIUS Sandbox', 'SSRF-safe tester for FreeRADIUS UDP 1812, MikroTik API, OLT SNMP'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.4, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 44 },
      1: { cellWidth: 44, textColor: C.cyan },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '5.2', 'Automated Resend Email & Monthly Corporate Mushak 6.3 Dispatch');
  const emailNotes = [
    '1. Create a free/paid account at resend.com, verify your sending domain (add SPF & DKIM TXT records in Cloudflare/cPanel DNS), and generate an API key (starts with re_...).',
    '2. Paste the key into /master-owner -> Secrets & Gateways -> Resend Email API Key and save.',
    '3. Result A: Public visitors who request a Demo on / immediately receive their temporary /head & /system credentials in their inbox.',
    '4. Result B: Inside /head -> Automated Billing Scheduler, clicking "Dispatch Monthly Corporate Invoices & Mushak 6.3" emails VAT-compliant B2B bills to all corporate billing contacts automatically (running safely in Sandbox preview when no key is saved).',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...C.slateDark);
  emailNotes.forEach((s) => {
    const lines = doc.splitTextToSize(s, W - M * 2);
    doc.text(lines, M, y);
    y += lines.length * 4 + 2;
  });

  y += 2;
  y = drawSectionHeading(y, '5.3', 'ZKTeco / Hikvision ADMS Biometric Device Push Setup');
  drawCodeBlock(y, 'BIOMETRIC TERMINAL ADMS / PUSH SERVER SETTINGS', [
    `Server Mode     : ADMS / Cloud Push`,
    `Server Domain   : ${domain}  (HTTPS Port 443)`,
    `Request Path    : /api/ops/adms/cdata`,
    `Auth Secret     : Match the "ADMS Biometric Secret" saved in /master-owner Vault`,
    `Result          : Punches sync live to /staff-erp Attendance + GPS check-in validation`,
  ]);

  // =========================================================================
  // PAGE 7: DAILY OPERATIONS, EXPRESS MIGRATION, MAC & CORPORATE B2B
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    7,
    'Chapter 06 · Daily ISP, MAC/Corporate B2B & ABX ERP SOP',
    'Running Billing Cron, Express Migration, B2B Pipelines & Staff ERP',
    'Standard Operating Procedure for scaling ISPs with dedicated MAC, Corporate DIA & HR/Accounts teams'
  );

  y = 37;
  y = drawSectionHeading(y, '6.1', '1-Hour Express Migration & Parallel Run Verification');
  const migSteps = [
    '1. Export active subscribers from legacy Excel / ISP billing software / MikroTik /ppp secret as CSV.',
    '2. Open /master-owner -> Express Migration Wizard (or /system Import), upload CSV, map columns (Username, Package, Price, Expiry, Phone, POP), and dry-run duplicate check.',
    '3. Run Parallel Run Reconciliation for 24-48 hours comparing legacy PPPoE active counts and bKash collection totals against the portal before switching final auto-cutoff.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...C.slateDark);
  migSteps.forEach((s) => {
    const lines = doc.splitTextToSize(s, W - M * 2);
    doc.text(lines, M, y);
    y += lines.length * 4 + 2;
  });

  y += 2;
  y = drawSectionHeading(y, '6.2', 'MAC Wholesale & Corporate DIA Enterprise Division (4 Specialized Roles)');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['B2B Division Role', 'Dedicated Stage & Capabilities']],
    body: [
      ['MAC Marketing', 'Area expansion pitch, MAC reseller onboarding quotas, wholesale Mbps slabs & deposit tracking'],
      ['MAC Engineer', 'Layer-2 / VLAN / PPPoE pool isolation per MAC partner, OLT port allocation & bandwidth shaping'],
      ['Corporate Marketing', 'Corporate Lead -> Feasibility Survey -> Commercial Offer PDF -> Purchase Order (PO) -> KAM Commission'],
      ['Corporate Engineer', 'NTTN Last-Mile check, /29 Public IPv4 & Dual-Path BGP/IIG/BDIX mix, UAT Sign-off -> Auto MRC'],
      ['/corporate-client Portal', 'Enterprise self-portal: 99.95% SLA live gauge, circuit RX/TX telemetry & Bangla/English Mushak 6.3 PDF'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 44, textColor: C.cyan } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '6.3', 'ABX Staff ERP (/staff-erp) & Monthly Billing Scheduler');
  drawCallout(
    y,
    'Zero-Leakage Cash & Holiday-Protected Billing',
    'In /head -> Billing Scheduler: enable Friday & Govt Holiday Auto-Cutoff Skip, schedule T-3 / T-1 / Due-Day SMS/Push reminders, and print custom 80mm/58mm POS slips. In /staff-erp: every CBAS cash voucher or conveyance bill passes a strict serial chain: System Admin -> Accounts -> DGM Final Sign-Off.',
    'amber'
  );

  // =========================================================================
  // PAGE 8: MASTER OWNER BUSINESS PLAYBOOK & 15-MINUTE CLIENT PITCH
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawPageChrome(
    8,
    'Chapter 07 · Master Owner Governance & Live Sales Playbook',
    'Managing Vendor Team Roles, 2FA & Closing New ISP Clients Fast',
    'Delegate operations safely across 4 Vendor Staff Roles and present the live platform in 15 minutes'
  );

  y = 37;
  y = drawSectionHeading(y, '7.1', 'Master Owner 4 Vendor Team Roles & 2FA Security');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Vendor Staff Role', 'Controlled From /master-owner', 'Permitted Duties (Scoped Access)']],
    body: [
      ['Vendor Accounts', 'Set User ID & Password in Access Control', 'Approve tenant license renewals, verify bKash/Nagad/Bank TrxIDs, Single Reseller orders, SaaS invoices'],
      ['Vendor Marketing', 'Set User ID & Password in Access Control', 'Follow up public Demo Leads, send 7-day evaluation links, manage Sales CRM pipeline'],
      ['Vendor Installer', 'Set User ID & Password in Access Control', 'Run Express Migration CSV onboarding, MikroTik/OLT integration & White-Label DNS setup'],
      ['Vendor Helpdesk', 'Set User ID & Password in Access Control', 'Assist tenant ISPs via support desk & review audit/diagnostic status safely'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.4, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 38, textColor: C.cyan } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  y = drawSectionHeading(y, '7.2', '15-Minute Winning Client Presentation Flow (Use With Executive PDF Deck)');

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Time', 'What to Show Live', 'Client Impact / Closing Hook']],
    body: [
      ['00–03 Min', 'Homepage Subdomain Previewer & ROI Calculator', 'Type client ISP name -> show live https://theirisp.skilcoreoss.com & Taka saved/mo'],
      ['03–06 Min', '/head POP Matrix, Billing Cron & POS Thermal Slip', 'Show Friday/Eid cutoff protection, bKash auto-sync & 80mm receipt with their logo'],
      ['06–09 Min', '/noc 22+ Brand OLT EMS + Keyless Esri GIS Fiber Map', 'Run 1-Click Auto-Sync ONU labels & trace optical path from OLT -> Splitter -> ONU'],
      ['09–12 Min', '/system Idempotent MikroTik Script & MAC/Corp Hub', 'Prove zero active PPPoE drops + show how dedicated MAC/Corporate B2B teams work'],
      ['12–15 Min', '/staff-erp Biometric CBAS + 48h Demo Handover', 'Generate their 48h sandbox login live and offer 1-Hour Express Migration start today'],
    ],
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: C.slateDark, lineColor: C.border },
    headStyles: { fillColor: C.navy, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: { 0: { font: 'courier', fontStyle: 'bold', cellWidth: 24, textColor: C.amber } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  drawCallout(
    y,
    'Ready for Client Meetings & Field Commissioning',
    `Keep both PDFs handy: use the 10-Slide Widescreen Executive Presentation PDF for boardroom/WhatsApp pitches, and keep this 8-Page Hosting, Domain & MikroTik Technical Playbook for VPS deployment, DNS/SSL setup, and on-site engineering.`,
    'emerald'
  );

  const safeSlug = company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const fileName = `${safeSlug || 'skilcore-oss'}-hosting-domain-mikrotik-guide-${dateStr}.pdf`;
  doc.save(fileName);
  return fileName;
}
