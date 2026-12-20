import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  GitCompare,
  Globe,
  HardDrive,
  Headphones,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  Palette,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Store,
  TrendingUp,
  Unlock,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { masterOwnerApi, MasterOwnerSession, VendorTeamRole } from '../api/client';
import { CompanyServicePresentation } from './CompanyServicePresentation';
import { OwnerFeatureAndRoiPanel } from './IspGrowthOperationsSuite';
import { MasterOwnerSalesSuite } from './MasterOwnerSalesSuite';
import { SingleResellerSalesDesk } from './SingleResellerSalesDesk';
import { DemoLeadsDesk } from './DemoLeadsDesk';
import { ExpressMigrationWizard } from './ExpressMigrationWizard';
import { MasterTenantLicensingBuilder } from './MasterTenantLicensingBuilder';
import { MasterOwnerTutorialGuide } from './MasterOwnerTutorialGuide';
import { PortalSecretsVaultPanel } from './PortalSecretsVaultPanel';
import { MasterOwner2faCard } from './MasterOwner2faCard';
import { SoftGoldSplitCard } from './SoftGoldSplitCard';
import { IigCmsManagerPanel } from './IigCmsManagerPanel';
import { MasterOwnerIigControlPanel } from './MasterOwnerIigControlPanel';
import { EdgeCacheAndSecurityPanel } from './EdgeCacheAndSecurityPanel';
import { MasterOwnerSecurityGovernanceHub } from './MasterOwnerSecurityGovernanceHub';
import { MultinationalEnterprisePanel } from './MultinationalEnterprisePanel';
import {
  MasterOwnerTeamAccessManager,
  VendorAccountsDesk,
  VendorHelpdeskDesk,
  VendorInstallerDesk,
} from './MasterOwnerTeamWorkspaces';
import {
  DemoTrialLink,
  FeatureFlagsConfig,
  IssuedLicenseKey,
  MasterOwnerOverview,
  PopExpansionScenario,
  PortalRole,
  SaasPlan,
  TenantBrandPublic,
  TenantLicenseStatus,
  TenantOrganization,
} from '../types';

interface MasterOwnerPortalProps {
  session: MasterOwnerSession | null;
  onSessionChange: (session: MasterOwnerSession | null) => void;
  onBrandUpdated: (brand: TenantBrandPublic) => void;
  onPreviewTenantPortal: (role: PortalRole, brand: TenantBrandPublic) => void;
  onOpenShowcase?: () => void;
  onOpenPortalViaBridge?: (bridge: {
    targetPortal:
      | 'head'
      | 'admin'
      | 'noc'
      | 'accounts'
      | 'marketing'
      | 'reseller'
      | 'callcenter'
      | 'engineer'
      | 'staff-erp'
      | 'client'
      | 'iig';
    token: string;
    actorName: string;
    employeeCode: string;
    role?: PortalRole;
    actorId?: string;
    userId?: string;
    initialNav?: string;
    permissions?: import('../types').StaffPermission[];
    activeTenant?: TenantBrandPublic;
  }) => void;
}

type OwnerTab =
  | 'tenants'
  | 'team-access'
  | 'accounts-desk'
  | 'installer-desk'
  | 'helpdesk-desk'
  | 'demo-leads'
  | 'single-resellers'
  | 'sales-hub'
  | 'migration'
  | 'licenses'
  | 'demos'
  | 'analytics'
  | 'whitelabel'
  | 'presentation'
  | 'growth-control'
  | 'iig-control'
  | 'edge-shield'
  | 'security-governance'
  | 'secrets-vault'
  | 'tutorial';

const ALLOWED_TABS_BY_ROLE: Record<VendorTeamRole, OwnerTab[]> = {
  'super-owner': [
    'tenants',
    'team-access',
    'accounts-desk',
    'installer-desk',
    'helpdesk-desk',
    'demo-leads',
    'single-resellers',
    'sales-hub',
    'migration',
    'licenses',
    'demos',
    'analytics',
    'whitelabel',
    'presentation',
    'growth-control',
    'iig-control',
    'edge-shield',
    'security-governance',
    'secrets-vault',
    'tutorial',
  ],
  accounts: ['accounts-desk', 'single-resellers', 'analytics', 'iig-control'],
  marketing: ['demo-leads', 'sales-hub', 'demos', 'presentation', 'iig-control', 'single-resellers'],
  installer: ['installer-desk', 'migration', 'whitelabel'],
  helpdesk: ['helpdesk-desk'],
};

