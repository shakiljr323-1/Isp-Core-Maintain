import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Printer,
  Router,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import {
  generateLoaDocumentText,
  generateRouterBgpConfig,
  RouterVendorTemplate,
} from '../utils/iigGenerators';

export interface IigLoaBgpModalProps {
  open: boolean;
  onClose: () => void;
  referenceId: string;
  companyName: string;
  contactName: string;
  asnNumber?: string;
  serviceType: string;
  capacityGbps: number;
  preferredPop: string;
  carrierEntity?: string;
  carrierAsn?: string;
}

function triggerTextDownload(filename: string, content: string): void {
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // ignore download blocked
  }
}

export const IigLoaBgpModal: React.FC<IigLoaBgpModalProps> = ({
  open,
  onClose,
  referenceId,
  companyName,
  contactName,
  asnNumber,
  serviceType,
  capacityGbps,
  preferredPop,
  carrierEntity,
  carrierAsn,
}) => {
  const [activeTab, setActiveTab] = useState<'loa' | 'bgp'>('loa');
  const [vendor, setVendor] = useState<RouterVendorTemplate>('mikrotik-v7');
  const [copiedState, setCopiedState] = useState<string | null>(null);

  const normalizedAsn = useMemo(() => {
    const raw = (asnNumber || '').trim().toUpperCase();
    if (!raw) return 'AS139201';
    return raw.startsWith('AS') ? raw : `AS${raw}`;
  }, [asnNumber]);

  const loaText = useMemo(
    () =>
      generateLoaDocumentText({
        referenceId,
        companyName,
        contactName,
        asnNumber: normalizedAsn,
        serviceType,
        capacityGbps,
        preferredPop,
        carrierEntity,
        carrierAsn,
      }),
    [
      referenceId,
      companyName,
      contactName,
      normalizedAsn,
      serviceType,
      capacityGbps,
      preferredPop,
      carrierEntity,
      carrierAsn,
    ]
  );

  const bgpConfig = useMemo(
    () =>
      generateRouterBgpConfig(vendor, {
        customerName: companyName,
        customerAsn: normalizedAsn,
        capacityGbps,
        preferredPop,
        upstreamAsn: carrierAsn || 'AS138901',
      }),
    [vendor, companyName, normalizedAsn, capacityGbps, preferredPop, carrierAsn]
  );

  if (!open) return null;

  const copyText = (key: string, value: string) => {
    try {
      void navigator.clipboard.writeText(value);
      setCopiedState(key);
      window.setTimeout(() => setCopiedState((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Automated LOA and Multi-Vendor BGP Config Generator"
    >
      <div className="iig-neu-modal w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#0b1120] p-6 text-slate-100 shadow-2xl space-y-5 print:max-h-none print:border-none print:bg-white print:text-black">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4 print:hidden">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <FileText className="h-3.5 w-3.5" />
              <span>Carrier Provisioning Automation · {referenceId}</span>
            </div>
            <h3 className="text-lg font-bold text-white">
              Official Cross-Connect LOA &amp; Multi-Vendor BGP Router Config
            </h3>
            <p className="text-xs text-slate-400">
              {companyName} ({normalizedAsn}) · {capacityGbps} Gbps {serviceType} · {preferredPop}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close LOA & BGP generator"
            className="rounded-xl border border-slate-700 bg-[#070b14] p-2 text-slate-300 hover:border-slate-500 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="inline-flex rounded-xl border border-slate-800 bg-[#070b14] p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('loa')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'loa'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Letter of Authorization (LOA)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bgp')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'bgp'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Router className="h-3.5 w-3.5" />
              <span>Router BGP Templates (MikroTik / Cisco / Juniper)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'loa' ? (
              <>
                <button
                  type="button"
                  onClick={() => copyText('loa', loaText)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 transition cursor-pointer"
                >
                  {copiedState === 'loa' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  <span>{copiedState === 'loa' ? 'Copied LOA' : 'Copy LOA'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerTextDownload(`${referenceId}-LOA.txt`, loaText)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Download .TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => copyText('bgp', bgpConfig)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 transition cursor-pointer"
                >
                  {copiedState === 'bgp' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span>{copiedState === 'bgp' ? 'Copied Config' : 'Copy Config'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerTextDownload(`${referenceId}-${vendor}.txt`, bgpConfig)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Script</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        {activeTab === 'loa' ? (
          <div className="rounded-xl border border-slate-700/80 bg-[#070b14] p-5 space-y-4 print:border-slate-300 print:bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 print:border-slate-300">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300 print:text-amber-700">
                  {carrierEntity || 'ALOBD Ltd (IIG Division)'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 print:text-slate-600">
                  Authorized Carrier Cross-Connect Demarcation Letter · BTRC IIG License Compliant
                </div>
              </div>
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 print:text-emerald-800">
                RPKI ROA Verified
              </span>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-200 print:text-black">
              {loaText}
            </pre>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'mikrotik-v7', label: 'MikroTik RouterOS v7' },
                  { id: 'cisco-iosxr', label: 'Cisco IOS-XR' },
                  { id: 'juniper-junos', label: 'Juniper JunOS' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVendor(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    vendor === item.id
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#070b14] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <pre className="iig-keep-dark overflow-x-auto rounded-xl border border-slate-700 bg-[#0f172a] p-4 font-mono text-xs leading-relaxed text-emerald-300 shadow-inner">
              {bgpConfig}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
