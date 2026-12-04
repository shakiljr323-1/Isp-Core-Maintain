import React, { useState } from 'react';
import {
  AlertTriangle,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { LoginBanner, PortalRole, TenantBrandPublic } from '../types';
import { PORTAL_META } from '../utils/portalRouting';

interface PortalLoginGateProps {
  open: boolean;
  portal: PortalRole;
  needsMasterSetup: boolean;
  loginBanner?: LoginBanner;
  activeTenant?: TenantBrandPublic | null;
  onSelectPortal: (portal: PortalRole) => void;
  onStaffLogin: (userId: string, password: string, totpCode?: string) => Promise<void>;
  onClientLogin: (subscriberId: string, pin: string) => Promise<void>;
  onSetupMaster: (passcode: string) => Promise<void>;
  onEnterPreview: (portal: PortalRole) => void;
  onClose?: () => void;
  error: string;
  requires2fa?: boolean;
  busy: boolean;
}

interface QuickStaffSeed {
  code: string;
  label: string;
  route: string;
  pass: string;
  portal: PortalRole;
}

const QUICK_STAFF_ACCOUNTS: QuickStaffSeed[] = [
  { code: 'HEAD-01', label: 'Head of Ops', route: '/head', pass: '', portal: 'system' },
  { code: 'SYS-01', label: 'System Engr', route: '/system', pass: 'isp2026', portal: 'admin' },
  { code: 'NOC-01', label: 'NOC Operator', route: '/noc', pass: 'isp2026', portal: 'noc' },
  { code: 'ENG-04', label: 'Field Engr', route: '/engr', pass: 'isp2026', portal: 'engineer' },
  { code: 'CC-01', label: 'Call Center', route: '/callcenter', pass: 'isp2026', portal: 'callcenter' },
  { code: 'MKT-TL-01', label: 'Mkt Leader', route: '/marketing', pass: 'isp2026', portal: 'marketing' },
  { code: 'MKT-01', label: 'Mkt Exec', route: '/marketing', pass: 'isp2026', portal: 'marketing' },
  { code: 'RES-01', label: 'MAC Reseller', route: '/reseller', pass: 'isp2026', portal: 'reseller' },
];

export const PortalLoginGate: React.FC<PortalLoginGateProps> = ({
  open,
  portal,
  needsMasterSetup,
  loginBanner,
  activeTenant,
  onSelectPortal,
  onStaffLogin,
  onClientLogin,
  onSetupMaster,
  onEnterPreview,
  onClose,
  error,
  requires2fa = false,
  busy,
}) => {
  const [authMode, setAuthMode] = useState<'staff' | 'client'>(
    portal === 'client' ? 'client' : 'staff'
  );
  const [staffUserId, setStaffUserId] = useState(() => {
    const found = QUICK_STAFF_ACCOUNTS.find((q) => q.portal === portal);
    return found ? found.code : 'SYS-01';
  });
  const [staffPassword, setStaffPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [clientUserId, setClientUserId] = useState('FC-1001');
  const [clientPin, setClientPin] = useState('');
  const [setupPass, setSetupPass] = useState('');

  if (!open) return null;

  const meta = PORTAL_META[portal];
  const brandColor = activeTenant?.primaryColor || '#06b6d4';
  const isHeadId = ['HEAD-01', 'HEAD', 'MASTER', 'SYSTEM'].includes(
    staffUserId.trim().toUpperCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-700/80 bg-[#0d1526] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            {activeTenant?.logoUrl ? (
              <img
                src={activeTenant.logoUrl}
                alt={activeTenant.companyName}
                className="h-9 w-9 rounded-lg border border-slate-700 object-cover"
              />
            ) : activeTenant ? (
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                style={{ backgroundColor: brandColor }}
              >
                {activeTenant.logoMonogram}
              </div>
            ) : (
              <ShieldCheck className="h-5 w-5 text-cyan-400" />
            )}
            <div>
              <h2 className="font-display text-sm font-bold text-slate-100">
                {activeTenant ? `${activeTenant.companyName} — ` : ''}
                {authMode === 'staff' ? 'Unified Staff & RBAC Sign In' : 'Customer Self-Care Sign In'}
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                {authMode === 'staff'
                  ? 'Enter Employee ID or Username — auto-routes to your authorized portal'
                  : 'Subscriber ID + Self-Care PIN (/client)'}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-4 p-6">
          {loginBanner?.enabled && loginBanner.message && (
            <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/30 px-3.5 py-2.5 text-xs text-cyan-200">
              <div className="font-semibold text-cyan-300">{loginBanner.title}</div>
              <div className="mt-0.5 text-slate-300">{loginBanner.message}</div>
            </div>
          )}

          {/* Mode Toggle: Unified Staff Login vs Customer Self-Care */}
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#090d16] p-1">
            <button
              type="button"
              onClick={() => setAuthMode('staff')}
              style={
                authMode === 'staff'
                  ? { backgroundColor: `${brandColor}24`, color: brandColor }
                  : undefined
              }
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                authMode === 'staff' ? '' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Unified Staff Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('client');
                onSelectPortal('client');
              }}
              style={
                authMode === 'client'
                  ? { backgroundColor: `${brandColor}24`, color: brandColor }
                  : undefined
              }
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                authMode === 'client' ? '' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Customer Self-Care</span>
            </button>
          </div>

          {authMode === 'staff' ? (
            <>
              {/* Quick-fill Employee Directory Chips — Head of Operations ONLY */}
              {(portal === 'system' || isHeadId) && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>Role Directory (Head Ops Only)</span>
                    <span className="font-mono text-cyan-400/80">8 Portals</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {QUICK_STAFF_ACCOUNTS.map((acc) => {
                      const active = staffUserId.trim().toUpperCase() === acc.code;
                      return (
                        <button
                          key={acc.code}
                          type="button"
                          onClick={() => {
                            setStaffUserId(acc.code);
                            setStaffPassword('');
                            onSelectPortal(acc.portal);
                          }}
                          className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                              : 'border-slate-800 bg-[#090d16] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
                            <span>{acc.code}</span>
                            <span className="text-[9px] opacity-70">{acc.route}</span>
                          </div>
                          <div className="truncate text-[10px] opacity-80">{acc.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isHeadId && needsMasterSetup ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onSetupMaster(setupPass);
                  }}
                  className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-950/20 p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <KeyRound className="h-4 w-4" />
                    <span>First-Run Head of Operations (HEAD-01) Passcode Setup</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Initialize your Head of Operations master password to secure executive RBAC, hardware integrations, and audit trails.
                  </p>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={setupPass}
                    onChange={(e) => setSetupPass(e.target.value)}
                    placeholder="Choose HEAD-01 Master Password (min 4 chars)"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
                  >
                    {busy ? 'Initializing Master Lock...' : 'Set HEAD-01 Password & Sign In'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onStaffLogin(staffUserId, staffPassword, totpCode || undefined);
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Employee User ID or Username
                    </label>
                    <input
                      type="text"
                      required
                      value={staffUserId}
                      onChange={(e) => setStaffUserId(e.target.value)}
                      placeholder="Enter your assigned Employee ID"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300">Password</label>
                    <input
                      type="password"
                      required
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Enter your individual staff password"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>

                  {(isHeadId || requires2fa) && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300">
                        Authenticator App 6-Digit Code (if 2FA enabled)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="Optional unless 2FA enabled"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                  )}

                  {error && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    style={{ backgroundColor: brandColor }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      {busy
                        ? 'Verifying Credentials & Permissions...'
                        : `Sign In as ${staffUserId.trim().toUpperCase() || 'Employee'}`}
                    </span>
                  </button>
                </form>
              )}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onClientLogin(clientUserId, clientPin);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Subscriber User ID
                </label>
                <input
                  type="text"
                  required
                  value={clientUserId}
                  onChange={(e) => setClientUserId(e.target.value.toUpperCase())}
                  placeholder="FC-1001"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">Portal PIN</label>
                <input
                  type="password"
                  required
                  value={clientPin}
                  onChange={(e) => setClientPin(e.target.value)}
                  placeholder="1234"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-mono">Demo: FC-1001 / 1234</span>
                <button
                  type="button"
                  onClick={() => {
                    setClientUserId('FC-1001');
                    setClientPin('1234');
                  }}
                  className="font-semibold text-cyan-400 hover:underline"
                >
                  Fill Demo Client
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                style={{ backgroundColor: brandColor }}
                className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{busy ? 'Signing In...' : 'Sign In to Customer Self-Care'}</span>
              </button>
            </form>
          )}

          {/* Instant Preview Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <div className="text-[11px] text-slate-400">
              Need quick read-only inspection?
            </div>
            <button
              type="button"
              onClick={() => onEnterPreview(portal)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-300"
            >
              <Eye className="h-3.5 w-3.5 text-cyan-400" />
              <span>Open Preview ({meta.path})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>
              Individual employee RBAC enforced live · Unauthorized modules & APIs automatically locked
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
