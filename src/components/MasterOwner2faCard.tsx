import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, KeyRound, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import { masterOwnerApi } from '../api/client';

interface MasterOwner2faCardProps {
  token: string;
  onNotify?: (msg: string) => void;
}

export const MasterOwner2faCard: React.FC<MasterOwner2faCardProps> = ({ token, onNotify }) => {
  const [enabled, setEnabled] = useState(false);
  const [secret, setSecret] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load2fa = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const setup = await masterOwnerApi.setup2fa(token);
      setEnabled(setup.enabled);
      setSecret(setup.secret);
      const dataUrl = await QRCode.toDataURL(setup.otpauthUrl, {
        width: 176,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Master Owner 2FA setup.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load2fa();
  }, [load2fa]);

  async function handleAction(action: 'enable' | 'disable' | 'rotate') {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await masterOwnerApi.verify2fa(token, {
        action,
        code: code.trim() || undefined,
      });
      setEnabled(res.enabled);
      setCode('');
      setStatusMsg(res.message);
      onNotify?.(res.message);
      if (res.secret && res.otpauthUrl) {
        setSecret(res.secret);
        const dataUrl = await QRCode.toDataURL(res.otpauthUrl, {
          width: 176,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        setQrDataUrl(dataUrl);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '2FA update failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-500/35 bg-[#0c111e] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Master Owner 2FA Authenticator Protection (RFC 6238 TOTP)
            </h3>
            <p className="text-xs text-slate-400">
              Require a 6-digit Google Authenticator / Authy code whenever signing in with the Master Owner passcode.
            </p>
          </div>
        </div>
        <span
          className={`font-mono text-xs font-bold ${
            enabled ? 'text-emerald-400' : 'text-amber-300'
          }`}
        >
          {enabled ? '2FA ACTIVE' : '2FA OPTIONAL (NOT ENABLED)'}
        </span>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-2.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-400">Loading Authenticator QR configuration...</div>
      ) : (
        <div className="grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-4 flex flex-col items-center gap-3 rounded-xl border border-slate-800 bg-[#070b14] p-4">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Master Owner Authenticator 2FA QR Code"
                className="h-40 w-40 rounded-lg bg-white p-1.5"
              />
            )}
            <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0c111e] px-2.5 py-1.5 font-mono text-[11px] text-amber-200">
              <span className="truncate">{secret}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(secret);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                aria-label="Copy 2FA secret key"
                className="text-slate-400 hover:text-white shrink-0"
              >
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-8 space-y-4">
            <ol className="space-y-1.5 text-xs text-slate-300">
              <li>1. Scan this QR code in Google Authenticator, Authy, or 1Password.</li>
              <li>2. Enter the live 6-digit code below and click Activate 2FA.</li>
              <li>3. Vendor team logins remain separate; this protects the Super Owner passcode.</li>
            </ol>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[180px]">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit Authenticator code"
                  className="w-full rounded-xl border border-slate-700 bg-[#070b14] py-2 pl-9 pr-3 font-mono text-xs tracking-widest text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {!enabled ? (
                <button
                  type="button"
                  disabled={busy || code.length !== 6}
                  onClick={() => void handleAction('enable')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Activate 2FA</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || code.length !== 6}
                  onClick={() => void handleAction('disable')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60 disabled:opacity-50 whitespace-nowrap"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  <span>Disable 2FA</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAction('rotate')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:border-amber-400/50 hover:text-white whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Rotate Secret</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
