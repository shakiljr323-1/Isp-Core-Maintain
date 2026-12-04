import React, { useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  Info,
  KeyRound,
  Lock,
  Radio,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { LoginBanner, TenantBrandPublic } from '../types';
import { LoginTopology3D } from './LoginTopology3D';

interface LoginPage3DProps {
  needsMasterSetup: boolean;
  loginBanner?: LoginBanner;
  activeTenant?: TenantBrandPublic | null;
  error: string;
  requires2fa?: boolean;
  busy: boolean;
  onLogin: (userId: string, password: string, totpCode?: string) => Promise<void>;
  onSetupMaster: (passcode: string) => Promise<void>;
  onOpenPublicStatus?: () => void;
  onOpenInterview?: () => void;
  onOpenShowcase?: () => void;
}

const ROLE_PRESETS: Array<{
  label: string;
  route: string;
  userId: string;
  password: string;
  superAdmin?: boolean;
}> = [
  { label: 'Head Ops', route: '/head', userId: 'HEAD-01', password: '', superAdmin: true },
  { label: 'System Engr', route: '/system-engr', userId: 'SYS-01', password: '', superAdmin: true },
  { label: 'NOC', route: '/noc', userId: 'NOC-01', password: '' },
  { label: 'Engineer', route: '/engineer', userId: 'ENG-04', password: '' },
  { label: 'Call Center', route: '/call-center', userId: 'CC-01', password: '' },
  { label: 'Reseller', route: '/reseller', userId: 'RES-01', password: '' },
  { label: 'Marketing', route: '/marketing', userId: 'MKT-TL-01', password: '' },
  { label: 'Client', route: '/client', userId: 'FC-1001', password: '' },
];

export const LoginPage3D: React.FC<LoginPage3DProps> = ({
  needsMasterSetup,
  loginBanner,
  activeTenant,
  error,
  requires2fa,
  busy,
  onLogin,
  onSetupMaster,
  onOpenPublicStatus,
  onOpenInterview,
  onOpenShowcase,
}) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [localError, setLocalError] = useState('');
  const [headDirectoryUnlocked, setHeadDirectoryUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    return p === '/head' || p.startsWith('/head/') || p === '/system-master';
  });

  const isHeadTyped = ['HEAD-01', 'HEAD', 'SYSTEM', 'MASTER'].includes(
    userId.trim().toUpperCase()
  );
  const showHeadRoleDirectory = headDirectoryUnlocked || isHeadTyped;

  const companyName = activeTenant?.companyName || 'Alo Communications';
  const brandColor = activeTenant?.primaryColor || '#06b6d4';
  const monogram =
    activeTenant?.logoMonogram ||
    companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() ||
    'AC';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError('');
    if (needsMasterSetup) {
      if (setupPasscode.trim().length < 6) {
        setLocalError('Master passcode must be at least 6 characters.');
        return;
      }
      if (setupPasscode !== setupConfirm) {
        setLocalError('Passcodes do not match.');
        return;
      }
      await onSetupMaster(setupPasscode.trim());
      return;
    }
    if (!userId.trim() || !password.trim()) {
      setLocalError('Please enter both your User ID and Password.');
      return;
    }
    await onLogin(userId.trim(), password.trim(), totpCode.trim() || undefined);
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#050a14] text-slate-100">
      {/* Interactive 3D Optical Network Background */}
      <LoginTopology3D />

      {/* Top HUD Bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-4 lg:px-8">
        <div className="flex items-center gap-3">
          {activeTenant?.logoUrl ? (
            <img
              src={activeTenant.logoUrl}
              alt={companyName}
              className="h-9 w-9 rounded-lg border border-cyan-500/30 object-cover"
            />
          ) : (
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/30 font-mono text-xs font-bold text-slate-950"
              style={{ backgroundColor: brandColor }}
            >
              {monogram}
            </div>
          )}
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-white">
              {companyName}
            </div>
            <div className="font-mono text-[10px] tracking-[0.14em] text-cyan-300/80 uppercase">
              Carrier-Grade ISP &amp; Optical NOC
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-2 font-mono text-[11px] text-slate-400 sm:flex">
          <Radio className="h-3.5 w-3.5 text-emerald-400" />
          <span>CORE ROUTER</span>
          <span className="text-cyan-500/60">&rarr;</span>
          <span>OLT</span>
          <span className="text-cyan-500/60">&rarr;</span>
          <span>SPLITTER</span>
          <span className="text-cyan-500/60">&rarr;</span>
          <span className="text-emerald-300">FIELD ONU</span>
        </div>
      </header>

      {/* Center Glassmorphism Login Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-6">
        <div className="w-full max-w-[430px] rounded-2xl border border-cyan-400/20 bg-[#071122]/75 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-7">
          {/* Header */}
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-400">
                {needsMasterSetup ? 'Initial Node Provisioning' : 'Unified RBAC Portal Access'}
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                {needsMasterSetup ? 'Claim Master Console' : 'Sign In to Operations'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {needsMasterSetup
                  ? 'Set the initial Head of Operations passcode to unlock this ISP node.'
                  : 'Enter your assigned User ID and password. You will be routed directly to your authorized portal.'}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>

          {/* Optional NOC / Maintenance Banner */}
          {loginBanner?.enabled && loginBanner.message && (
            <div
              className={`mb-4 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                loginBanner.severity === 'critical'
                  ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                  : loginBanner.severity === 'warning'
                    ? 'border-amber-500/40 bg-amber-950/40 text-amber-200'
                    : 'border-cyan-500/30 bg-cyan-950/35 text-cyan-200'
              }`}
            >
              {loginBanner.severity === 'info' ? (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <div>
                <strong className="font-semibold">{loginBanner.title}:</strong> {loginBanner.message}
              </div>
            </div>
          )}

          {/* Login or First-Run Setup Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {needsMasterSetup ? (
              <>
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Head of Operations Passcode
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={setupPasscode}
                      onChange={(e) => setSetupPasscode(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoFocus
                      className="w-full rounded-xl border border-slate-700/80 bg-[#050c19]/90 py-2.5 pl-9 pr-10 font-mono text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-300"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Confirm Master Passcode
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Re-enter passcode"
                    className="w-full rounded-xl border border-slate-700/80 bg-[#050c19]/90 px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="login-user-id"
                    className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300"
                  >
                    User ID
                  </label>
                  <div className="relative">
                    <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400/80" />
                    <input
                      id="login-user-id"
                      type="text"
                      value={userId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUserId(val);
                        if (['HEAD-01', 'HEAD', 'SYSTEM', 'MASTER'].includes(val.trim().toUpperCase())) {
                          setHeadDirectoryUnlocked(true);
                        }
                      }}
                      placeholder="Enter your assigned User ID"
                      autoComplete="username"
                      autoFocus
                      className="w-full rounded-xl border border-slate-700/80 bg-[#050c19]/90 py-2.5 pl-10 pr-3.5 font-mono text-sm text-white placeholder-slate-500 transition-colors focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400/80" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter account password or client PIN"
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-slate-700/80 bg-[#050c19]/90 py-2.5 pl-10 pr-11 font-mono text-sm text-white placeholder-slate-500 transition-colors focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-cyan-300"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {requires2fa && (
                  <div>
                    <label
                      htmlFor="login-totp"
                      className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300"
                    >
                      6-Digit Authenticator Code (2FA)
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-400" />
                      <input
                        id="login-totp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="w-full rounded-xl border border-amber-500/50 bg-[#050c19]/90 py-2.5 pl-10 pr-3.5 font-mono text-sm tracking-[0.3em] text-amber-200 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {(localError || error) && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{localError || error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-[0_8px_28px_rgba(6,182,212,0.28)] transition-all hover:brightness-110 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {busy
                  ? 'Authenticating...'
                  : needsMasterSetup
                    ? 'Activate Master Console'
                    : 'Sign In'}
              </span>
            </button>

            {!needsMasterSetup && onOpenInterview && (
              <button
                type="button"
                onClick={onOpenInterview}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-bold text-cyan-200 transition-colors hover:border-cyan-400/70 hover:bg-cyan-500/20"
              >
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                <span>Candidate Technical Interview / Assessment</span>
              </button>
            )}
          </form>

          {/* Head of Operations ONLY Role ID Quick-Select Directory */}
          {!needsMasterSetup && showHeadRoleDirectory && (
            <div className="mt-5 border-t border-slate-800/80 pt-4">
              <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <span>Role Directory (Head Ops Only)</span>
                <span className="text-cyan-400/80">8 Portals</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ROLE_PRESETS.map((preset) => {
                  const selected = userId.trim().toUpperCase() === preset.userId;
                  return (
                    <button
                      key={preset.userId}
                      type="button"
                      onClick={() => {
                        setUserId(preset.userId);
                        setLocalError('');
                      }}
                      className={`rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        selected
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800/90 bg-[#050c19]/75 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <div className="truncate text-[10px] font-semibold leading-tight">
                        {preset.label}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[9px] text-slate-500">
                        {preset.userId}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Subtle Footer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-[11px] text-slate-500 lg:px-8">
        <span className="font-mono">
          Strict RBAC Enforcement · Super Admins Only Cross-Portal Access
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {onOpenShowcase && (
            <button
              type="button"
              onClick={onOpenShowcase}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 hover:underline"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Product Showcase &amp; Pricing (/showcase)</span>
            </button>
          )}
          {onOpenPublicStatus && (
            <button
              type="button"
              onClick={onOpenPublicStatus}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 hover:underline"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Live Network Status (/status)</span>
            </button>
          )}
          <span className="font-mono text-slate-500">
            {activeTenant?.customDomain || 'Enterprise Fiber OSS / BSS'}
          </span>
        </div>
      </footer>
    </div>
  );
};
