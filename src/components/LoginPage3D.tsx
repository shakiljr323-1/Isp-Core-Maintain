import React, { Suspense, useState } from 'react';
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
import { CarvedOtpInput, SoftGoldSplitCard } from './SoftGoldSplitCard';

const LoginTopology3D = React.lazy(() =>
  import('./LoginTopology3D').then((m) => ({ default: m.LoginTopology3D }))
);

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
    <div className="portal-glass-3d-canvas relative flex min-h-screen w-full flex-col justify-between overflow-hidden text-slate-100">
      {/* Interactive 3D Optical Network Background (Loaded asynchronously so Login Form paints instantly) */}
      <Suspense fallback={null}>
        <LoginTopology3D />
      </Suspense>

      {/* Top HUD Bar */}
      <header className="theme-black-topbar relative z-10 flex items-center justify-between border-b border-transparent px-5 py-4 lg:px-8">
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

      {/* Center White & Gold 3D Soft UI Split-Card Login */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-6">
        <div className="w-full max-w-[900px]">
          <SoftGoldSplitCard
            crestIcon={<ShieldCheck className="h-5 w-5" />}
            eyebrow={needsMasterSetup ? 'Initial Node Provisioning' : 'Unified RBAC Portal Access'}
            title={needsMasterSetup ? 'Claim Master Console' : 'Sign In to Operations'}
            subtitle={
              needsMasterSetup
                ? 'Set the initial Head of Operations passcode to unlock this ISP node.'
                : 'Enter your assigned User ID and password. You will be routed directly to your authorized portal.'
            }
            formHeaderEyebrow={companyName}
            formHeaderTitle={needsMasterSetup ? 'Master Passcode Setup' : 'Identity Verification'}
            highlights={[
              {
                icon: <Lock className="h-3.5 w-3.5" />,
                title: 'Role-Locked Portal Routing',
                description: 'Automatic dispatch to /head, /system, /noc, /engr, /reseller, /marketing, or /client.',
              },
              {
                icon: <KeyRound className="h-3.5 w-3.5" />,
                title: '2FA & Audit Protection',
                description: 'Individual staff credentials with optional 6-digit authenticator verification.',
              },
            ]}
            asideFooter={
              <div className="space-y-1 text-xs">
                <div className="font-bold text-[#1a1610]">{companyName}</div>
                <div className="font-mono text-[11px] text-[#665c4b]">
                  {activeTenant?.customDomain || 'Enterprise Fiber OSS / BSS'}
                </div>
              </div>
            }
          >
            {/* Optional NOC / Maintenance Banner */}
            {loginBanner?.enabled && loginBanner.message && (
              <div
                className={`mb-4 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                  loginBanner.severity === 'critical'
                    ? 'border-[#dc2626]/35 bg-[#fef2f2] text-[#991b1b]'
                    : loginBanner.severity === 'warning'
                      ? 'border-[#c99b2e]/45 bg-[#fef9e7] text-[#7c560d]'
                      : 'border-[#c99b2e]/30 bg-[#f7f2e3] text-[#4e422c]'
                }`}
              >
                {loginBanner.severity === 'info' ? (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9c6e11]" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b45309]" />
                )}
                <div>
                  <strong className="font-bold">{loginBanner.title}:</strong> {loginBanner.message}
                </div>
              </div>
            )}

            {/* Login or First-Run Setup Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {needsMasterSetup ? (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                      Head of Operations Passcode
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={setupPasscode}
                        onChange={(e) => setSetupPasscode(e.target.value)}
                        placeholder="Minimum 6 characters"
                        autoFocus
                        className="neu-gold-input py-3 pl-10 pr-11 font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#7a6f5d] hover:text-[#1a1610]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                      Confirm Master Passcode
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      placeholder="Re-enter passcode"
                      className="neu-gold-input px-4 py-3 font-mono text-sm"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="login-user-id"
                      className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]"
                    >
                      User ID
                    </label>
                    <div className="relative">
                      <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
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
                        className="neu-gold-input py-3 pl-10 pr-4 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter account password or client PIN"
                        autoComplete="current-password"
                        className="neu-gold-input py-3 pl-10 pr-11 font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#7a6f5d] hover:text-[#1a1610]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {requires2fa && (
                    <CarvedOtpInput
                      idPrefix="login-totp"
                      value={totpCode}
                      onChange={setTotpCode}
                      label="6-Digit Authenticator Code (2FA)"
                      helperText="Enter the 6-digit verification code from your authenticator app."
                      disabled={busy}
                    />
                  )}
                </>
              )}

              {(localError || error) && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
                  <span>{localError || error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="neu-gold-btn flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold"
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
                  className="neu-gold-btn-secondary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold"
                >
                  <GraduationCap className="h-4 w-4 text-[#9c6e11]" />
                  <span>Candidate Technical Interview / Assessment</span>
                </button>
              )}
            </form>

            {/* Head of Operations ONLY Role ID Quick-Select Directory */}
            {!needsMasterSetup && showHeadRoleDirectory && (
              <div className="mt-5 border-t border-[#c99b2e]/20 pt-4">
                <div className="mb-2.5 flex items-center justify-between text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6d6250]">
                  <span>Role Directory (Head Ops Only)</span>
                  <span className="text-[#9c6e11]">8 Portals</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                        className={`rounded-xl px-2.5 py-2 text-left transition ${
                          selected
                            ? 'neu-gold-inset border border-[#c99b2e]/60 text-[#1a1610]'
                            : 'neu-gold-raised-sm text-[#4e4537]'
                        }`}
                      >
                        <div className="truncate text-[10px] font-bold leading-tight">
                          {preset.label}
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[9px] text-[#8c6211]">
                          {preset.userId}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </SoftGoldSplitCard>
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
              <span>SaaS Home &amp; Pricing (/)</span>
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
