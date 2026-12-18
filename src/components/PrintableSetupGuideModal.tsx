import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Globe,
  KeyRound,
  Layers,
  Presentation,
  Printer,
  Radio,
  Router,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import { downloadCompleteSetupGuidePdf } from '../utils/deploymentGuidePdf';
import {
  downloadExecutivePresentationPdf,
  PresentationMetrics,
} from '../utils/presentationPdf';

interface PrintableSetupGuideModalProps {
  open: boolean;
  onClose: () => void;
  companyName?: string;
  portalDomain?: string;
  hotline?: string;
  supportEmail?: string;
  metrics?: PresentationMetrics;
  onNotify?: (msg: string) => void;
}

type GuideLang = 'bn' | 'en';
type ChapterId =
  | 'all'
  | 'hosting'
  | 'domain'
  | 'mikrotik'
  | 'olt'
  | 'vault'
  | 'presentation';

const DEFAULT_METRICS: PresentationMetrics = {
  totalSubscribers: 6420,
  activeSubscribers: 6280,
  popCount: 14,
  routerCount: 18,
  oltCount: 24,
  splitterCount: 168,
  resellerCount: 38,
  monthlyRevenueBdt: 4850000,
  opticalHealthyPct: 97,
  openTicketsCount: 12,
  packagesCount: 16,
};

