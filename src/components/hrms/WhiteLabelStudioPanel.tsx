import React, { useCallback, useEffect, useState } from 'react';
import { Globe, Image as ImageIcon, Loader2, Palette, Save, Upload } from 'lucide-react';
import { hrmsEnterpriseApi } from '../../api/client';
import type { ErpWhiteLabelConfig } from '../../types';

export const WhiteLabelStudioPanel: React.FC<{
  token: string;
  onNotify?: (msg: string) => void;
}> = ({ token, onNotify }) => {
  const [form, setForm] = useState<ErpWhiteLabelConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewLoader, setPreviewLoader] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hrmsEnterpriseApi.getWhiteLabel();
      setForm(res.whiteLabel);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load white-label settings.');
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyToDocument(cfg: ErpWhiteLabelConfig) {
    if (typeof document === 'undefined') return;
    if (cfg.appName) document.title = cfg.appName;
    if (cfg.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = cfg.faviconUrl;
    }
  }

  function handleFileUpload(field: 'logoUrl' | 'faviconUrl', file: File | undefined) {
    if (!file || !form) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/x-icon'];
    if (!allowed.includes(file.type)) {
      onNotify?.('Upload PNG, JPEG, WEBP, or ICO image files only.');
      return;
    }
    if (file.size > 512 * 1024) {
      onNotify?.('Keep uploaded branding images under 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm({ ...form, [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await hrmsEnterpriseApi.saveWhiteLabel(token, form);
      setForm(res.whiteLabel);
      applyToDocument(res.whiteLabel);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save branding.');
    } finally {
      setSaving(false);
    }
  }

  if (!form) {
    return <div className="noc-card rounded-xl p-5 text-xs text-slate-400">Loading White-Label Studio…</div>;
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-cyan-400" />
          <div>
            <h3 className="text-sm font-bold text-white">White-Label Branding Studio (Admin Only)</h3>
            <p className="text-xs text-slate-400">
              Dynamic app name, logo, favicon, support contact, loading preloader, and timezone/locale settings.
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving…' : 'Save & Apply'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="noc-card rounded-xl p-5 lg:col-span-2 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Application Name</label>
              <input
                type="text"
                value={form.appName}
                onChange={(e) => setForm({ ...form, appName: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Portal Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Support Email</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Support Phone</label>
              <input
                type="text"
                value={form.supportPhone}
                onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-800 pt-4">
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] uppercase text-slate-400">Logo URL or Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder="https://cdn.example.com/logo.png"
                  className="flex-1 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50">
                  <Upload className="h-3 w-3" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload('logoUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] uppercase text-slate-400">Favicon URL or Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.faviconUrl}
                  onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
                  placeholder="https://cdn.example.com/favicon.png"
                  className="flex-1 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50">
                  <Upload className="h-3 w-3" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/x-icon"
                    className="hidden"
                    onChange={(e) => handleFileUpload('faviconUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 border-t border-slate-800 pt-4">
            <div>
              <label className="mb-1 flex items-center gap-1 font-mono text-[10px] uppercase text-slate-400">
                <Globe className="h-3 w-3" /> Timezone
              </label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              >
                <option value="Asia/Dhaka">Asia/Dhaka (UTC+6)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</option>
                <option value="Asia/Dubai">Asia/Dubai (UTC+4)</option>
                <option value="Europe/London">Europe/London (UTC+0)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Locale</label>
              <select
                value={form.locale}
                onChange={(e) => setForm({ ...form, locale: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              >
                <option value="en-BD">en-BD (Bangladesh)</option>
                <option value="en-US">en-US (Global)</option>
                <option value="en-IN">en-IN (India)</option>
                <option value="en-GB">en-GB (UK)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Date Format</label>
              <select
                value={form.dateFormat}
                onChange={(e) => setForm({ ...form, dateFormat: e.target.value as ErpWhiteLabelConfig['dateFormat'] })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              >
                <option value="DD-MMM-YYYY">DD-MMM-YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 border-t border-slate-800 pt-4">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={form.preloaderEnabled}
                onChange={(e) => setForm({ ...form, preloaderEnabled: e.target.checked })}
                className="rounded border-slate-700"
              />
              Enable Loading Preloader
            </label>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Preloader Style</label>
              <select
                value={form.preloaderStyle}
                onChange={(e) => setForm({ ...form, preloaderStyle: e.target.value as ErpWhiteLabelConfig['preloaderStyle'] })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              >
                <option value="minimal-ring">Minimal Ring</option>
                <option value="spinner">Dual Spinner</option>
                <option value="pulse-bar">Progress Bar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Preloader Text</label>
              <input
                type="text"
                value={form.preloaderText}
                onChange={(e) => setForm({ ...form, preloaderText: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        </div>

        {/* Live Brand Preview */}
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Live Preview</h4>
            <button
              type="button"
              onClick={() => {
                setPreviewLoader(true);
                window.setTimeout(() => setPreviewLoader(false), 1800);
              }}
              className="rounded border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:border-cyan-400/50"
            >
              Test Loader
            </button>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3">
            <div className="flex items-center gap-3">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="Brand logo" className="h-10 w-10 rounded-lg object-cover border border-slate-700" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300">
                  <ImageIcon className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{form.appName}</div>
                <div className="truncate text-[11px] text-slate-400">{form.tagline}</div>
              </div>
            </div>
            <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400 space-y-1">
              <div>Support: {form.supportEmail}</div>
              <div>Hotline: {form.supportPhone}</div>
              <div className="font-mono text-[10px] text-cyan-300">
                {form.timezone} · {form.locale} · {form.dateFormat}
              </div>
            </div>
          </div>

          {(previewLoader || form.preloaderEnabled) && (
            <div className="rounded-xl border border-slate-800 bg-[#070c17] p-4 flex flex-col items-center justify-center gap-2 text-center">
              {form.preloaderStyle === 'pulse-bar' ? (
                <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full w-2/3 rounded-full bg-cyan-400 animate-pulse" />
                </div>
              ) : (
                <Loader2 className={`h-6 w-6 text-cyan-400 ${previewLoader ? 'animate-spin' : ''}`} />
              )}
              <div className="text-[11px] text-slate-300">{form.preloaderText}</div>
            </div>
          )}

          <div className="text-[10px] text-slate-500">
            Last updated by {form.updatedBy} · {new Date(form.updatedAt).toLocaleString()}
          </div>
        </div>
      </div>
    </form>
  );
};
