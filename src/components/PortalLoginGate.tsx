import React, { useState } from 'react';
import {
  AlertTriangle,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { LoginBanner, PortalRole, TenantBrandPublic } from '../types';
import { PORTAL_META } from '../utils/portalRouting';
import { CarvedOtpInput, SoftGoldSplitCard } from './SoftGoldSplitCard';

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
  canOpenPreview?: boolean;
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
  { code: 'COL-01', label: 'Bill Collector', route: '/engineer', pass: 'isp2026', portal: 'engineer' },
  { code: 'ACC-01', label: 'Account Team', route: '/accounts', pass: 'isp2026', portal: 'accounts' },
  { code: 'STR-01', label: 'Store Keeper', route: '/engineer', pass: 'isp2026', portal: 'engineer' },
  { code: 'MED-01', label: 'Media / IPTV', route: '/noc', pass: 'isp2026', portal: 'noc' },
  { code: 'AUD-01', label: 'BTRC Auditor', route: '/noc', pass: 'isp2026', portal: 'noc' },
  { code: 'HR-01', label: 'Admin / HR Ops', route: '/system-engr', pass: 'isp2026', portal: 'admin' },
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
  canOpenPreview = true,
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
  const isHeadId = ['HEAD-01', 'HEAD', 'MASTER', 'SYSTEM'].includes(
    staffUserId.trim().toUpperCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[28px]">
        <SoftGoldSplitCard
          crestIcon={<ShieldCheck className="h-5 w-5" />}
          eyebrow={activeTenant?.companyName || 'RBAC Identity Gate'}
          title={
            authMode === 'staff' ? 'Unified Staff & RBAC Sign In' : 'Customer Self-Care Sign In'
          }
          subtitle={
            authMode === 'staff'
              ? 'Enter your Employee ID or Username to route directly to your authorized operational portal.'
              : 'Sign in with your Subscriber ID and Self-Care PIN to inspect live speed, billing & optical dBm.'
          }
          formHeaderEyebrow={authMode === 'staff' ? 'Staff Credentials' : 'Subscriber Self-Care'}
          formHeaderTitle={
            authMode === 'staff' ? 'Authenticate Portal Session' : 'Subscriber PIN Verification'
          }
          onClose={onClose}
          closeLabel="Close sign-in modal"
          highlights={[
            {
              icon: <UserCheck className="h-3.5 w-3.5" />,
              title: 'Live RBAC Enforcement',
              description: 'Unauthorized modules and hardware APIs are automatically locked per role.',
            },
            {
              icon: <Eye className="h-3.5 w-3.5" />,
              title: `Quick Inspection (${meta.path})`,
              description: 'Need read-only verification first? Open Preview Mode directly below.',
            },
          ]}
          asideFooter={
            canOpenPreview ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onEnterPreview(portal)}
                  className="neu-gold-btn-secondary inline-flex w-full items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-bold"
                >
                  <Eye className="h-3.5 w-3.5 text-[#9c6e11]" />
                  <span>Open Preview ({meta.path})</span>
                </button>
                <p className="text-[11px] text-[#6d6250]">
                  Individual employee RBAC enforced live across all tenant routes.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-[#6d6250]">
                Strict role isolation active: only Head of Operations (/head) can preview other portals.
              </p>
            )
          }
        >
          <div className="space-y-4">
            {loginBanner?.enabled && loginBanner.message && (
              <div className="neu-gold-raised-sm px-3.5 py-2.5 text-xs text-[#4e422c]">
                <div className="font-bold text-[#8c6211]">{loginBanner.title}</div>
                <div className="mt-0.5 text-[#5c513e]">{loginBanner.message}</div>
              </div>
            )}

            {/* Tactile Carved Mode Toggle */}
            <div className="neu-gold-inset grid grid-cols-2 gap-1.5 p-1.5">
              <button
                type="button"
                onClick={() => setAuthMode('staff')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  authMode === 'staff'
                    ? 'neu-gold-btn'
                    : 'text-[#665c4b] hover:text-[#1a1610]'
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
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  authMode === 'client'
                    ? 'neu-gold-btn'
                    : 'text-[#665c4b] hover:text-[#1a1610]'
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
                    <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6d6250]">
                      <span>Role Directory (Head Ops Only)</span>
                      <span className="text-[#9c6e11]">14 Roles</span>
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
                            className={`rounded-xl px-2.5 py-1.5 text-left transition ${
                              active
                                ? 'neu-gold-inset border border-[#c99b2e]/60 text-[#1a1610]'
                                : 'neu-gold-raised-sm text-[#4e4537]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                              <span>{acc.code}</span>
                              <span className="text-[9px] text-[#8c6211]">{acc.route}</span>
                            </div>
                            <div className="truncate text-[10px] text-[#6d6250]">{acc.label}</div>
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
                    className="neu-gold-raised space-y-3 p-4"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-[#8c6211]">
                      <KeyRound className="h-4 w-4" />
                      <span>First-Run Head of Operations (HEAD-01) Passcode Setup</span>
                    </div>
                    <p className="text-xs text-[#5c513e]">
                      Initialize your Head of Operations master password to secure executive RBAC, hardware integrations, and audit trails.
                    </p>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={setupPass}
                      onChange={(e) => setSetupPass(e.target.value)}
                      placeholder="Choose HEAD-01 Master Password (min 4 chars)"
                      className="neu-gold-input px-4 py-2.5 font-mono text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="neu-gold-btn w-full px-4 py-3 text-xs font-bold"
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
                    className="space-y-3.5"
                  >
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Employee User ID or Username
                      </label>
                      <input
                        type="text"
                        required
                        value={staffUserId}
                        onChange={(e) => setStaffUserId(e.target.value)}
                        placeholder="Enter your assigned Employee ID"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        placeholder="Enter your individual staff password"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                      />
                    </div>

                    {(isHeadId || requires2fa) && (
                      <CarvedOtpInput
                        idPrefix="gate-totp"
                        value={totpCode}
                        onChange={setTotpCode}
                        label="Authenticator 6-Digit Code (Optional unless 2FA enabled)"
                        disabled={busy}
                      />
                    )}

                    {error && (
                      <div className="flex items-center gap-2 rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b]">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#dc2626]" />
                        <span>{error}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="neu-gold-btn flex w-full items-center justify-center gap-2 px-4 py-3.5 text-xs font-bold"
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
                className="space-y-3.5"
              >
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                    Subscriber User ID
                  </label>
                  <input
                    type="text"
                    required
                    value={clientUserId}
                    onChange={(e) => setClientUserId(e.target.value.toUpperCase())}
                    placeholder="FC-1001"
                    className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                    Portal PIN
                  </label>
                  <input
                    type="password"
                    required
                    value={clientPin}
                    onChange={(e) => setClientPin(e.target.value)}
                    placeholder="1234"
                    className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                  />
                </div>
                {error && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b]">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#dc2626]" />
                    <span>{error}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] text-[#6d6250]">
                  <span className="font-mono">Demo: FC-1001 / 1234</span>
                  <button
                    type="button"
                    onClick={() => {
                      setClientUserId('FC-1001');
                      setClientPin('1234');
                    }}
                    className="font-bold text-[#9c6e11] hover:underline"
                  >
                    Fill Demo Client
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="neu-gold-btn flex w-full items-center justify-center gap-2 px-4 py-3.5 text-xs font-bold"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>{busy ? 'Signing In...' : 'Sign In to Customer Self-Care'}</span>
                </button>
              </form>
            )}
          </div>
        </SoftGoldSplitCard>
      </div>
    </div>
  );
};