export const PrintableSetupGuideModal: React.FC<PrintableSetupGuideModalProps> = ({
  open,
  onClose,
  companyName = 'SkilCoreOSS / FiberCore',
  portalDomain = 'skilcoreoss.com',
  hotline = '+880 1700-000000',
  supportEmail = 'noc@skilcoreoss.com',
  metrics = DEFAULT_METRICS,
  onNotify,
}) => {
  const [lang, setLang] = useState<GuideLang>('bn');
  const [chapter, setChapter] = useState<ChapterId>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyPdf, setBusyPdf] = useState<'guide' | 'deck' | null>(null);

  const cleanDomain = useMemo(
    () => (portalDomain || 'skilcoreoss.com').trim().replace(/^https?:\/\//, ''),
    [portalDomain]
  );

  if (!open) return null;

  const isBn = lang === 'bn';

  const copySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadTechnicalPdf = () => {
    setBusyPdf('guide');
    try {
      const file = downloadCompleteSetupGuidePdf({
        companyName,
        portalDomain: cleanDomain,
        supportHotline: hotline,
        supportEmail,
      });
      onNotify?.(`Downloaded 8-page Hosting, Domain & MikroTik Setup Guide: ${file}`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'PDF download failed');
    } finally {
      setBusyPdf(null);
    }
  };

  const handleDownloadPresentationPdf = () => {
    setBusyPdf('deck');
    try {
      const file = downloadExecutivePresentationPdf({
        companyName,
        tagline: 'Carrier-Grade ISP OSS/BSS, FTTx GIS & ABX Biometric ERP Platform',
        presenterName: `${companyName} Solutions Team`,
        audienceName: 'ISP Directors & Enterprise Clients',
        presentationDate: new Date().toISOString().slice(0, 10),
        hotline,
        supportEmail,
        portalUrl: cleanDomain,
        theme: 'midnight',
        metrics,
      });
      onNotify?.(`Downloaded 10-slide Executive Presentation PDF: ${file}`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Presentation PDF download failed');
    } finally {
      setBusyPdf(null);
    }
  };

  const handlePrintBilingual = () => {
    setChapter('all');
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const vpsCommands = `# 1. Install Node.js 20 LTS, Nginx, Certbot & PM2 on Ubuntu 22.04/24.04
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx certbot python3-certbot-nginx ufw
sudo npm install -g pm2

# 2. Build & Run Platform on Port 3000
cd /var/www/skilcore-oss
npm install --include=dev
npm run build
NODE_ENV=production PORT=3000 pm2 start "npx tsx server.ts" --name skilcore-oss
pm2 save && pm2 startup`;

  const nginxDomainConfig = `# Cloudflare / Domain DNS Records:
#   A     @        -> YOUR_VPS_PUBLIC_IP
#   A     *        -> YOUR_VPS_PUBLIC_IP     (Wildcard *.${cleanDomain})
#   CNAME portal   -> ${cleanDomain}         (Client Custom Domain: portal.clientisp.com)

# /etc/nginx/sites-available/skilcore
server {
    listen 80;
    server_name ${cleanDomain} *.${cleanDomain} portal.clientisp.com;
    client_max_body_size 25M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
# Enable + Free SSL:
sudo ln -s /etc/nginx/sites-available/skilcore /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ${cleanDomain} -d www.${cleanDomain}`;

  const mikrotikScript = `# Winbox -> New Terminal (Safe Zero-Downtime Setup — Active PPPoE Users Cut Hobe Na!)
/user group add name=oss-api policy=read,write,api,test,sensitive,!ftp,!reboot
/user add name=oss_sync group=oss-api password="CHANGE_STRONG_API_PASS" comment="SkilCoreOSS"

# Lock RouterOS API exclusively to your VPS / WireGuard IP
/ip service set api disabled=no port=8728 address=YOUR_VPS_PUBLIC_IP/32
/ip service set api-ssl disabled=no port=8729 address=YOUR_VPS_PUBLIC_IP/32

# Optional FreeRADIUS Sync (PPPoE Auth + CoA Disconnect on Expiry)
/radius add service=ppp,hotspot address=YOUR_VPS_PUBLIC_IP secret="YOUR_RADIUS_SECRET" timeout=3000ms
/radius incoming set accept=yes port=3799
/ppp aaa set use-radius=yes accounting=yes interim-update=00:05:00`;

  const showSection = (id: Exclude<ChapterId, 'all'>) => chapter === 'all' || chapter === id;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-2 sm:p-5 backdrop-blur-sm print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Complete Hosting, Domain, MikroTik & Presentation Guide"
    >
      <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1220] text-slate-100 shadow-2xl print:max-h-none print:overflow-visible print:border-0 print:bg-white print:text-slate-900 print:shadow-none">
        {/* Top Action Header (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1526] px-4 py-3.5 sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-white">
                {isBn
                  ? 'কমপ্লিট সেটআপ গাইড, হোস্টিং, ডোমেইন, MikroTik ও প্রেজেন্টেশন PDF হাব'
                  : 'Complete Hosting, Domain, MikroTik & Presentation PDF Hub'}
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                1-Click Vector PDF Downloads + Printable বাংলা &amp; English Step-by-Step Manual
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language toggle */}
            <div className="inline-flex rounded-lg border border-slate-700 bg-[#070b14] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`rounded-md px-2.5 py-1 whitespace-nowrap ${
                  isBn ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2.5 py-1 whitespace-nowrap ${
                  !isBn ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              disabled={busyPdf !== null}
              onClick={handleDownloadTechnicalPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{busyPdf === 'guide' ? 'Generating...' : 'Setup Guide PDF (8 Pages)'}</span>
            </button>

            <button
              type="button"
              disabled={busyPdf !== null}
              onClick={handleDownloadPresentationPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Presentation className="h-3.5 w-3.5" />
              <span>{busyPdf === 'deck' ? 'Generating...' : 'Presentation PDF (10 Slides)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintBilingual}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-950/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isBn ? 'Print / Save বাংলা PDF' : 'Print / Save PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Chapter Filter Strip (hidden on print) */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#080d18] px-4 py-2.5 sm:px-6 print:hidden">
          {[
            { id: 'all' as ChapterId, bn: 'সব অধ্যায়', en: 'All Chapters' },
            { id: 'hosting' as ChapterId, bn: '১. হোস্টিং ও সার্ভার', en: '1. VPS Hosting' },
            { id: 'domain' as ChapterId, bn: '২. ডোমেইন ও SSL', en: '2. Domain & SSL' },
            { id: 'mikrotik' as ChapterId, bn: '৩. MikroTik ও RADIUS', en: '3. MikroTik & RADIUS' },
            { id: 'olt' as ChapterId, bn: '৪. ২২+ OLT ও GIS', en: '4. 22+ OLT & GIS' },
            { id: 'vault' as ChapterId, bn: '৫. bKash/SMS/ADMS', en: '5. Vault & Webhooks' },
            { id: 'presentation' as ChapterId, bn: '৬. প্রেজেন্টেশন ও রোলস', en: '6. Pitch & 12+4 Roles' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setChapter(tab.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                chapter === tab.id
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBn ? tab.bn : tab.en}
            </button>
          ))}
        </div>

        {/* Main Scrollable Handbook Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 print:overflow-visible print:p-2 print:text-slate-900">
          {/* Print-Only Cover Header */}
          <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              {companyName} · Complete Engineering &amp; Presentation Manual
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isBn
                ? 'সার্ভার হোস্টিং, ডোমেইন, MikroTik BNG, OLT EMS ও ক্লায়েন্ট প্রেজেন্টেশন কমপ্লিট গাইড'
                : 'VPS Hosting, Custom Domain SSL, MikroTik BNG, OLT EMS & Executive Presentation Guide'}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Host: {cleanDomain} · Hotline: {hotline} · Email: {supportEmail}
            </p>
          </div>

          {/* Quick Download Banner Inside Modal */}
          <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-slate-800 bg-[#080d18] p-4 print:hidden">
            <div className="space-y-1">
              <div className="text-xs font-bold text-emerald-300">
                {isBn ? '১. টেকনিক্যাল সেটআপ ও ইঞ্জিনিয়ারিং গাইড PDF (৮ পেজ)' : '1. Technical Setup & Engineering Handbook PDF (8 Pages)'}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isBn
                  ? 'VPS হোস্টিং কমান্ড, Nginx SSL, ডোমেইন CNAME, জিরো-ডাউনটাইম MikroTik RouterOS স্ক্রিপ্ট, WireGuard, OLT ও পেমেন্ট ভল্ট — সব ইংরেজি ভেক্টর PDF-এ ডাউনলোড করুন।'
                  : 'Download crisp A4 vector PDF with VPS commands, Nginx SSL, Domain DNS, Zero-Downtime MikroTik scripts, OLT onboarding & Vault checklist.'}
              </p>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-300">
                {isBn ? '২. ক্লায়েন্ট প্রেজেন্টেশন স্লাইড PDF (১০ স্লাইড)' : '2. Executive Client Presentation Deck PDF (10 Slides)'}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isBn
                  ? 'ISP মালিক বা কর্পোরেট ক্লায়েন্টকে দেখানোর জন্য ১৬:৯ ওয়াইডস্ক্রিন ১০ স্লাইডের প্রেজেন্টেশন (সব ১২টি ISP রোল + ৪টি ভেন্ডর রোলসহ) ডাউনলোড করুন।'
                  : 'Download 16:9 widescreen 10-slide boardroom pitch deck covering all 12 ISP roles, 4 Vendor roles, MAC/Corp B2B & Mushak 6.3.'}
              </p>
            </div>
          </div>

          {/* Chapter 1: Hosting & VPS */}
          {showSection('hosting') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <Server className="h-4 w-4 text-cyan-400 print:text-sky-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ১: কীভাবে সাইট হোস্টিং করবেন (VPS / Cloud Server Deployment)'
                    : 'Chapter 1: VPS / Cloud Server Hosting & Production Deployment'}
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 print:border-slate-200 print:bg-slate-50">
                  <div className="font-bold text-cyan-300 print:text-sky-700">Starter (1–5 ISPs)</div>
                  <div className="mt-1 font-mono text-white print:text-slate-900">2 vCPU · 4 GB RAM · 50 GB NVMe</div>
                  <div className="mt-1 text-slate-400 print:text-slate-600">Ubuntu 22.04/24.04 LTS + Node 20</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 print:border-slate-200 print:bg-slate-50">
                  <div className="font-bold text-amber-300 print:text-amber-700">Growth SaaS (5–30 ISPs)</div>
                  <div className="mt-1 font-mono text-white print:text-slate-900">4 vCPU · 8 GB RAM · 100 GB NVMe</div>
                  <div className="mt-1 text-slate-400 print:text-slate-600">Node 20 + PM2 + Nginx Reverse Proxy</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 print:border-slate-200 print:bg-slate-50">
                  <div className="font-bold text-emerald-300 print:text-emerald-700">Required Firewall Ports</div>
                  <div className="mt-1 font-mono text-white print:text-slate-900">TCP 80, 443 · UDP 1812, 1813, 51820</div>
                  <div className="mt-1 text-slate-400 print:text-slate-600">Port 3000 localhost proxy via Nginx</div>
                </div>
              </div>

              <ol className="space-y-1.5 text-xs text-slate-300 print:text-slate-700">
                <li>
                  <span className="font-bold text-white print:text-slate-900">1.</span>{' '}
                  {isBn
                    ? 'একটি Ubuntu 22.04/24.04 VPS (DigitalOcean, Hetzner, Contabo বা বাংলাদেশি BDIX VPS) নিয়ে SSH-এ লগইন করুন।'
                    : 'Provision an Ubuntu 22.04/24.04 LTS VPS (BDIX VPS or Global Cloud) and connect via SSH.'}
                </li>
                <li>
                  <span className="font-bold text-white print:text-slate-900">2.</span>{' '}
                  {isBn
                    ? 'নিচের কমান্ডগুলো চালিয়ে Node.js 20, Nginx, Certbot SSL ও PM2 ইনস্টল করে npm run build এবং Port 3000-এ server.ts চালু করুন।'
                    : 'Install Node.js 20, Nginx, Certbot, and PM2, build the React frontend with npm run build, and run server.ts continuously via PM2.'}
                </li>
                <li>
                  <span className="font-bold text-white print:text-slate-900">3.</span>{' '}
                  {isBn
                    ? 'সমস্ত ডেটা অটোমেটিক data/portal-db.json-এ সেভ হয় এবং /master-owner থেকে যেকোনো সময় ১-ক্লিকে JSON ব্যাকআপ নেওয়া যায়।'
                    : 'Database state persists automatically in data/portal-db.json with 1-click JSON backup export from /master-owner.'}
                </li>
              </ol>

              <div className="rounded-lg border border-slate-800 bg-[#050810] p-3.5 print:border-slate-300 print:bg-slate-100">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-cyan-300 print:text-sky-700">
                    Ubuntu VPS Build &amp; PM2 Commands
                  </span>
                  <button
                    type="button"
                    onClick={() => copySnippet('vps', vpsCommands)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white print:hidden"
                  >
                    {copiedKey === 'vps' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'vps' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200 print:text-slate-900 whitespace-pre-wrap">
                  {vpsCommands}
                </pre>
              </div>
            </section>
          )}

          {/* Chapter 2: Domain & SSL */}
          {showSection('domain') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <Globe className="h-4 w-4 text-amber-400 print:text-amber-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ২: মেইন ডোমেইন, *.Wildcard সাবডোমেইন ও ক্লায়েন্ট কাস্টম ডোমেইন SSL সেটআপ'
                    : 'Chapter 2: Main Domain, Wildcard Subdomains & Client Custom Domain SSL'}
                </h3>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-300 print:text-slate-700">
                <li>
                  •{' '}
                  {isBn
                    ? `Cloudflare বা cPanel-এ আপনার মেইন ডোমেইন (${cleanDomain}) এবং '*' (Wildcard) দুটি A Record আপনার VPS-এর Public IP-তে পয়েন্ট করুন।`
                    : `In Cloudflare or cPanel DNS, point both '@' (${cleanDomain}) and '*' (Wildcard) A Records to your VPS Public IP.`}
                </li>
                <li>
                  •{' '}
                  {isBn
                    ? `কোনো ISP ক্লায়েন্ট যদি তাদের নিজস্ব ডোমেইন (যেমন portal.clientisp.com) চায়, তাহলে নতুন সার্ভার লাগবে না! শুধু তাদের ডোমেইন প্যানেলে 'portal' নামে একটি CNAME রেকর্ড বসিয়ে Target-এ '${cleanDomain}' দিয়ে দিন।`
                    : `For client custom domains (portal.clientisp.com), no extra server is needed — simply add a CNAME record ('portal' -> ${cleanDomain}) and register the domain inside /master-owner -> Tenants & Licenses.`}
                </li>
                <li>
                  •{' '}
                  {isBn
                    ? 'এরপর /master-owner -> Tenants & Licenses -> Edit Tenant-এ গিয়ে Custom Domain বসালেই তাদের লোগো, ব্র্যান্ড কালার ও পোর্টাল অটোমেটিক লাইভ হয়ে যাবে।'
                    : 'Then enter their domain in /master-owner -> Tenants & Licenses so their logo, theme color, and isolated data load automatically.'}
                </li>
              </ul>

              <div className="rounded-lg border border-slate-800 bg-[#050810] p-3.5 print:border-slate-300 print:bg-slate-100">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-amber-300 print:text-amber-700">
                    DNS + Nginx Reverse Proxy + Certbot SSL
                  </span>
                  <button
                    type="button"
                    onClick={() => copySnippet('nginx', nginxDomainConfig)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white print:hidden"
                  >
                    {copiedKey === 'nginx' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'nginx' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200 print:text-slate-900 whitespace-pre-wrap">
                  {nginxDomainConfig}
                </pre>
              </div>
            </section>
          )}

          {/* Chapter 3: MikroTik & FreeRADIUS */}
          {showSection('mikrotik') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <Router className="h-4 w-4 text-emerald-400 print:text-emerald-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ৩: জিরো-ডাউনটাইম MikroTik Core BNG ও FreeRADIUS কানেকশন (রানিং লাইন না কেটে!)'
                    : 'Chapter 3: Zero-Downtime MikroTik Core BNG & FreeRADIUS Integration'}
                </h3>
              </div>

              <ol className="space-y-1.5 text-xs text-slate-300 print:text-slate-700">
                <li>
                  <span className="font-bold text-emerald-300 print:text-emerald-700">Step 1:</span>{' '}
                  {isBn
                    ? 'MikroTik-এর Winbox -> New Terminal ওপেন করে নিচের সেফ স্ক্রিপ্টটি পেস্ট করুন। এটি শুধুমাত্র একটি আলাদা API ইউজার (oss_sync) তৈরি করবে এবং Port 8728 শুধু আপনার সার্ভারের জন্য খুলবে — কোনো চলমান PPPoE বা হটস্পট সেশন ডিসকানেক্ট হবে না!'
                    : 'Open Winbox -> New Terminal and paste the idempotent script below. It creates a scoped API user and restricts API port 8728 to your server IP without dropping active PPPoE customers.'}
                </li>
                <li>
                  <span className="font-bold text-emerald-300 print:text-emerald-700">Step 2:</span>{' '}
                  {isBn
                    ? 'যদি MikroTik-এ Public IP না থাকে (CGNAT বা আপস্ট্রিম রাউটারের পেছনে থাকে), তাহলে RouterOS v7-এ একটি WireGuard VPN টানেল (UDP 51820) করে Tunnel IP (যেমন 10.200.10.2) ব্যবহার করুন।'
                    : 'If the MikroTik is behind CGNAT with no Public IP, link it via RouterOS v7 WireGuard VPN (UDP 51820) and register the tunnel IP.'}
                </li>
                <li>
                  <span className="font-bold text-emerald-300 print:text-emerald-700">Step 3:</span>{' '}
                  {isBn
                    ? 'এবার ওয়েবসাইটের /system পোর্টালে গিয়ে "MikroTik Router Pool"-এ রাউটারটি অ্যাড করুন এবং "Test Connection & Sync" বা "Live RADIUS Sandbox Tester" দিয়ে লাইভ CPU, PPPoE ও ট্রাফিক চেক করুন।'
                    : 'Inside /system -> MikroTik Router Pool, register the router and click "Test Connection & Sync" (or test safely inside Live RADIUS Sandbox).'}
                </li>
              </ol>

              <div className="rounded-lg border border-slate-800 bg-[#050810] p-3.5 print:border-slate-300 print:bg-slate-100">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-emerald-300 print:text-emerald-700">
                    Winbox -&gt; New Terminal (MikroTik RouterOS v6 / v7)
                  </span>
                  <button
                    type="button"
                    onClick={() => copySnippet('mikrotik', mikrotikScript)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white print:hidden"
                  >
                    {copiedKey === 'mikrotik' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'mikrotik' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200 print:text-slate-900 whitespace-pre-wrap">
                  {mikrotikScript}
                </pre>
              </div>
            </section>
          )}

          {/* Chapter 4: 22+ Brand OLT & Keyless GIS */}
          {showSection('olt') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-3 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <Radio className="h-4 w-4 text-cyan-400 print:text-sky-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ৪: ২২+ ব্র্যান্ড OLT EMS, ১-ক্লিক ONU নামকরণ ও Keyless GIS ফাইবার ম্যাপ'
                    : 'Chapter 4: 22+ Brand OLT EMS, 1-Click Auto-Sync ONU & Keyless Fiber GIS'}
                </h3>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 print:text-slate-700">
                <li>
                  •{' '}
                  {isBn
                    ? '/noc পোর্টালে "OLT & ONU Optical Monitor"-এ গিয়ে Huawei, ZTE, VSOL, BDCOM, C-DATA সহ ২২+ ব্র্যান্ডের OLT IP, SNMP ও SSH/Telnet সেভ করুন (সব পাসওয়ার্ড AES-256-GCM এনক্রিপ্টেড থাকবে)।'
                    : 'Open /noc -> OLT & ONU Optical Monitor to add Huawei, ZTE, VSOL, BDCOM, C-DATA (22+ presets) with AES-256-GCM encrypted CLI access.'}
                </li>
                <li>
                  •{' '}
                  {isBn
                    ? '"1-Click Auto-Sync ONU Descriptions" চাপলে প্রতিটি ONU অটোমেটিক CustID_Username_Phone_Zone নামে আপডেট হবে এবং Dying Gasp বনাম Fiber Cut আলাদাভাবে দেখাবে।'
                    : 'Run "1-Click Auto-Sync ONU Descriptions" to auto-label ONUs as CustID_Username_Phone_Zone and separate Dying Gasp vs LOS Fiber Cuts.'}
                </li>
                <li>
                  •{' '}
                  {isBn
                    ? 'Keyless Esri Satellite & OpenStreetMap GIS ম্যাপে Google Maps API চার্জ ছাড়াই OLT, TJ Box ও ১:৮/১:১৬/১:৩২ স্প্লিটার বসাতে পারবেন — এবং ফিল্ড ইঞ্জিনিয়াররা ইন্টারনেট ছাড়া অফলাইনেও কাজ Queue করে সিঙ্ক করতে পারবে।'
                    : 'Use the keyless Esri/OSM GIS map (zero Google Maps fees) to place TJ boxes & splitters, while field technicians can queue jobs offline inside basements.'}
                </li>
              </ul>
            </section>
          )}

          {/* Chapter 5: Gateways, SMS, Resend & ADMS */}
          {showSection('vault') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-3 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <KeyRound className="h-4 w-4 text-violet-400 print:text-violet-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ৫: পেমেন্ট গেটওয়ে (bKash/Nagad/SSLCommerz), SMS, Resend Email ও বায়োমেট্রিক ভল্ট'
                    : 'Chapter 5: Zero-Code Secrets Vault — Payments, Bangladesh SMS, Email & Biometric ADMS'}
                </h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 print:border-slate-200 print:bg-slate-50">
                  <div className="font-bold text-amber-300 print:text-amber-700">Payment &amp; Bangladesh SMS</div>
                  <p className="mt-1 text-slate-400 print:text-slate-600 leading-relaxed">
                    {isBn
                      ? '/master-owner -> Secrets & Gateways বা /system Vault-এ SSLCommerz, bKash/Nagad ও BulkSMSBD/SSL Wireless/GreenWeb কী বসালেই পেমেন্ট ও SMS অটো চালু হবে।'
                      : 'Configure SSLCommerz, bKash/Nagad IPN & BulkSMSBD/SSL Wireless/GreenWeb inside the browser Secrets Vault with zero code changes.'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 print:border-slate-200 print:bg-slate-50">
                  <div className="font-bold text-cyan-300 print:text-sky-700">Resend Email &amp; ZKTeco ADMS</div>
                  <p className="mt-1 text-slate-400 print:text-slate-600 leading-relaxed">
                    {isBn
                      ? `Resend API Key বসালে ডেমো পাসওয়ার্ড ও মাসিক কর্পোরেট Mushak 6.3 ইনভয়েস অটো ইমেইল হবে। বায়োমেট্রিক মেশিন পয়েন্ট করুন: https://${cleanDomain}/api/ops/adms/cdata`
                      : `Add Resend API key for 48h demo & monthly Mushak 6.3 email dispatch. Point ZKTeco/Hikvision ADMS terminals to https://${cleanDomain}/api/ops/adms/cdata.`}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Chapter 6: Presentation & All 12 + 4 Roles */}
          {showSection('presentation') && (
            <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4 print:border-slate-300 print:bg-white">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 print:border-slate-200">
                <Layers className="h-4 w-4 text-amber-400 print:text-amber-700" />
                <h3 className="text-base font-bold text-white print:text-slate-900">
                  {isBn
                    ? 'অধ্যায় ৬: ক্লায়েন্ট প্রেজেন্টেশন গাইড, ১২টি ISP রোল + ৪টি Master Vendor রোল'
                    : 'Chapter 6: 15-Minute Client Pitch Blueprint + Complete 12 ISP & 4 Vendor Roles'}
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3.5 space-y-1.5 print:border-slate-200 print:bg-slate-50">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-300 print:text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{isBn ? '৪টি Master Owner Vendor টিম রোল (User ID & Password)' : '4 Master Owner Vendor Staff Roles'}</span>
                  </div>
                  <p className="text-slate-300 print:text-slate-700 leading-relaxed">
                    {isBn
                      ? 'আপনার /master-owner প্যানেল থেকে ৪টি স্টাফ রোলের জন্য আলাদা ইউজার আইডি ও পাসওয়ার্ড সেট করতে পারবেন: Vendor Accounts (লাইসেন্স পেমেন্ট/ভাউচার), Vendor Marketing (ডেমো লিড/CRM), Vendor Installer (MikroTik/OLT/DNS সেটআপ) এবং Vendor Helpdesk (সাপোর্ট) — সাথে TOTP 2FA।'
                      : 'Assign separate User ID & Password from /master-owner for Vendor Accounts, Vendor Marketing, Vendor Installer, and Vendor Helpdesk with 2FA protection.'}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3.5 space-y-1.5 print:border-slate-200 print:bg-slate-50">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300 print:text-amber-700">
                    <Presentation className="h-3.5 w-3.5" />
                    <span>{isBn ? '১৫ মিনিটের উইনিং ক্লায়েন্ট প্রেজেন্টেশন স্টেপ' : '15-Minute Client Presentation Script'}</span>
                  </div>
                  <p className="text-slate-300 print:text-slate-700 leading-relaxed">
                    {isBn
                      ? '১) হোমপেজের Subdomain Previewer ও ROI Calculator দেখান -> ২) /head থেকে Friday/Eid অটো-কাটঅফ বন্ধ ও ৮০মিমি POS স্লিপ দেখান -> ৩) /noc থেকে Auto-Sync ONU ও Keyless GIS দেখান -> ৪) /system ও MAC/Corporate B2B (Mushak 6.3 সহ) দেখিয়ে ৪৮ ঘণ্টার ডেমো দিন!'
                      : '1) Demo live subdomain & ROI calculator -> 2) Show /head Holiday Billing & 80mm POS -> 3) Demo /noc Auto-Sync ONU & Keyless GIS -> 4) Prove Zero-Drop MikroTik + MAC/Corporate Mushak 6.3 & hand over 48h demo.'}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