const ROLE_HEADER_BADGE: Record<VendorTeamRole, { label: string; style: string }> = {
  'super-owner': {
    label: 'MASTER OWNER',
    style: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  accounts: {
    label: 'ACCOUNTS TEAM',
    style: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  },
  marketing: {
    label: 'MARKETING TEAM',
    style: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
  },
  installer: {
    label: 'INSTALLER TEAM',
    style: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  },
  helpdesk: {
    label: 'VENDOR HELPDESK',
    style: 'border-violet-500/35 bg-violet-500/10 text-violet-300',
  },
};

const PLAN_PRESETS: Record<SaasPlan, { monthlyFeeBdt: number; maxOnuLimit: number; badge: string }> = {
  Starter: { monthlyFeeBdt: 18000, maxOnuLimit: 1000, badge: 'Up to 1,000 ONUs' },
  'National ISP Pro': { monthlyFeeBdt: 55000, maxOnuLimit: 10000, badge: 'Up to 10,000 ONUs' },
  'NTTN Carrier Unlimited': { monthlyFeeBdt: 120000, maxOnuLimit: 50000, badge: 'Carrier Scale (50K+ ONUs)' },
};

const COLOR_SWATCHES = ['#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#ef4444'];

function daysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T23:59:59Z`).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.ceil((target - Date.now()) / 86400000);
}

function addOneYear(isoDate: string): string {
  const d = isoDate ? new Date(`${isoDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    now.setUTCFullYear(now.getUTCFullYear() + 1);
    return now.toISOString().slice(0, 10);
  }
  const base = d.getTime() < Date.now() ? new Date() : d;
  base.setUTCFullYear(base.getUTCFullYear() + 1);
  return base.toISOString().slice(0, 10);
}

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export const MasterOwnerPortal: React.FC<MasterOwnerPortalProps> = ({
  session,
  onSessionChange,
  onBrandUpdated,
  onPreviewTenantPortal,
  onOpenShowcase,
  onOpenPortalViaBridge,
}) => {
  const [authStatus, setAuthStatus] = useState<{
    loaded: boolean;
    needsOwnerSetup: boolean;
    envConfigured: boolean;
    vendorCompany: string;
  }>({
    loaded: false,
    needsOwnerSetup: false,
    envConfigured: false,
    vendorCompany: 'ALOBD Ltd',
  });

  // Auth gate state
  const [loginMode, setLoginMode] = useState<'owner' | 'staff'>('owner');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [ownerTotpCode, setOwnerTotpCode] = useState('');
  const [ownerRequires2fa, setOwnerRequires2fa] = useState(false);
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const currentTeamRole: VendorTeamRole = session?.ownerTeamRole || 'super-owner';
  const allowedTabs: OwnerTab[] =
    session?.allowedMasterTabs && session.allowedMasterTabs.length > 0 && currentTeamRole !== 'super-owner'
      ? (session.allowedMasterTabs as OwnerTab[])
      : ALLOWED_TABS_BY_ROLE[currentTeamRole] || ALLOWED_TABS_BY_ROLE['super-owner'];

  // Dashboard state
  const [activeTab, setActiveTab] = useState<OwnerTab>('tenants');
  const [overview, setOverview] = useState<MasterOwnerOverview | null>(null);
  const [growthFlags, setGrowthFlags] = useState<FeatureFlagsConfig | null>(null);
  const [growthScenarios, setGrowthScenarios] = useState<PopExpansionScenario[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bridgeBusy, setBridgeBusy] = useState<string | null>(null);
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [healthLoading, setHealthLoading] = useState(false);
  const [backupBusy, setBackupBusy] = useState<'export' | 'restore' | null>(null);
  const [systemHealth, setSystemHealth] = useState<{
    status: string;
    checkedAt: string;
    uptimeSeconds: number;
    memoryRssMb: number;
    memoryHeapMb: number;
    totalStorageKb: number;
    counts: {
      tenants: number;
      activeTenants: number;
      graceTenants: number;
      suspendedTenants: number;
      subscribers: number;
      staff: number;
      licenseKeys: number;
      openTickets: number;
    };
    files: Array<{ name: string; sizeKb: number; updatedAt: string; exists: boolean }>;
  } | null>(null);

  // Tenant filtering & modal state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TenantLicenseStatus>('ALL');
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantOrganization | null>(null);
  const [savingTenant, setSavingTenant] = useState(false);

  // Tenant form fields
  const [formCompanyName, setFormCompanyName] = useState('');
  const [formDomain, setFormDomain] = useState('');
  const [formLogoUrl, setFormLogoUrl] = useState('');
  const [formMonogram, setFormMonogram] = useState('');
  const [formColor, setFormColor] = useState('#06b6d4');
  const [formPlan, setFormPlan] = useState<SaasPlan>('National ISP Pro');
  const [formBillingCycle, setFormBillingCycle] = useState<'Monthly' | 'Annual' | 'Lifetime'>('Monthly');
  const [formMonthlyFee, setFormMonthlyFee] = useState(55000);
  const [formLifetimeFee, setFormLifetimeFee] = useState(1320000);
  const [formMaxOnu, setFormMaxOnu] = useState(10000);
  const [formActiveOnu, setFormActiveOnu] = useState(0);
  const [formStatus, setFormStatus] = useState<TenantLicenseStatus>('Active');
  const [formExpiry, setFormExpiry] = useState('2027-12-31');
  const [formServerIp, setFormServerIp] = useState('103.145.120.80');
  const [formContactName, setFormContactName] = useState('');
  const [formContactEmail, setFormContactEmail] = useState('');
  const [formContactPhone, setFormContactPhone] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Anti-piracy license generator state
  const [licTenantId, setLicTenantId] = useState('');
  const [licDomain, setLicDomain] = useState('');
  const [licServerIp, setLicServerIp] = useState('');
  const [licPlan, setLicPlan] = useState<SaasPlan>('National ISP Pro');
  const [licMaxOnu, setLicMaxOnu] = useState(10000);
  const [licExpiry, setLicExpiry] = useState('2027-12-31');
  const [generatingKey, setGeneratingKey] = useState(false);

  // License verifier state
  const [verifyKeyInput, setVerifyKeyInput] = useState('');
  const [verifyDomainInput, setVerifyDomainInput] = useState('');
  const [verifyIpInput, setVerifyIpInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    reason: string;
    record?: {
      tenantName: string;
      plan: SaasPlan;
      boundDomain: string;
      boundServerIp: string;
      maxOnuLimit: number;
      expiresAt: string;
    };
  } | null>(null);
  const [verifying, setVerifying] = useState(false);

  // White-label live preview target & modular licensing target
  const [previewTenantId, setPreviewTenantId] = useState<string>('');
  const [licensingTenantId, setLicensingTenantId] = useState<string>('');
  const [iigControlSubTab, setIigControlSubTab] = useState<'access-control' | 'cms-quotes' | 'enterprise-ops'>('access-control');

  // 7-Day Demo Generator state
  const [demoProspect, setDemoProspect] = useState('');
  const [demoContactName, setDemoContactName] = useState('');
  const [demoContactEmail, setDemoContactEmail] = useState('');
  const [demoDomain, setDemoDomain] = useState('');
  const [demoMonogram, setDemoMonogram] = useState('');
  const [demoColor, setDemoColor] = useState('#06b6d4');
  const [demoPlan, setDemoPlan] = useState<SaasPlan>('National ISP Pro');
  const [creatingDemo, setCreatingDemo] = useState(false);

  const showNotice = useCallback((msg: string) => {
    setErrorMsg(null);
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const loadAuthStatus = useCallback(async () => {
    try {
      const st = await masterOwnerApi.getAuthStatus();
      setAuthStatus({
        loaded: true,
        needsOwnerSetup: st.needsOwnerSetup,
        envConfigured: st.envConfigured,
        vendorCompany: st.vendorCompany,
      });
    } catch {
      setAuthStatus((prev) => ({ ...prev, loaded: true }));
    }
  }, []);

  const loadGrowthControl = useCallback(async (token: string) => {
    try {
      const g = await masterOwnerApi.getGrowthControl(token);
      setGrowthFlags(g.featureFlags);
      setGrowthScenarios(g.expansionRoiScenarios || []);
    } catch {
      // Non-fatal if overview already catches auth errors
    }
  }, []);

  const loadOverview = useCallback(async (token: string, teamRole: VendorTeamRole = 'super-owner') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const overviewPromise = masterOwnerApi.getOverview(token);
      const [data] = await Promise.all([
        overviewPromise,
        teamRole === 'super-owner' ? loadGrowthControl(token) : Promise.resolve(),
      ]);
      setOverview(data);
      setPreviewTenantId((prev) => prev || data.activeTenantId || data.tenants[0]?.id || '');
      if (data.tenants.length > 0 && !licTenantId) {
        const first = data.tenants[0];
        setLicTenantId(first.id);
        setLicDomain(first.customDomain);
        setLicServerIp(first.serverIp);
        setLicPlan(first.plan);
        setLicMaxOnu(first.maxOnuLimit);
        setLicExpiry(first.expiryDate);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load SaaS vendor overview';
      setErrorMsg(message);
      if (message.toLowerCase().includes('expired') || message.toLowerCase().includes('authentication')) {
        onSessionChange(null);
      }
    } finally {
      setLoading(false);
    }
  }, [licTenantId, loadGrowthControl, onSessionChange]);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    if (session?.token) {
      const role: VendorTeamRole = session.ownerTeamRole || 'super-owner';
      const permitted =
        session.allowedMasterTabs && session.allowedMasterTabs.length > 0 && role !== 'super-owner'
          ? (session.allowedMasterTabs as OwnerTab[])
          : ALLOWED_TABS_BY_ROLE[role];
      if (!permitted.includes(activeTab)) {
        setActiveTab(permitted[0]);
      }
      void loadOverview(session.token, role);
    }
  }, [session?.token, session?.ownerTeamRole, session?.allowedMasterTabs, loadOverview]);

  const notifyWorkspace = useCallback(
    (msg: string, isError?: boolean) => {
      if (isError) {
        setNotice(null);
        setErrorMsg(msg);
      } else {
        showNotice(msg);
      }
    },
    [showNotice]
  );

  async function handleStaffLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (!staffUsername.trim() || !staffPassword.trim()) {
      setAuthError('Enter your User ID and Password.');
      return;
    }
    setAuthBusy(true);
    try {
      const nextSession = await masterOwnerApi.staffLogin(staffUsername.trim(), staffPassword.trim());
      setStaffUsername('');
      setStaffPassword('');
      onSessionChange(nextSession);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Vendor team login failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleOwnerAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (authStatus.needsOwnerSetup) {
      if (passcode.trim().length < 6) {
        setAuthError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }
    setAuthBusy(true);
    try {
      const nextSession = authStatus.needsOwnerSetup
        ? await masterOwnerApi.setupPasscode(passcode.trim())
        : await masterOwnerApi.login(passcode.trim(), ownerTotpCode.trim() || undefined);
      setPasscode('');
      setConfirmPasscode('');
      setOwnerTotpCode('');
      setOwnerRequires2fa(false);
      onSessionChange(nextSession);
      await loadAuthStatus();
    } catch (err) {
      const e = err as Error & { requires2fa?: boolean };
      if (e.requires2fa) setOwnerRequires2fa(true);
      setAuthError(e instanceof Error ? e.message : 'Master Owner authentication failed');
    } finally {
      setAuthBusy(false);
    }
  }

  function openCreateTenantModal() {
    setEditingTenant(null);
    setFormCompanyName('');
    setFormDomain('');
    setFormLogoUrl('');
    setFormMonogram('');
    setFormColor('#06b6d4');
    setFormPlan('National ISP Pro');
    setFormBillingCycle('Monthly');
    setFormMonthlyFee(PLAN_PRESETS['National ISP Pro'].monthlyFeeBdt);
    setFormMaxOnu(PLAN_PRESETS['National ISP Pro'].maxOnuLimit);
    setFormActiveOnu(0);
    setFormStatus('Active');
    setFormExpiry(addOneYear(new Date().toISOString().slice(0, 10)));
    setFormServerIp('103.145.120.88');
    setFormContactName('');
    setFormContactEmail('');
    setFormContactPhone('');
    setFormNotes('');
    setTenantModalOpen(true);
  }

  function openEditTenantModal(t: TenantOrganization) {
    setEditingTenant(t);
    setFormCompanyName(t.companyName);
    setFormDomain(t.customDomain);
    setFormLogoUrl(t.logoUrl);
    setFormMonogram(t.logoMonogram);
    setFormColor(t.primaryColor);
    setFormPlan(t.plan);
    setFormBillingCycle(t.billingCycle);
    setFormMonthlyFee(t.monthlyFeeBdt);
    setFormLifetimeFee(t.lifetimeFeeBdt || t.monthlyFeeBdt * 24);
    setFormMaxOnu(t.maxOnuLimit);
    setFormActiveOnu(t.activeOnuCount);
    setFormStatus(t.licenseStatus);
    setFormExpiry(t.expiryDate);
    setFormServerIp(t.serverIp);
    setFormContactName(t.contactName);
    setFormContactEmail(t.contactEmail);
    setFormContactPhone(t.contactPhone);
    setFormNotes(t.notes || '');
    setTenantModalOpen(true);
  }

  async function handleSaveTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.token) return;
    setSavingTenant(true);
    setErrorMsg(null);
    try {
      if (editingTenant) {
        const brandingPayload = {
          companyName: formCompanyName,
          customDomain: formDomain,
          logoUrl: formLogoUrl,
          logoMonogram: formMonogram,
          primaryColor: formColor,
          serverIp: formServerIp,
          contactName: formContactName,
          contactEmail: formContactEmail,
          contactPhone: formContactPhone,
          notes: formNotes,
        };
        const res = await masterOwnerApi.updateTenant(
          session.token,
          editingTenant.id,
          currentTeamRole === 'super-owner'
            ? {
                ...brandingPayload,
                plan: formPlan,
                billingCycle: formBillingCycle,
                monthlyFeeBdt: Number(formMonthlyFee),
                lifetimeFeeBdt: formBillingCycle === 'Lifetime' ? Number(formLifetimeFee) : undefined,
                maxOnuLimit: Number(formMaxOnu),
                activeOnuCount: Number(formActiveOnu),
                licenseStatus: formStatus,
                expiryDate: formExpiry,
              }
            : brandingPayload
        );
        setOverview(res.overview);
        onBrandUpdated(res.activeTenant);
        showNotice(`Updated organization profile for ${res.tenant.companyName}.`);
      } else {
        const res = await masterOwnerApi.createTenant(session.token, {
          companyName: formCompanyName,
          customDomain: formDomain,
          logoUrl: formLogoUrl,
          logoMonogram: formMonogram,
          primaryColor: formColor,
          plan: formPlan,
          billingCycle: formBillingCycle,
          monthlyFeeBdt: Number(formMonthlyFee),
          lifetimeFeeBdt: formBillingCycle === 'Lifetime' ? Number(formLifetimeFee) : undefined,
          maxOnuLimit: Number(formMaxOnu),
          licenseStatus: formStatus,
          expiryDate: formExpiry,
          serverIp: formServerIp,
          contactName: formContactName,
          contactEmail: formContactEmail,
          contactPhone: formContactPhone,
          notes: formNotes,
        });
        setOverview(res.overview);
        showNotice(
          res.issuedLicense?.licenseKey
            ? `Provisioned ${res.tenant.companyName} (${res.tenant.customDomain}) · Auto-issued Key: ${res.issuedLicense.licenseKey}`
            : `Provisioned new client tenant: ${res.tenant.companyName} (${res.tenant.customDomain}).`
        );
      }
      setTenantModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save organization');
    } finally {
      setSavingTenant(false);
    }
  }

  async function handleStatusSwitch(tenant: TenantOrganization, nextStatus: TenantLicenseStatus) {
    if (!session?.token || tenant.licenseStatus === nextStatus) return;
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.switchTenantStatus(session.token, tenant.id, nextStatus);
      setOverview(res.overview);
      onBrandUpdated(res.activeTenant);
      showNotice(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update license status');
    }
  }

  async function handleSetActiveBrand(tenant: TenantOrganization, launchRole?: PortalRole) {
    if (!session?.token) return;
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.setActiveTenant(session.token, tenant.id);
      setOverview(res.overview);
      setPreviewTenantId(tenant.id);
      onBrandUpdated(res.activeTenant);
      showNotice(res.message);
      if (launchRole) {
        onPreviewTenantPortal(launchRole, res.activeTenant);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to switch white-label brand');
    }
  }

  async function handleUnlockOwnIsp() {
    if (!session?.token || currentTeamRole !== 'super-owner') return;
    setBridgeBusy('unlock');
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.unlockOwnerIspUnlimited(
        session.token,
        activeWhiteLabelTenant?.id
      );
      setOverview(res.overview);
      onBrandUpdated(res.activeTenant);
      showNotice(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to unlock unlimited plan.');
    } finally {
      setBridgeBusy(null);
    }
  }

  async function handleLaunchPortalBridge(
    targetPortal:
      | 'head'
      | 'admin'
      | 'noc'
      | 'accounts'
      | 'marketing'
      | 'reseller'
      | 'callcenter'
      | 'engineer'
      | 'staff-erp'
      | 'client'
      | 'iig'
  ) {
    if (!session?.token || currentTeamRole !== 'super-owner' || !onOpenPortalViaBridge) return;
    setBridgeBusy(targetPortal);
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.openPortalBridge(session.token, targetPortal);
      if (res.activeTenant) {
        onBrandUpdated(res.activeTenant);
      }
      showNotice(res.message);
      onOpenPortalViaBridge(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Failed to open /${targetPortal} bridge.`);
    } finally {
      setBridgeBusy(null);
    }
  }

  async function openHealthAndBackupModal() {
    if (!session?.token || currentTeamRole !== 'super-owner') return;
    setHealthModalOpen(true);
    setHealthLoading(true);
    try {
      const data = await masterOwnerApi.getSystemHealth(session.token);
      setSystemHealth(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch system health.');
    } finally {
      setHealthLoading(false);
    }
  }

  async function handleExportBackup() {
    if (!session?.token || currentTeamRole !== 'super-owner') return;
    setBackupBusy('export');
    try {
      const snapshot = await masterOwnerApi.exportSystemBackup(session.token);
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `alobd-master-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotice('Full system backup JSON downloaded (master auth hashes safely omitted).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export backup.');
    } finally {
      setBackupBusy(null);
    }
  }

  async function handleRestoreBackupFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session?.token || currentTeamRole !== 'super-owner') return;
    setBackupBusy('restore');
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await masterOwnerApi.restoreSystemBackup(session.token, parsed);
      setOverview(res.overview);
      onBrandUpdated(res.activeTenant);
      showNotice(res.message);
      const nextHealth = await masterOwnerApi.getSystemHealth(session.token);
      setSystemHealth(nextHealth);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    } finally {
      setBackupBusy(null);
    }
  }

  async function handleQuickRenewTenant(tenant: TenantOrganization) {
    if (!session?.token) return;
    setErrorMsg(null);
    try {
      const nextExpiry = addOneYear(tenant.expiryDate);
      const res = await masterOwnerApi.updateTenant(session.token, tenant.id, {
        expiryDate: nextExpiry,
        licenseStatus: 'Active',
      });
      setOverview(res.overview);
      onBrandUpdated(res.activeTenant);
      showNotice(`Renewed ${tenant.companyName} through ${nextExpiry} and set status to Active.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Renewal update failed');
    }
  }

  async function handleGenerateLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.token) return;
    setGeneratingKey(true);
    setErrorMsg(null);
    try {
      const selectedTenant = overview?.tenants.find((t) => t.id === licTenantId);
      const res = await masterOwnerApi.generateLicenseKey(session.token, {
        tenantId: selectedTenant?.id,
        tenantName: selectedTenant?.companyName || licDomain,
        boundDomain: licDomain,
        boundServerIp: licServerIp,
        plan: licPlan,
        maxOnuLimit: Number(licMaxOnu),
        expiresAt: licExpiry,
      });
      setOverview(res.overview);
      setVerifyKeyInput(res.license.licenseKey);
      setVerifyDomainInput(res.license.boundDomain);
      setVerifyIpInput(res.license.boundServerIp);
      setVerifyResult(null);
      showNotice(`Generated domain & IP-locked license key ${res.license.licenseKey}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'License generation failed');
    } finally {
      setGeneratingKey(false);
    }
  }

  async function handleVerifyLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.token) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.verifyLicenseKey(session.token, {
        licenseKey: verifyKeyInput,
        domain: verifyDomainInput,
        serverIp: verifyIpInput,
      });
      setVerifyResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  }

  async function handleToggleRevoke(keyRecord: IssuedLicenseKey) {
    if (!session?.token) return;
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.toggleRevokeLicenseKey(
        session.token,
        keyRecord.id,
        !keyRecord.revoked
      );
      setOverview(res.overview);
      showNotice(
        res.license.revoked
          ? `Revoked license key ${res.license.licenseKey}.`
          : `Reinstated license key ${res.license.licenseKey}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update license key');
    }
  }

  function handleCopyText(id: string, text: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  }

  async function handleGenerateDemoTrial(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.token) return;
    setCreatingDemo(true);
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.createDemoTrial(session.token, {
        prospectCompany: demoProspect.trim(),
        contactName: demoContactName.trim(),
        contactEmail: demoContactEmail.trim() || undefined,
        customDomain: demoDomain.trim() || undefined,
        primaryColor: demoColor,
        logoMonogram: demoMonogram.trim() || undefined,
        plan: demoPlan,
      });
      setOverview(res.overview);
      setDemoProspect('');
      setDemoContactName('');
      setDemoContactEmail('');
      setDemoDomain('');
      setDemoMonogram('');
      showNotice(`Generated 7-day auto-expiring branded trial link for ${res.demo.prospectCompany}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate 7-day demo link');
    } finally {
      setCreatingDemo(false);
    }
  }

  async function handleToggleRevokeDemo(demo: DemoTrialLink) {
    if (!session?.token) return;
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.toggleRevokeDemoTrial(session.token, demo.id, !demo.revoked);
      setOverview(res.overview);
      showNotice(
        res.demo.revoked
          ? `Revoked 7-day trial link for ${res.demo.prospectCompany}.`
          : `Reinstated 7-day trial link for ${res.demo.prospectCompany}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update demo trial status');
    }
  }

  const filteredTenants = useMemo(() => {
    const list = overview?.tenants || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((t) => {
      if (statusFilter !== 'ALL' && t.licenseStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        t.companyName.toLowerCase().includes(q) ||
        t.customDomain.toLowerCase().includes(q) ||
        t.serverIp.includes(q) ||
        t.plan.toLowerCase().includes(q)
      );
    });
  }, [overview?.tenants, searchQuery, statusFilter]);

  const renewalsSorted = useMemo(() => {
    return [...(overview?.tenants || [])].sort(
      (a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate)
    );
  }, [overview?.tenants]);

  const planRevenueBreakdown = useMemo(() => {
    const plans: SaasPlan[] = ['NTTN Carrier Unlimited', 'National ISP Pro', 'Starter'];
    const list = overview?.tenants || [];
    const totalMrr = list.reduce((s, t) => s + (t.licenseStatus === 'Suspended' ? 0 : t.monthlyFeeBdt), 0) || 1;
    return plans.map((plan) => {
      const matched = list.filter((t) => t.plan === plan);
      const activeMrr = matched
        .filter((t) => t.licenseStatus !== 'Suspended')
        .reduce((s, t) => s + t.monthlyFeeBdt, 0);
      return {
        plan,
        count: matched.length,
        activeMrr,
        sharePct: Math.round((activeMrr / totalMrr) * 100),
      };
    });
  }, [overview?.tenants]);

  const activeWhiteLabelTenant = useMemo(() => {
    if (!overview) return null;
    return (
      overview.tenants.find((t) => t.id === overview.activeTenantId) ||
      overview.tenants[0] ||
      null
    );
  }, [overview]);

  const previewTenant = useMemo(() => {
    if (!overview) return null;
    return (
      overview.tenants.find((t) => t.id === previewTenantId) ||
      activeWhiteLabelTenant
    );
  }, [overview, previewTenantId, activeWhiteLabelTenant]);

  // --- DEDICATED MASTER OWNER AUTH GATE ---
  if (!session) {
    return (
      <div className="portal-glass-3d-canvas flex min-h-screen flex-col items-center justify-center px-4 py-12 text-slate-100">
        <div className="w-full max-w-4xl">
          <SoftGoldSplitCard
            crestIcon={<Shield className="h-5 w-5" />}
            eyebrow="Restricted Vendor Console · /master-owner"
            title="Software Company Owner"
            subtitle={
              authStatus.needsOwnerSetup
                ? 'First-run security initialization: claim your Software Company Owner master passcode to unlock Multi-Tenant White-Label SaaS management and API Keys Vault.'
                : 'Authenticate with your Software Company Owner master passcode. This route is strictly isolated and invisible to all ISP/NTTN tenant portals.'
            }
            formHeaderEyebrow={
              loginMode === 'owner' ? 'Master Owner Authentication' : 'Vendor Team Staff Login'
            }
            formHeaderTitle={
              loginMode === 'staff'
                ? 'Sign In With Staff User ID'
                : authStatus.needsOwnerSetup
                  ? 'Claim Master Owner Passcode'
                  : 'Unlock Vendor Control Plane'
            }
            highlights={[
              {
                icon: <KeyRound className="h-3.5 w-3.5" />,
                title: 'Master Owner Vault & Controls',
                description: 'Manage API keys, kill-switch, licenses, and create team credentials.',
              },
              {
                icon: <Users className="h-3.5 w-3.5" />,
                title: '4 Role-Scoped Vendor Teams',
                description: 'Dedicated logins for Accounts, Marketing, Installer & Vendor Helpdesk.',
              },
            ]}
            asideFooter={
              <p className="text-[11px] text-[#665c4b]">
                {authStatus.envConfigured
                  ? 'Protected by MASTER_OWNER_PASSCODE environment secret.'
                  : 'Staff User ID & Passwords are set and controlled directly by Master Owner.'}
              </p>
            }
          >
            {/* Dual Mode Switcher: Master Owner vs Team Staff */}
            <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#d6c7a9] bg-[#f4ede0] p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('owner');
                  setAuthError('');
                }}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                  loginMode === 'owner'
                    ? 'bg-[#2a2216] text-[#f9e7b8] shadow-sm'
                    : 'text-[#665c4b] hover:text-[#2a2216]'
                }`}
              >
                Master Owner
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('staff');
                  setAuthError('');
                }}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                  loginMode === 'staff'
                    ? 'bg-[#2a2216] text-[#f9e7b8] shadow-sm'
                    : 'text-[#665c4b] hover:text-[#2a2216]'
                }`}
              >
                Team Staff Login
              </button>
            </div>

            {authError && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b]">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#dc2626]" />
                <span>{authError}</span>
              </div>
            )}

            {loginMode === 'owner' ? (
              <form onSubmit={handleOwnerAuthSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                    {authStatus.needsOwnerSetup ? 'Create Master Owner Passcode' : 'Master Owner Passcode'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={authStatus.needsOwnerSetup ? 6 : 1}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={authStatus.needsOwnerSetup ? 'Minimum 6 characters' : 'Enter master owner passcode'}
                    className="neu-gold-input px-4 py-3 font-mono text-sm"
                    autoFocus
                  />
                </div>

                {authStatus.needsOwnerSetup && (
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                      Confirm Master Owner Passcode
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Re-enter passcode"
                      className="neu-gold-input px-4 py-3 font-mono text-sm"
                    />
                  </div>
                )}

                {!authStatus.needsOwnerSetup && ownerRequires2fa && (
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                      Authenticator 2FA Code (6 Digits)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={ownerTotpCode}
                      onChange={(e) => setOwnerTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="neu-gold-input px-4 py-3 font-mono text-sm tracking-widest"
                      autoFocus
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy || !authStatus.loaded}
                  className="neu-gold-btn flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold"
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {authBusy
                      ? 'Verifying...'
                      : authStatus.needsOwnerSetup
                        ? 'Claim Master Owner Passcode'
                        : 'Unlock Vendor Console'}
                  </span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleStaffLoginSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                    Staff User ID
                  </label>
                  <input
                    type="text"
                    required
                    value={staffUsername}
                    onChange={(e) => setStaffUsername(e.target.value)}
                    placeholder="e.g. acc.farhana, mkt.rafiq, inst.tanvir, hd.sadia"
                    className="neu-gold-input px-4 py-3 font-mono text-sm"
                    autoFocus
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
                    placeholder="Password set by Master Owner"
                    className="neu-gold-input px-4 py-3 font-mono text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="neu-gold-btn flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold"
                >
                  <Users className="h-4 w-4" />
                  <span>{authBusy ? 'Signing In...' : 'Sign In to Team Workspace'}</span>
                </button>
              </form>
            )}
          </SoftGoldSplitCard>
        </div>
      </div>
    );
  }

  return (
    <div className="portal-glass-3d-canvas min-h-screen text-slate-100">
      {/* Executive Vendor Header */}
      <header className="glass-neu-topbar sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 lg:px-6">
          <div className="flex items-center gap-3">
            <div className="glass-neu-emblem flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white">
                  {overview?.saasVendor.vendorCompany || authStatus.vendorCompany}
                </h1>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    ROLE_HEADER_BADGE[currentTeamRole].style
                  }`}
                >
                  {session.customRoleTitle || ROLE_HEADER_BADGE[currentTeamRole].label}
                </span>
                {session.username && (
                  <span className="font-mono text-[11px] text-slate-300">
                    {session.actorName} (@{session.username})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {currentTeamRole === 'super-owner'
                  ? 'Multi-Tenant White-Label SaaS & Enterprise Licensing Control Plane'
                  : `Scoped Vendor Workspace · Controlled by Master Owner`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeWhiteLabelTenant && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs">
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: activeWhiteLabelTenant.primaryColor }}
                />
                <span className="text-slate-400">Live Brand:</span>
                <span className="font-semibold text-white">{activeWhiteLabelTenant.companyName}</span>
                <span
                  className={`font-mono text-[10px] ${
                    activeWhiteLabelTenant.licenseStatus === 'Active'
                      ? 'text-emerald-400'
                      : activeWhiteLabelTenant.licenseStatus === 'Grace Period'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  ({activeWhiteLabelTenant.licenseStatus})
                </span>
              </div>
            )}

            {allowedTabs.includes('tutorial') && (
              <button
                type="button"
                onClick={() => setActiveTab('tutorial')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'tutorial'
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-amber-300 hover:border-amber-400/50'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Owner Tutorial</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadOverview(session.token, currentTeamRole)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={() => onSessionChange(null)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Filtered by Active Vendor Role) */}
        <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto border-t border-slate-800/60 px-4 lg:px-6">
          {(
            [
              { id: 'tenants', label: 'Tenants & Licenses', icon: Building2 },
              { id: 'team-access', label: 'Team Access & Credentials', icon: Users },
              { id: 'accounts-desk', label: 'Accounts & License Orders', icon: CreditCard },
              { id: 'installer-desk', label: 'Installer Onboarding', icon: Wrench },
              { id: 'helpdesk-desk', label: 'Vendor Helpdesk', icon: Headphones },
              { id: 'demo-leads', label: 'Demo Leads & Service Requests', icon: Mail },
              { id: 'single-resellers', label: 'Single Reseller Store', icon: Store },
              { id: 'sales-hub', label: 'Sales CRM, Invoices & Onboarding', icon: TrendingUp },
              { id: 'migration', label: 'Express Migration Wizard', icon: GitCompare },
              { id: 'licenses', label: 'License Keys & Anti-Piracy', icon: KeyRound },
              { id: 'demos', label: '7-Day Demo Generator', icon: Clock },
              { id: 'analytics', label: 'SaaS Billing & Server Usage', icon: CreditCard },
              { id: 'whitelabel', label: 'White-Label Live Preview', icon: Palette },
              { id: 'presentation', label: 'Company Services & Pitch Deck', icon: Presentation },
              { id: 'growth-control', label: 'Feature Switches & POP ROI', icon: Sliders },
              { id: 'iig-control', label: 'IIG Access, Packages & Quotes', icon: Globe },
              { id: 'edge-shield', label: 'Edge Cache & Anti-Bot WAF', icon: ShieldCheck },
              { id: 'security-governance', label: 'Security Governance & Roles', icon: Shield },
              { id: 'secrets-vault', label: 'Secrets & Gateways', icon: KeyRound },
              { id: 'tutorial', label: 'Owner Guide & Tutorial', icon: BookOpen },
            ] as const
          )
            .filter((tab) => allowedTabs.includes(tab.id))
            .map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold transition ${
                    active
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
        </div>
      </header>

      {currentTeamRole === 'super-owner' && onOpenPortalViaBridge && (
        <div className="border-b border-amber-500/20 bg-gradient-to-r from-[#0b1324] via-[#101b33] to-[#0b1324]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 lg:px-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Shield className="h-3 w-3" />
                My ISP Quick Launch
              </span>
              <span className="text-slate-300">
                {activeWhiteLabelTenant?.companyName || 'ALOBD Ltd'} ·{' '}
                <strong className="text-emerald-300">
                  {activeWhiteLabelTenant?.plan || 'NTTN Carrier Unlimited'}
                </strong>
              </span>
              {activeWhiteLabelTenant &&
                (activeWhiteLabelTenant.plan !== 'NTTN Carrier Unlimited' ||
                  activeWhiteLabelTenant.maxOnuLimit < 500000) && (
                  <button
                    type="button"
                    disabled={bridgeBusy !== null}
                    onClick={() => void handleUnlockOwnIsp()}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>{bridgeBusy === 'unlock' ? 'Unlocking…' : 'Unlock All Unlimited'}</span>
                  </button>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void openHealthAndBackupModal()}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <HardDrive className="h-3 w-3" />
                <span>Health & Backup</span>
              </button>
              {(
                [
                  { id: 'head', label: 'Head' },
                  { id: 'admin', label: 'Admin' },
                  { id: 'noc', label: 'NOC' },
                  { id: 'accounts', label: 'Accounts' },
                  { id: 'marketing', label: 'Marketing' },
                  { id: 'reseller', label: 'Reseller' },
                  { id: 'callcenter', label: 'Call Center' },
                  { id: 'engineer', label: 'Engineer' },
                  { id: 'staff-erp', label: 'Staff ERP' },
                  { id: 'iig', label: 'IIG' },
                  { id: 'client', label: 'Client' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={bridgeBusy !== null}
                  onClick={() => void handleLaunchPortalBridge(item.id)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                    item.id === 'head'
                      ? 'border-amber-400/55 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : item.id === 'iig'
                        ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                        : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>{bridgeBusy === item.id ? 'Opening…' : item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-6">
        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-mono text-[11px] text-emerald-300 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-mono text-[11px] text-rose-300 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Executive KPI Strip */}
        {overview && (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Recurring SaaS MRR</span>
                <CreditCard className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                {formatBdt(overview.metrics.mrrBdt)}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                ARR {formatBdt(overview.metrics.arrBdt)} / year
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Client Organizations</span>
                <Building2 className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                {overview.tenants.length}
              </p>
              <div className="mt-1 flex items-center gap-3 font-mono text-[11px] tabular-nums">
                <span className="text-emerald-400">{overview.metrics.activeTenants} Active</span>
                <span className="text-amber-400">{overview.metrics.graceTenants} Grace</span>
                <span className="text-rose-400">{overview.metrics.suspendedTenants} Locked</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Licensed ONU Utilization</span>
                <Activity className="h-4 w-4 text-violet-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                {overview.metrics.totalActiveOnus.toLocaleString()}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-violet-400"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (overview.metrics.totalActiveOnus / Math.max(1, overview.metrics.totalMaxOnuLimit)) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                Cap: {overview.metrics.totalMaxOnuLimit.toLocaleString()} ONUs across fleet
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Tenant Server Fleet Load</span>
                <Cpu className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                {overview.metrics.avgCpuPct}% CPU
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                RAM {overview.metrics.totalRamUsedGb} / {overview.metrics.totalRamCapacityGb} GB ·{' '}
                {overview.licenseKeys.filter((k) => !k.revoked).length} Active Keys
              </p>
            </div>
          </section>
        )}

        {/* TAB 1: TENANTS & LICENSES */}
        {activeTab === 'tenants' && overview && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search company, domain, IP..."
                    className="w-64 rounded-lg border border-slate-700 bg-[#070b14] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center rounded-lg border border-slate-800 bg-[#070b14] p-0.5 text-xs">
                  {(['ALL', 'Active', 'Grace Period', 'Suspended'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-medium transition ${
                        statusFilter === st
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {st === 'ALL' ? 'All Tenants' : st}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={openCreateTenantModal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <Plus className="h-4 w-4" />
                <span>Add Client Organization</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]">
              <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#090e1a] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 font-semibold">Organization &amp; Domain</th>
                    <th className="px-4 py-3 font-semibold">Plan &amp; Fee</th>
                    <th className="px-4 py-3 font-semibold">ONU / User Cap</th>
                    <th className="px-4 py-3 font-semibold">Expiry</th>
                    <th className="px-4 py-3 font-semibold">1-Click License Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredTenants.map((tenant) => {
                    const isActiveBrand = overview.activeTenantId === tenant.id;
                    const usagePct = Math.min(
                      100,
                      Math.round((tenant.activeOnuCount / Math.max(1, tenant.maxOnuLimit)) * 100)
                    );
                    const remDays = daysUntil(tenant.expiryDate);

                    return (
                      <tr key={tenant.id} className="transition hover:bg-slate-900/50">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            {tenant.logoUrl ? (
                              <img
                                src={tenant.logoUrl}
                                alt={tenant.companyName}
                                className="h-9 w-9 shrink-0 rounded-lg border border-slate-700 object-cover"
                              />
                            ) : (
                              <div
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                                style={{ backgroundColor: tenant.primaryColor }}
                              >
                                {tenant.logoMonogram}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-white">{tenant.companyName}</span>
                                {isActiveBrand && (
                                  <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                                    LIVE BRAND
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400">
                                <span>{tenant.customDomain}</span>
                                <span className="text-slate-600">·</span>
                                <span>{tenant.serverIp}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <p className="font-medium text-slate-100">{tenant.plan}</p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-emerald-400">
                            {tenant.billingCycle === 'Lifetime'
                              ? `${formatBdt(tenant.lifetimeFeeBdt || tenant.monthlyFeeBdt * 24)} · One-Time Lifetime`
                              : `${formatBdt(tenant.monthlyFeeBdt)}/mo · ${tenant.billingCycle}`}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <div className="w-40">
                            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                              <span className="text-slate-200">
                                {tenant.activeOnuCount.toLocaleString()}
                              </span>
                              <span className="text-slate-500">
                                / {tenant.maxOnuLimit.toLocaleString()}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full ${
                                  usagePct >= 90
                                    ? 'bg-rose-400'
                                    : usagePct >= 70
                                      ? 'bg-amber-400'
                                      : 'bg-cyan-400'
                                }`}
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <p className="font-mono text-xs tabular-nums text-slate-200">
                            {tenant.expiryDate}
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                              remDays < 0
                                ? 'text-rose-400'
                                : remDays <= 21
                                  ? 'text-amber-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {remDays < 0
                              ? `Expired ${Math.abs(remDays)}d ago`
                              : `${remDays}d remaining`}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <div className="inline-flex rounded-lg border border-slate-800 bg-[#070b14] p-0.5">
                            {(
                              [
                                { value: 'Active', label: 'Active', activeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
                                { value: 'Grace Period', label: 'Grace', activeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
                                { value: 'Suspended', label: 'Locked', activeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
                              ] as const
                            ).map((opt) => {
                              const selected = tenant.licenseStatus === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => void handleStatusSwitch(tenant, opt.value)}
                                  className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                                    selected
                                      ? opt.activeClass
                                      : 'border-transparent text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setLicensingTenantId(tenant.id);
                                document
                                  .getElementById('master-licensing-switchboard')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                              title="Configure modular SaaS add-ons & sequential approval chain"
                            >
                              <Sliders className="h-3 w-3" />
                              <span>Modules &amp; Chain</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTenantModal(tenant)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-slate-500"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSetActiveBrand(tenant)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/50"
                            >
                              <Palette className="h-3 w-3" />
                              <span>{isActiveBrand ? 'Active' : 'Use Brand'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSetActiveBrand(tenant, 'system')}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                              title="Apply tenant brand & open live portal preview"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Preview</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <MasterTenantLicensingBuilder
              token={session.token}
              tenants={overview.tenants}
              activeTenantId={overview.activeTenantId}
              selectedTenantId={licensingTenantId || overview.activeTenantId || overview.tenants[0]?.id || ''}
              onSelectTenant={setLicensingTenantId}
              onSaved={() => {
                if (session?.token) {
                  void loadOverview(session.token);
                }
              }}
              onNotify={showNotice}
            />
          </section>
        )}

        {/* TAB 1A: AUTOMATED DEMO LEADS & SERVICE REQUESTS */}
        {activeTab === 'demo-leads' && <DemoLeadsDesk token={session.token} />}

        {/* TAB 1B: SINGLE RESELLER ACCOUNT (MICRO-ISP) ONLINE STOREFRONT DESK */}
        {activeTab === 'single-resellers' && (
          <SingleResellerSalesDesk
            mode="master-owner"
            token={session.token}
            onDataChanged={() => void loadOverview(session.token)}
          />
        )}

        {/* TAB 2: ANTI-PIRACY LICENSE KEY GENERATOR & VERIFIER */}
        {activeTab === 'licenses' && overview && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Generator Form */}
              <form
                onSubmit={handleGenerateLicense}
                className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1424] p-6"
              >
                <div className="flex items-center gap-2.5">
                  <KeyRound className="h-5 w-5 text-amber-400" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Domain &amp; Server-IP Locked License Generator
                    </h2>
                    <p className="text-xs text-slate-400">
                      Cryptographic HMAC-SHA256 keys bound to a client&apos;s private deployment domain &amp; IP.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Load From Tenant Organization
                  </label>
                  <select
                    value={licTenantId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setLicTenantId(id);
                      const found = overview.tenants.find((t) => t.id === id);
                      if (found) {
                        setLicDomain(found.customDomain);
                        setLicServerIp(found.serverIp);
                        setLicPlan(found.plan);
                        setLicMaxOnu(found.maxOnuLimit);
                        setLicExpiry(found.expiryDate);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="">Custom Self-Hosted Server...</option>
                    {overview.tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} ({t.customDomain})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Locked Domain
                    </label>
                    <input
                      type="text"
                      required
                      value={licDomain}
                      onChange={(e) => setLicDomain(e.target.value)}
                      placeholder="noc.clientisp.net.bd"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Locked Private Server IP
                    </label>
                    <input
                      type="text"
                      required
                      value={licServerIp}
                      onChange={(e) => setLicServerIp(e.target.value)}
                      placeholder="103.145.120.44"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Plan Tier</label>
                    <select
                      value={licPlan}
                      onChange={(e) => {
                        const next = e.target.value as SaasPlan;
                        setLicPlan(next);
                        setLicMaxOnu(PLAN_PRESETS[next].maxOnuLimit);
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    >
                      <option value="Starter">Starter</option>
                      <option value="National ISP Pro">National ISP Pro</option>
                      <option value="NTTN Carrier Unlimited">NTTN Carrier Unlimited</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Max ONUs</label>
                    <input
                      type="number"
                      min={100}
                      max={500000}
                      required
                      value={licMaxOnu}
                      onChange={(e) => setLicMaxOnu(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={licExpiry}
                      onChange={(e) => setLicExpiry(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={generatingKey}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{generatingKey ? 'Signing License...' : 'Generate Signed Anti-Piracy Key'}</span>
                </button>
              </form>

              {/* Anti-Piracy Verification Tester */}
              <form
                onSubmit={handleVerifyLicense}
                className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1424] p-6"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-cyan-400" />
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Anti-Piracy Activation Verifier
                    </h2>
                    <p className="text-xs text-slate-400">
                      Simulate a self-hosted server handshake to confirm domain &amp; IP lock enforcement.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">License Key</label>
                  <input
                    type="text"
                    required
                    value={verifyKeyInput}
                    onChange={(e) => setVerifyKeyInput(e.target.value)}
                    placeholder="FC-NISP-XXXX-XXXX-XXXX-XXXX"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs uppercase text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Requesting Host Domain
                    </label>
                    <input
                      type="text"
                      required
                      value={verifyDomainInput}
                      onChange={(e) => setVerifyDomainInput(e.target.value)}
                      placeholder="portal.alobd.com"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Requesting Server IP
                    </label>
                    <input
                      type="text"
                      required
                      value={verifyIpInput}
                      onChange={(e) => setVerifyIpInput(e.target.value)}
                      placeholder="103.145.120.44"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={verifying}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                >
                  <Shield className="h-4 w-4" />
                  <span>{verifying ? 'Verifying Signature...' : 'Test Domain & IP Binding'}</span>
                </button>

                {verifyResult && (
                  <div
                    className={`rounded-xl border p-4 text-xs ${
                      verifyResult.valid
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
                        : 'border-rose-500/40 bg-rose-950/30 text-rose-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      {verifyResult.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-rose-400" />
                      )}
                      <span>
                        {verifyResult.valid ? 'AUTHENTIC LICENSE ACCEPTED' : 'ACTIVATION REJECTED'}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-90">{verifyResult.reason}</p>
                  </div>
                )}
              </form>
            </div>

            {/* Issued Keys Registry */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]">
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Issued Private-Server License Ledger ({overview.licenseKeys.length})
                </h3>
              </div>
              <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#090e1a] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 font-semibold">License Key</th>
                    <th className="px-4 py-3 font-semibold">Client Organization</th>
                    <th className="px-4 py-3 font-semibold">Domain &amp; Server IP Lock</th>
                    <th className="px-4 py-3 font-semibold">Plan / ONU Cap</th>
                    <th className="px-4 py-3 font-semibold">Expiry</th>
                    <th className="px-4 py-3 text-right font-semibold">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {overview.licenseKeys.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-900/50">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <code
                            className={`font-mono text-xs font-semibold ${
                              rec.revoked ? 'text-slate-500 line-through' : 'text-amber-300'
                            }`}
                          >
                            {rec.licenseKey}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyText(rec.id, rec.licenseKey)}
                            className="rounded border border-slate-700 p-1 text-slate-400 hover:text-white"
                            title="Copy license key"
                          >
                            {copiedId === rec.id ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                          HMAC {rec.signaturePreview}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 font-medium text-white">{rec.tenantName}</td>

                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-300">
                        <p>{rec.boundDomain}</p>
                        <p className="text-slate-500">{rec.boundServerIp}</p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-slate-200">{rec.plan}</p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-400">
                          {rec.maxOnuLimit.toLocaleString()} ONUs
                        </p>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-300">
                        {rec.expiresAt}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyKeyInput(rec.licenseKey);
                              setVerifyDomainInput(rec.boundDomain);
                              setVerifyIpInput(rec.boundServerIp);
                              setVerifyResult(null);
                            }}
                            className="whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/50"
                          >
                            Load Verifier
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                `env-${rec.id}`,
                                `FIBERCORE_LICENSE_KEY="${rec.licenseKey}"\nFIBERCORE_LICENSE_DOMAIN="${rec.boundDomain}"\nFIBERCORE_SERVER_IP="${rec.boundServerIp}"`
                              )
                            }
                            className="whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500"
                          >
                            {copiedId === `env-${rec.id}` ? 'Copied .env' : 'Copy .env'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleRevoke(rec)}
                            className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                              rec.revoked
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                            }`}
                          >
                            {rec.revoked ? 'Reinstate' : 'Revoke'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: SAAS BILLING, RENEWALS & SERVER USAGE */}
        {activeTab === 'analytics' && overview && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              {/* Revenue by Plan */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-6 lg:col-span-2">
                <h2 className="text-sm font-bold text-white">MRR Distribution by SaaS Plan</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Active &amp; grace-period recurring software license contracts
                </p>

                <div className="mt-5 space-y-4">
                  {planRevenueBreakdown.map((item) => (
                    <div key={item.plan}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">
                          {item.plan} ({item.count})
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-emerald-400">
                          {formatBdt(item.activeMrr)}/mo
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${item.sharePct}%` }}
                        />
                      </div>
                      <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-500">
                        {item.sharePct}% of total recurring revenue
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming Renewals Queue */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-6 lg:col-span-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-white">Upcoming Tenant Renewals</h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Sorted by earliest license expiry date
                    </p>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-slate-800/80">
                  {renewalsSorted.map((t) => {
                    const rem = daysUntil(t.expiryDate);
                    return (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[11px] font-bold text-white"
                            style={{ backgroundColor: t.primaryColor }}
                          >
                            {t.logoMonogram}
                          </div>
                          <div>
                            <p className="font-semibold text-white">{t.companyName}</p>
                            <p className="font-mono text-[11px] text-slate-400">
                              {t.plan} · {formatBdt(t.monthlyFeeBdt)}/mo
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-slate-200">{t.expiryDate}</p>
                            <p
                              className={`text-[11px] ${
                                rem < 0
                                  ? 'text-rose-400'
                                  : rem <= 21
                                    ? 'text-amber-400'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {rem < 0 ? `Overdue ${Math.abs(rem)}d` : `In ${rem} days`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleQuickRenewTenant(t)}
                            className="whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                          >
                            Renew +1 Yr
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Tenant Server Resource Usage */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]">
              <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-3.5">
                <Server className="h-4 w-4 text-cyan-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Tenant Server Resource Usage &amp; Infrastructure Telemetry
                </h3>
              </div>
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#090e1a] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 font-semibold">Tenant Organization</th>
                    <th className="px-4 py-3 font-semibold">Server IP</th>
                    <th className="px-4 py-3 font-semibold">CPU Load</th>
                    <th className="px-4 py-3 font-semibold">Memory (RAM)</th>
                    <th className="px-4 py-3 font-semibold">Storage Disk</th>
                    <th className="px-4 py-3 font-semibold">Active Users</th>
                    <th className="px-4 py-3 font-semibold">License</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {overview.tenants.map((t) => {
                    const ramPct = Math.min(
                      100,
                      Math.round((t.serverRamUsedGb / Math.max(1, t.serverRamTotalGb)) * 100)
                    );
                    return (
                      <tr key={t.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3.5 font-semibold text-white">{t.companyName}</td>
                        <td className="px-4 py-3.5 font-mono text-slate-300">{t.serverIp}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full ${
                                  t.serverCpuPct > 75 ? 'bg-rose-400' : 'bg-cyan-400'
                                }`}
                                style={{ width: `${t.serverCpuPct}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-slate-300">
                              {t.serverCpuPct}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-violet-400"
                                style={{ width: `${ramPct}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-slate-300">
                              {t.serverRamUsedGb}/{t.serverRamTotalGb} GB
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-300">
                          {t.serverDiskPct}%
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-200">
                          {t.activeUsersCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              t.licenseStatus === 'Active'
                                ? 'text-emerald-400'
                                : t.licenseStatus === 'Grace Period'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {t.licenseStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: WHITE-LABEL LIVE PREVIEW & BRAND SWITCHER */}
        {activeTab === 'whitelabel' && overview && previewTenant && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0d1424] p-5">
              <div>
                <h2 className="text-sm font-bold text-white">
                  White-Label Brand Switcher &amp; Live Tenant Preview
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Select a client organization to preview their branded sidebar, login screen, and accent theme — or apply live across all tenant routes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {overview.tenants.map((t) => {
                  const selected = previewTenant.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTenantId(t.id)}
                      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-amber-400/60 bg-amber-500/15 text-white'
                          : 'border-slate-700 bg-[#070b14] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: t.primaryColor }}
                      />
                      <span>{t.companyName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Live Sidebar Mockup */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Tenant Sidebar Preview
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Accent: {previewTenant.primaryColor}
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#090d16]">
                  <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
                    {previewTenant.logoUrl ? (
                      <img
                        src={previewTenant.logoUrl}
                        alt={previewTenant.companyName}
                        className="h-9 w-9 rounded-lg border border-slate-700 object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                        style={{ backgroundColor: previewTenant.primaryColor }}
                      >
                        {previewTenant.logoMonogram}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-white">{previewTenant.companyName}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {previewTenant.customDomain}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5 p-3 text-xs">
                    {['Executive Dashboard', 'GIS & 3D Fiber Map', 'OLT & ONU Optical', 'PPPoE & Billing'].map(
                      (item, i) => (
                        <div
                          key={item}
                          className="flex items-center justify-between rounded-lg px-3 py-2 font-medium"
                          style={
                            i === 0
                              ? {
                                  backgroundColor: `${previewTenant.primaryColor}22`,
                                  color: previewTenant.primaryColor,
                                  border: `1px solid ${previewTenant.primaryColor}55`,
                                }
                              : { color: '#94a3b8' }
                          }
                        >
                          <span>{item}</span>
                          {i === 0 && <span className="font-mono text-[10px]">ACTIVE</span>}
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Live Login / Lock Screen Mockup */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    {previewTenant.licenseStatus === 'Suspended'
                      ? 'Suspended Portal Lock Screen Preview'
                      : 'Tenant Login Screen Preview'}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      previewTenant.licenseStatus === 'Active'
                        ? 'text-emerald-400'
                        : previewTenant.licenseStatus === 'Grace Period'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {previewTenant.licenseStatus}
                  </span>
                </div>

                {previewTenant.licenseStatus === 'Suspended' ? (
                  <div className="rounded-xl border border-rose-500/35 bg-[#070b14] p-6 text-center">
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
                      <Lock className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-white">
                      Subscription Expired — Contact Software Vendor
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {previewTenant.companyName} ({previewTenant.customDomain}) portals are cleanly
                      locked while preserving all data.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleStatusSwitch(previewTenant, 'Active')}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>1-Click Reactivate License</span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-5">
                    <div className="mb-4 flex items-center gap-3">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                        style={{ backgroundColor: previewTenant.primaryColor }}
                      >
                        {previewTenant.logoMonogram}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{previewTenant.companyName}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          https://{previewTenant.customDomain}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <div className="rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-2 font-mono text-xs text-slate-500">
                        admin@{previewTenant.customDomain}
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-2 font-mono text-xs text-slate-500">
                        ••••••••••••
                      </div>
                      <div
                        className="rounded-lg py-2 text-center text-xs font-semibold text-white"
                        style={{ backgroundColor: previewTenant.primaryColor }}
                      >
                        Sign In to {previewTenant.companyName}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Apply & Launch Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0d1424] p-4">
              <div className="text-xs text-slate-300">
                Ready to push <strong className="text-white">{previewTenant.companyName}</strong>{' '}
                branding to live tenant portals?
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSetActiveBrand(previewTenant)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>Apply White-Label Brand</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetActiveBrand(previewTenant, 'system')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Open Live Tenant Portal (/head)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetActiveBrand(previewTenant, 'client')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Client Portal (/client)</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: 7-DAY AUTO-EXPIRING DEMO GENERATOR */}
        {activeTab === 'demos' && overview && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Demo Generator Form */}
              <form
                onSubmit={handleGenerateDemoTrial}
                className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1424] p-6"
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-amber-400" />
                  <div>
                    <h2 className="text-sm font-bold text-white">7-Day Branded Trial Link Generator</h2>
                    <p className="text-xs text-slate-400">
                      Spin up instant prospect demos with custom branding that auto-lock after 7 days.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Prospect ISP / NTTN Name</label>
                  <input
                    type="text"
                    required
                    value={demoProspect}
                    onChange={(e) => setDemoProspect(e.target.value)}
                    placeholder="e.g. Link3 National Fiber Ltd."
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Decision Maker</label>
                    <input
                      type="text"
                      required
                      value={demoContactName}
                      onChange={(e) => setDemoContactName(e.target.value)}
                      placeholder="CTO / Director"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Email (Optional)</label>
                    <input
                      type="email"
                      value={demoContactEmail}
                      onChange={(e) => setDemoContactEmail(e.target.value)}
                      placeholder="cto@prospect.net.bd"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-300">Branded Demo Hostname</label>
                    <input
                      type="text"
                      value={demoDomain}
                      onChange={(e) => setDemoDomain(e.target.value)}
                      placeholder="trial.prospect-isp.net.bd"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Monogram</label>
                    <input
                      type="text"
                      maxLength={3}
                      value={demoMonogram}
                      onChange={(e) => setDemoMonogram(e.target.value.toUpperCase())}
                      placeholder="L3"
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs uppercase text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Evaluation Tier</label>
                  <select
                    value={demoPlan}
                    onChange={(e) => setDemoPlan(e.target.value as SaasPlan)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="Starter">Starter (Up to 1,000 ONUs)</option>
                    <option value="National ISP Pro">National ISP Pro (Up to 10,000 ONUs)</option>
                    <option value="NTTN Carrier Unlimited">NTTN Carrier Unlimited (50K+ ONUs)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Prospect Brand Color</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDemoColor(hex)}
                        className={`h-7 w-7 rounded-lg border-2 transition ${
                          demoColor.toLowerCase() === hex ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Select demo color ${hex}`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingDemo}
                  className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{creatingDemo ? 'Generating 7-Day Link...' : 'Generate 7-Day Trial Link'}</span>
                </button>
              </form>

              {/* Issued Demo Trials Register */}
              <div className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-800 bg-[#0d1424]">
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-bold text-white">Active &amp; Auto-Expiring Prospect Trials</h3>
                    <p className="text-xs text-slate-400">
                      Share the generated URL with prospects. Their portal automatically locks after 7 days.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-amber-300">
                    {(overview.demoTrials || []).length} trials
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#090e1a] text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">Prospect &amp; Plan</th>
                        <th className="px-4 py-3">Shareable 7-Day URL</th>
                        <th className="px-4 py-3">Expiry / Views</th>
                        <th className="px-4 py-3 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {(overview.demoTrials || []).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                            No 7-day prospect demo links generated yet.
                          </td>
                        </tr>
                      ) : (
                        (overview.demoTrials || []).map((demo) => {
                          const shareUrl = `${window.location.origin}/?demo=${demo.token}`;
                          const remDays = Math.ceil((Date.parse(demo.expiresAt) - Date.now()) / 86400000);
                          const isExpired = demo.revoked || remDays <= 0;
                          return (
                            <tr key={demo.id} className="hover:bg-slate-900/50">
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                                    style={{ backgroundColor: demo.primaryColor }}
                                  >
                                    {demo.logoMonogram}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-white">{demo.prospectCompany}</div>
                                    <div className="text-[11px] text-slate-400">
                                      {demo.contactName} · {demo.plan}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="max-w-[260px] truncate font-mono text-[11px] text-cyan-300">
                                  {shareUrl}
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                                  Brand Host: {demo.customDomain}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] tabular-nums">
                                <div className={isExpired ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'}>
                                  {demo.revoked
                                    ? 'Revoked'
                                    : remDays <= 0
                                      ? 'Expired (Locked)'
                                      : `${remDays}d left · Auto-Lock`}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {demo.viewsCount} view(s) · Ends {demo.expiresAt.slice(0, 10)}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(demo.id, shareUrl)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                                  >
                                    {copiedId === demo.id ? (
                                      <>
                                        <Check className="h-3 w-3 text-emerald-400" />
                                        <span className="text-emerald-300">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        <span>Copy Link</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      window.history.pushState({}, '', `/?demo=${demo.token}`);
                                      onPreviewTenantPortal('system', {
                                        id: demo.id,
                                        companyName: demo.prospectCompany,
                                        customDomain: demo.customDomain,
                                        logoUrl: '',
                                        logoMonogram: demo.logoMonogram,
                                        primaryColor: demo.primaryColor,
                                        plan: demo.plan,
                                        licenseStatus: isExpired ? 'Suspended' : 'Active',
                                        expiryDate: demo.expiresAt.slice(0, 10),
                                        maxOnuLimit: demo.plan === 'NTTN Carrier Unlimited' ? 50000 : 10000,
                                        vendorCompany: overview.saasVendor.vendorCompany,
                                        vendorSupportEmail: overview.saasVendor.supportEmail,
                                        vendorHotline: overview.saasVendor.supportHotline,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    <span>Launch</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleRevokeDemo(demo)}
                                    className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                                      demo.revoked
                                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                    }`}
                                  >
                                    {demo.revoked ? 'Restore' : 'Revoke'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 6: COMPANY SERVICES PRESENTATION & COMPETITIVE PITCH DECK (OWNER ONLY) */}
        {activeTab === 'presentation' && (
          <CompanyServicePresentation
            companyName={overview?.saasVendor?.vendorCompany || authStatus.vendorCompany}
            brandDomain={overview?.tenants[0]?.customDomain}
            viewerRoleLabel="Company Owner"
            activeTenantCount={overview?.tenants?.length}
            onNotify={showNotice}
          />
        )}

        {/* TAB 8: NATIONAL ISP SALES CRM, PITCH KIT, PER-TENANT MODULES, VAT INVOICES, AFFILIATES & ONBOARDING */}
        {activeTab === 'sales-hub' && session?.token && (
          <MasterOwnerSalesSuite
            token={session.token}
            onNotify={showNotice}
            onFlagsChanged={(next) => setGrowthFlags(next)}
            onOpenShowcase={onOpenShowcase}
          />
        )}

        {/* EXPRESS ISP MIGRATION WIZARD (PARALLEL RUN, DELTA SYNC & INSTANT ROLLBACK) */}
        {activeTab === 'migration' && session?.token && (
          <ExpressMigrationWizard
            token={session.token}
            portalContext="master-owner"
            onNotify={showNotice}
          />
        )}

        {/* TAB 7: MANUAL FEATURE SWITCHES & POP EXPANSION ROI SIMULATOR (OWNER ONLY) */}
        {activeTab === 'growth-control' && session?.token && growthFlags && (
          <OwnerFeatureAndRoiPanel
            token={session.token}
            mode="owner"
            featureFlags={growthFlags}
            scenarios={growthScenarios}
            onFlagsUpdated={(next) => setGrowthFlags(next)}
            onScenariosChanged={async () => {
              await loadGrowthControl(session.token);
            }}
            onNotify={showNotice}
          />
        )}

        {/* TAB 9: MASTER SECRETS & GATEWAY CREDENTIALS VAULT */}
        {activeTab === 'secrets-vault' && session?.token && (
          <div className="space-y-6">
            {currentTeamRole === 'super-owner' && (
              <MasterOwner2faCard token={session.token} onNotify={showNotice} />
            )}
            <PortalSecretsVaultPanel
              token={session.token}
              mode="master-owner"
              onNotify={showNotice}
            />
          </div>
        )}

        {/* TAB 10: OWNER GUIDE & STEP-BY-STEP TUTORIAL (MASTER OWNER ONLY) */}
        {activeTab === 'tutorial' && currentTeamRole === 'super-owner' && (
          <MasterOwnerTutorialGuide
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenShowcase={onOpenShowcase}
            tenantCount={overview?.tenants.length || 0}
            activeLicenseCount={
              overview?.licenseKeys.filter((k) => !k.revoked).length || 0
            }
          />
        )}

        {/* TAB 11: MASTER OWNER TEAM ACCESS & CREDENTIALS (SUPER-OWNER ONLY) */}
        {activeTab === 'team-access' && currentTeamRole === 'super-owner' && session?.token && (
          <MasterOwnerTeamAccessManager token={session.token} onNotify={notifyWorkspace} />
        )}

        {/* TAB 12: ACCOUNTS TEAM DESK (SAAS ORDERS & BILLING) */}
        {activeTab === 'accounts-desk' && session?.token && (
          <VendorAccountsDesk token={session.token} onNotify={notifyWorkspace} />
        )}

        {/* TAB 13: INSTALLER / ONBOARDING TEAM DESK */}
        {activeTab === 'installer-desk' && session?.token && (
          <VendorInstallerDesk token={session.token} onNotify={notifyWorkspace} />
        )}

        {/* TAB 14: VENDOR HELPDESK TEAM DESK */}
        {activeTab === 'helpdesk-desk' && session?.token && (
          <VendorHelpdeskDesk token={session.token} onNotify={notifyWorkspace} />
        )}

        {/* TAB 15: IIG SECTION CONTROLS, PACKAGE/DEMO APPROVALS, HEAD ACCESS & QUOTES */}
        {activeTab === 'iig-control' && session?.token && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0c111e] px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Master Owner IIG &amp; Head Portal Control Center
                </p>
                <p className="text-xs text-slate-400">
                  Switch between Package/Demo/Access Approvals and IIG Section Public Catalog &amp; Quotes.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1">
                <button
                  type="button"
                  onClick={() => setIigControlSubTab('access-control')}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    iigControlSubTab === 'access-control'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Package, Demo &amp; Head Access Control
                </button>
                {(currentTeamRole === 'super-owner' || currentTeamRole === 'marketing') && (
                  <button
                    type="button"
                    onClick={() => setIigControlSubTab('cms-quotes')}
                    className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      iigControlSubTab === 'cms-quotes'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    IIG CMS, Services, Latency &amp; Quotes
                  </button>
                )}
                {(currentTeamRole === 'super-owner' ||
                  currentTeamRole === 'accounts' ||
                  currentTeamRole === 'marketing') && (
                  <button
                    type="button"
                    onClick={() => setIigControlSubTab('enterprise-ops')}
                    className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      iigControlSubTab === 'enterprise-ops'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Global Billing, SSO &amp; MSA Suite
                  </button>
                )}
              </div>
            </div>

            {iigControlSubTab === 'enterprise-ops' ? (
              <MultinationalEnterprisePanel
                token={session.token}
                onNotify={notifyWorkspace}
              />
            ) : iigControlSubTab === 'access-control' || currentTeamRole === 'accounts' ? (
              <MasterOwnerIigControlPanel
                token={session.token}
                canEditPolicyAndGrants={currentTeamRole === 'super-owner'}
                canApproveFullPackage={
                  currentTeamRole === 'super-owner' || currentTeamRole === 'accounts'
                }
                onNotify={notifyWorkspace}
              />
            ) : (
              <IigCmsManagerPanel
                token={session.token}
                role="system"
                canManageDelete={currentTeamRole === 'super-owner'}
                defaultTab="section-config"
                onNotify={(msg, tone) => notifyWorkspace(msg, tone === 'error')}
              />
            )}
          </div>
        )}

        {/* TAB 16: EDGE CACHE SERVER & ANTI-BOT WAF SHIELD */}
        {activeTab === 'edge-shield' && allowedTabs.includes('edge-shield') && session?.token && (
          <EdgeCacheAndSecurityPanel token={session.token} onNotify={notifyWorkspace} />
        )}

        {/* TAB 17: SECURITY GOVERNANCE & CROSS-PANEL CUSTOM ROLE STUDIO */}
        {activeTab === 'security-governance' &&
          allowedTabs.includes('security-governance') &&
          session?.token && (
            <MasterOwnerSecurityGovernanceHub token={session.token} onNotify={notifyWorkspace} />
          )}
      </main>

      {/* ADD / EDIT TENANT ORGANIZATION MODAL */}
      {tenantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1424] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingTenant ? `Edit ${editingTenant.companyName}` : 'Add Client Organization'}
                </h2>
                <p className="text-xs text-slate-400">
                  Configure white-label branding, custom domain, SaaS plan, and ONU license cap.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTenantModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTenant} className="space-y-4">
              {/* Live Mini Brand Header */}
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
                <div className="flex items-center gap-3">
                  {formLogoUrl ? (
                    <img
                      src={formLogoUrl}
                      alt="Brand logo preview"
                      className="h-9 w-9 rounded-lg border border-slate-700 object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                      style={{ backgroundColor: formColor }}
                    >
                      {(formMonogram || formCompanyName.slice(0, 2) || 'IS').toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-bold text-white">
                      {formCompanyName || 'New ISP Organization'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-400">
                      {formDomain || 'noc.company.net.bd'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">{formPlan}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Company Name</label>
                  <input
                    type="text"
                    required
                    value={formCompanyName}
                    onChange={(e) => setFormCompanyName(e.target.value)}
                    placeholder="e.g. Apex National Fiber Ltd."
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Custom Domain</label>
                  <input
                    type="text"
                    required
                    value={formDomain}
                    onChange={(e) => setFormDomain(e.target.value)}
                    placeholder="noc.apexfiber.net.bd"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Brand Logo URL (optional https://)
                  </label>
                  <input
                    type="url"
                    value={formLogoUrl}
                    onChange={(e) => setFormLogoUrl(e.target.value)}
                    placeholder="https://cdn.example.com/logo.png (leave blank for monogram)"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Monogram (2-3 chars)</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={formMonogram}
                    onChange={(e) => setFormMonogram(e.target.value.toUpperCase())}
                    placeholder="AF"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs uppercase text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Primary Theme Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFormColor(hex)}
                      className={`h-7 w-7 rounded-lg border-2 transition ${
                        formColor.toLowerCase() === hex ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={formColor}
                    onChange={(e) => setFormColor(e.target.value)}
                    className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                  />
                  <input
                    type="text"
                    value={formColor}
                    onChange={(e) => setFormColor(e.target.value)}
                    pattern="^#[0-9a-fA-F]{6}$"
                    className="w-24 rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1 font-mono text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Subscription Plan
                  </label>
                  <select
                    value={formPlan}
                    onChange={(e) => {
                      const nextPlan = e.target.value as SaasPlan;
                      setFormPlan(nextPlan);
                      if (!editingTenant) {
                        setFormMonthlyFee(PLAN_PRESETS[nextPlan].monthlyFeeBdt);
                        setFormMaxOnu(PLAN_PRESETS[nextPlan].maxOnuLimit);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="Starter">Starter</option>
                    <option value="National ISP Pro">National ISP Pro</option>
                    <option value="NTTN Carrier Unlimited">NTTN Carrier Unlimited</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {formBillingCycle === 'Lifetime' ? 'One-Time Lifetime Fee (BDT ৳)' : 'Monthly Fee (BDT ৳)'}
                  </label>
                  {formBillingCycle === 'Lifetime' ? (
                    <input
                      type="number"
                      min={10000}
                      required
                      value={formLifetimeFee}
                      onChange={(e) => setFormLifetimeFee(Number(e.target.value))}
                      className="w-full rounded-lg border border-amber-500/40 bg-[#070b14] px-3 py-2 font-mono text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
                    />
                  ) : (
                    <input
                      type="number"
                      min={1000}
                      required
                      value={formMonthlyFee}
                      onChange={(e) => setFormMonthlyFee(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Billing Cycle / License Mode
                  </label>
                  <select
                    value={formBillingCycle}
                    onChange={(e) => {
                      const next = e.target.value as 'Monthly' | 'Annual' | 'Lifetime';
                      setFormBillingCycle(next);
                      if (next === 'Lifetime') {
                        setFormLifetimeFee(Number(formMonthlyFee) * 24);
                        setFormExpiry('2099-12-31');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="Monthly">Monthly Subscription</option>
                    <option value="Annual">Annual Subscription</option>
                    <option value="Lifetime">One-Time Lifetime License</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Max ONU / User Limit
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    required
                    value={formMaxOnu}
                    onChange={(e) => setFormMaxOnu(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={formExpiry}
                    onChange={(e) => setFormExpiry(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">License Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TenantLicenseStatus)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Grace Period">Grace Period</option>
                    <option value="Suspended">Suspended / Locked</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Private Server IP</label>
                  <input
                    type="text"
                    required
                    value={formServerIp}
                    onChange={(e) => setFormServerIp(e.target.value)}
                    placeholder="103.145.120.44"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Contact Person</label>
                  <input
                    type="text"
                    value={formContactName}
                    onChange={(e) => setFormContactName(e.target.value)}
                    placeholder="CTO / Operations Head"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Contact Phone</label>
                  <input
                    type="text"
                    value={formContactPhone}
                    onChange={(e) => setFormContactPhone(e.target.value)}
                    placeholder="01711-000000"
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setTenantModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTenant}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {savingTenant
                    ? 'Saving...'
                    : editingTenant
                      ? 'Save Organization'
                      : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {healthModalOpen && currentTeamRole === 'super-owner' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0d1527] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  System Health & One-Click Backup / Restore
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHealthModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {healthLoading && !systemHealth ? (
              <div className="py-10 text-center text-xs text-slate-400">Checking live system health…</div>
            ) : systemHealth ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                    <div className="text-[10px] uppercase text-slate-400">Status</div>
                    <div className="mt-1 text-sm font-bold text-emerald-400">{systemHealth.status}</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                    <div className="text-[10px] uppercase text-slate-400">Uptime</div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      {Math.floor(systemHealth.uptimeSeconds / 60)}m {systemHealth.uptimeSeconds % 60}s
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                    <div className="text-[10px] uppercase text-slate-400">Memory (RSS)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-cyan-300">
                      {systemHealth.memoryRssMb} MB
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                    <div className="text-[10px] uppercase text-slate-400">Data Storage</div>
                    <div className="mt-1 font-mono text-sm font-bold text-amber-300">
                      {systemHealth.totalStorageKb} KB
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2">
                    <span className="text-slate-400">Tenants: </span>
                    <strong className="text-white">{systemHealth.counts.tenants}</strong>
                    <span className="ml-1 text-[10px] text-emerald-400">
                      ({systemHealth.counts.activeTenants} active)
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2">
                    <span className="text-slate-400">Subscribers: </span>
                    <strong className="text-white">{systemHealth.counts.subscribers}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2">
                    <span className="text-slate-400">Licenses: </span>
                    <strong className="text-white">{systemHealth.counts.licenseKeys}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2">
                    <span className="text-slate-400">Open Tickets: </span>
                    <strong className="text-amber-300">{systemHealth.counts.openTickets}</strong>
                  </div>
                </div>

                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-800 bg-[#070b14]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Store File</th>
                        <th className="px-3 py-2 text-right">Size</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {systemHealth.files.map((f) => (
                        <tr key={f.name}>
                          <td className="px-3 py-1.5 font-mono text-slate-200">{f.name}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-slate-300">
                            {f.sizeKb} KB
                          </td>
                          <td className="px-3 py-1.5 text-right">
                            <span
                              className={
                                f.exists ? 'text-emerald-400 font-semibold' : 'text-slate-500'
                              }
                            >
                              {f.exists ? 'Online' : 'Empty'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => void openHealthAndBackupModal()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={backupBusy !== null}
                      onClick={() => void handleExportBackup()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{backupBusy === 'export' ? 'Exporting…' : 'Download Backup (JSON)'}</span>
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{backupBusy === 'restore' ? 'Restoring…' : 'Restore Backup'}</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        disabled={backupBusy !== null}
                        onChange={(e) => void handleRestoreBackupFile(e)}
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
