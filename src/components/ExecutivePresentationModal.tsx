import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Moon,
  Presentation,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  buildPresentationSlides,
  downloadExecutivePresentationPdf,
  PresentationConfig,
  PresentationMetrics,
  PresentationTheme,
} from '../utils/presentationPdf';

interface ExecutivePresentationModalProps {
  open: boolean;
  onClose: () => void;
  defaultCompanyName: string;
  defaultPresenterName: string;
  defaultHotline: string;
  defaultEmail: string;
  defaultPortalUrl: string;
  metrics: PresentationMetrics;
  onNotify: (msg: string) => void;
}

export const ExecutivePresentationModal: React.FC<ExecutivePresentationModalProps> = ({
  open,
  onClose,
  defaultCompanyName,
  defaultPresenterName,
  defaultHotline,
  defaultEmail,
  defaultPortalUrl,
  metrics,
  onNotify,
}) => {
  const [companyName, setCompanyName] = useState(defaultCompanyName);
  const [tagline, setTagline] = useState(
    'Unified National ISP, FTTx Optical NOC & Automated Billing Platform'
  );
  const [presenterName, setPresenterName] = useState(defaultPresenterName);
  const [audienceName, setAudienceName] = useState('Executive Board & Enterprise Clients');
  const [presentationDate, setPresentationDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [theme, setTheme] = useState<PresentationTheme>('midnight');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [showCustomize, setShowCustomize] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setCompanyName(defaultCompanyName);
  }, [defaultCompanyName]);

  useEffect(() => {
    if (defaultPresenterName) setPresenterName(defaultPresenterName);
  }, [defaultPresenterName]);

  const config = useMemo<PresentationConfig>(
    () => ({
      companyName: companyName.trim() || defaultCompanyName || 'Alo Communications Limited',
      tagline: tagline.trim() || 'Unified National ISP & FTTx Management Platform',
      presenterName: presenterName.trim() || 'Head of Operations',
      audienceName: audienceName.trim() || 'Management & Partners',
      presentationDate: presentationDate || new Date().toISOString().slice(0, 10),
      hotline: defaultHotline || '16715',
      supportEmail: defaultEmail || 'info@alobd.com',
      portalUrl: defaultPortalUrl || 'portal.alobd.com',
      theme,
      metrics,
    }),
    [
      companyName,
      defaultCompanyName,
      tagline,
      presenterName,
      audienceName,
      presentationDate,
      defaultHotline,
      defaultEmail,
      defaultPortalUrl,
      theme,
      metrics,
    ]
  );

  const slides = useMemo(() => buildPresentationSlides(config), [config]);
  const activeSlide = slides[activeSlideIdx] || slides[0];

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setActiveSlideIdx((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, slides.length]);

  if (!open) return null;

  function handleDownloadPdf() {
    setDownloading(true);
    try {
      const fileName = downloadExecutivePresentationPdf(config);
      onNotify(`Downloaded 10-slide widescreen presentation: ${fileName}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF generation failed');
    } finally {
      setDownloading(false);
    }
  }

  const isCover = activeSlideIdx === 0;
  const isDarkSlide = isCover || theme === 'midnight';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Executive Presentation PDF Studio"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0b1220] text-slate-100 shadow-2xl">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1526] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Presentation className="h-5 w-5 shrink-0 text-cyan-400" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-100">
                Executive Presentation PDF Studio
              </h2>
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                10 Slides · 16:9 Widescreen Vector PDF · Live Portal Telemetry
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Theme Selector */}
            <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTheme('midnight')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                  theme === 'midnight'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Midnight NOC</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('corporate')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                  theme === 'corporate'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Corporate White</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCustomize((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                showCustomize
                  ? 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200'
                  : 'border-slate-700 bg-[#080d18] text-slate-300 hover:border-cyan-500/40 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Customize</span>
            </button>

            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF (10 Slides)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close presentation studio"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Customization Drawer */}
        {showCustomize && (
          <div className="grid grid-cols-1 gap-3 border-b border-slate-800 bg-[#090f1d] px-5 py-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Company / Brand Title</span>
              <input
                type="text"
                maxLength={70}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs lg:col-span-2">
              <span className="text-slate-400">Cover Tagline</span>
              <input
                type="text"
                maxLength={110}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Presenter Name</span>
              <input
                type="text"
                maxLength={60}
                value={presenterName}
                onChange={(e) => setPresenterName(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Target Audience / Client</span>
              <input
                type="text"
                maxLength={60}
                value={audienceName}
                onChange={(e) => setAudienceName(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-1">
              <span className="text-slate-400">Presentation Date</span>
              <input
                type="date"
                value={presentationDate}
                onChange={(e) => setPresentationDate(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </label>
          </div>
        )}

        {/* Main 16:9 Slide Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            className={`mx-auto flex min-h-[420px] w-full max-w-[960px] flex-col justify-between overflow-hidden rounded-xl border shadow-xl transition-colors ${
              isDarkSlide
                ? 'border-slate-700 bg-[#070d1a] text-slate-100'
                : 'border-slate-300 bg-slate-50 text-slate-900'
            }`}
          >
            {/* Top accent line */}
            <div className="h-1.5 w-full bg-cyan-500" />

            {isCover ? (
              <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
                <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-8">
                  <div>
                    <div className="font-mono text-xs font-bold tracking-wider text-cyan-400">
                      {activeSlide.kicker}
                    </div>
                    <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                      {activeSlide.title}
                    </h1>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                      {activeSlide.subtitle}
                    </p>
                  </div>

                  <div className="mt-8 space-y-1.5 border-t border-cyan-500/40 pt-4 text-xs text-slate-300">
                    {activeSlide.bullets.map((line, idx) => (
                      <div key={idx} className="font-mono">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-3 border-t border-emerald-500/35 bg-[#0c1a34] p-6 lg:col-span-4 lg:border-l lg:border-t-0">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Platform Highlights
                  </div>
                  {activeSlide.highlights.map((hl, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-700/80 bg-[#0f1d38] px-3.5 py-2.5"
                    >
                      <div className="font-mono text-[10px] uppercase text-slate-400">
                        {hl.label}
                      </div>
                      <div className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
                        {hl.value}
                      </div>
                      {hl.detail && (
                        <div className="text-[11px] text-cyan-300">{hl.detail}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <div
                    className={`font-mono text-[11px] font-bold tracking-wider ${
                      isDarkSlide ? 'text-cyan-400' : 'text-sky-700'
                    }`}
                  >
                    {activeSlide.kicker}
                  </div>
                  <h2
                    className={`mt-1.5 text-xl font-extrabold tracking-tight sm:text-2xl ${
                      isDarkSlide ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {activeSlide.title}
                  </h2>
                  <p
                    className={`mt-1.5 text-xs sm:text-sm ${
                      isDarkSlide ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {activeSlide.subtitle}
                  </p>

                  {/* KPI Highlights Row */}
                  {activeSlide.highlights.length > 0 && (
                    <div
                      className={`mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 ${
                        activeSlide.highlights.length >= 4
                          ? 'lg:grid-cols-4'
                          : activeSlide.highlights.length === 3
                            ? 'lg:grid-cols-3'
                            : 'lg:grid-cols-2'
                      }`}
                    >
                      {activeSlide.highlights.map((hl, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 ${
                            isDarkSlide
                              ? 'border-slate-800 bg-[#0f172a]'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div
                            className={`font-mono text-[10px] font-bold uppercase ${
                              isDarkSlide ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {hl.label}
                          </div>
                          <div
                            className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                              isDarkSlide ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {hl.value}
                          </div>
                          {hl.detail && (
                            <div
                              className={`mt-0.5 text-[11px] ${
                                isDarkSlide ? 'text-cyan-300' : 'text-sky-700'
                              }`}
                            >
                              {hl.detail}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Table View */}
                  {activeSlide.table && (
                    <div
                      className={`mt-5 overflow-x-auto rounded-lg border ${
                        isDarkSlide ? 'border-slate-800' : 'border-slate-200'
                      }`}
                    >
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr
                            className={
                              isDarkSlide
                                ? 'bg-sky-950 text-slate-100'
                                : 'bg-slate-900 text-white'
                            }
                          >
                            {activeSlide.table.headers.map((h, i) => (
                              <th key={i} className="px-3 py-2 font-mono text-[11px] font-bold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody
                          className={`divide-y ${
                            isDarkSlide ? 'divide-slate-800' : 'divide-slate-200'
                          }`}
                        >
                          {activeSlide.table.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={
                                isDarkSlide
                                  ? rIdx % 2 === 0
                                    ? 'bg-[#0d1526]'
                                    : 'bg-[#121d33]'
                                  : rIdx % 2 === 0
                                    ? 'bg-white'
                                    : 'bg-slate-100'
                              }
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3 py-2 ${
                                    cIdx === 0
                                      ? 'font-semibold whitespace-nowrap'
                                      : cIdx === 1
                                        ? `font-mono font-bold whitespace-nowrap ${
                                            isDarkSlide ? 'text-cyan-300' : 'text-sky-700'
                                          }`
                                        : isDarkSlide
                                          ? 'text-slate-300'
                                          : 'text-slate-700'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* 2x2 Capability Grid */}
                  {activeSlide.bullets.length > 0 && (
                    <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {activeSlide.bullets.map((bullet, bIdx) => {
                        const colonIdx = bullet.indexOf(':');
                        const hasLead = colonIdx > 0 && colonIdx < 46;
                        const lead = hasLead
                          ? bullet.slice(0, colonIdx).trim()
                          : `Capability ${bIdx + 1}`;
                        const body = hasLead ? bullet.slice(colonIdx + 1).trim() : bullet;
                        return (
                          <div
                            key={bIdx}
                            className={`rounded-lg border p-3.5 ${
                              isDarkSlide
                                ? 'border-slate-800 bg-[#0f172a]'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-2 text-xs font-bold">
                              <span
                                className={`font-mono ${
                                  isDarkSlide ? 'text-cyan-400' : 'text-sky-700'
                                }`}
                              >
                                0{bIdx + 1}
                              </span>
                              <span className={isDarkSlide ? 'text-slate-100' : 'text-slate-900'}>
                                {lead}
                              </span>
                            </div>
                            <p
                              className={`mt-1.5 text-xs leading-relaxed ${
                                isDarkSlide ? 'text-slate-400' : 'text-slate-600'
                              }`}
                            >
                              {body}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Slide Footer */}
                <div
                  className={`mt-6 flex items-center justify-between border-t pt-3 font-mono text-[10px] ${
                    isDarkSlide
                      ? 'border-slate-800 text-slate-500'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  <span>
                    {config.companyName} · {config.portalUrl}
                  </span>
                  <span className="hidden sm:inline">
                    Prepared for {config.audienceName} · {config.presentationDate}
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      isDarkSlide ? 'text-cyan-400' : 'text-sky-700'
                    }`}
                  >
                    {String(activeSlide.index).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Slide Switcher Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0d1526] px-4 py-2.5 sm:px-5">
          <button
            type="button"
            disabled={activeSlideIdx === 0}
            onClick={() => setActiveSlideIdx((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-1">
            {slides.map((s, idx) => (
              <button
                key={s.index}
                type="button"
                onClick={() => setActiveSlideIdx(idx)}
                title={s.title}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums transition-colors ${
                  idx === activeSlideIdx
                    ? 'bg-cyan-600 text-white'
                    : 'bg-[#080d18] text-slate-400 hover:text-slate-100'
                }`}
              >
                {String(s.index).padStart(2, '0')}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={activeSlideIdx === slides.length - 1}
            onClick={() => setActiveSlideIdx((p) => Math.min(slides.length - 1, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
