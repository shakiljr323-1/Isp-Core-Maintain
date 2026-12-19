import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export type PresentationTheme = 'midnight' | 'corporate';

export interface PresentationMetrics {
  totalSubscribers: number;
  activeSubscribers: number;
  popCount: number;
  routerCount: number;
  oltCount: number;
  splitterCount: number;
  resellerCount: number;
  monthlyRevenueBdt: number;
  opticalHealthyPct: number;
  openTicketsCount: number;
  packagesCount: number;
}

export interface PresentationConfig {
  companyName: string;
  tagline: string;
  presenterName: string;
  audienceName: string;
  presentationDate: string;
  hotline: string;
  supportEmail: string;
  portalUrl: string;
  theme: PresentationTheme;
  metrics: PresentationMetrics;
}

export interface PresentationSlideSummary {
  index: number;
  kicker: string;
  title: string;
  subtitle: string;
  highlights: Array<{ label: string; value: string; detail?: string }>;
  bullets: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

function formatBdt(amount: number): string {
  return `BDT ${Math.round(amount).toLocaleString('en-US')}`;
}

export function buildPresentationSlides(config: PresentationConfig): PresentationSlideSummary[] {
  const m = config.metrics;
  const activePct =
    m.totalSubscribers > 0 ? Math.round((m.activeSubscribers / m.totalSubscribers) * 100) : 98;

  return [
    {
      index: 1,
      kicker: 'EXECUTIVE PLATFORM BRIEFING',
      title: config.companyName,
      subtitle: config.tagline,
      highlights: [
        { label: 'Role Workspaces', value: '12 ISP + 4 Vendor', detail: 'Zero-overlap RBAC routes' },
        { label: 'National POP Footprint', value: `${m.popCount} POPs`, detail: `${m.routerCount} Routers · ${m.oltCount} OLTs` },
        { label: 'Active Subscribers', value: `${m.activeSubscribers.toLocaleString()}`, detail: `${activePct}% online continuity` },
        { label: 'B2B, ERP & Billing', value: 'BTRC + ERP + POS', detail: 'Mushak 6.3, ABX & 80mm/58mm slips' },
      ],
      bullets: [
        `Prepared by: ${config.presenterName}`,
        `Prepared for: ${config.audienceName}`,
        `Date: ${config.presentationDate}`,
        `Portal: ${config.portalUrl}  ·  Hotline: ${config.hotline}`,
      ],
    },
    {
      index: 2,
      kicker: '01 · LIVE NETWORK & COMMERCIAL SNAPSHOT',
      title: 'Unified Visibility Across Every POP, Fiber Core & Taka Collected',
      subtitle:
        'Real-time operational telemetry synchronized from MikroTik routers, 22+ GPON/EPON OLTs, billing gateways, and field teams.',
      highlights: [
        { label: 'Active Subscribers', value: m.activeSubscribers.toLocaleString(), detail: `of ${m.totalSubscribers.toLocaleString()} total IDs` },
        { label: 'Monthly Billing Run-Rate', value: formatBdt(m.monthlyRevenueBdt), detail: `${m.packagesCount} broadband packages` },
        { label: 'Optical Laser Health', value: `${m.opticalHealthyPct}%`, detail: `${m.oltCount} OLTs · ${m.splitterCount} Splitters` },
        { label: 'Partner & Support Pulse', value: `${m.resellerCount} Resellers`, detail: `${m.openTicketsCount} active support tickets` },
      ],
      bullets: [
        'Single source of truth eliminating disconnected Excel billing sheets, standalone OLT consoles, and manual MikroTik cutoffs.',
        'Global Multi-POP Switcher lets Head Ops inspect nationwide revenue or drill into a single city POP in one click.',
        'Bilingual EN / Bangla experience with Daylight Office Mode, Dark NOC Mode, and Mushak 6.3 B2B invoicing.',
        'Offline-to-Online Field Sync Queue + conflict-free keyboard shortcuts (Ctrl+K, Ctrl+/, Alt+1..8) keep crews productive anywhere.',
      ],
    },
    {
      index: 3,
      kicker: '02 · ROLE-BASED PORTAL ARCHITECTURE',
      title: '12 ISP Portals + 4 Master Vendor Roles Engineered for Telecom Scale',
      subtitle:
        'Every staff member, B2B team, franchise partner, and enterprise client signs into a strictly scoped workspace.',
      highlights: [
        { label: 'Access Control', value: '12 + 4 Roles', detail: 'TOTP 2FA & POP-locked scopes' },
        { label: 'Audit Coverage', value: '100% Logged', detail: 'Exportable master audit trail' },
      ],
      bullets: [],
      table: {
        headers: ['Portal Role', 'Route', 'Primary Operational Capabilities'],
        rows: [
          ['Head Ops & Master Owner', '/head & /master-owner', 'Multi-POP P&L, Churn Radar, 4 Vendor Roles (Accts/Mkt/Installer/Helpdesk), 2FA'],
          ['System & Network Core', '/system', 'MikroTik Pool, Live RADIUS Sandbox, BDIX/IIG Routing, CGNAT, RPZ DNS, Vault Keys'],
          ['24/7 NOC & Field Engr', '/noc & /engr', '22+ OLT Auto-Sync, Keyless Esri GIS Map, OTDR Faults, Offline Sync Queue'],
          ['MAC & Corporate B2B (x4)', '/marketing & /engr', 'Dedicated MAC Sales/Engr & Corporate Sales/Engr: Feasibility, VLAN/BGP & UAT'],
          ['Reseller & Call Center', '/reseller /callcenter', 'Prepaid Wallet Guard, White-Label PDF, Optical Lookup, Grace Unlock, Push Dispatch'],
          ['ABX Biometric Staff ERP', '/staff-erp', 'ZKTeco/Hikvision ADMS Attendance, Mobile GPS & Serial CBAS (System->Admin->Account->Head)'],
          ['Home & Corporate Self-Care', '/client /corporate-client', 'Home Pay/Wi-Fi; Enterprise 99.95% SLA Telemetry & Mushak 6.3 VAT Auto-Email'],
        ],
      },
    },
    {
      index: 4,
      kicker: '03 · OPTICAL FTTx NOC & KEYLESS GIS FIBER INTELLIGENCE',
      title: 'End-to-End Fiber Visibility from 22+ Brand OLTs to Customer ONU',
      subtitle:
        'Detect optical attenuation, locate fiber cuts within meters, and sync ONU names automatically with zero Google Maps API fees.',
      highlights: [
        { label: 'OLT Chassis Monitored', value: `${m.oltCount} OLTs`, detail: '22+ vendor profiles + Auto-Sync' },
        { label: 'Optical Splitters', value: `${m.splitterCount} Boxes`, detail: 'Keyless Esri/OSM GIS map' },
        { label: 'Healthy Rx Ratio', value: `${m.opticalHealthyPct}%`, detail: 'Optimal -14 to -24 dBm range' },
      ],
      bullets: [
        'Keyless Esri Satellite & OSM GIS Map: drop OLT, TJ Box & 1:8/1:16/1:32 splitters with cumulative dB attenuation trace.',
        '1-Click Auto-Sync ONU Descriptions: automatically labels ONUs as CustID_Username_Phone_Zone across OLT chassis.',
        'Dying Gasp vs Fiber Cut Telemetry: separates subscriber power loss from backbone fiber breaks before dispatch.',
        'Offline Field Sync Queue: basement/tunnel splicers queue ONU & cable work offline; auto-syncs when signal returns.',
      ],
    },
    {
      index: 5,
      kicker: '04 · AUTOMATED BILLING, MUSHAK 6.3 VAT & POS RECEIPTS',
      title: 'Zero-Leakage Billing with Holiday Protection & Auto-Email Dispatch',
      subtitle:
        'Automate recurring PPPoE and Corporate DIA invoices, mobile payments, and thermal counter slips without risking customer trust.',
      highlights: [
        { label: 'Payment Gateways', value: 'bKash · Nagad · SSL', detail: 'Instant PPPoE auto-reactivation' },
        { label: 'Holiday Protection', value: 'Fri + Govt', detail: 'Skips Friday & Eid auto-cutoffs' },
        { label: 'B2B VAT & Thermal', value: 'Mushak 6.3 + POS', detail: '1-click monthly B2B email & 80mm' },
      ],
      bullets: [
        'Automated T-3, T-1, and Due-Day SMS/WhatsApp/Push reminders reduce overdue accounts before expiry hits.',
        'Holiday-Aware Auto-Billing Policy: configurable cutoff time (23:55) with automatic skip on Fridays and public holidays.',
        '1-Click Monthly Corporate Mushak 6.3 Auto-Email Dispatch sends formatted VAT invoices to all B2B billing contacts.',
        'Customizable 80mm & 58mm Thermal POS Receipt Branding + Resend automated email & Daily Owner Digest.',
      ],
    },
    {
      index: 6,
      kicker: '05 · INCIDENT SYNC, CALL CENTER & FIELD DISPATCH',
      title: 'Cut Inbound Support Floods During Outages & Speed Up Repairs',
      subtitle:
        'Connect NOC engineers, Call Center desks, Field Technicians, and Subscribers into one synchronized real-time loop.',
      highlights: [
        { label: 'Push Dispatch', value: '1-Click Alert', detail: 'Browser Push + WhatsApp/SMS' },
        { label: 'Outage Sync', value: '1-Click POP', detail: 'NOC -> Call Center -> Client -> SMS' },
        { label: 'Grace Unlock', value: '24h / 48h', detail: 'Temporary PPPoE restore + audit log' },
      ],
      bullets: [
        '1-Click POP Outage Broadcast + WhatsApp/Browser Push Dispatch keeps field crews and resellers notified in seconds.',
        'Shift Handover Sticky Log: Morning, Evening, and Night staff pass pending tickets and fiber issues cleanly across shifts.',
        'Call Center Quick Replies (Bangla/English) + 24h/48h Grace Unlock resolve payment delays in one phone call.',
        'Field Engineer Job Proof: captures live ONU Rx dBm, customer sign-off, and auto-deducts drop cable & patch cords from stock.',
      ],
    },
    {
      index: 7,
      kicker: '06 · MAC WHOLESALE, CORPORATE B2B & SELF-CARE ENGINE',
      title: 'Dedicated MAC & Corporate DIA Teams Alongside Home Self-Service',
      subtitle:
        'Accelerate high-margin corporate & wholesale links while cutting inbound support tickets through subscriber self-care.',
      highlights: [
        { label: 'B2B Pipeline', value: '4 Corp/MAC Roles', detail: 'Feasibility -> PO -> BGP -> UAT' },
        { label: 'Corporate Portal', value: '/corporate-client', detail: 'Live SLA gauge & Mushak 6.3 PDF' },
        { label: 'Growth Engine', value: 'Promos + GPS', detail: 'Coupons & KAM commission sheet' },
      ],
      bullets: [
        'Corporate & MAC Division: separate Marketing (Lead, Feasibility, PO) and Engineering (NTTN, /29 IP, VLAN, UAT) workflows.',
        'Corporate B2B Self-Portal (/corporate-client): enterprise clients view 99.95% SLA uptime, circuit graphs & Mushak 6.3 PDFs.',
        'Home Client Self-Service Hub (/client): live GB usage, bKash/Nagad pay, 1-click Wi-Fi/PPPoE password & Vacation Pause.',
        'Field Marketing GPS + CSV Lead Import + Promo Coupons (FREEINSTALL) and automated KAM commission calculation.',
      ],
    },
    {
      index: 8,
      kicker: '07 · ABX BIOMETRIC ERP, RESELLERS & CHURN RADAR',
      title: 'Control Staff Accountability, Franchise Credit & Churn Retention',
      subtitle:
        'Pair internal HR/CBAS financial discipline with proactive subscriber retention and overdraft-safe reseller wallets.',
      highlights: [
        { label: 'ABX Staff ERP', value: 'ZKTeco ADMS', detail: 'Biometric, GPS & CBAS chain' },
        { label: 'Reseller Guard', value: 'Auto-Freeze', detail: 'Blocks activation over credit limit' },
        { label: 'Retention Engine', value: 'Churn Radar', detail: 'Risk scoring + 1-click win-back' },
      ],
      bullets: [
        'ABX Biometric & CBAS ERP (/staff-erp): ZKTeco/Hikvision ADMS check-in, Mobile GPS alerts, and System->Admin->Account->Head voucher lock.',
        'Reseller Credit Limit Guard: real-time wallet headroom indicator with white-label PDF statements and overdraft protection.',
        'Head Ops Churn Risk Radar: flags subscribers with optical faults, repeat tickets, or recurring late payments.',
        'Office CCTV Archive, BDIX Movie/FTP Server link & TR-069 CPE Warranty RMA tracker unified inside one platform.',
      ],
    },
    {
      index: 9,
      kicker: '08 · ZERO-DOWNTIME MIKROTIK, RADIUS SANDBOX & BTRC SECURITY',
      title: 'Carrier-Grade MikroTik Automation, Live Hardware Test & Governance',
      subtitle:
        'Connect live MikroTik Core BNG routers without dropping active PPPoE customers, backed by BTRC NAT compliance.',
      highlights: [
        { label: 'RouterOS Script', value: 'Zero-Drop', detail: 'Idempotent v6/v7 + WireGuard' },
        { label: 'Live Sandbox', value: 'RADIUS Test', detail: 'Verify UDP 1812 / API / SNMP safely' },
        { label: 'BTRC Readiness', value: 'NAT + RPZ', detail: 'IP tracer & tamper-evident audit' },
      ],
      bullets: [
        'Idempotent RouterOS v6/v7 Generator creates scoped API permissions & FreeRADIUS links with zero PPPoE session drops.',
        'Live RADIUS/MikroTik/OLT Sandbox Tester lets prospective ISPs test real hardware safely inside their 48-hour demo.',
        'NAT Log Server & Cyber-Crime IP Tracer correlates Public IP + Port + Timestamp to exact subscriber in seconds.',
        'AES-256-GCM OLT Credential Vault, Master Owner TOTP 2FA, Anti-Piracy Domain+IP License Keys & PWA Mobile Install.',
      ],
    },
    {
      index: 10,
      kicker: '09 · 1-HOUR EXPRESS MIGRATION & GO-LIVE ROADMAP',
      title: 'Zero-Downtime Cutover from Legacy Billing to Unified SaaS',
      subtitle:
        'Migrate CSV/MikroTik subscribers in minutes, verify Parallel Run Reconciliation, and launch on your custom domain.',
      highlights: [
        { label: 'Portal URL', value: config.portalUrl, detail: 'Custom domain SSL + mobile PWA' },
        { label: 'Operations Hotline', value: config.hotline, detail: config.supportEmail },
      ],
      bullets: [],
      table: {
        headers: ['Phase', 'Timeline', 'Key Deliverables & Go-Live Milestone'],
        rows: [
          ['Phase 1 · Hosting & DNS', 'Hour 1 / Day 1', 'Deploy VPS / Cloud + Cloudflare CNAME + Custom Domain SSL + Secrets Vault'],
          ['Phase 2 · Router & OLT', 'Days 2–4', 'Run Zero-Drop MikroTik Script + Connect 22+ Brand OLTs & Auto-Sync ONU Labels'],
          ['Phase 3 · Express Migration', 'Days 5–8', 'Import CSV + 24–48h Parallel Run Check + Enable bKash/Nagad & Mushak 6.3 Cron'],
          ['Phase 4 · Full Rollout', 'Days 9–14', 'Launch MAC/Corp B2B, /corporate-client, Resellers, ABX Biometric ERP & Field PWA'],
        ],
      },
    },
  ];
}

export function downloadExecutivePresentationPdf(config: PresentationConfig): string {
  // 16:9 widescreen presentation dimensions in mm (297 x 167)
  const W = 297;
  const H = 167;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [W, H],
  });

  const slides = buildPresentationSlides(config);
  const isMidnight = config.theme === 'midnight';

  // Color palette (RGB tuples)
  const colors = isMidnight
    ? {
        bg: [7, 11, 20] as [number, number, number],
        surface: [15, 23, 42] as [number, number, number],
        surfaceAlt: [19, 31, 56] as [number, number, number],
        border: [38, 56, 86] as [number, number, number],
        ink: [241, 245, 249] as [number, number, number],
        inkMuted: [148, 163, 184] as [number, number, number],
        accent: [6, 182, 212] as [number, number, number],
        accentSoft: [14, 116, 144] as [number, number, number],
        emerald: [16, 185, 129] as [number, number, number],
        amber: [245, 158, 11] as [number, number, number],
        tableHeadBg: [12, 74, 110] as [number, number, number],
        tableHeadInk: [248, 250, 252] as [number, number, number],
        tableRowOdd: [13, 21, 38] as [number, number, number],
        tableRowEven: [18, 29, 51] as [number, number, number],
      }
    : {
        bg: [248, 250, 252] as [number, number, number],
        surface: [255, 255, 255] as [number, number, number],
        surfaceAlt: [241, 245, 249] as [number, number, number],
        border: [203, 213, 225] as [number, number, number],
        ink: [15, 23, 42] as [number, number, number],
        inkMuted: [71, 85, 105] as [number, number, number],
        accent: [2, 132, 199] as [number, number, number],
        accentSoft: [14, 165, 233] as [number, number, number],
        emerald: [5, 150, 105] as [number, number, number],
        amber: [217, 119, 6] as [number, number, number],
        tableHeadBg: [15, 23, 42] as [number, number, number],
        tableHeadInk: [255, 255, 255] as [number, number, number],
        tableRowOdd: [255, 255, 255] as [number, number, number],
        tableRowEven: [241, 245, 249] as [number, number, number],
      };

  const drawSlideChrome = (slideIndex: number, totalSlides: number, isCover = false) => {
    if (isCover) {
      // Rich dark navy executive cover regardless of interior theme for maximum impact
      doc.setFillColor(7, 13, 26);
      doc.rect(0, 0, W, H, 'F');
      // Subtle geometric architectural accent panels on right
      doc.setFillColor(12, 26, 52);
      doc.rect(W - 96, 0, 96, H, 'F');
      doc.setFillColor(6, 182, 212);
      doc.rect(0, 0, W, 2.2, 'F');
      doc.setFillColor(16, 185, 129);
      doc.rect(W - 96, 0, 1.4, H, 'F');
      return;
    }

    doc.setFillColor(...colors.bg);
    doc.rect(0, 0, W, H, 'F');

    // Crisp top accent bar
    doc.setFillColor(...colors.accent);
    doc.rect(0, 0, W, 1.8, 'F');

    // Quiet editorial footer hairline & slide index
    doc.setDrawColor(...colors.border);
    doc.setLineWidth(0.25);
    doc.line(16, H - 12, W - 16, H - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...colors.inkMuted);
    doc.text(`${config.companyName}  ·  ${config.portalUrl}`, 16, H - 6.5);
    doc.text(
      `Prepared for ${config.audienceName}  ·  ${config.presentationDate}`,
      W / 2,
      H - 6.5,
      { align: 'center' }
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...colors.accent);
    doc.text(
      `${String(slideIndex).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`,
      W - 16,
      H - 6.5,
      { align: 'right' }
    );
  };

  slides.forEach((slide, idx) => {
    if (idx > 0) {
      doc.addPage([W, H], 'landscape');
    }

    // SLIDE 1: COVER
    if (idx === 0) {
      drawSlideChrome(1, slides.length, true);

      // Left column: Kicker, Main Title, Tagline, Presenter Metadata
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(34, 211, 238);
      doc.text(slide.kicker, 18, 28);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(30);
      doc.setTextColor(248, 250, 252);
      const titleLines = doc.splitTextToSize(slide.title, 168);
      doc.text(titleLines, 18, 44);

      const subtitleY = 44 + titleLines.length * 12 + 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(148, 163, 184);
      const subLines = doc.splitTextToSize(slide.subtitle, 168);
      doc.text(subLines, 18, subtitleY);

      // Divider
      doc.setDrawColor(34, 211, 238);
      doc.setLineWidth(0.7);
      doc.line(18, 108, 72, 108);

      // Presenter / Audience Metadata
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      let metaY = 120;
      slide.bullets.forEach((line) => {
        doc.setTextColor(203, 213, 225);
        doc.text(line, 18, metaY);
        metaY += 7.5;
      });

      // Right panel: 4 stacked architectural metric blocks
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(52, 211, 153);
      doc.text('PLATFORM HIGHLIGHTS', W - 84, 24);

      slide.highlights.forEach((hl, hIdx) => {
        const y = 32 + hIdx * 30;
        doc.setFillColor(15, 29, 56);
        doc.setDrawColor(38, 62, 102);
        doc.setLineWidth(0.35);
        doc.roundedRect(W - 84, y, 70, 24, 2, 2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(hl.label.toUpperCase(), W - 79, y + 6.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(248, 250, 252);
        doc.text(hl.value, W - 79, y + 14.5);

        if (hl.detail) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(34, 211, 238);
          doc.text(hl.detail, W - 79, y + 20.5);
        }
      });

      return;
    }

    // INTERIOR SLIDES (2..10)
    drawSlideChrome(slide.index, slides.length, false);

    // Header Block
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...colors.accent);
    doc.text(slide.kicker, 16, 15);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...colors.ink);
    doc.text(slide.title, 16, 24.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...colors.inkMuted);
    const subLines = doc.splitTextToSize(slide.subtitle, W - 32);
    doc.text(subLines, 16, 31.5);

    let cursorY = 31.5 + subLines.length * 4.8 + 5;

    // KPI Highlight Row
    if (slide.highlights.length > 0) {
      const count = slide.highlights.length;
      const gap = 5;
      const cardW = (W - 32 - gap * (count - 1)) / count;
      const cardH = 24;

      slide.highlights.forEach((hl, hIdx) => {
        const x = 16 + hIdx * (cardW + gap);
        doc.setFillColor(...colors.surface);
        doc.setDrawColor(...colors.border);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, cursorY, cardW, cardH, 2, 2, 'FD');

        // Top subtle highlight stripe
        doc.setFillColor(...(hIdx % 2 === 0 ? colors.accent : colors.emerald));
        doc.rect(x, cursorY, cardW, 1.1, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(...colors.inkMuted);
        doc.text(hl.label.toUpperCase(), x + 4.5, cursorY + 7);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(...colors.ink);
        const valFitted = doc.splitTextToSize(hl.value, cardW - 9)[0] || hl.value;
        doc.text(valFitted, x + 4.5, cursorY + 14.5);

        if (hl.detail) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...colors.accent);
          const detFitted = doc.splitTextToSize(hl.detail, cardW - 9)[0] || hl.detail;
          doc.text(detFitted, x + 4.5, cursorY + 20.5);
        }
      });

      cursorY += cardH + 7;
    }

    // Table Layout (Slides 3 & 10)
    if (slide.table) {
      autoTable(doc, {
        startY: cursorY,
        margin: { left: 16, right: 16, bottom: 16 },
        head: [slide.table.headers],
        body: slide.table.rows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 2.8,
          textColor: colors.ink,
          lineColor: colors.border,
          lineWidth: 0.2,
          fillColor: colors.tableRowOdd,
        },
        headStyles: {
          fillColor: colors.tableHeadBg,
          textColor: colors.tableHeadInk,
          fontStyle: 'bold',
          fontSize: 8.5,
        },
        alternateRowStyles: {
          fillColor: colors.tableRowEven,
        },
        columnStyles: {
          0: { fontStyle: 'bold', cellWidth: 46 },
          1: { cellWidth: 32, textColor: colors.accent, fontStyle: 'bold' },
        },
      });
    }

    // Structured 2x2 Capability Cards for Bullet Slides
    if (slide.bullets.length > 0) {
      const cols = 2;
      const colGap = 6;
      const rowGap = 5;
      const boxW = (W - 32 - colGap) / cols;
      const availableH = H - 16 - cursorY;
      const rowsNeeded = Math.ceil(slide.bullets.length / cols);
      const boxH = Math.min(34, Math.max(22, (availableH - rowGap * (rowsNeeded - 1)) / rowsNeeded));

      slide.bullets.forEach((bullet, bIdx) => {
        const col = bIdx % cols;
        const row = Math.floor(bIdx / cols);
        const x = 16 + col * (boxW + colGap);
        const y = cursorY + row * (boxH + rowGap);

        doc.setFillColor(...colors.surface);
        doc.setDrawColor(...colors.border);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, y, boxW, boxH, 2, 2, 'FD');

        // Clean index number + split title/body if colon exists
        const colonPos = bullet.indexOf(':');
        const hasLead = colonPos > 0 && colonPos < 46;
        const leadText = hasLead ? bullet.slice(0, colonPos).trim() : `Capability ${bIdx + 1}`;
        const bodyText = hasLead ? bullet.slice(colonPos + 1).trim() : bullet;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...colors.accent);
        doc.text(`0${bIdx + 1}`, x + 4.5, y + 7);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...colors.ink);
        const leadLines = doc.splitTextToSize(leadText, boxW - 18);
        doc.text(leadLines[0] || leadText, x + 12, y + 7);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...colors.inkMuted);
        const bodyLines = doc.splitTextToSize(bodyText, boxW - 10);
        doc.text(bodyLines.slice(0, 3), x + 4.5, y + 13.5);
      });
    }
  });

  const safeSlug = config.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const fileName = `${safeSlug || 'isp-portal'}-executive-presentation-${config.presentationDate}.pdf`;
  doc.save(fileName);
  return fileName;
}
