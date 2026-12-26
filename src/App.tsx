import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Cpu,
  CreditCard,
  Download,
  Globe,
  HardDrive,
  Network,
  Radio,
  Router as RouterIcon,
  Server,
  Shield,
  SlidersHorizontal,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AuthSession,
  ispApi,
  MasterOwnerSession,
  opsControlApi,
  type PopOutageBroadcastRecord,
  type ShiftHandoverNoteRecord,
  specializedOpsApi,
} from './api/client';
import { ENTERPRISE_NAV_GROUPS, EnterpriseNavKey, EnterpriseSidebar } from './components/EnterpriseSidebar';
import type { MarketingSubTab } from './components/MarketingCrmModule';
import { PortalFastSkeleton } from './components/PortalFastSkeleton';
import { TopBarPortalSwitcher } from './components/TopBarPortalSwitcher';
import type { SubscriberDirectoryDrilldown } from './utils/popSubscriberMetrics';

// Lazy-loaded portals, modules, visualizers & modals for ultra-fast initial screen loads
const AiNocAssistantWidget = React.lazy(() => import('./components/AiNocAssistantWidget').then((m) => ({ default: m.AiNocAssistantWidget })));
const BalanceTransferModal = React.lazy(() => import('./components/BalanceTransferModal').then((m) => ({ default: m.BalanceTransferModal })));
const BillAdjustModal = React.lazy(() => import('./components/BillAdjustModal').then((m) => ({ default: m.BillAdjustModal })));
const BillingWebhookCenter = React.lazy(() => import('./components/BillingWebhookCenter').then((m) => ({ default: m.BillingWebhookCenter })));
const BtrcComplianceModule = React.lazy(() => import('./components/BtrcComplianceModule').then((m) => ({ default: m.BtrcComplianceModule })));
const NatLogServerModule = React.lazy(() => import('./components/log-server/NatLogServerModule').then((m) => ({ default: m.NatLogServerModule })));
const FirewallManagerModule = React.lazy(() => import('./components/firewall/FirewallManagerModule').then((m) => ({ default: m.FirewallManagerModule })));
const PowerDnsRpzModule = React.lazy(() => import('./components/enterprise-noc/PowerDnsRpzModule').then((m) => ({ default: m.PowerDnsRpzModule })));
const LibreQosMonitorModule = React.lazy(() => import('./components/enterprise-noc/LibreQosMonitorModule').then((m) => ({ default: m.LibreQosMonitorModule })));
const RadiusCoaManagerModule = React.lazy(() => import('./components/carrier-grade/RadiusCoaManagerModule').then((m) => ({ default: m.RadiusCoaManagerModule })));
const CapacityForecasterModule = React.lazy(() => import('./components/carrier-grade/CapacityForecasterModule').then((m) => ({ default: m.CapacityForecasterModule })));
const CandidateInterviewPortal = React.lazy(() => import('./components/CandidateInterviewPortal').then((m) => ({ default: m.CandidateInterviewPortal })));
const CoreBngZoneManager = React.lazy(() => import('./components/CoreBngZoneManager').then((m) => ({ default: m.CoreBngZoneManager })));
const CorporateSlaCertificateModal = React.lazy(() => import('./components/CorporateSlaCertificateModal').then((m) => ({ default: m.CorporateSlaCertificateModal })));
const CorporateTunnelsPanel = React.lazy(() => import('./components/CorporateTunnelsPanel').then((m) => ({ default: m.CorporateTunnelsPanel })));
const EnterpriseModules = React.lazy(() => import('./components/EnterpriseModules').then((m) => ({ default: m.EnterpriseModules })));
const ExpressMigrationWizard = React.lazy(() => import('./components/ExpressMigrationWizard').then((m) => ({ default: m.ExpressMigrationWizard })));
const FttxEngineeringSuite = React.lazy(() => import('./components/FttxEngineeringSuite').then((m) => ({ default: m.FttxEngineeringSuite })));
const GisFiberMap = React.lazy(() => import('./components/GisFiberMap').then((m) => ({ default: m.GisFiberMap })));
import type { FttxSuiteTab } from './components/FttxEngineeringSuite';
import type { ImportedGeoFeature } from './utils/fttxGeoExport';
const GlobalQuickSearchDrawer = React.lazy(() => import('./components/GlobalQuickSearchDrawer').then((m) => ({ default: m.GlobalQuickSearchDrawer })));
const HierarchicalRbacManager = React.lazy(() => import('./components/HierarchicalRbacManager').then((m) => ({ default: m.HierarchicalRbacManager })));
const InvoiceModal = React.lazy(() => import('./components/InvoiceModal').then((m) => ({ default: m.InvoiceModal })));
const IspFinanceErpModule = React.lazy(() => import('./components/IspFinanceErpModule').then((m) => ({ default: m.IspFinanceErpModule })));
const LiveBandwidthChart = React.lazy(() => import('./components/LiveBandwidthChart').then((m) => ({ default: m.LiveBandwidthChart })));
const LoginPage3D = React.lazy(() => import('./components/LoginPage3D').then((m) => ({ default: m.LoginPage3D })));
const MarketingCrmModule = React.lazy(() => import('./components/MarketingCrmModule').then((m) => ({ default: m.MarketingCrmModule })));
const MasterOwnerPortal = React.lazy(() => import('./components/MasterOwnerPortal').then((m) => ({ default: m.MasterOwnerPortal })));
const FreeAdvancedSuiteHub = React.lazy(() => import('./components/FreeAdvancedSuiteHub').then((m) => ({ default: m.FreeAdvancedSuiteHub })));
const NationalBackboneConsole = React.lazy(() => import('./components/NationalBackboneConsole').then((m) => ({ default: m.NationalBackboneConsole })));
const NationalMultiPopHub = React.lazy(() => import('./components/NationalMultiPopHub').then((m) => ({ default: m.NationalMultiPopHub })));
const NetflowTrafficPanel = React.lazy(() => import('./components/NetflowTrafficPanel').then((m) => ({ default: m.NetflowTrafficPanel })));
const RevenueOmnichannelHub = React.lazy(() => import('./components/RevenueOmnichannelHub').then((m) => ({ default: m.RevenueOmnichannelHub })));
const OfficeCctvArchiveModule = React.lazy(() => import('./components/OfficeCctvArchiveModule').then((m) => ({ default: m.OfficeCctvArchiveModule })));
const OltOnuMonitor = React.lazy(() => import('./components/OltOnuMonitor').then((m) => ({ default: m.OltOnuMonitor })));
const OpticalLinkBudgetCalculator = React.lazy(() => import('./components/OpticalLinkBudgetCalculator').then((m) => ({ default: m.OpticalLinkBudgetCalculator })));
const PaymentModal = React.lazy(() => import('./components/PaymentModal').then((m) => ({ default: m.PaymentModal })));
const PopPowerPredictiveModule = React.lazy(() => import('./components/PopPowerPredictiveModule').then((m) => ({ default: m.PopPowerPredictiveModule })));
const PopZoneSummaryMatrix = React.lazy(() => import('./components/PopZoneSummaryMatrix').then((m) => ({ default: m.PopZoneSummaryMatrix })));
const PortalLoginGate = React.lazy(() => import('./components/PortalLoginGate').then((m) => ({ default: m.PortalLoginGate })));
const PortalSecretsVaultPanel = React.lazy(() => import('./components/PortalSecretsVaultPanel').then((m) => ({ default: m.PortalSecretsVaultPanel })));
const PowerOperationsSuite = React.lazy(() => import('./components/PowerOperationsSuite').then((m) => ({ default: m.PowerOperationsSuite })));
const PppoeManager = React.lazy(() => import('./components/PppoeManager').then((m) => ({ default: m.PppoeManager })));
const SipCallCenterAiPanel = React.lazy(() => import('./components/SipCallCenterAiPanel').then((m) => ({ default: m.SipCallCenterAiPanel })));
const IptspManagerPanel = React.lazy(() => import('./components/IptspManagerPanel').then((m) => ({ default: m.IptspManagerPanel })));
const PublicNetworkStatusPage = React.lazy(() => import('./components/PublicNetworkStatusPage').then((m) => ({ default: m.PublicNetworkStatusPage })));
const PublicSaasShowcasePage = React.lazy(() => import('./components/PublicSaasShowcasePage').then((m) => ({ default: m.PublicSaasShowcasePage })));
const CorporateClientSelfPortal = React.lazy(() => import('./components/CorporateClientSelfPortal').then((m) => ({ default: m.CorporateClientSelfPortal })));
const CompanyServicePresentation = React.lazy(() => import('./components/CompanyServicePresentation').then((m) => ({ default: m.CompanyServicePresentation })));
const IspAcademyLabHub = React.lazy(() => import('./components/IspAcademyLabHub').then((m) => ({ default: m.IspAcademyLabHub })));
const IspGrowthOperationsSuite = React.lazy(() => import('./components/IspGrowthOperationsSuite').then((m) => ({ default: m.IspGrowthOperationsSuite })));
const AdvancedCarrierSuite = React.lazy(() => import('./components/AdvancedCarrierSuite').then((m) => ({ default: m.AdvancedCarrierSuite })));
const TelcoAdvancedOpsSuite = React.lazy(() => import('./components/TelcoAdvancedOpsSuite').then((m) => ({ default: m.TelcoAdvancedOpsSuite })));
const SubmarineCableMonitorHub = React.lazy(() => import('./components/SubmarineCableMonitorHub').then((m) => ({ default: m.SubmarineCableMonitorHub })));
const IigCmsManagerPanel = React.lazy(() => import('./components/IigCmsManagerPanel').then((m) => ({ default: m.IigCmsManagerPanel })));
const MultinationalIigPortal = React.lazy(() => import('./components/MultinationalIigPortal').then((m) => ({ default: m.MultinationalIigPortal })));
const RecruitmentAdminDashboard = React.lazy(() => import('./components/RecruitmentAdminDashboard').then((m) => ({ default: m.RecruitmentAdminDashboard })));
const ResellerStaffPortal = React.lazy(() => import('./components/ResellerStaffPortal').then((m) => ({ default: m.ResellerStaffPortal })));
const StaffErpPortal = React.lazy(() => import('./components/StaffErpPortal').then((m) => ({ default: m.StaffErpPortal })));
const RoleRequisitionDesk = React.lazy(() => import('./components/RoleRequisitionDesk').then((m) => ({ default: m.RoleRequisitionDesk })));
const AccountsPortal = React.lazy(() => import('./components/portals/AccountsPortal').then((m) => ({ default: m.AccountsPortal })));
const MikrotikRouterPoolManager = React.lazy(() => import('./components/MikrotikRouterPoolManager').then((m) => ({ default: m.MikrotikRouterPoolManager })));
const MultiRouterHealthGrid = React.lazy(() => import('./components/MultiRouterHealthGrid').then((m) => ({ default: m.MultiRouterHealthGrid })));
const SubscriberDirectoryModule = React.lazy(() => import('./components/SubscriberDirectoryModule').then((m) => ({ default: m.SubscriberDirectoryModule })));
const SubscriberModal = React.lazy(() => import('./components/SubscriberModal').then((m) => ({ default: m.SubscriberModal })));
const SystemSettingsPanel = React.lazy(() => import('./components/SystemSettingsPanel').then((m) => ({ default: m.SystemSettingsPanel })));
const ConnectionMixChart = React.lazy(() => import('./components/TelemetryCharts').then((m) => ({ default: m.ConnectionMixChart })));
const OpticalLaserChart = React.lazy(() => import('./components/TelemetryCharts').then((m) => ({ default: m.OpticalLaserChart })));
const RevenueCollectionChart = React.lazy(() => import('./components/TelemetryCharts').then((m) => ({ default: m.RevenueCollectionChart })));
const TenantSuspendedLockScreen = React.lazy(() => import('./components/TenantSuspendedLockScreen').then((m) => ({ default: m.TenantSuspendedLockScreen })));
const ThreeTopologyVisualizer = React.lazy(() => import('./components/ThreeTopologyVisualizer').then((m) => ({ default: m.ThreeTopologyVisualizer })));
const TjBoxSpliceDiagramModal = React.lazy(() => import('./components/TjBoxSpliceDiagramModal').then((m) => ({ default: m.TjBoxSpliceDiagramModal })));
const Tr069RouterModal = React.lazy(() => import('./components/Tr069RouterModal').then((m) => ({ default: m.Tr069RouterModal })));
const WarehouseInventoryModule = React.lazy(() => import('./components/WarehouseInventoryModule').then((m) => ({ default: m.WarehouseInventoryModule })));
const WholesalePartnerPanel = React.lazy(() => import('./components/WholesalePartnerPanel').then((m) => ({ default: m.WholesalePartnerPanel })));
const CallCenterPortal = React.lazy(() => import('./components/portals/CallCenterPortal').then((m) => ({ default: m.CallCenterPortal })));
const ClientMediaHub = React.lazy(() => import('./components/ClientMediaHub').then((m) => ({ default: m.ClientMediaHub })));
const CorporateQuotationGenerator = React.lazy(() => import('./components/CorporateQuotationGenerator').then((m) => ({ default: m.CorporateQuotationGenerator })));
const DarkFiberLeaseManager = React.lazy(() => import('./components/DarkFiberLeaseManager').then((m) => ({ default: m.DarkFiberLeaseManager })));
const DarkFiberCoreLeasingModule = React.lazy(() => import('./components/DarkFiberCoreLeasingModule').then((m) => ({ default: m.DarkFiberCoreLeasingModule })));
const PopColocationRackModule = React.lazy(() => import('./components/PopColocationRackModule').then((m) => ({ default: m.PopColocationRackModule })));
const WholesaleBandwidthModule = React.lazy(() => import('./components/WholesaleBandwidthModule').then((m) => ({ default: m.WholesaleBandwidthModule })));
const UpstreamCapacityPoolModule = React.lazy(() => import('./components/UpstreamCapacityPoolModule').then((m) => ({ default: m.UpstreamCapacityPoolModule })));
const CorporateDiaTrackerModule = React.lazy(() => import('./components/CorporateDiaTrackerModule').then((m) => ({ default: m.CorporateDiaTrackerModule })));
const IpComplianceVaultModule = React.lazy(() => import('./components/IpComplianceVaultModule').then((m) => ({ default: m.IpComplianceVaultModule })));
const SmartBandwidthShaperModule = React.lazy(() => import('./components/SmartBandwidthShaperModule').then((m) => ({ default: m.SmartBandwidthShaperModule })));
const SlaContractVaultModule = React.lazy(() => import('./components/SlaContractVaultModule').then((m) => ({ default: m.SlaContractVaultModule })));
const BgpPeeringFailoverModule = React.lazy(() => import('./components/BgpPeeringFailoverModule').then((m) => ({ default: m.BgpPeeringFailoverModule })));
const FiberCutDispatchModule = React.lazy(() => import('./components/FiberCutDispatchModule').then((m) => ({ default: m.FiberCutDispatchModule })));
const ExecutivePnlAnalyticsModule = React.lazy(() => import('./components/ExecutivePnlAnalyticsModule').then((m) => ({ default: m.ExecutivePnlAnalyticsModule })));
const MikrotikBackupSchedulerModule = React.lazy(() => import('./components/MikrotikBackupSchedulerModule').then((m) => ({ default: m.MikrotikBackupSchedulerModule })));
const NationalIspCommercialSuite = React.lazy(() => import('./components/NationalIspCommercialSuite').then((m) => ({ default: m.NationalIspCommercialSuite })));
const OnboardingWorkflowPanel = React.lazy(() => import('./components/OnboardingWorkflowPanel').then((m) => ({ default: m.OnboardingWorkflowPanel })));
const ExecutiveSlaAlertBanner = React.lazy(() => import('./components/TicketEscalationMatrix').then((m) => ({ default: m.ExecutiveSlaAlertBanner })));
const TicketEscalationMatrix = React.lazy(() => import('./components/TicketEscalationMatrix').then((m) => ({ default: m.TicketEscalationMatrix })));
const ClientPortal = React.lazy(() => import('./components/portals/ClientPortal').then((m) => ({ default: m.ClientPortal })));
const EngineerPortal = React.lazy(() => import('./components/portals/EngineerPortal').then((m) => ({ default: m.EngineerPortal })));
const ResellerPortal = React.lazy(() => import('./components/portals/ResellerPortal').then((m) => ({ default: m.ResellerPortal })));
import { ChurnRiskRadarCard } from './components/ChurnRiskRadarCard';
import { ClientRequestApprovalDesk } from './components/ClientRequestApprovalDesk';
import { ExecutivePresentationModal } from './components/ExecutivePresentationModal';
import { PackageOrderModal } from './components/PackageOrderModal';
import { GlobalCommandPalette } from './components/GlobalCommandPalette';
import {
  buildUnifiedNotifications,
  GlobalNotificationDrawer,
} from './components/GlobalNotificationDrawer';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { CpeAssetWarrantyPanel } from './components/CpeAssetWarrantyPanel';
import { CashCollectionRoutePanel } from './components/CashCollectionRoutePanel';
import { HeadIigPackageHub } from './components/HeadIigPackageHub';
import type { IigHeadBridgeSessionPayload } from './components/IigHeadAccessBridgeModal';
import { HeadOpsFinanceAndQualityHub } from './components/HeadOpsFinanceAndQualityHub';
import { MasterOpsGovernanceHub } from './components/MasterOpsGovernanceHub';
import { ProductionLaunchpadHub } from './components/ProductionLaunchpadHub';
import { MacCorporateDivisionHub } from './components/MacCorporateDivisionHub';
import { MobileBottomActionBar } from './components/MobileBottomActionBar';
import {
  GlobalOutageBroadcastBanner,
  OutageAndHandoverDrawer,
} from './components/OutageAndHandoverDrawer';
import { OfflineIndicator } from './components/PWAInstallControls';
import { startCarrierCloudSyncBridge } from './utils/carrierCloudSync';
import {
  BillingTransaction,
  ConnectionRequest,
  FieldAsset,
  IigTenantAccessGrant,
  OpticalHealth,
  PackagePlan,
  PortalRole,
  PublicPortalMeta,
  StaffGpsOffAlert,
  RoleFeatureOverride,
  StaffPermission,
  StaffTier,
  Subscriber,
  TenantBrandPublic,
  WorkspaceData,
} from './types';
import {
  isBandwidthShaperRoutePath,
  isBgpPeeringRoutePath,
  isBillingPortalPath,
  isCapacityPoolRoutePath,
  isColocationRoutePath,
  isCorporateDiaRoutePath,
  isCorporatePortalRoutePath,
  isCorporateClientPortalPath,
  isIigPortalPath,
  isDarkFiberRoutePath,
  isExecutiveAnalyticsRoutePath,
  isFieldDispatchRoutePath,
  isInterviewPath,
  isIpComplianceRoutePath,
  isLoginRootPath,
  isMasterOwnerPath,
  isMikrotikBackupsRoutePath,
  isNationalSuiteRoutePath,
  isOpticalBudgetPath,
  isPublicShowcasePath,
  getPublicShowcaseSectionTarget,
  isPublicStatusPath,
  isSecretSettingsPath,
  isSlaContractsRoutePath,
  isStaffErpPath,
  isWholesaleIspRoutePath,
  parsePortalFromPath,
  parseUserIdFromSearch,
  PORTAL_META,
  pushCustomPath,
  pushPortalUrl,
  replacePortalUrl,
} from './utils/portalRouting';

function defaultNavForRole(
  role: PortalRole,
  secretSettings = false,
  staffTier?: StaffTier
): EnterpriseNavKey {
  if (secretSettings) return 'hardware-settings';
  if (staffTier === 'bill-collector') return 'collector-desk';
  if (staffTier === 'accounts-officer' || role === 'accounts') return 'accounts-portal';
  if (staffTier === 'store-keeper') return 'inventory';
  if (staffTier === 'media-operator') return 'media-server-admin';
  if (staffTier === 'compliance-auditor') return 'btrc-ipdr';
  if (staffTier === 'hr-payroll-admin') return 'staff-erp';
  if (role === 'client') return 'client-overview';
  if (role === 'reseller') return 'reseller-list';
  if (role === 'marketing') return 'marketing-routes';
  if (role === 'callcenter') return 'callcenter-desk';
  if (role === 'noc') return 'optical';
  if (role === 'engineer') return 'optical';
  if (role === 'admin') return 'topology';
  return 'dashboard';
}

function classifyOptical(dbm: number): OpticalHealth {
  if (dbm <= -29) return 'LOS / Critical';
  if (dbm <= -25) return 'Weak Signal';
  return 'Optimal';
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<{
    needsMasterSetup: boolean;
    envConfigured: boolean;
    loaded: boolean;
  }>({ needsMasterSetup: false, envConfigured: false, loaded: false });

  // Auth tokens kept strictly in React memory
  const [session, setSession] = useState<AuthSession | null>(null);
  const [superAdminToken, setSuperAdminToken] = useState<string | null>(null);
  const [masterOwnerSession, setMasterOwnerSession] = useState<MasterOwnerSession | null>(null);
  const [activeTenantBrand, setActiveTenantBrand] = useState<TenantBrandPublic | null>(null);
  const [activeDemoTrial, setActiveDemoTrial] = useState<{
    prospectCompany: string;
    daysRemaining: number;
    expiresAt: string;
    customDomain: string;
  } | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [nocPreview, setNocPreview] = useState<WorkspaceData | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const initialPathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const [isMasterOwnerRoute, setIsMasterOwnerRoute] = useState<boolean>(() =>
    isMasterOwnerPath(initialPathname)
  );
  const [isPublicStatusRoute, setIsPublicStatusRoute] = useState<boolean>(() =>
    isPublicStatusPath(initialPathname)
  );
  const [isInterviewRoute, setIsInterviewRoute] = useState<boolean>(() =>
    isInterviewPath(initialPathname)
  );
  const [isStaffErpRoute, setIsStaffErpRoute] = useState<boolean>(() =>
    isStaffErpPath(initialPathname)
  );
  const [isCorporateClientRoute, setIsCorporateClientRoute] = useState<boolean>(() =>
    isCorporateClientPortalPath(initialPathname)
  );
  const [isIigPortalRoute, setIsIigPortalRoute] = useState<boolean>(() =>
    isIigPortalPath(initialPathname)
  );
  const [isOpticalBudgetRoute, setIsOpticalBudgetRoute] = useState<boolean>(() =>
    isOpticalBudgetPath(initialPathname)
  );
  const [iigBridgeToken, setIigBridgeToken] = useState<string>('');
  const [masterOwnerBridgeActive, setMasterOwnerBridgeActive] = useState<boolean>(false);
  const initialHasDemoParam =
    typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('demo'));
  const [isPublicShowcaseRoute, setIsPublicShowcaseRoute] = useState<boolean>(() =>
    !initialHasDemoParam && isPublicShowcasePath(initialPathname)
  );
  const initialSecretRoute = isSecretSettingsPath(initialPathname);
  const initialBillingRoute = isBillingPortalPath(initialPathname);
  const initialDarkFiberRoute = isDarkFiberRoutePath(initialPathname);
  const initialColocationRoute = isColocationRoutePath(initialPathname);
  const initialWholesaleIspRoute = isWholesaleIspRoutePath(initialPathname);
  const initialCapacityPoolRoute = isCapacityPoolRoutePath(initialPathname);
  const initialCorporateDiaRoute = isCorporateDiaRoutePath(initialPathname);
  const initialIpComplianceRoute = isIpComplianceRoutePath(initialPathname);
  const initialBandwidthShaperRoute = isBandwidthShaperRoutePath(initialPathname);
  const initialSlaContractsRoute = isSlaContractsRoutePath(initialPathname);
  const initialBgpPeeringRoute = isBgpPeeringRoutePath(initialPathname);
  const initialFieldDispatchRoute = isFieldDispatchRoutePath(initialPathname);
  const initialExecutiveAnalyticsRoute = isExecutiveAnalyticsRoutePath(initialPathname);
  const initialMikrotikBackupsRoute = isMikrotikBackupsRoutePath(initialPathname);
  const initialNationalSuiteRoute = isNationalSuiteRoutePath(initialPathname);
  const initialCorporatePortalRoute = isCorporatePortalRoutePath(initialPathname);
  const initialRole: PortalRole =
    typeof window !== 'undefined'
      ? initialSecretRoute
        ? 'admin'
        : initialBandwidthShaperRoute || initialBgpPeeringRoute || initialMikrotikBackupsRoute
          ? initialPathname.toLowerCase().startsWith('/noc')
            ? 'noc'
            : 'admin'
          : initialBillingRoute ||
              initialDarkFiberRoute ||
              initialColocationRoute ||
              initialWholesaleIspRoute ||
              initialCapacityPoolRoute ||
              initialCorporateDiaRoute ||
              initialIpComplianceRoute ||
              initialSlaContractsRoute ||
              initialFieldDispatchRoute ||
              initialExecutiveAnalyticsRoute ||
              initialNationalSuiteRoute ||
              initialCorporatePortalRoute
            ? 'system'
            : parsePortalFromPath(initialPathname)
      : 'system';
  const initialQueryUserId =
    typeof window !== 'undefined' ? parseUserIdFromSearch(window.location.search) : null;

  const [whiteLabelOverride, setWhiteLabelOverride] = useState<{
    brandName: string;
    accentColor: string;
    btrcLicenseNo: string;
    invoiceHeader: string;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem('fibercore_whitelabel_override_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const handleApplyWhiteLabelBrand = useCallback(
    (brand: {
      brandName: string;
      accentColor: string;
      btrcLicenseNo: string;
      invoiceHeader: string;
    }) => {
      setWhiteLabelOverride(brand);
      try {
        window.localStorage.setItem('fibercore_whitelabel_override_v1', JSON.stringify(brand));
      } catch {
        // ignore storage quota issues
      }
      if (typeof document !== 'undefined' && brand.brandName) {
        document.title = `${brand.brandName} · National ISP ERP & NOC`;
      }
    },
    []
  );

  const [activeRole, setActiveRole] = useState<PortalRole>(initialRole);
  const [activeNav, setActiveNav] = useState<EnterpriseNavKey>(() =>
    initialNationalSuiteRoute
      ? 'national-commercial-suite'
      : initialCorporatePortalRoute
        ? 'corporate-b2b-portal'
        : initialBandwidthShaperRoute
          ? 'bandwidth-shaper'
          : initialBgpPeeringRoute
            ? 'bgp-peering'
            : initialMikrotikBackupsRoute
              ? 'mikrotik-backups'
              : initialDarkFiberRoute
                ? 'dark-fiber'
                : initialColocationRoute
                  ? 'colocation'
                  : initialWholesaleIspRoute
                    ? 'wholesale-bandwidth'
                    : initialCapacityPoolRoute
                      ? 'capacity-pool'
                      : initialCorporateDiaRoute
                        ? 'corporate-dia'
                        : initialIpComplianceRoute
                          ? 'ip-compliance'
                          : initialSlaContractsRoute
                            ? 'sla-contracts'
                            : initialFieldDispatchRoute
                              ? 'field-dispatch'
                              : initialExecutiveAnalyticsRoute
                                ? 'executive-analytics'
                                : initialBillingRoute
                                  ? 'billing-cycle'
                                  : defaultNavForRole(initialRole, initialSecretRoute)
  );
  const [previewUserId, setPreviewUserId] = useState<string>(initialQueryUserId || 'FC-1001');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedPopId, setSelectedPopId] = useState<string>('ALL');

  // Focused node synchronization between OLT/ONU table, 3D Topology, NISP modules & GIS Map
  const [focusedSubId, setFocusedSubId] = useState<string | null>(null);
  const [focusedSplitterId, setFocusedSplitterId] = useState<string | null>(null);
  const [focusedBackboneId, setFocusedBackboneId] = useState<string | null>(null);
  const [focusedTunnelId, setFocusedTunnelId] = useState<string | null>(null);
  const [focusedWholesaleId, setFocusedWholesaleId] = useState<string | null>(null);
  const [focusedAssetId, setFocusedAssetId] = useState<string | null>(null);
  const [importedGeoFeatures, setImportedGeoFeatures] = useState<ImportedGeoFeature[]>([]);
  const [gisFeasibilityPin, setGisFeasibilityPin] = useState<{ lat: number; lng: number } | null>(null);
  const [fttxSuiteTab, setFttxSuiteTab] = useState<FttxSuiteTab>('cascade');

  // Auth modal & login gate state
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [loginPortal, setLoginPortal] = useState<PortalRole>(initialRole);
  const [authError, setAuthError] = useState('');
  const [authRequires2fa, setAuthRequires2fa] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Portal metadata & secret path
  const [portalMeta, setPortalMeta] = useState<PublicPortalMeta | null>(null);
  const [secretAdminPath, setSecretAdminPath] = useState('/admin-vault');
  const [enforceSecretPath, setEnforceSecretPath] = useState(false);

  // Non-blocking toast notice
  const [notice, setNotice] = useState<string | null>(null);

  // Modals
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentUserId, setPaymentUserId] = useState('');
  const [subscriberModalOpen, setSubscriberModalOpen] = useState(false);
  const [editingSubscriber, setEditingSubscriber] = useState<Subscriber | null>(null);
  const [prefillRequest, setPrefillRequest] = useState<ConnectionRequest | null>(null);
  const [engineerEditOnly, setEngineerEditOnly] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustUserId, setAdjustUserId] = useState('');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [invoiceTarget, setInvoiceTarget] = useState<{
    sub: Subscriber | null;
    tx?: BillingTransaction | null;
  } | null>(null);
  const [tr069UserId, setTr069UserId] = useState<string | null>(null);
  const [tjSpliceAsset, setTjSpliceAsset] = useState<FieldAsset | null>(null);
  const [slaModalOpen, setSlaModalOpen] = useState(false);
  const [slaClientKey, setSlaClientKey] = useState<string | null>(null);
  const [hardwareSubTab, setHardwareSubTab] = useState<'integration' | 'router-pool'>('integration');
  const [gpsOffAlerts, setGpsOffAlerts] = useState<StaffGpsOffAlert[]>([]);
  const [directoryDrilldown, setDirectoryDrilldown] = useState<SubscriberDirectoryDrilldown | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [outageHubOpen, setOutageHubOpen] = useState(false);
  const [outageHubTab, setOutageHubTab] = useState<'outage' | 'handover'>('outage');
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [presentationModalOpen, setPresentationModalOpen] = useState(false);
  const [packageOrderModalOpen, setPackageOrderModalOpen] = useState(false);
  const [headIigGrant, setHeadIigGrant] = useState<IigTenantAccessGrant | null>(null);
  const [opsOutages, setOpsOutages] = useState<PopOutageBroadcastRecord[]>([]);
  const [opsHandovers, setOpsHandovers] = useState<ShiftHandoverNoteRecord[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('fibercore_read_notifications_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch {
      // ignore storage parse failure
    }
    return [];
  });
  const [pinnedNavKeys, setPinnedNavKeys] = useState<EnterpriseNavKey[]>(() => {
    if (typeof window === 'undefined') {
      return ['dashboard', 'mikrotik-backups', 'field-dispatch', 'executive-analytics'];
    }
    try {
      const raw = window.localStorage.getItem('fibercore_pinned_nav_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as EnterpriseNavKey[];
      }
    } catch {
      // ignore storage parse failure
    }
    return ['dashboard', 'mikrotik-backups', 'field-dispatch', 'executive-analytics'];
  });
  const [recentNavKeys, setRecentNavKeys] = useState<EnterpriseNavKey[]>([]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5500);
    return () => clearTimeout(t);
  }, [notice]);

  // Track recently visited modules for the Command Palette
  useEffect(() => {
    setRecentNavKeys((prev) => [activeNav, ...prev.filter((k) => k !== activeNav)].slice(0, 8));
  }, [activeNav]);

  const handleTogglePinNav = useCallback((key: EnterpriseNavKey) => {
    setPinnedNavKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev].slice(0, 10);
      try {
        window.localStorage.setItem('fibercore_pinned_nav_v1', JSON.stringify(next));
      } catch {
        // ignore storage write errors
      }
      return next;
    });
  }, []);

  const handleNavigateToNav = useCallback((nextNav: EnterpriseNavKey) => {
    setActiveNav(nextNav);
    if (nextNav === 'dark-fiber') {
      pushCustomPath('/dark-fiber');
    } else if (nextNav === 'colocation') {
      pushCustomPath('/colocation');
    } else if (nextNav === 'wholesale-bandwidth') {
      pushCustomPath('/wholesale-isp');
    } else if (nextNav === 'capacity-pool') {
      pushCustomPath('/capacity-pool');
    } else if (nextNav === 'corporate-dia') {
      pushCustomPath('/corporate-dia');
    } else if (nextNav === 'ip-compliance') {
      pushCustomPath('/ip-compliance');
    } else if (nextNav === 'bandwidth-shaper') {
      pushCustomPath('/noc/bandwidth-shaper');
    } else if (nextNav === 'sla-contracts') {
      pushCustomPath('/sla-contracts');
    } else if (nextNav === 'bgp-peering') {
      pushCustomPath('/noc/bgp-peering');
    } else if (nextNav === 'field-dispatch') {
      pushCustomPath('/field-dispatch');
    } else if (nextNav === 'executive-analytics') {
      pushCustomPath('/executive-analytics');
    } else if (nextNav === 'mikrotik-backups') {
      pushCustomPath('/noc/mikrotik-backups');
    } else if (nextNav === 'national-commercial-suite') {
      pushCustomPath('/national-suite');
    } else if (nextNav === 'corporate-b2b-portal') {
      pushCustomPath('/corporate-portal');
    }
    if (nextNav === 'add-customer') {
      setEditingSubscriber(null);
      setPrefillRequest(null);
      setEngineerEditOnly(false);
      setSubscriberModalOpen(true);
    }
  }, []);

  // Multi-staff server sync bridge for all 11 FTTx/Carrier/NOC/Executive modules
  useEffect(() => {
    const tok = session?.token;
    if (
      !tok ||
      (session.role !== 'system' &&
        session.role !== 'admin' &&
        session.role !== 'noc' &&
        session.role !== 'engineer')
    ) {
      return;
    }
    return startCarrierCloudSyncBridge(tok);
  }, [session?.token, session?.role]);

  const loadGpsOffAlerts = useCallback(async () => {
    const tok = session?.token;
    if (!tok || (activeRole !== 'system' && activeRole !== 'admin')) {
      setGpsOffAlerts([]);
      return;
    }
    try {
      const res = await specializedOpsApi.getStaffSecurityPolicy(tok);
      setGpsOffAlerts(res.policy.gpsOffAlerts.filter((a) => !a.acknowledged));
    } catch {
      // Ignore transient errors
    }
  }, [session?.token, activeRole]);

  useEffect(() => {
    void loadGpsOffAlerts();
    if (!session?.token || (activeRole !== 'system' && activeRole !== 'admin')) return;
    const timer = window.setInterval(() => {
      void loadGpsOffAlerts();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadGpsOffAlerts, session?.token, activeRole]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const st = await ispApi.getAuthStatus();
      setAuthStatus({
        needsMasterSetup: st.needsMasterSetup,
        envConfigured: st.envConfigured,
        loaded: true,
      });
    } catch {
      setAuthStatus((prev) => ({ ...prev, loaded: true }));
    }
  }, []);

  const loadNocPreview = useCallback(async () => {
    try {
      const preview = await ispApi.getNocPreview();
      setNocPreview(preview);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to load NOC telemetry');
    }
  }, [showNotice]);

  const loadWorkspace = useCallback(
    async (activeSession: AuthSession) => {
      setLoadingWorkspace(true);
      try {
        const data = await ispApi.getWorkspace(activeSession.token);
        setWorkspace(data);
        if (activeSession.role === 'system' || activeSession.role === 'admin') {
          setNocPreview(data);
        }
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Failed to load workspace');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [showNotice]
  );

  const enterHeadPortalSession = useCallback(
    (headSession: IigHeadBridgeSessionPayload) => {
      const authPayload: AuthSession = {
        token: headSession.token,
        role: headSession.role,
        actorId: headSession.actorId,
        actorName: headSession.actorName,
        userId: headSession.actorId,
        employeeCode: headSession.employeeCode,
        permissions: headSession.permissions,
      };
      setSession(authPayload);
      if (authPayload.role === 'system') {
        setSuperAdminToken(authPayload.token);
      } else {
        setSuperAdminToken(null);
      }
      setIsPublicShowcaseRoute(false);
      setIsIigPortalRoute(false);
      setIsMasterOwnerRoute(false);
      setActiveRole(authPayload.role);
      setActiveNav(defaultNavForRole(authPayload.role));
      pushPortalUrl(authPayload.role, authPayload.userId);
      showNotice(
        `Entered ${PORTAL_META[authPayload.role].title} (${PORTAL_META[authPayload.role].path}) as ${authPayload.actorName}.`
      );
      void loadWorkspace(authPayload);
    },
    [loadWorkspace, showNotice]
  );

  useEffect(() => {
    void refreshAuthStatus();
    // Defer heavy NOC preview payload on standalone public/login routes for faster initial screen paint
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const isStandaloneEntry =
      isPublicShowcasePath(pathname) ||
      isMasterOwnerPath(pathname) ||
      isPublicStatusPath(pathname) ||
      isInterviewPath(pathname) ||
      isStaffErpPath(pathname) ||
      isCorporateClientPortalPath(pathname) ||
      isOpticalBudgetPath(pathname) ||
      isLoginRootPath(pathname);
    if (!isStandaloneEntry) {
      void loadNocPreview();
    }

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const demoToken = params?.get('demo')?.trim() || '';

    if (demoToken) {
      void ispApi
        .validateDemoToken(demoToken)
        .then((res) => {
          setActiveTenantBrand(res.brand);
          if (res.valid) {
            setActiveDemoTrial({
              prospectCompany: res.demo.prospectCompany,
              daysRemaining: res.daysRemaining,
              expiresAt: res.demo.expiresAt,
              customDomain: res.demo.customDomain,
            });
          } else {
            setActiveDemoTrial(null);
          }
        })
        .catch(() => {
          showNotice('Invalid or expired 7-day evaluation demo link.');
        });
    } else {
      void ispApi
        .getTenantBrand()
        .then((res) => {
          if (res.activeTenant) setActiveTenantBrand(res.activeTenant);
        })
        .catch(() => {});
    }

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    void ispApi
      .getPortalMeta(currentPath)
      .then((meta) => {
        setPortalMeta(meta);
        if (!demoToken && meta.activeTenant) setActiveTenantBrand(meta.activeTenant);
        if (meta.secretAdminPath) setSecretAdminPath(meta.secretAdminPath);
        if (meta.enforceSecretPath !== undefined) setEnforceSecretPath(meta.enforceSecretPath);
      })
      .catch(() => {});
  }, [refreshAuthStatus, loadNocPreview, showNotice]);

  // Apply dynamic white-label accent CSS variable for the active tenant
  useEffect(() => {
    const color = activeTenantBrand?.primaryColor || '#06b6d4';
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--brand-accent', color);
    }
  }, [activeTenantBrand?.primaryColor]);

  // Apply persisted White-Label Studio branding (title & favicon) on page reload
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let cancelled = false;
    fetch('/api/hrms/white-label')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.whiteLabel) return;
        const wl = data.whiteLabel as { appName?: string; faviconUrl?: string };
        if (wl.appName) document.title = wl.appName;
        if (wl.faviconUrl) {
          let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
          if (!link) {
            link = document.createElement('link');
            link.rel = 'icon';
            document.head.appendChild(link);
          }
          link.href = wl.faviconUrl;
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const isSpecializedAdminSubTier =
    session?.staffTier === 'accounts-officer' || session?.staffTier === 'hr-payroll-admin';
  const isSuperAdmin = Boolean(
    !isSpecializedAdminSubTier && (superAdminToken || session?.role === 'system')
  );

  // Strict Route Protection (URL Guard) & Browser back/forward synchronization
  useEffect(() => {
    const enforceRouteGuard = (fromPopState = false) => {
      const pathname = window.location.pathname;
      if (isMasterOwnerPath(pathname)) {
        setIsMasterOwnerRoute(true);
        setIsPublicStatusRoute(false);
        setIsInterviewRoute(false);
        setIsStaffErpRoute(false);
        setIsCorporateClientRoute(false);
        setIsIigPortalRoute(false);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsMasterOwnerRoute(false);

      if (isPublicStatusPath(pathname)) {
        setIsPublicStatusRoute(true);
        setIsInterviewRoute(false);
        setIsStaffErpRoute(false);
        setIsCorporateClientRoute(false);
        setIsIigPortalRoute(false);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsPublicStatusRoute(false);

      if (isInterviewPath(pathname)) {
        setIsInterviewRoute(true);
        setIsStaffErpRoute(false);
        setIsCorporateClientRoute(false);
        setIsIigPortalRoute(false);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsInterviewRoute(false);

      if (isStaffErpPath(pathname)) {
        setIsStaffErpRoute(true);
        setIsCorporateClientRoute(false);
        setIsIigPortalRoute(false);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsStaffErpRoute(false);

      if (isCorporateClientPortalPath(pathname)) {
        setIsCorporateClientRoute(true);
        setIsIigPortalRoute(false);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsCorporateClientRoute(false);

      if (isIigPortalPath(pathname)) {
        setIsIigPortalRoute(true);
        setIsPublicShowcaseRoute(false);
        return;
      }
      setIsIigPortalRoute(false);

      const hasDemoParam = Boolean(new URLSearchParams(window.location.search).get('demo'));
      if (
        !hasDemoParam &&
        isPublicShowcasePath(pathname) &&
        (!session ||
          pathname === '/showcase' ||
          pathname === '/pricing' ||
          pathname === '/iig' ||
          pathname === '/looking-glass' ||
          pathname === '/coverage')
      ) {
        setIsPublicShowcaseRoute(true);
        return;
      }
      setIsPublicShowcaseRoute(false);

      // 1. Unauthenticated users visiting any protected tenant portal route -> show 3D Portal Login at /login
      if (!session) {
        if (!isLoginRootPath(pathname)) {
          window.history.replaceState({}, '', '/login');
        }
        return;
      }

      const isSecret = isSecretSettingsPath(pathname, secretAdminPath);
      const isBillingPath = isBillingPortalPath(pathname);
      const isDarkFiberPath = isDarkFiberRoutePath(pathname);
      const isColocationPath = isColocationRoutePath(pathname);
      const isWholesaleIspPath = isWholesaleIspRoutePath(pathname);
      const isCapacityPoolPath = isCapacityPoolRoutePath(pathname);
      const isCorporateDiaPath = isCorporateDiaRoutePath(pathname);
      const isIpCompliancePath = isIpComplianceRoutePath(pathname);
      const isBandwidthShaperPath = isBandwidthShaperRoutePath(pathname);
      const isSlaContractsPath = isSlaContractsRoutePath(pathname);
      const isBgpPeeringPath = isBgpPeeringRoutePath(pathname);
      const isFieldDispatchPath = isFieldDispatchRoutePath(pathname);
      const isExecutiveAnalyticsPath = isExecutiveAnalyticsRoutePath(pathname);
      const isMikrotikBackupsPath = isMikrotikBackupsRoutePath(pathname);
      const isNationalSuitePath = isNationalSuiteRoutePath(pathname);
      const isCorporatePortalPath = isCorporatePortalRoutePath(pathname);
      const infraNavTarget: EnterpriseNavKey | null = isNationalSuitePath
        ? 'national-commercial-suite'
        : isCorporatePortalPath
          ? 'corporate-b2b-portal'
          : isBandwidthShaperPath
            ? 'bandwidth-shaper'
            : isBgpPeeringPath
              ? 'bgp-peering'
              : isMikrotikBackupsPath
                ? 'mikrotik-backups'
                : isDarkFiberPath
                  ? 'dark-fiber'
                  : isColocationPath
                    ? 'colocation'
                    : isWholesaleIspPath
                      ? 'wholesale-bandwidth'
                      : isCapacityPoolPath
                        ? 'capacity-pool'
                        : isCorporateDiaPath
                          ? 'corporate-dia'
                          : isIpCompliancePath
                            ? 'ip-compliance'
                            : isSlaContractsPath
                              ? 'sla-contracts'
                              : isFieldDispatchPath
                                ? 'field-dispatch'
                                : isExecutiveAnalyticsPath
                                  ? 'executive-analytics'
                                  : null;
      const infraAllowedRole = isExecutiveAnalyticsPath
        ? session.role === 'system' || session.role === 'admin'
        : isBandwidthShaperPath ||
            isBgpPeeringPath ||
            isMikrotikBackupsPath ||
            isCorporatePortalPath
          ? session.role === 'system' || session.role === 'admin' || session.role === 'noc'
          : session.role === 'system' ||
            session.role === 'admin' ||
            session.role === 'noc' ||
            session.role === 'engineer';
      const requestedRole = isSecret
        ? 'admin'
        : isBillingPath
          ? 'system'
          : infraNavTarget && infraAllowedRole
            ? session.role
            : parsePortalFromPath(pathname);

      // 2. Restricted single-portal roles -> block manual URL navigation to any other portal
      if (!isSuperAdmin) {
        if (infraNavTarget && infraAllowedRole) {
          setActiveRole(session.role);
          setActiveNav(infraNavTarget);
          return;
        }
        if (isLoginRootPath(pathname) || requestedRole !== session.role) {
          replacePortalUrl(session.role, session.userId);
          setActiveRole(session.role);
          if (activeRole !== session.role) {
            setActiveNav(defaultNavForRole(session.role));
          }
          if (!isLoginRootPath(pathname)) {
            showNotice(
              `Access restricted: Your account is locked to ${PORTAL_META[session.role].title} (${PORTAL_META[session.role].path}).`
            );
          }
        }
        return;
      }

      // 3. Head of Operations (/head) navigating via browser history
      if (fromPopState) {
        if (isLoginRootPath(pathname)) {
          replacePortalUrl(activeRole, session.userId);
          return;
        }
        if (infraNavTarget) {
          setActiveNav(infraNavTarget);
          return;
        }
        if (requestedRole !== activeRole) {
          void handleSwitchPortal(requestedRole);
          if (isBillingPath) setActiveNav('billing-cycle');
        } else if (isSecret) {
          setActiveNav('hardware-settings');
        } else if (isBillingPath) {
          setActiveNav('billing-cycle');
        }
      }
    };

    enforceRouteGuard(false);
    const handlePop = () => enforceRouteGuard(true);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, isSuperAdmin, activeRole, secretAdminPath]);

  const handleRefresh = useCallback(() => {
    if (session) {
      void loadWorkspace(session);
    } else {
      void loadNocPreview();
    }
  }, [session, loadWorkspace, loadNocPreview]);

  async function handleStaffLogin(userId: string, password: string, totpCode?: string) {
    setAuthError('');
    setAuthRequires2fa(false);
    setAuthBusy(true);
    try {
      const auth = await ispApi.staffLogin(userId, password, totpCode);
      setSession(auth);
      if (
        auth.role === 'system' &&
        auth.staffTier !== 'accounts-officer' &&
        auth.staffTier !== 'hr-payroll-admin'
      ) {
        setSuperAdminToken(auth.token);
      } else {
        setSuperAdminToken(null);
      }
      setActiveRole(auth.role);
      setActiveNav(defaultNavForRole(auth.role, false, auth.staffTier));
      if (auth.userId) setPreviewUserId(auth.userId);
      pushPortalUrl(auth.role, auth.userId);
      setAuthModalOpen(false);
      await loadWorkspace(auth);
      showNotice(
        `Signed in as ${auth.actorName}${auth.employeeCode ? ` (${auth.employeeCode})` : ''} — routed to ${PORTAL_META[auth.role].path}.`
      );
    } catch (err) {
      const e = err as Error & { requires2fa?: boolean };
      if (e.requires2fa) setAuthRequires2fa(true);
      setAuthError(e.message || 'Authentication failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleClientLogin(subscriberId: string, pin: string) {
    setAuthError('');
    setAuthRequires2fa(false);
    setAuthBusy(true);
    try {
      const auth = await ispApi.login('client', subscriberId, pin);
      setSession(auth);
      setSuperAdminToken(null);
      setActiveRole('client');
      setActiveNav(defaultNavForRole('client'));
      if (auth.userId) setPreviewUserId(auth.userId);
      pushPortalUrl('client', auth.userId);
      setAuthModalOpen(false);
      await loadWorkspace(auth);
      showNotice(`Signed in to Customer Self-Care as ${auth.actorName}.`);
    } catch (err) {
      const e = err as Error;
      setAuthError(e.message || 'Client authentication failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSetupMaster(passcode: string) {
    setAuthError('');
    setAuthBusy(true);
    try {
      const auth = await ispApi.setupMaster(passcode);
      setSession(auth);
      setSuperAdminToken(auth.token);
      setActiveRole('system');
      setActiveNav('dashboard');
      pushPortalUrl('system');
      setAuthModalOpen(false);
      await refreshAuthStatus();
      await loadWorkspace(auth);
      showNotice('Head of Operations Master Passcode claimed & activated.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Master setup failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSwitchPortal(targetRole: PortalRole, explicitUserId?: string) {
    // Strictly block portal switching for restricted single-portal roles
    if (!isSuperAdmin) {
      if (session) {
        replacePortalUrl(session.role, session.userId);
        showNotice(
          `Access restricted: Only Head of Operations (/head) can view all roles and switch portals.`
        );
      }
      return;
    }

    const switcherToken =
      superAdminToken || (session?.role === 'system' ? session.token : null);
    if (!switcherToken) {
      return;
    }

    try {
      const switched = await ispApi.switchPortal(switcherToken, targetRole, explicitUserId);
      setSession(switched);
      setActiveRole(switched.role);
      setActiveNav(defaultNavForRole(switched.role));
      if (switched.userId) setPreviewUserId(switched.userId);
      pushPortalUrl(switched.role, switched.userId);
      await loadWorkspace(switched);
      showNotice(
        `Switched view to ${PORTAL_META[switched.role].title} (${PORTAL_META[switched.role].path}).`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Portal switch failed');
    }
  }

  function handleLogout() {
    setSession(null);
    setSuperAdminToken(null);
    setWorkspace(null);
    setAuthModalOpen(false);
    setAuthError('');
    setAuthRequires2fa(false);
    setMobileMenuOpen(false);
    setIsPublicShowcaseRoute(false);
    pushCustomPath('/login');
  }

  function handleOpenAuth(portal: PortalRole = activeRole) {
    setLoginPortal(portal);
    setAuthError('');
    setAuthRequires2fa(false);
    setAuthModalOpen(true);
  }

  // Local preview mutations when testing unauthenticated Master Preview UI
  function handlePreviewAddSubscriber(
    payload: Record<string, unknown>,
    editing?: Subscriber | null
  ): string {
    const base = workspace || nocPreview;
    if (!base) return 'Preview data unavailable.';

    const syncPreviewSplitters = (subsList: Subscriber[]) =>
      (base.splitters || []).map((sp) => ({
        ...sp,
        usedPorts: subsList.filter((s) => s.splitterId === sp.id).length,
      }));

    if (editing) {
      const nextOltMeters = Number(payload.oltToSplitterMeters ?? editing.oltToSplitterMeters);
      const nextDropMeters = Number(payload.splitterToOnuMeters ?? editing.splitterToOnuMeters);
      const nextRx = Number(payload.onuRxDbm ?? editing.onuRxDbm);
      const updated = (base.subscribers || []).map((s) =>
        s.id === editing.id
          ? {
              ...s,
              fullName: String(payload.fullName ?? s.fullName),
              phone: String(payload.phone ?? s.phone),
              address: String(payload.address ?? s.address),
              latitude:
                typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
                  ? payload.latitude
                  : s.latitude,
              longitude:
                typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
                  ? payload.longitude
                  : s.longitude,
              oltId: String(payload.oltId ?? s.oltId),
              splitterId: String(payload.splitterId ?? s.splitterId),
              splitterPort: Number(payload.splitterPort ?? s.splitterPort),
              onuMac: String(payload.onuMac ?? s.onuMac),
              onuModel: String(payload.onuModel ?? s.onuModel),
              oltToSplitterMeters: nextOltMeters,
              splitterToOnuMeters: nextDropMeters,
              fiberDistanceKm: Number(((nextOltMeters + nextDropMeters) / 1000).toFixed(2)),
              onuRxDbm: nextRx,
              opticalHealth: classifyOptical(nextRx),
            }
          : s
      );
      setNocPreview({ ...base, subscribers: updated, splitters: syncPreviewSplitters(updated) });
      return `Preview updated ${editing.userId} (GPS & splitter synced).`;
    }
    const nextNum = 1001 + (base.subscribers?.length || 10);
    const rx = Number(payload.onuRxDbm ?? -19.2);
    const oltMeters = Number(payload.oltToSplitterMeters) || 1250;
    const dropMeters = Number(payload.splitterToOnuMeters) || 340;
    const newSub: Subscriber = {
      id: `sub-${Date.now()}`,
      userId: String(payload.userId || `FC-${nextNum}`).toUpperCase(),
      fullName: String(payload.fullName || 'New Preview Subscriber'),
      phone: String(payload.phone || '01711000999'),
      address: String(payload.address || 'Dhaka'),
      latitude:
        typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
          ? payload.latitude
          : 23.8103,
      longitude:
        typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
          ? payload.longitude
          : 90.4125,
      connectionType: (payload.connectionType as Subscriber['connectionType']) || 'PPPoE',
      packageName: String(payload.packageName || 'Alo 70 Mbps Fiber Pro'),
      speedMbps: Number(payload.speedMbps) || 70,
      monthlyFee: Number(payload.monthlyFee) || 1000,
      billingDay: Number(payload.billingDay) || 5,
      nextBillingDate: '2026-12-25',
      dueAmount: Number(payload.monthlyFee) || 1000,
      walletBalance: 0,
      status: 'Due',
      mikrotikId: String(payload.mikrotikId || base.routers?.[0]?.id || 'rt-core-01'),
      pppoeUsername: String(payload.pppoeUsername || `alo_fc${nextNum}`),
      staticIp: String(payload.staticIp || ''),
      liveIp: `10.10.20.${30 + (base.subscribers?.length || 0)}`,
      vlanId: Number(payload.vlanId) || 105,
      uptime: '0d 00h 02m',
      currentRxMbps: 42.5,
      currentTxMbps: 14.1,
      oltId: String(payload.oltId || base.olts?.[0]?.id || 'olt-vsol-01'),
      ponPort: 'GPON 0/1',
      splitterId: String(payload.splitterId || base.splitters?.[0]?.id || 'spl-01'),
      splitterPort: Number(payload.splitterPort) || 4,
      onuMac: String(payload.onuMac || 'E0:67:B3:CC:12:44'),
      onuModel: String(payload.onuModel || 'VSOL V2801SG'),
      onuRxDbm: rx,
      onuTxDbm: 2.1,
      oltTxDbm: 4.5,
      oltToSplitterMeters: oltMeters,
      splitterToOnuMeters: dropMeters,
      fiberDistanceKm: Number(((oltMeters + dropMeters) / 1000).toFixed(2)),
      opticalHealth: classifyOptical(rx),
      resellerId: activeRole === 'reseller' ? 'stf-res-01' : undefined,
      lastLaserPollAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    const nextSubs = [newSub, ...(base.subscribers || [])];
    const normalizePhoneDigits = (p: string) => {
      const digits = p.replace(/\D/g, '');
      if (digits.startsWith('880') && digits.length === 13) return `0${digits.slice(3)}`;
      if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
      return digits;
    };
    const subPhoneNorm = normalizePhoneDigits(newSub.phone);
    let convertedLeadName = '';
    const nextLeads = (base.marketingLeads || []).map((lead) => {
      if (subPhoneNorm && normalizePhoneDigits(lead.phone) === subPhoneNorm) {
        convertedLeadName = lead.prospectName;
        return {
          ...lead,
          status: 'Converted' as const,
          convertedUserId: newSub.userId,
          convertedSubscriberName: newSub.fullName,
          convertedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      return lead;
    });
    setNocPreview({
      ...base,
      subscribers: nextSubs,
      splitters: syncPreviewSplitters(nextSubs),
      marketingLeads: nextLeads,
    });
    const leadNote = convertedLeadName
      ? ` Auto-converted Marketing Lead (${convertedLeadName}).`
      : '';
    return `Preview added ${newSub.userId} (${newSub.fullName}) with GPS & Splitter Port #${newSub.splitterPort}.${leadNote} Sign in to persist on server.`;
  }

  // Build role-scoped active workspace data (supports real auth OR Master Preview Mode)
  const rawActiveData: WorkspaceData | null = workspace || nocPreview;

  const effectiveData: WorkspaceData | null = useMemo(() => {
    if (!rawActiveData) return null;
    if (session && workspace && session.role === activeRole) return workspace;

    // Role-scoped projection when Super Admin switches portal tabs OR in unauthenticated preview
    if (activeRole === 'client') {
      const targetSub =
        rawActiveData.subscribers?.find((s) => s.userId === previewUserId) ||
        rawActiveData.subscribers?.[0];
      if (!targetSub) return rawActiveData;
      const sp = rawActiveData.splitters?.find((x) => x.id === targetSub.splitterId) || null;
      const o = rawActiveData.olts?.find((x) => x.id === targetSub.oltId) || null;
      const r = rawActiveData.routers?.find((x) => x.id === targetSub.mikrotikId);
      return {
        ...rawActiveData,
        role: 'client',
        actorName: session ? `${targetSub.fullName} (Admin View)` : `${targetSub.fullName} (Preview)`,
        subscriber: targetSub,
        splitter: sp,
        olt: o ? { id: o.id, name: o.name, ponType: o.ponType, status: o.status } : null,
        routerName: r?.name || 'Core Router',
        transactions: (rawActiveData.transactions || []).filter((t) => t.userId === targetSub.userId),
        tickets: (rawActiveData.tickets || []).filter((t) => t.userId === targetSub.userId),
        mediaAccess: undefined,
      };
    }

    if (activeRole === 'reseller') {
      const resAcc = rawActiveData.staff?.find((s) => s.role === 'reseller') || null;
      const zoneSubs = (rawActiveData.subscribers || []).filter((s) => s.resellerId === resAcc?.id);
      const zoneUids = new Set(zoneSubs.map((s) => s.userId.toUpperCase()));
      return {
        ...rawActiveData,
        role: 'reseller',
        actorName: resAcc ? `${resAcc.fullName} (Preview)` : 'Zone Reseller (Preview)',
        actorId: resAcc?.id,
        reseller: resAcc,
        subscribers: zoneSubs,
        transactions: (rawActiveData.transactions || []).filter((t) => zoneUids.has(t.userId.toUpperCase())),
        tickets: (rawActiveData.tickets || []).filter((t) => zoneUids.has(t.userId.toUpperCase())),
        smsLogs: (rawActiveData.smsLogs || []).filter((sm) => zoneUids.has(sm.userId.toUpperCase())),
      };
    }

    if (activeRole === 'marketing') {
      const mktLeader =
        rawActiveData.staff?.find((s) => s.role === 'marketing' && s.marketingLevel === 'leader') ||
        rawActiveData.staff?.find((s) => s.role === 'marketing') ||
        null;
      return {
        ...rawActiveData,
        role: 'marketing',
        marketingLevel: mktLeader?.marketingLevel || 'leader',
        employeeCode: mktLeader?.employeeCode || 'MKT-TL-01',
        permissions: mktLeader?.permissions || ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'mkt_send_bulk_sms'],
        actorName: mktLeader ? `${mktLeader.fullName} (Preview)` : 'Marketing Team Leader (Preview)',
        actorId: mktLeader?.id || 'stf-mkt-01',
      };
    }

    if (activeRole === 'noc') {
      const nocOp = rawActiveData.staff?.find((s) => s.role === 'noc') || null;
      return {
        ...rawActiveData,
        role: 'noc',
        employeeCode: nocOp?.employeeCode || 'NOC-01',
        permissions: nocOp?.permissions || ['view_olt_dbm', 'reboot_onu', 'toggle_pppoe', 'manage_tickets'],
        actorName: nocOp ? `${nocOp.fullName} (Preview)` : 'NOC Operator (Preview)',
        actorId: nocOp?.id || 'stf-noc-01',
      };
    }

    if (activeRole === 'callcenter') {
      const ccAgent = rawActiveData.staff?.find((s) => s.role === 'callcenter') || null;
      return {
        ...rawActiveData,
        role: 'callcenter',
        employeeCode: ccAgent?.employeeCode || 'CC-01',
        permissions: ccAgent?.permissions || ['view_olt_dbm', 'view_billing', 'manage_tickets'],
        actorName: ccAgent ? `${ccAgent.fullName} (Preview)` : 'Call Center Agent (Preview)',
        actorId: ccAgent?.id || 'stf-cc-01',
      };
    }

    if (activeRole === 'engineer') {
      const engr = rawActiveData.staff?.find((s) => s.role === 'engineer') || null;
      return {
        ...rawActiveData,
        role: 'engineer',
        employeeCode: engr?.employeeCode || 'ENG-04',
        permissions: engr?.permissions || ['view_olt_dbm', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
        actorName: engr ? `${engr.fullName} (Preview)` : 'Field Engineer (Preview)',
        actorId: engr?.id || 'stf-eng-01',
      };
    }

    return {
      ...rawActiveData,
      role: activeRole,
      employeeCode: activeRole === 'system' ? 'HEAD-01' : activeRole === 'admin' ? 'SYS-01' : rawActiveData.employeeCode,
    };
  }, [rawActiveData, session, workspace, activeRole, previewUserId]);

  useEffect(() => {
    if (effectiveData?.assignedPopId) {
      setSelectedPopId(effectiveData.assignedPopId);
      return;
    }
    if (
      selectedPopId !== 'ALL' &&
      effectiveData?.popStations &&
      effectiveData.popStations.length > 0 &&
      !effectiveData.popStations.some((p) => p.id === selectedPopId)
    ) {
      setSelectedPopId('ALL');
    }
  }, [effectiveData?.assignedPopId, effectiveData?.popStations, selectedPopId]);

  const scopedData: WorkspaceData | null = useMemo(() => {
    if (!effectiveData) return null;
    const activePop = effectiveData.assignedPopId || selectedPopId;
    if (!activePop || activePop === 'ALL') return effectiveData;

    const popRouters = (effectiveData.routers || []).filter((r) => r.popId === activePop);
    const popOlts = (effectiveData.olts || []).filter((o) => o.popId === activePop);
    const routerIdSet = new Set(popRouters.map((r) => r.id));
    const oltIdSet = new Set(popOlts.map((o) => o.id));
    const popSplitters = (effectiveData.splitters || []).filter(
      (sp) => sp.popId === activePop || oltIdSet.has(sp.oltId)
    );
    const popSubscribers = (effectiveData.subscribers || []).filter(
      (s) => s.popId === activePop || routerIdSet.has(s.mikrotikId) || oltIdSet.has(s.oltId)
    );
    const subIdSet = new Set(popSubscribers.map((s) => s.userId.toUpperCase()));

    return {
      ...effectiveData,
      routers: popRouters,
      olts: popOlts,
      splitters: popSplitters,
      subscribers: popSubscribers,
      tickets: (effectiveData.tickets || []).filter((t) => subIdSet.has(t.userId.toUpperCase())),
      transactions: (effectiveData.transactions || []).filter((tx) => subIdSet.has(tx.userId.toUpperCase())),
      popPowerTelemetry: (effectiveData.popPowerTelemetry || []).filter((p) => p.popId === activePop),
      connectionOrders: (effectiveData.connectionOrders || []).filter((o) => o.targetPopId === activePop),
      massOutageAlerts: (effectiveData.massOutageAlerts || []).filter((m) => m.popId === activePop),
    };
  }, [effectiveData, selectedPopId]);

  // Ensure activeNav is always valid when switching roles
  const activeNavItem = useMemo(() => {
    for (const grp of ENTERPRISE_NAV_GROUPS) {
      const found = grp.items.find((i) => i.key === activeNav);
      if (found) return found;
    }
    return null;
  }, [activeNav]);

  const subscribers = scopedData?.subscribers || [];
  const routers = scopedData?.routers || [];
  const olts = scopedData?.olts || [];
  const splitters = scopedData?.splitters || [];
  const transactions = scopedData?.transactions || [];
  const staff = effectiveData?.staff || [];
  const tickets = scopedData?.tickets || [];
  const packages = effectiveData?.packages || [];
  const popStations = effectiveData?.popStations || [];
  const backboneRoutes = effectiveData?.backboneRoutes || [];
  const corporateTunnels = effectiveData?.corporateTunnels || [];
  const wholesaleLinks = effectiveData?.wholesaleLinks || [];
  const fieldAssets = effectiveData?.fieldAssets || [];
  const staffPayroll = effectiveData?.staffPayroll || [];
  const discoveredOnus = effectiveData?.discoveredOnus || [];
  const tr069Routers = effectiveData?.tr069Routers || [];
  const netflowStats = effectiveData?.netflowStats || [];
  const ispProfile = effectiveData?.ispProfile;
  const serverMetrics = effectiveData?.serverMetrics;

  const onlinePppoeCount = subscribers.filter(
    (s) => s.status !== 'Suspended' && s.opticalHealth !== 'LOS / Critical'
  ).length;
  const losAlertsCount = subscribers.filter((s) => s.opticalHealth === 'LOS / Critical').length;
  const totalDueCount = subscribers.filter((s) => s.dueAmount > 0).length;
  const openTicketsCount = tickets.filter((t) => t.status !== 'Resolved').length;
  const todayCollection = transactions
    .filter((t) => t.type === 'Online Payment' || t.type === 'Webhook Renewal')
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyProjectedRevenue = subscribers.reduce((sum, s) => sum + s.monthlyFee, 0);

  const authToken = session?.token || '';
  const isAuthenticatedAdmin = Boolean(session && (session.role === 'system' || session.role === 'admin'));
  const isAuthenticatedSystem = Boolean(session && session.role === 'system');
  const activeMarketingLevel = session?.marketingLevel || effectiveData?.marketingLevel;
  const activeRoleFeatureOverride: RoleFeatureOverride | undefined =
    effectiveData?.roleFeatureOverrides?.[activeRole] || effectiveData?.myRoleFeatures;
  const baseActivePermissions: StaffPermission[] | undefined =
    session?.permissions || effectiveData?.permissions;
  const activePermissions: StaffPermission[] | undefined = useMemo(() => {
    const extra = activeRoleFeatureOverride?.addedPermissions || [];
    if (extra.length === 0) return baseActivePermissions;
    if (!Array.isArray(baseActivePermissions)) return Array.from(new Set(extra));
    return Array.from(new Set([...baseActivePermissions, ...extra]));
  }, [activeRoleFeatureOverride?.addedPermissions, baseActivePermissions]);
  const hasPerm = (perm: StaffPermission): boolean => {
    if (activeRole === 'system' || activeRole === 'admin') return true;
    if (activeRole === 'reseller' || activeRole === 'client') return true;
    if (activeRole === 'marketing' && activeMarketingLevel === 'leader') return true;
    if (!Array.isArray(activePermissions)) return true;
    return activePermissions.includes(perm);
  };

  // Live Cross-Panel Sync: POP Outage Broadcasts & Shift Handover Log (every 30s)
  const loadOpsControlHub = useCallback(async () => {
    try {
      if (session?.token) {
        const res = await opsControlApi.getOverview(session.token);
        setOpsOutages(res.outages || []);
        setOpsHandovers(res.handovers || []);
      } else {
        const res = await opsControlApi.getPublicOutages();
        setOpsOutages(res.outages || []);
        setOpsHandovers([]);
      }
    } catch {
      // Ignore transient polling failures
    }
  }, [session?.token]);

  useEffect(() => {
    void loadOpsControlHub();
    const timer = window.setInterval(() => {
      void loadOpsControlHub();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadOpsControlHub]);

  const readNotificationSet = useMemo(() => new Set(readNotificationIds), [readNotificationIds]);

  const unifiedNotifications = useMemo(
    () =>
      buildUnifiedNotifications({
        role: activeRole,
        routers,
        olts,
        subscribers,
        tickets,
        connectionOrders: effectiveData?.connectionOrders || [],
        gpsOffAlerts,
        outages: opsOutages,
        previewUserId,
      }),
    [
      activeRole,
      routers,
      olts,
      subscribers,
      tickets,
      effectiveData?.connectionOrders,
      gpsOffAlerts,
      opsOutages,
      previewUserId,
    ]
  );

  const unreadNotificationsCount = useMemo(
    () => unifiedNotifications.filter((n) => !readNotificationSet.has(n.id)).length,
    [unifiedNotifications, readNotificationSet]
  );

  const activeOutagesCount = useMemo(
    () =>
      opsOutages.filter((o) => {
        if (o.status !== 'Active') return false;
        if (activeRole === 'client') return o.showOnClientPortal;
        if (activeRole === 'callcenter') return o.showOnCallCenter;
        return true;
      }).length,
    [opsOutages, activeRole]
  );

  const openHandoversCount = useMemo(
    () => (activeRole === 'client' ? 0 : opsHandovers.filter((h) => h.status === 'Open').length),
    [opsHandovers, activeRole]
  );

  const persistReadIds = useCallback((next: string[]) => {
    const trimmed = next.slice(-250);
    setReadNotificationIds(trimmed);
    try {
      window.localStorage.setItem('fibercore_read_notifications_v1', JSON.stringify(trimmed));
    } catch {
      // ignore storage write failures
    }
  }, []);

  const handleMarkNotificationRead = useCallback(
    (id: string) => {
      if (readNotificationSet.has(id)) return;
      persistReadIds([...readNotificationIds, id]);
    },
    [readNotificationIds, readNotificationSet, persistReadIds]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    const merged = Array.from(
      new Set([...readNotificationIds, ...unifiedNotifications.map((n) => n.id)])
    );
    persistReadIds(merged);
  }, [readNotificationIds, unifiedNotifications, persistReadIds]);

  const handleResetReadNotifications = useCallback(() => {
    persistReadIds([]);
  }, [persistReadIds]);

  // Unified Conflict-Free Keyboard Shortcuts:
  // Ctrl+K -> Module Command Palette | Ctrl+/ -> Customer/MAC/IP Search
  // Alt+1..8 -> Instant Portal Switch (Super Admin) | Shift+? -> Shortcuts Help | Esc -> Close overlays
  useEffect(() => {
    const portalOrder: PortalRole[] = [
      'system',
      'admin',
      'noc',
      'engineer',
      'callcenter',
      'reseller',
      'marketing',
      'client',
      'accounts',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'SELECT' ||
          Boolean(target?.isContentEditable));

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen(false);
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        if (activeRole !== 'client') {
          e.preventDefault();
          setCommandPaletteOpen(false);
          setQuickSearchOpen((prev) => !prev);
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
        if (isSuperAdmin) {
          const targetRole = portalOrder[Number(e.key) - 1];
          if (targetRole) {
            e.preventDefault();
            void handleSwitchPortal(targetRole);
          }
        }
        return;
      }

      if (e.key === '?' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsModalOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setQuickSearchOpen(false);
        setNotificationDrawerOpen(false);
        setOutageHubOpen(false);
        setShortcutsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRole, isSuperAdmin]);

  // Render content for active role + selected sidebar key
  function renderMainContent() {
    if (!effectiveData) {
      return <PortalFastSkeleton label="Synchronizing live ISP telemetry & optical topology…" />;
    }

    // Dedicated Account Team Portal (/accounts) — Billing, Salary, Cash Book & 4-Step Approvals
    const isHeadGrantedForAccounts = Boolean(
      activeRole === 'accounts' && activeRoleFeatureOverride?.addedNavKeys?.includes(activeNav)
    );
    if (
      activeNav === 'accounts-portal' ||
      (activeRole === 'accounts' &&
        !isHeadGrantedForAccounts &&
        activeNav !== 'change-pass' &&
        activeNav !== 'billing-cycle' &&
        activeNav !== 'due-report' &&
        activeNav !== 'customer-payments' &&
        activeNav !== 'finance-erp' &&
        activeNav !== 'revenue-omnichannel' &&
        activeNav !== 'my-requisitions' &&
        activeNav !== 'executive-analytics')
    ) {
      return (
        <AccountsPortal
          token={authToken}
          actorName={session?.actorName || 'Account Team'}
          activeRole={activeRole === 'system' ? 'system' : 'accounts'}
          subscribers={effectiveData.subscribers || []}
          mushakInvoices={effectiveData.mushakInvoices || []}
          upstreamCosts={effectiveData.upstreamCosts || []}
          staffPayroll={effectiveData.staffPayroll || []}
          ispProfile={effectiveData.ispProfile}
          companyName={resolvedTenantBrand?.companyName || effectiveData.ispProfile?.companyName}
          onRefreshWorkspace={() => void handleRefresh()}
          onOpenPayBill={(uid) => {
            setPaymentUserId(uid || effectiveData.subscribers?.[0]?.userId || 'FC-1001');
            setPaymentModalOpen(true);
          }}
          onNotify={showNotice}
        />
      );
    }

    // 0. Unified National Multi-POP Command Center
    if (activeNav === 'multi-pop-hub') {
      return (
        <NationalMultiPopHub
          token={authToken}
          activeRole={activeRole}
          selectedPopId={effectiveData.assignedPopId || selectedPopId}
          onSelectPop={(nextPopId) => {
            if (effectiveData.assignedPopId) return;
            setSelectedPopId(nextPopId);
          }}
          assignedPopId={effectiveData.assignedPopId}
          assignedPopName={effectiveData.assignedPopName}
          popStations={effectiveData.popStations || []}
          routers={effectiveData.routers || []}
          olts={effectiveData.olts || []}
          splitters={effectiveData.splitters || []}
          subscribers={effectiveData.subscribers || []}
          staff={effectiveData.staff || []}
          popBulkLogs={effectiveData.popBulkLogs || []}
          massOutageAlerts={effectiveData.massOutageAlerts || []}
          onOpenAutoOnu={() => {
            if (activeRole === 'reseller') {
              setActiveNav('onu-discovery');
            } else {
              showNotice('Auto ONU Configure is exclusively available for Reseller, Sub-Reseller & MAC Users (/reseller portal).');
            }
          }}
          onRefresh={async () => {
            await handleRefresh();
          }}
          onNotify={showNotice}
        />
      );
    }

    // 0b. Free Advanced ISP Suite (BGP Looking Glass, Anti-Sharing, Zero-Cost WhatsApp/Grace, Optical Toolkit, Churn Win-Back)
    if (activeNav === 'free-advanced-suite' || activeNav === 'optical-toolkit') {
      return (
        <FreeAdvancedSuiteHub
          token={authToken}
          activeRole={activeRole}
          initialTab={activeNav === 'optical-toolkit' ? 'optical-toolkit' : 'looking-glass'}
          selectedPopId={effectiveData.assignedPopId || selectedPopId}
          assignedPopId={effectiveData.assignedPopId}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd'}
          popStations={effectiveData.popStations || []}
          subscribers={subscribers}
          onRefresh={async () => {
            await handleRefresh();
          }}
          onNotify={showNotice}
        />
      );
    }

    // 0b-1. Standalone Optical Fiber Attenuation & Link Budget Calculator (embedded view)
    if (activeNav === 'link-budget-calc') {
      return <OpticalLinkBudgetCalculator onNotify={showNotice} />;
    }

    // 0b-2. Smart Ops, Manual Feature Switches, SLA Compensator, QR Asset Lookup, 24/7 Shift Roster & POP ROI
    if (
      activeNav === 'growth-ops-suite' &&
      (activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer')
    ) {
      return (
        <IspGrowthOperationsSuite
          token={authToken}
          activeRole={activeRole}
          popStations={effectiveData.popStations || []}
          splitters={effectiveData.splitters || []}
          olts={effectiveData.olts || []}
          subscribers={subscribers}
          onRefresh={async () => {
            await handleRefresh();
          }}
          onNotify={showNotice}
        />
      );
    }

    // 0b-3. Carrier-Grade NOC Suite (DDoS RTBH Shield, IPAM/CGNAT, IPTV/VoIP, POP Solar/DG Fuel, Config Drift Auditor)
    if (
      activeNav === 'carrier-noc-suite' &&
      (activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer')
    ) {
      return (
        <AdvancedCarrierSuite
          token={authToken}
          activeRole={activeRole}
          popStations={effectiveData.popStations || []}
          onNotify={showNotice}
        />
      );
    }

    // 0b-4. Telco BTRC Compliance, OTDR Fault Locator, BGP RPKI, OLT Firmware, Franchise Settlement, RMA & Vendor B2B Desk
    if (
      activeNav === 'telco-advanced-suite' &&
      (activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer')
    ) {
      return (
        <TelcoAdvancedOpsSuite
          token={authToken}
          role={activeRole}
          onNotify={(msg) => showNotice(msg)}
        />
      );
    }

    // 0c. Live POP Status & Maintenance Scheduler (In-Portal View)
    if (activeNav === 'network-status') {
      return (
        <PublicNetworkStatusPage
          standalone={false}
          token={authToken}
          activeRole={activeRole}
          popStations={effectiveData.popStations || []}
          onNotify={showNotice}
        />
      );
    }

    // 0d. Technical Recruitment & Interview Evaluation Console (Head Ops & System Engr ONLY)
    if (activeNav === 'recruitment-hub' && (activeRole === 'system' || activeRole === 'admin')) {
      return <RecruitmentAdminDashboard token={authToken} onNotify={showNotice} />;
    }

    // 0e. ISP Academy & Interactive Network Lab Hub (Head Ops, System Engr, NOC & Field Engineer)
    if (
      activeNav === 'isp-academy' &&
      (activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer')
    ) {
      return (
        <IspAcademyLabHub
          token={authToken}
          activeRole={activeRole}
          actorName={effectiveData.actorName}
          onNotify={showNotice}
          onNavigateModule={(navKey) => setActiveNav(navKey)}
        />
      );
    }

    // 0f. Company Services Presentation & Competitive Pitch Deck (Head of Operations ONLY; also in Master Owner Portal)
    if (activeNav === 'company-presentation' && activeRole === 'system') {
      return (
        <CompanyServicePresentation
          companyName={
            activeTenantBrand?.companyName ||
            effectiveData.ispProfile?.companyName ||
            'ALOBD Ltd'
          }
          brandDomain={activeTenantBrand?.customDomain}
          viewerRoleLabel="Head of Operations"
          activePopCount={effectiveData.popStations?.length}
          onNotify={showNotice}
        />
      );
    }

    // 1. Hardware Settings & MikroTik Router Pool Tab (locked behind System/Admin auth or secret path)
    if (activeNav === 'hardware-settings') {
      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setHardwareSubTab('integration')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                hardwareSubTab === 'integration'
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-800 bg-[#0d1526] text-slate-300 hover:border-slate-700'
              }`}
            >
              Server &amp; Hardware Integration
            </button>
            <button
              type="button"
              onClick={() => setHardwareSubTab('router-pool')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                hardwareSubTab === 'router-pool'
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-800 bg-[#0d1526] text-slate-300 hover:border-slate-700'
              }`}
            >
              MikroTik Router Pool ({routers.length})
            </button>
          </div>

          {hardwareSubTab === 'router-pool' ? (
            <MikrotikRouterPoolManager
              token={authToken}
              role={activeRole}
              routers={effectiveData.routers || []}
              popStations={popStations}
              subscribers={effectiveData.subscribers || []}
              onRefresh={handleRefresh}
              onNotify={showNotice}
              onOpenAuth={() => handleOpenAuth(activeRole)}
            />
          ) : (
            <SystemSettingsPanel
              token={authToken}
              role={session?.role}
              onNotify={showNotice}
              onRefresh={handleRefresh}
              onOpenAuth={() => handleOpenAuth(activeRole)}
              onSecretPathChange={(newPath, enforce) => {
                setSecretAdminPath(newPath);
                setEnforceSecretPath(enforce);
                if (enforce && !isSecretSettingsPath(window.location.pathname, newPath)) {
                  pushCustomPath(newPath);
                }
              }}
            />
          )}
        </div>
      );
    }

    // 1b. Dedicated Multi-MikroTik Router Pool & Live Health Grid (/system, /head, /noc)
    if (activeNav === 'mikrotik-router-pool') {
      return (
        <div className="space-y-6">
          <MikrotikRouterPoolManager
            token={authToken}
            role={activeRole}
            routers={effectiveData.routers || []}
            popStations={popStations}
            subscribers={effectiveData.subscribers || []}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onOpenAuth={() => handleOpenAuth(activeRole)}
          />
          <MultiRouterHealthGrid
            token={authToken}
            routers={effectiveData.routers || []}
            popStations={popStations}
            subscribers={effectiveData.subscribers || []}
            onRefreshWorkspace={handleRefresh}
            onNotify={showNotice}
          />
        </div>
      );
    }

    // 1a. NOC-Managed FTP Movie & Live TV Server Console (NOC Team, Head of Operations & System Engineer)
    if (activeNav === 'media-server-admin') {
      const mediaServer = effectiveData.mediaServer || {
        enabled: true,
        serverName: 'AloFlix BDIX Cinema & FTP',
        engine: 'Jellyfin' as const,
        syncSourceType: 'Jellyfin API' as const,
        managedByTeam: 'NOC Operations Team',
        serverUrl: 'https://media.alobd.net',
        ftpUrl: 'https://ftp.alobd.net/movies',
        serverIpOrCidr: '103.133.200.10/32',
        mikrotikBypassListName: 'BDIX_MEDIA_TV',
        status: 'Online' as const,
        bdixBoostMbps: 200,
        bdixTagline: 'Up to 200 Mbps Buffer-Free Local Streaming',
        activeStreams: 142,
        latencyMs: 2,
        storageTb: 96,
        totalTitles: 4820,
        lastCheckedAt: new Date().toISOString(),
      };
      const liveTvServer = effectiveData.liveTvServer || {
        enabled: true,
        serverName: 'AloTV BDIX Live IPTV',
        engine: 'HLS / M3U8 Playlist' as const,
        playlistUrl: 'https://tv.alobd.net/playlist.m3u8',
        epgXmlUrl: 'https://tv.alobd.net/epg.xml',
        serverIpOrCidr: '103.133.200.20/32',
        managedByTeam: 'NOC Operations Team',
        proxyEnabled: true,
        status: 'Online' as const,
        bdixBoostMbps: 50,
        activeViewers: 386,
        latencyMs: 3,
        totalChannels: (effectiveData.liveTvChannels || []).length,
        lastCheckedAt: new Date().toISOString(),
      };
      return (
        <ClientMediaHub
          token={authToken}
          mediaServer={mediaServer}
          mediaCatalog={effectiveData.mediaCatalog || []}
          mediaAccess={{
            allowed: true,
            billingState: 'Active',
            notice: '',
            detail: 'NOC Operations Team FTP Movie & Live TV Server Console.',
          }}
          liveTvServer={liveTvServer}
          liveTvChannels={effectiveData.liveTvChannels || []}
          variant="full"
          canManage={activeRole === 'noc' || activeRole === 'system' || activeRole === 'admin'}
          onRefresh={async () => {
            await Promise.resolve(handleRefresh());
          }}
          onToast={showNotice}
        />
      );
    }

    // 1a-2. 2-Stage Customer Onboarding Workflow (Marketing Pre-Fill -> POP Engineer Activation)
    if (activeNav === 'onboarding-order' || activeNav === 'pending-installs') {
      return (
        <OnboardingWorkflowPanel
          mode={
            activeNav === 'pending-installs'
              ? 'engineer'
              : activeRole === 'marketing'
                ? 'marketing'
                : 'all'
          }
          token={authToken}
          activeRole={activeRole}
          orders={effectiveData.connectionOrders || []}
          popStations={effectiveData.popStations || []}
          packages={effectiveData.packages || []}
          splitters={effectiveData.splitters || []}
          onRefresh={async () => {
            await Promise.resolve(handleRefresh());
          }}
          onNotify={showNotice}
        />
      );
    }

    // 1a-3. Auto-Escalation Matrix for Critical & Corporate Tickets (/head, /noc, /system)
    if (activeNav === 'sla-escalation') {
      return (
        <TicketEscalationMatrix
          token={authToken}
          activeRole={activeRole}
          tickets={effectiveData.tickets || []}
          subscribers={effectiveData.subscribers || []}
          onRefresh={async () => {
            await Promise.resolve(handleRefresh());
          }}
          onNotify={showNotice}
        />
      );
    }

    // 1a-4. Corporate Quotation & Technical Feasibility PDF Generator (/marketing, /head)
    if (activeNav === 'corporate-quotation') {
      return (
        <CorporateQuotationGenerator
          token={authToken}
          ispProfile={
            effectiveData.ispProfile || {
              companyName: resolvedTenantBrand?.companyName || 'ALOBD Ltd',
              portalUrl: 'https://portal.alobd.com',
              selfcareUrl: 'https://selfcare.alobd.com',
              hotline: '16715 / 09699 666 999',
              supportEmail: 'noc@alobd.com',
              radiusServerIp: '10.10.0.10',
              autoSuspendOnDue: true,
              portalReachable: true,
              selfcareReachable: true,
              portalLatencyMs: 2,
              lastPortalCheckAt: new Date().toISOString(),
            }
          }
          popStations={effectiveData.popStations || []}
          quotations={effectiveData.corporateQuotations || []}
          actorName={session?.actorName || effectiveData.actorName}
          onRefresh={async () => {
            await Promise.resolve(handleRefresh());
          }}
          onNotify={showNotice}
        />
      );
    }

    // 1a-5. Dark Fiber Core Lease Manager (/head, /noc, /system)
    if (activeNav === 'dark-fiber-lease') {
      return (
        <DarkFiberLeaseManager
          token={authToken}
          leases={effectiveData.darkFiberLeases || []}
          onRefresh={async () => {
            await Promise.resolve(handleRefresh());
          }}
          onNotify={showNotice}
        />
      );
    }

    // 1b. 3-Tier Hierarchical Staff RBAC Manager & Live User Activity Audit Trail
    if (activeNav === 'staff-roles' || activeNav === 'audit-logs') {
      return (
        <HierarchicalRbacManager
          mode={activeNav === 'audit-logs' ? 'audit-logs' : 'staff-manager'}
          activeRole={activeRole}
          marketingLevel={activeMarketingLevel}
          token={authToken}
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onPreviewMutate={(updater) => {
            setNocPreview((prev) => (prev ? updater(prev) : prev));
          }}
        />
      );
    }

    // 1c. Call Center & Helpdesk Portal (/callcenter)
    if (activeNav === 'callcenter-desk') {
      return (
        <CallCenterPortal
          data={effectiveData}
          token={authToken}
          permissions={activePermissions || ['view_olt_dbm', 'view_billing', 'manage_tickets']}
          actorName={session?.actorName || effectiveData.actorName}
          employeeCode={session?.employeeCode || effectiveData.employeeCode || 'CC-01'}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onOpenAddCustomer={
            hasPerm('create_customer')
              ? () => {
                  setEditingSubscriber(null);
                  setPrefillRequest(null);
                  setEngineerEditOnly(false);
                  setSubscriberModalOpen(true);
                }
              : undefined
          }
          onPreviewMutate={(updater) => {
            setNocPreview((prev) => (prev ? updater(prev) : prev));
          }}
        />
      );
    }

    // 2. Client Portal (/client) dedicated routes
    if (activeRole === 'client') {
      if (
        activeNav === 'ticket-create' ||
        activeNav === 'change-pass' ||
        activeNav === 'rustdesk-bdix'
      ) {
        return (
          <EnterpriseModules
            nav={activeNav}
            token={authToken}
            role="client"
            actorName={effectiveData.actorName}
            data={effectiveData}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onOpenNewSubscriber={() => {}}
            onEditSubscriber={() => {}}
            onOpenPayBill={(uid) => {
              setPaymentUserId(uid || effectiveData.subscriber?.userId || 'FC-1001');
              setPaymentModalOpen(true);
            }}
            onOpenAdjustBill={() => {}}
            onOpenTransfer={() => {}}
            onOpenInvoice={(sub, tx) => setInvoiceTarget({ sub, tx })}
            onOpenAuth={() => handleOpenAuth('client')}
          />
        );
      }

      return (
        <div className="space-y-4">
          {(!session || isSuperAdmin) && (
            <div className="noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3 text-xs">
              <div className="text-slate-300">
                Viewing Client Selfcare as{' '}
                <strong className="font-mono text-cyan-300">{previewUserId}</strong>{' '}
                <span className="text-slate-400">(switch between Active, Due, or Suspended clients to inspect Movie & FTP access gating)</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={previewUserId}
                  onChange={(e) => setPreviewUserId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1 font-mono text-xs text-slate-100"
                >
                  {(rawActiveData?.subscribers || []).map((s) => (
                    <option key={s.id} value={s.userId}>
                      {s.userId} — {s.fullName} ({s.status})
                    </option>
                  ))}
                </select>
                {!session && (
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('client')}
                    className="rounded-lg bg-cyan-600 px-3 py-1 font-semibold text-white hover:bg-cyan-500"
                  >
                    Client Login
                  </button>
                )}
              </div>
            </div>
          )}
          <ClientPortal
            token={authToken}
            data={effectiveData}
            activeNav={activeNav}
            onSelectNav={setActiveNav}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onOpenPayBill={(uid) => {
              setPaymentUserId(uid);
              setPaymentModalOpen(true);
            }}
            onOpenInvoice={(sub, tx) => setInvoiceTarget({ sub, tx })}
          />
        </div>
      );
    }

    // 3. Reseller Portal (/reseller) strictly zone-isolated
    if (activeRole === 'reseller') {
      return (
        <ResellerPortal
          token={authToken}
          activeNav={activeNav}
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onOpenNewSubscriber={() => {
            setEditingSubscriber(null);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onEditSubscriber={(sub) => {
            setEditingSubscriber(sub);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onOpenInvoice={(sub, tx) => setInvoiceTarget({ sub: sub ?? null, tx: tx ?? null })}
          onOpenAuth={() => handleOpenAuth('reseller')}
        />
      );
    }

    // 3.0 POP Marketing & Field Sales CRM (/marketing, /head, /noc)
    if (
      activeNav === 'marketing-routes' ||
      activeNav === 'marketing-leads' ||
      activeNav === 'marketing-sms' ||
      activeNav === 'marketing-analytics'
    ) {
      const tabMap: Record<
        'marketing-routes' | 'marketing-leads' | 'marketing-sms' | 'marketing-analytics',
        MarketingSubTab
      > = {
        'marketing-routes': 'routes',
        'marketing-leads': 'leads',
        'marketing-sms': 'sms',
        'marketing-analytics': 'analytics',
      };
      return (
        <MarketingCrmModule
          initialTab={tabMap[activeNav]}
          role={activeRole}
          marketingLevel={session?.marketingLevel || effectiveData.marketingLevel}
          actorName={effectiveData.actorName}
          actorId={effectiveData.actorId}
          token={authToken}
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onOpenAuth={() => handleOpenAuth(activeRole)}
          onActivateLeadAsSubscriber={
            activeRole === 'system' || activeRole === 'admin'
              ? (lead) => {
                  const matchedPkg =
                    packages.find((p) => p.speedMbps === lead.desiredSpeedMbps) || packages[0];
                  setEditingSubscriber(null);
                  setPrefillRequest({
                    id: lead.id,
                    fullName: lead.prospectName,
                    phone: lead.phone,
                    address: lead.buildingAddress || lead.targetPopName,
                    connectionType: (lead.desiredSpeedMbps || 0) >= 100 ? 'Corporate' : 'PPPoE',
                    packageName: matchedPkg?.name || 'Fiber 30 Mbps',
                    speedMbps: lead.desiredSpeedMbps || matchedPkg?.speedMbps || 30,
                    monthlyFee: matchedPkg?.monthlyFee || 1000,
                    status: 'Pending',
                    createdAt: lead.createdAt,
                  });
                  setEngineerEditOnly(false);
                  setSubscriberModalOpen(true);
                }
              : undefined
          }
          onPreviewMutate={(updater) => {
            setNocPreview((prev) => (prev ? updater(prev) : prev));
          }}
        />
      );
    }

    // 3a. Enterprise NISP Modules: BTRC IPDR, Warehouse Stock Ledger, POP Power + Predictive Optical, ISP Finance ERP
    if (activeNav === 'btrc-ipdr') {
      return (
        <BtrcComplianceModule
          token={authToken}
          ipdrLogs={effectiveData.ipdrLogs || []}
          subscribers={effectiveData.subscribers || []}
          popStations={effectiveData.popStations || []}
          ispProfile={effectiveData.ispProfile}
          companyName={activeTenantBrand?.companyName}
          onRefresh={async () => {
            handleRefresh();
          }}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'nat-log-server') {
      return (
        <NatLogServerModule
          token={authToken}
          companyName={activeTenantBrand?.companyName}
          ispProfile={effectiveData.ispProfile}
          actorName={session?.actorName || effectiveData.actorName}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'firewall-ddos-manager') {
      return (
        <FirewallManagerModule
          token={authToken}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'powerdns-rpz') {
      return (
        <PowerDnsRpzModule
          token={authToken}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'libreqos-qoe') {
      return (
        <LibreQosMonitorModule
          token={authToken}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'radius-coa-manager') {
      return (
        <RadiusCoaManagerModule
          token={authToken}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'capacity-forecaster') {
      return (
        <CapacityForecasterModule
          token={authToken}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'inventory') {
      return (
        <WarehouseInventoryModule
          token={authToken}
          inventoryItems={effectiveData.inventoryItems || []}
          stockLedger={effectiveData.stockLedger || []}
          staff={effectiveData.staff || []}
          splitters={effectiveData.splitters || []}
          subscribers={effectiveData.subscribers || []}
          tickets={effectiveData.tickets || []}
          onRefresh={async () => {
            handleRefresh();
          }}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'collector-desk') {
      return (
        <CashCollectionRoutePanel
          token={authToken || null}
          subscribers={effectiveData.subscribers || []}
          canVerifySettlement={
            activeRole === 'system' ||
            activeRole === 'admin' ||
            session?.staffTier === 'accounts-officer'
          }
          onRefresh={handleRefresh}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'cpe-warranty') {
      return (
        <CpeAssetWarrantyPanel
          token={authToken || null}
          subscribers={effectiveData.subscribers || []}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'pop-power-predictive') {
      return (
        <PopPowerPredictiveModule
          token={authToken}
          popPowerTelemetry={effectiveData.popPowerTelemetry || []}
          subscribers={effectiveData.subscribers || []}
          onRefresh={async () => {
            handleRefresh();
          }}
          onToast={showNotice}
        />
      );
    }

    if (activeNav === 'my-requisitions' && authToken) {
      return (
        <RoleRequisitionDesk
          token={authToken}
          activeRole={activeRole}
          staffTier={session?.staffTier}
          actorName={session?.actorName || 'Staff Member'}
          employeeCode={session?.employeeCode}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'staff-erp') {
      return (
        <StaffErpPortal
          token={authToken || null}
          embedded={true}
          onOpenMasterOwner={() => {
            pushCustomPath('/master-owner');
            setIsMasterOwnerRoute(true);
          }}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'express-migration' && authToken) {
      return (
        <ExpressMigrationWizard
          token={authToken}
          portalContext="system"
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'core-bng-zones') {
      if (!authToken) {
        return (
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-sm text-slate-300">
            Sign in as Head of Operations, System Engineer, or NOC Operator to access Core BNG & Zone Mapping.
          </div>
        );
      }
      return (
        <CoreBngZoneManager
          token={authToken}
          role={activeRole}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'revenue-omnichannel') {
      if (!authToken) {
        return (
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-sm text-slate-300">
            Sign in to access SSLCommerz Checkout, OTT Vouchers, Hotspot Engine & WhatsApp QR Bridge.
          </div>
        );
      }
      return (
        <RevenueOmnichannelHub
          token={authToken}
          role={activeRole}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'portal-secrets') {
      if (!authToken) {
        return (
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-sm text-slate-300">
            Sign in as Head of Operations, System Engineer, or NOC Operator to manage role-scoped Portal Secrets &amp; Gateway Keys.
          </div>
        );
      }
      return (
        <PortalSecretsVaultPanel
          token={authToken}
          mode="portal"
          role={activeRole}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'office-cctv') {
      return (
        <OfficeCctvArchiveModule
          token={authToken}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'sip-callcenter-ai') {
      return (
        <SipCallCenterAiPanel
          token={authToken}
          subscribers={subscribers}
          onNotify={showNotice}
          onRefresh={handleRefresh}
        />
      );
    }

    if (activeNav === 'iptsp-manager') {
      return (
        <IptspManagerPanel
          token={authToken}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'pop-zone-matrix') {
      return (
        <PopZoneSummaryMatrix
          companyName={activeTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd'}
          subscribers={subscribers}
          popStations={popStations}
          routers={routers}
          olts={olts}
          staff={staff}
          sessionLogs={effectiveData?.radiusSessions || []}
          billingCycle={effectiveData?.billingCycleConfig}
          token={authToken || null}
          activeRole={activeRole}
          onRefreshParent={() => void handleRefresh()}
          onDrillDown={(drilldown) => {
            setDirectoryDrilldown(drilldown);
            setActiveNav('subscriber-directory');
          }}
          onOpenDirectory={() => {
            setDirectoryDrilldown(null);
            setActiveNav('subscriber-directory');
          }}
          onNotify={showNotice}
        />
      );
    }

    if (activeNav === 'subscriber-directory') {
      return (
        <SubscriberDirectoryModule
          token={authToken || null}
          companyName={activeTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd'}
          subscribers={subscribers}
          popStations={popStations}
          packages={packages}
          sessionLogs={effectiveData?.radiusSessions || []}
          initialDrilldown={directoryDrilldown}
          onClearDrilldown={() => setDirectoryDrilldown(null)}
          onBackToPopMatrix={() => setActiveNav('pop-zone-matrix')}
          onNotify={showNotice}
          onRefresh={handleRefresh}
        />
      );
    }

    if (activeNav === 'finance-erp') {
      return (
        <IspFinanceErpModule
          token={authToken}
          mushakInvoices={effectiveData.mushakInvoices || []}
          upstreamCosts={effectiveData.upstreamCosts || []}
          staffPayroll={effectiveData.staffPayroll || []}
          subscribers={effectiveData.subscribers || []}
          wholesaleLinks={effectiveData.wholesaleLinks || []}
          ispProfile={effectiveData.ispProfile}
          companyName={activeTenantBrand?.companyName}
          onRefresh={async () => {
            handleRefresh();
          }}
          onToast={showNotice}
        />
      );
    }

    // 3b. Power Operations Suite (Auto ONU Discovery, Alert Bot, 1-Click Backup & Restore)
    if (
      activeNav === 'onu-discovery' ||
      activeNav === 'alert-bot' ||
      activeNav === 'backup-restore'
    ) {
      return (
        <PowerOperationsSuite
          activeNav={activeNav}
          role={activeRole}
          token={authToken}
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onRequireAuth={() => handleOpenAuth(activeRole)}
        />
      );
    }

    // 4. Enterprise Modules shared across Head Ops (/), NOC (/system), Engineer (/engr), Reseller (/reseller)
    const enterpriseNavs: EnterpriseNavKey[] = [
      'login-msg',
      'online-users',
      'users-interface',
      'search-customer',
      'customer-payments',
      'packages',
      'pop',
      'box',
      'sq-location',
      'session-log',
      'billing-cycle',
      'due-report',
      'reconnect-report',
      'cust-summ',
      'disconnect-analysis',
      'new-customer-list',
      'new-customer-count',
      'inactive-customer-count',
      'pop-inactive',
      'tickets-all',
      'tickets-my',
      'ticket-create',
      'ticket-summary',
      'ticket-topics',
      'sales-query',
      'sms-send',
      'sms-report',
      'todo-list',
      'schedule-actions',
      'payment-search',
      'change-pass',
      'authenticator-app',
      'rustdesk-bdix',
    ];
    if (enterpriseNavs.includes(activeNav)) {
      return (
        <EnterpriseModules
          nav={activeNav}
          token={authToken}
          role={activeRole}
          actorName={effectiveData.actorName}
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onOpenNewSubscriber={() => {
            setEditingSubscriber(null);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onEditSubscriber={(sub) => {
            setEditingSubscriber(sub);
            setPrefillRequest(null);
            setEngineerEditOnly(activeRole === 'engineer');
            setSubscriberModalOpen(true);
          }}
          onOpenPayBill={(uid) => {
            setPaymentUserId(uid || '');
            setPaymentModalOpen(true);
          }}
          onOpenAdjustBill={(uid) => {
            setAdjustUserId(uid || '');
            setAdjustModalOpen(true);
          }}
          onOpenTransfer={() => setTransferModalOpen(true)}
          onOpenInvoice={(sub, tx) => setInvoiceTarget({ sub, tx })}
          onProvisionRequest={(req) => {
            setEditingSubscriber(null);
            setPrefillRequest(req);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onOpenAuth={() => handleOpenAuth(activeRole)}
          onLocateOnMap={(splitterId) => {
            setFocusedSplitterId(splitterId);
            setFocusedAssetId(null);
            setFocusedSubId(null);
            setActiveNav('topology');
          }}
          onLocateAssetOnMap={(assetId) => {
            setFocusedAssetId(assetId);
            setFocusedSplitterId(null);
            setFocusedSubId(null);
            setActiveNav('topology');
          }}
          onCreateFieldAsset={async (payload) => {
            if (authToken) {
              const created = await ispApi.createFieldAsset(authToken, payload);
              showNotice(`Registered ${created.kind} ${created.code} at ${created.latitude}, ${created.longitude}.`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              const created = {
                ...payload,
                id: `fa-${Date.now()}`,
                updatedAt: new Date().toISOString(),
              };
              setNocPreview({ ...base, fieldAssets: [created, ...(base.fieldAssets || [])] });
              showNotice(`Preview pinned ${created.kind} ${created.code} (${created.latitude}, ${created.longitude}). Sign in to persist.`);
            }
          }}
          onUpdateFieldAsset={async (id, payload) => {
            if (authToken) {
              const updated = await ispApi.updateFieldAsset(authToken, id, payload);
              showNotice(`Updated ${updated.kind} ${updated.code} GPS coordinates.`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                fieldAssets: (base.fieldAssets || []).map((a) =>
                  a.id === id ? { ...a, ...payload, updatedAt: new Date().toISOString() } : a
                ),
              });
              showNotice(`Preview updated GPS for ${payload.code || id}.`);
            }
          }}
          onDeleteFieldAsset={async (id) => {
            if (authToken) {
              await ispApi.deleteFieldAsset(authToken, id);
              showNotice('Removed TJ Box / Pole asset.');
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                fieldAssets: (base.fieldAssets || []).filter((a) => a.id !== id),
              });
              showNotice('Preview removed TJ Box / Pole asset.');
            }
          }}
          onOpenTr069={(uid) => setTr069UserId(uid)}
          onOpenTjSplice={(asset) => setTjSpliceAsset(asset)}
        />
      );
    }

    // 5. Engineer Portal (/engr) optical dashboard default
    if (activeRole === 'engineer' && activeNav === 'optical') {
      return (
        <EngineerPortal
          token={authToken}
          activeTab="optical"
          data={effectiveData}
          onRefresh={handleRefresh}
          onNotify={showNotice}
          onEditFiber={(sub) => {
            setEditingSubscriber(sub);
            setPrefillRequest(null);
            setEngineerEditOnly(true);
            setSubscriberModalOpen(true);
          }}
          onOpenNewSubscriber={() => {
            setEditingSubscriber(null);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onOpenAuth={() => handleOpenAuth('engineer')}
          onLocateOnMap={(splitterId, subId) => {
            setFocusedSplitterId(splitterId);
            setFocusedAssetId(null);
            setFocusedSubId(subId || null);
            setActiveNav('topology');
          }}
          onLocateAssetOnMap={(assetId) => {
            setFocusedAssetId(assetId);
            setFocusedSplitterId(null);
            setFocusedSubId(null);
            setActiveNav('topology');
          }}
          onOpenTr069={(sub) => setTr069UserId(sub.userId)}
          onOpenTjSplice={(asset) => setTjSpliceAsset(asset)}
        />
      );
    }

    // 5b. Carrier-Grade NISP Core: National Backbone & NTTN Console
    if (activeNav === 'national-backbone') {
      return (
        <NationalBackboneConsole
          backboneRoutes={backboneRoutes}
          popStations={popStations}
          olts={olts}
          splitters={splitters}
          subscribers={subscribers}
          corporateTunnels={corporateTunnels}
          wholesaleLinks={wholesaleLinks}
          fieldAssets={fieldAssets}
          canEdit={activeRole === 'system' || activeRole === 'admin' || activeRole === 'engineer'}
          onCreateRoute={async (payload) => {
            if (authToken) {
              const created = await ispApi.createBackboneRoute(authToken, payload);
              showNotice(`Plotted backbone corridor ${created.name} (${created.carrier}, ${created.distanceKm} km).`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              const created = {
                ...payload,
                id: `bb-${Date.now()}`,
                updatedAt: new Date().toISOString(),
              };
              setNocPreview({ ...base, backboneRoutes: [created, ...(base.backboneRoutes || [])] });
              showNotice(`Preview plotted ${created.name} (${created.distanceKm} km). Sign in to persist on server.`);
            }
          }}
          onUpdateRouteStatus={async (route, status) => {
            if (authToken) {
              await ispApi.updateBackboneRoute(authToken, route.id, { status });
              showNotice(`Updated ${route.name} link status to ${status}.`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                backboneRoutes: (base.backboneRoutes || []).map((r) =>
                  r.id === route.id ? { ...r, status } : r
                ),
              });
              showNotice(`Preview status updated: ${route.name} -> ${status}.`);
            }
          }}
          onDeleteRoute={async (routeId) => {
            if (authToken) {
              await ispApi.deleteBackboneRoute(authToken, routeId);
              showNotice('Removed backbone corridor.');
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                backboneRoutes: (base.backboneRoutes || []).filter((r) => r.id !== routeId),
              });
              showNotice('Preview removed backbone corridor.');
            }
          }}
        />
      );
    }

    // 5b-2. Extra Add-On Package: Submarine Cable Monitoring Map & Multinational Carrier Suite
    if (activeNav === 'submarine-cable') {
      return (
        <SubmarineCableMonitorHub
          token={authToken}
          role={activeRole}
          brandName={
            resolvedTenantBrand?.companyName ||
            effectiveData?.ispProfile?.companyName ||
            'ALOBD Ltd'
          }
          onNotify={showNotice}
          onRefreshWorkspace={handleRefresh}
          onOpenAuth={() => handleOpenAuth(activeRole)}
        />
      );
    }

    // 5b-3. Admin IIG Packages, PoP Latency & B2B Quote Requests Manager (governed by Master Owner Panel)
    if (activeNav === 'iig-cms') {
      const iigUnlocked =
        headIigGrant?.iigPackageStatus === 'Active' || headIigGrant?.iigPackageStatus === 'Demo';
      return (
        <div className="space-y-6">
          <HeadIigPackageHub
            token={authToken || null}
            portalId={resolvedTenantBrand?.id}
            portalLabel={resolvedTenantBrand?.companyName}
            actorName={session?.actorName || masterOwnerSession?.actorName}
            onOpenIigPublicSection={() => {
              pushCustomPath('/iig');
              setIsPublicShowcaseRoute(true);
            }}
            onOpenStandaloneIigPortal={() => {
              pushCustomPath('/iig-portal');
              setIsIigPortalRoute(true);
            }}
            onOpenAuth={() => handleOpenAuth(activeRole)}
            onNotify={showNotice}
            onGrantStatusChange={setHeadIigGrant}
          />
          {iigUnlocked ? (
            <IigCmsManagerPanel
              token={authToken}
              role={activeRole}
              portalId={resolvedTenantBrand?.id}
              portalLabel={resolvedTenantBrand?.companyName}
              engineerName={session?.actorName || masterOwnerSession?.actorName}
              onNotify={showNotice}
              onOpenAuth={() => handleOpenAuth(activeRole)}
            />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 text-center space-y-2">
              <p className="text-sm font-bold text-slate-100">
                {headIigGrant
                  ? headIigGrant.iigPackageStatus === 'Suspended'
                    ? 'IIG Section Suspended by Master Owner'
                    : 'IIG Section Locked Until Package or Demo Activation'
                  : 'Checking IIG Package Entitlement…'}
              </p>
              <p className="text-xs text-slate-400">
                Use &ldquo;Take Demo&rdquo; or &ldquo;Request Full IIG Package&rdquo; above to add the IIG Section &amp; Carrier NTTN infrastructure to your Head Portal package (managed from the Master Owner Panel).
              </p>
            </div>
          )}
        </div>
      );
    }

    // 5c. Corporate Clients via 3rd-Party Local ISP (Last-Mile Tunnel & Data Connectivity)
    if (activeNav === 'corporate-tunnels') {
      return (
        <CorporateTunnelsPanel
          tunnels={corporateTunnels}
          routers={routers}
          canEdit={activeRole === 'system' || activeRole === 'admin' || activeRole === 'engineer'}
          onCreateTunnel={async (payload) => {
            if (authToken) {
              const created = await ispApi.createCorporateTunnel(authToken, payload);
              showNotice(`Provisioned ${created.tunnelProtocol} tunnel for ${created.clientName}.`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              const created = {
                ...payload,
                id: `tun-${Date.now()}`,
                lastCheckedAt: new Date().toISOString(),
              };
              setNocPreview({ ...base, corporateTunnels: [created, ...(base.corporateTunnels || [])] });
              showNotice(`Preview provisioned ${created.tunnelProtocol} tunnel for ${created.clientName}.`);
            }
          }}
          onProbeTunnel={async (tunnel) => {
            if (authToken) {
              const res = await ispApi.probeCorporateTunnel(authToken, tunnel.id);
              showNotice(res.message);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              const ping = Number((6 + Math.random() * 8).toFixed(1));
              setNocPreview({
                ...base,
                corporateTunnels: (base.corporateTunnels || []).map((t) =>
                  t.id === tunnel.id
                    ? {
                        ...t,
                        underlayStatus: 'Reachable',
                        underlayPingMs: ping,
                        underlayPacketLossPct: 0,
                        overlayStatus: 'Tunnel Up',
                        lastCheckedAt: new Date().toISOString(),
                      }
                    : t
                ),
              });
              showNotice(`Preview dual-layer probe OK on ${tunnel.circuitId}: Underlay ${ping}ms · ${tunnel.tunnelProtocol} Up.`);
            }
          }}
          onLocateOnMap={(tunnelId) => {
            setFocusedTunnelId(tunnelId);
            setFocusedBackboneId(null);
            setFocusedWholesaleId(null);
            setFocusedSplitterId(null);
            setFocusedSubId(null);
            setActiveNav('topology');
          }}
          onOpenSlaCertificate={(clientKey) => {
            setSlaClientKey(clientKey || null);
            setSlaModalOpen(true);
          }}
        />
      );
    }

    // 5d. Wholesale / Secondary ISP Uplinks (ONU & Point-to-Point Links)
    if (activeNav === 'wholesale-isp') {
      return (
        <WholesalePartnerPanel
          wholesaleLinks={wholesaleLinks}
          popStations={popStations}
          canEdit={activeRole === 'system' || activeRole === 'admin' || activeRole === 'engineer'}
          onCreateLink={async (payload) => {
            if (authToken) {
              const created = await ispApi.createWholesaleLink(authToken, payload);
              showNotice(`Provisioned wholesale uplink for ${created.partnerName} (${created.ipBlock}).`);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              const created = {
                ...payload,
                id: `whl-${Date.now()}`,
                rxHistory: Array.from({ length: 12 }, () => Math.round(payload.liveRxMbps)),
                txHistory: Array.from({ length: 12 }, () => Math.round(payload.liveTxMbps)),
                lastUpdatedAt: new Date().toISOString(),
              };
              setNocPreview({ ...base, wholesaleLinks: [created, ...(base.wholesaleLinks || [])] });
              showNotice(`Preview provisioned wholesale link for ${created.partnerName}.`);
            }
          }}
          onThrottleLink={async (link, throttled, throttleProfileMbps) => {
            if (authToken) {
              const res = await ispApi.throttleWholesaleLink(authToken, link.id, {
                throttled,
                throttleProfileMbps,
              });
              showNotice(res.message);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                wholesaleLinks: (base.wholesaleLinks || []).map((w) => {
                  if (w.id !== link.id) return w;
                  const nextRx =
                    throttled && throttleProfileMbps
                      ? Number(Math.min(w.liveRxMbps, throttleProfileMbps * 0.95).toFixed(1))
                      : Number((w.committedMbps * 0.68).toFixed(1));
                  return {
                    ...w,
                    throttled,
                    throttleProfileMbps: throttled ? throttleProfileMbps : undefined,
                    liveRxMbps: nextRx,
                    rxHistory: [...w.rxHistory.slice(1), Math.round(nextRx)],
                  };
                }),
              });
              showNotice(
                throttled
                  ? `Preview Queue Throttle applied on ${link.partnerName}: ${throttleProfileMbps} Mbps cap.`
                  : `Preview Queue Cap released on ${link.partnerName}.`
              );
            }
          }}
          onToggleFailover={async (link, primaryDown) => {
            if (authToken) {
              const res = await ispApi.simulateWholesaleFailover(authToken, link.id, primaryDown);
              showNotice(res.message);
              handleRefresh();
              return;
            }
            const base = workspace || nocPreview;
            if (base) {
              setNocPreview({
                ...base,
                wholesaleLinks: (base.wholesaleLinks || []).map((w) => {
                  if (w.id !== link.id) return w;
                  const nextRx = primaryDown
                    ? Number((w.committedMbps * 0.92).toFixed(1))
                    : Number((w.committedMbps * 0.12).toFixed(1));
                  return {
                    ...w,
                    primaryLinkStatus: primaryDown ? 'Down' : 'Up',
                    failoverActive: primaryDown,
                    liveRxMbps: nextRx,
                    rxHistory: [...w.rxHistory.slice(1), Math.round(nextRx)],
                  };
                }),
              });
              showNotice(
                primaryDown
                  ? `FAILOVER ALERT: ${link.partnerName} primary link down — traffic shifted to our ONU/SFP.`
                  : `Failover cleared: ${link.partnerName} primary link restored.`
              );
            }
          }}
          onLocateOnMap={(linkId) => {
            setFocusedWholesaleId(linkId);
            setFocusedTunnelId(null);
            setFocusedBackboneId(null);
            setFocusedSplitterId(null);
            setFocusedSubId(null);
            setActiveNav('topology');
          }}
        />
      );
    }

    // 6. 3D Network Topology + Multi-Layer National & FTTH GIS Fiber Map
    if (activeNav === 'topology') {
      return (
        <div className="space-y-6">
          <ThreeTopologyVisualizer
            routers={routers}
            olts={olts}
            splitters={splitters}
            subscribers={subscribers}
            authToken={authToken}
            focusedSubscriberId={focusedSubId}
            onInspectOnu={(sub: Subscriber) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
            }}
            onLocateInGis={(splitterId: string, subId?: string) => {
              setFocusedSplitterId(splitterId);
              if (subId) setFocusedSubId(subId);
            }}
          />
          <GisFiberMap
            olts={olts}
            splitters={splitters}
            subscribers={subscribers}
            popStations={popStations}
            backboneRoutes={backboneRoutes}
            corporateTunnels={corporateTunnels}
            wholesaleLinks={wholesaleLinks}
            fieldAssets={fieldAssets}
            staffPayroll={staffPayroll}
            tickets={tickets}
            highlightedSplitterId={focusedSplitterId}
            highlightedSubId={focusedSubId}
            highlightedBackboneId={focusedBackboneId}
            highlightedTunnelId={focusedTunnelId}
            highlightedWholesaleId={focusedWholesaleId}
            highlightedAssetId={focusedAssetId}
            onSelectOnu={(sub: Subscriber) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
              setFocusedAssetId(null);
            }}
            onOpenTjSplice={(asset) => setTjSpliceAsset(asset)}
            onOpenTr069={(uid) => setTr069UserId(uid)}
            importedGeoFeatures={importedGeoFeatures}
            feasibilityPin={gisFeasibilityPin}
            onFeasibilityPinChange={setGisFeasibilityPin}
            onOpenFttxSuite={(tab) => {
              if (tab) setFttxSuiteTab(tab);
              setActiveNav('fttx-suite');
            }}
          />
        </div>
      );
    }

    // 6B. FTTx Planning, Core Matrix, Rx Drift, BOM Feasibility, QR Tags & KML Sync Suite
    if (activeNav === 'fttx-suite') {
      return (
        <FttxEngineeringSuite
          olts={olts}
          splitters={splitters}
          subscribers={subscribers}
          fieldAssets={fieldAssets}
          backboneRoutes={backboneRoutes}
          popStations={popStations}
          initialTab={fttxSuiteTab}
          importedGeoFeatures={importedGeoFeatures}
          onImportGeoFeatures={(feats) => setImportedGeoFeatures((prev) => [...prev, ...feats])}
          onClearImportedGeoFeatures={() => setImportedGeoFeatures([])}
          feasibilityPin={gisFeasibilityPin}
          onFeasibilityPinChange={setGisFeasibilityPin}
          onLocateOnMap={(sub: Subscriber) => {
            setFocusedSubId(sub.id);
            setFocusedSplitterId(sub.splitterId);
            setActiveNav('topology');
          }}
          onJumpToGisMap={() => setActiveNav('topology')}
          onNotify={showNotice}
        />
      );
    }

    // 6C. Dark Fiber & Core Leasing (/dark-fiber)
    if (activeNav === 'dark-fiber') {
      return <DarkFiberCoreLeasingModule onNotify={showNotice} />;
    }

    // 6D. PoP Colocation & 42U Rack Rental (/colocation)
    if (activeNav === 'colocation') {
      return <PopColocationRackModule popStations={popStations} onNotify={showNotice} />;
    }

    // 6E. Wholesale & Sub-ISP Bandwidth Management (/wholesale-isp)
    if (activeNav === 'wholesale-bandwidth') {
      return (
        <WholesaleBandwidthModule
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6F. Upstream IIG & Cache Capacity Pool (/capacity-pool)
    if (activeNav === 'capacity-pool') {
      return <UpstreamCapacityPoolModule onNotify={showNotice} />;
    }

    // 6G. Corporate DIA & Feasibility Tracker (/corporate-dia)
    if (activeNav === 'corporate-dia') {
      return (
        <CorporateDiaTrackerModule
          popStations={popStations}
          splitters={splitters}
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6G-2. MAC & Corporate Enterprise Division Hub (4 Specialized Roles: Feasibility -> PO -> Commissioning -> UAT)
    if (activeNav === 'mac-corporate-hub') {
      return (
        <MacCorporateDivisionHub
          token={authToken || null}
          activeRole={activeRole}
          staffTier={session?.staffTier}
          actorName={session?.actorName}
          onNotify={showNotice}
          onOpenStaffRbac={() => setActiveNav('staff-roles')}
        />
      );
    }

    // 6H. IP Allocation & BTRC Compliance Vault (/ip-compliance)
    if (activeNav === 'ip-compliance') {
      return (
        <IpComplianceVaultModule
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6I. Smart Bandwidth & Cache Shaper (/noc/bandwidth-shaper)
    if (activeNav === 'bandwidth-shaper') {
      return (
        <SmartBandwidthShaperModule
          packages={packages}
          routers={routers}
          onNotify={showNotice}
        />
      );
    }

    // 6J. Contract Renewal, SLA Credit & Expiry Vault (/sla-contracts)
    if (activeNav === 'sla-contracts') {
      return (
        <SlaContractVaultModule
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6K. BGP Looking Glass, Upstream Failover & Peering Orchestrator (/noc/bgp-peering)
    if (activeNav === 'bgp-peering') {
      return (
        <BgpPeeringFailoverModule
          routers={routers}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6L. Fiber Cut Emergency Dispatch & Field Job Sheet (/field-dispatch)
    if (activeNav === 'field-dispatch') {
      return (
        <FiberCutDispatchModule
          popStations={popStations}
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6M. Executive CFO P&L, ARPU & Bandwidth Margin Analytics (/executive-analytics)
    if (activeNav === 'executive-analytics') {
      return (
        <ExecutivePnlAnalyticsModule
          subscribers={subscribers}
          upstreamCosts={effectiveData?.upstreamCosts || []}
          staffPayroll={effectiveData?.staffPayroll || []}
          ispProfile={ispProfile}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
        />
      );
    }

    // 6N. 1-Click Automated MikroTik Router Backup Scheduler & AES-256 Vault (/noc/mikrotik-backups)
    if (activeNav === 'mikrotik-backups') {
      return (
        <MikrotikBackupSchedulerModule
          token={authToken || ''}
          role={activeRole}
          companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName}
          onNotify={showNotice}
          onRequireAuth={() => handleOpenAuth(activeRole)}
        />
      );
    }

    // 6O. National ISP Commercial Suite (White-Label, B2B MRTG/SLA, Webhooks, NTTN/Docker Edge, Field PWA & Cloud Sync)
    if (activeNav === 'national-commercial-suite' || activeNav === 'corporate-b2b-portal') {
      return (
        <NationalIspCommercialSuite
          token={authToken || ''}
          role={activeRole}
          initialTab={activeNav === 'corporate-b2b-portal' ? 'corporate' : 'whitelabel'}
          onApplyWhiteLabelBrand={handleApplyWhiteLabelBrand}
          onNotify={(msg) => showNotice(msg)}
        />
      );
    }

    // 7. OLT & ONU Optical Monitor
    if (activeNav === 'optical') {
      return (
        <div className="space-y-6">
          <OltOnuMonitor
            olts={olts}
            splitters={splitters}
            subscribers={subscribers}
            token={authToken || undefined}
            canRebootOnu={hasPerm('reboot_onu')}
            canManageOlt={activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc'}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onRequireAuth={() => handleOpenAuth(activeRole)}
            onPollOlt={async (oltId: string) => {
              if (!authToken) {
                showNotice('Sign in as NOC / Engineer / Master to trigger live OLT SNMP polling.');
                handleOpenAuth(activeRole);
                return;
              }
              const res = await ispApi.pollOlt(authToken, oltId);
              showNotice(`Polled ${res.olt.name}: refreshed ${res.updatedCount} ONU lasers.`);
              handleRefresh();
            }}
            onRefreshLaser={async (sub: Subscriber) => {
              if (!authToken) {
                showNotice('Sign in to poll individual ONU laser telemetry.');
                handleOpenAuth(activeRole);
                return;
              }
              const updated = await ispApi.pollSubscriberLaser(authToken, sub.id);
              showNotice(`ONU ${updated.userId}: Rx ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`);
              handleRefresh();
            }}
            onRebootOnu={async (sub: Subscriber) => {
              if (!authToken) {
                showNotice('Sign in to send OMCI ONU reboot.');
                handleOpenAuth(activeRole);
                return;
              }
              const res = await ispApi.rebootOnu(authToken, sub.id);
              showNotice(res.message);
              handleRefresh();
            }}
            onLocateOnMap={(sub: Subscriber) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
              setActiveNav('topology');
            }}
          />
          <OpticalLaserChart
            subscribers={subscribers}
            onSelectSubscriber={(sub: Subscriber) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
            }}
          />
        </div>
      );
    }

    // 8. List Customers / Add Customer -> PppoeManager
    if (activeNav === 'list-customers' || activeNav === 'add-customer') {
      return (
        <PppoeManager
          routers={routers}
          subscribers={subscribers}
          packages={packages}
          token={authToken}
          canCreateUser={hasPerm('create_customer')}
          canToggleStatus={hasPerm('toggle_pppoe')}
          onCreateUser={() => {
            setEditingSubscriber(null);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onEditUser={(sub: Subscriber) => {
            setEditingSubscriber(sub);
            setPrefillRequest(null);
            setEngineerEditOnly(false);
            setSubscriberModalOpen(true);
          }}
          onToggleStatus={async (sub: Subscriber) => {
            if (!authToken) {
              showNotice('Sign in to toggle MikroTik PPPoE secret status.');
              handleOpenAuth(activeRole);
              return;
            }
            const res = await ispApi.toggleSubscriberStatus(authToken, sub.id);
            showNotice(res.syncMessage);
            handleRefresh();
          }}
          onChangePackage={async (sub: Subscriber, pkg: PackagePlan) => {
            if (!authToken) {
              showNotice('Sign in to switch subscriber speed profile on MikroTik.');
              handleOpenAuth(activeRole);
              return;
            }
            await ispApi.updateSubscriber(authToken, sub.id, {
              packageName: pkg.name,
              speedMbps: pkg.speedMbps,
              monthlyFee: pkg.monthlyFee,
              connectionType: pkg.connectionType,
            });
            showNotice(`Upgraded ${sub.userId} to ${pkg.name} (${pkg.speedMbps} Mbps).`);
            handleRefresh();
          }}
          onSyncRouter={async (routerId: string) => {
            if (!authToken) {
              showNotice('Sign in to test and sync MikroTik RouterOS API.');
              handleOpenAuth(activeRole);
              return;
            }
            const res = await ispApi.testRouter(authToken, routerId);
            showNotice(res.sync.message);
            handleRefresh();
          }}
          onOpenTr069={(sub: Subscriber) => setTr069UserId(sub.userId)}
          onNotify={showNotice}
          onRefresh={handleRefresh}
        />
      );
    }

    // 9. Reseller Onboarding & Management inside /head (system) & /system (admin)
    if (activeNav === 'reseller-list' || activeNav === 'reseller-payments') {
      const canManageResellers = Boolean(
        authToken && (activeRole === 'system' || activeRole === 'admin')
      );
      return (
        <div className="space-y-6">
          <ResellerStaffPortal
            staff={staff}
            subscribers={subscribers}
            tickets={tickets}
            packages={packages}
            routers={routers}
            olts={olts}
            splitters={splitters}
            popStations={popStations}
            backboneRoutes={backboneRoutes}
            topUpRequests={effectiveData?.resellerTopUpRequests || []}
            isAuthenticatedSystem={canManageResellers}
            authToken={authToken || undefined}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onCreateStaff={async (payload) => {
              if (!authToken) {
                handleOpenAuth(activeRole === 'admin' ? 'admin' : 'system');
                return;
              }
              const created = await ispApi.createStaff(authToken, payload);
              showNotice(
                `Onboarded ${created.resellerBrandName || created.fullName} (${created.employeeCode} · @${created.username}) with custom wholesale rate card.`
              );
              handleRefresh();
            }}
            onUpdateStaff={async (staffId, payload) => {
              if (authToken && canManageResellers) {
                const updated = await ispApi.updateStaff(authToken, staffId, payload);
                showNotice(
                  `Updated ${updated.resellerBrandName || updated.username}: VLAN ${updated.vlanId} (${updated.vlanStatus}) · Overdraft ৳${(updated.overdraftLimitBdt ?? 0).toLocaleString()}.`
                );
                handleRefresh();
                return;
              }
              const base = workspace || nocPreview;
              if (base) {
                setNocPreview({
                  ...base,
                  staff: (base.staff || []).map((st) =>
                    st.id === staffId ? { ...st, ...payload } : st
                  ),
                });
                showNotice('Preview updated MAC reseller config. Sign in to persist.');
              }
            }}
            onResolveTicket={async (ticket) => {
              if (!authToken) {
                handleOpenAuth(activeRole);
                return;
              }
              await ispApi.updateTicketStatus(authToken, ticket.id, 'Resolved');
              showNotice(`Ticket ${ticket.ticketNo} marked as Resolved.`);
              handleRefresh();
            }}
            onDecideTopUp={async (requestId, decision) => {
              if (!authToken) {
                handleOpenAuth(activeRole === 'admin' ? 'admin' : 'system');
                return;
              }
              await ispApi.decideResellerTopUp(authToken, requestId, decision);
              showNotice(
                decision === 'approve'
                  ? 'Reseller wallet top-up approved & credited.'
                  : 'Reseller wallet top-up request rejected.'
              );
              handleRefresh();
            }}
            onOpenTransfer={() => {
              if (!authToken) {
                handleOpenAuth(activeRole === 'admin' ? 'admin' : 'system');
                return;
              }
              setTransferModalOpen(true);
            }}
            onOpenAuth={() => handleOpenAuth(activeRole === 'admin' ? 'admin' : 'system')}
          />
          <BillingWebhookCenter
            subscribers={subscribers}
            transactions={transactions}
            ispProfile={ispProfile}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onOpenPayBill={(uid) => {
              setPaymentUserId(uid || '');
              setPaymentModalOpen(true);
            }}
            onOpenAdjustBill={(uid) => {
              if (!authToken) {
                handleOpenAuth(activeRole);
                return;
              }
              setAdjustUserId(uid || '');
              setAdjustModalOpen(true);
            }}
            onOpenTransfer={() => {
              if (!authToken) {
                handleOpenAuth(activeRole);
                return;
              }
              setTransferModalOpen(true);
            }}
          />
        </div>
      );
    }

    // 10. Default Master / NOC / Engineer Overview Dashboard
    const handleExportDashboardKpisCsv = async () => {
      const companyLabel =
        activeTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd';
      const generatedAt = new Date().toLocaleString();
      const cpuLabel = serverMetrics ? `${serverMetrics.cpuLoadPct}% CPU` : '14% CPU';
      const ramLabel = serverMetrics
        ? `${Math.round((serverMetrics.ramUsedMb / 1024) * 10) / 10} / ${Math.round(serverMetrics.ramTotalMb / 1024)} GB RAM`
        : '8GB Node Ready';

      const kpiRows: Array<{ metric: string; value: string | number; details: string }> = [
        { metric: 'Total Users', value: subscribers.length, details: 'PPPoE, Static & Corp' },
        { metric: 'Online PPPoE', value: onlinePppoeCount, details: 'RADIUS Verified' },
        { metric: 'LOS / Fiber Alerts', value: losAlertsCount, details: `Open Tickets: ${openTicketsCount}` },
        { metric: 'Today Collection (BDT)', value: todayCollection, details: 'bKash / Nagad / Rocket' },
        { metric: 'Monthly Run-Rate (BDT)', value: monthlyProjectedRevenue, details: `${totalDueCount} due invoices` },
        { metric: 'Server Health', value: cpuLabel, details: ramLabel },
      ];

      try {
        const { exportToCsv } = await import('./utils/enterpriseExport');
        exportToCsv({
          fileNamePrefix: 'dashboard_kpi_summary',
          reportTitle: 'Main Dashboard KPI Summary',
          companyName: companyLabel,
          scopeLabel: 'Overview KPI Tiles',
          summaryItems: kpiRows.map((r) => ({ label: r.metric, value: r.value })),
          columns: [
            { header: 'Metric', accessor: (r) => r.metric },
            { header: 'Value', accessor: (r) => r.value, numeric: true },
            { header: 'Details', accessor: (r) => r.details },
            { header: 'Company', accessor: () => companyLabel },
            { header: 'Exported At', accessor: () => generatedAt },
          ],
          rows: kpiRows,
        });
        showNotice(`Exported ${kpiRows.length} dashboard KPI summary tiles as CSV report.`);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Failed to export KPI summary CSV.');
      }
    };

    return (
      <div className="space-y-6">
        {/* Top KPI Strip */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold tracking-wide text-slate-300">
              Live Operations KPI Summary
            </div>
            <button
              type="button"
              onClick={() => {
                void handleExportDashboardKpisCsv();
              }}
              className="glass-neu-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export KPI CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Users</span>
              <Users className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {subscribers.length}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">PPPoE, Static & Corp</div>
          </div>

          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Online PPPoE</span>
              <Wifi className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {onlinePppoeCount}
            </div>
            <div className="mt-1 text-[11px] text-emerald-400">RADIUS Verified</div>
          </div>

          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>LOS / Fiber Alerts</span>
              <AlertTriangle className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-rose-400 tabular-nums">
              {losAlertsCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">Open Tickets: {openTicketsCount}</div>
          </div>

          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Today Collection</span>
              <CreditCard className="h-4 w-4 text-pink-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
              ৳{todayCollection.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">bKash / Nagad / Rocket</div>
          </div>

          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monthly Run-Rate</span>
              <Activity className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              ৳{monthlyProjectedRevenue.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-amber-400">{totalDueCount} due invoices</div>
          </div>

          <div className="glass-neu-3d-tile rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Server Health</span>
              <Cpu className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {serverMetrics ? `${serverMetrics.cpuLoadPct}% CPU` : '14% CPU'}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
              {serverMetrics
                ? `${Math.round(serverMetrics.ramUsedMb / 1024 * 10) / 10} / ${Math.round(serverMetrics.ramTotalMb / 1024)} GB`
                : '8GB Node Ready'}
            </div>
          </div>
          </div>
        </div>

        {/* Real-Time Bandwidth + Network Status */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <LiveBandwidthChart subscribers={subscribers} />
          </div>
          <div className="noc-card flex flex-col justify-between rounded-xl p-5 xl:col-span-4 space-y-4">
            <div>
              <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
                <RouterIcon className="h-4 w-4 text-cyan-400" />
                <span>Core MikroTik & Multi-Vendor OLTs</span>
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {routers.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3 py-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">{r.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {r.host} · CPU {r.cpuLoad}% · {r.activePppoeSessions} PPPoE
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-emerald-400">
                      {r.status}
                    </span>
                  </div>
                ))}
                {olts.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3 py-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">
                        {o.name} ({o.vendor})
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {o.ipAddress} · Tx +{o.txPowerDbm} dBm · {o.activeOnus} ONUs
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-cyan-300">
                      {o.ponType}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveNav('topology')}
                className="glass-neu-btn inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200"
              >
                <Network className="h-3.5 w-3.5 text-cyan-400" />
                <span>3D Fiber Map</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('mikrotik-router-pool')}
                className="glass-neu-btn inline-flex items-center justify-center gap-1.5 rounded-xl border-cyan-500/40 px-3 py-2 text-xs font-semibold text-cyan-300"
              >
                <Server className="h-3.5 w-3.5" />
                <span>Router Pool</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Router Live Health Grid (Real-Time Rx/Tx & Active Sessions across all connected MikroTiks) */}
        <MultiRouterHealthGrid
          token={authToken}
          routers={routers}
          popStations={popStations}
          subscribers={subscribers}
          onRefreshWorkspace={handleRefresh}
          onNotify={showNotice}
          onOpenPoolManager={
            activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc'
              ? () => setActiveNav('mikrotik-router-pool')
              : undefined
          }
        />

        {/* Head Ops Churn / At-Risk Customer Radar */}
        {(activeRole === 'system' || activeRole === 'admin') && (
          <ChurnRiskRadarCard
            token={authToken || null}
            subscribers={subscribers}
            tickets={effectiveData?.tickets || []}
            brandName={effectiveData?.ispProfile?.companyName}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onInspectSubscriber={(sub) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
              setActiveNav('optical');
            }}
            onOpenCallCenter={
              isSuperAdmin ? () => void handleSwitchPortal('callcenter') : undefined
            }
          />
        )}

        {/* Head Ops Client Self-Service Approval Desk + Master Governance Hub */}
        {(activeRole === 'system' || activeRole === 'admin') && (
          <>
            <ClientRequestApprovalDesk
              token={authToken || null}
              onRefresh={handleRefresh}
              onNotify={showNotice}
            />
            <MasterOpsGovernanceHub
              token={authToken || null}
              onNotify={showNotice}
            />
            <HeadOpsFinanceAndQualityHub
              token={authToken || null}
              companyName={
                resolvedTenantBrand?.companyName ||
                effectiveData?.ispProfile?.companyName ||
                'ALOBD Ltd'
              }
              subscribers={subscribers}
              transactions={effectiveData?.transactions || []}
              popStations={popStations}
              onRefresh={handleRefresh}
              onNotify={showNotice}
            />
            <ProductionLaunchpadHub
              token={authToken || null}
              companyName={
                resolvedTenantBrand?.companyName ||
                effectiveData?.ispProfile?.companyName ||
                'ALOBD Ltd'
              }
              subscribers={subscribers}
              olts={olts}
              splitters={splitters}
              packages={packages}
              onRefresh={handleRefresh}
              onNotify={showNotice}
            />
            <CpeAssetWarrantyPanel
              token={authToken || null}
              subscribers={subscribers}
              onNotify={showNotice}
            />
            <HeadIigPackageHub
              compact
              token={authToken || null}
              portalId={resolvedTenantBrand?.id}
              portalLabel={resolvedTenantBrand?.companyName}
              actorName={session?.actorName || masterOwnerSession?.actorName}
              onOpenIigWorkspace={() => setActiveNav('iig-cms')}
              onOpenIigPublicSection={() => {
                pushCustomPath('/iig');
                setIsPublicShowcaseRoute(true);
              }}
              onOpenStandaloneIigPortal={() => {
                pushCustomPath('/iig-portal');
                setIsIigPortalRoute(true);
              }}
              onOpenAuth={() => handleOpenAuth(activeRole)}
              onNotify={showNotice}
              onGrantStatusChange={setHeadIigGrant}
            />
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-500/35 bg-[#0c1424] px-5 py-4 shadow-sm">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    Head Portal · Extra Request Package
                  </span>
                  <span className="text-[11px] font-medium tabular-nums text-amber-300">
                    +৳35,000/mo · $320/mo Optional Add-On
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-100">
                  Submarine Cable Monitoring Map &amp; Multinational Carrier (MNC) Suite
                </h3>
                <p className="text-xs text-slate-400">
                  Global subsea CLS &amp; COTDR fault map (SMW-5 / SMW-6 / ITC), consortium MIU/IRU DWDM ledger, wet-to-dry BGP failover RFO, and multi-currency white-label portal for multinational buyers. Disabled by default — request or enable anytime.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveNav('iig-cms')}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  Manage IIG Packages &amp; Quotes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushCustomPath('/iig-portal');
                    setIsIigPortalRoute(true);
                  }}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-cyan-500"
                >
                  Open Standalone IIG Portal (/iig-portal)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('submarine-cable')}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  Open Request Package &amp; Live Map
                </button>
              </div>
            </div>
          </>
        )}

        {/* NetFlow / sFlow Traffic Category Analyzer + SLA Uptime Shortcut */}
        <NetflowTrafficPanel
          stats={netflowStats}
          token={authToken || null}
          onRefreshData={handleRefresh}
          onOpenSlaCertificate={() => {
            setSlaClientKey(null);
            setSlaModalOpen(true);
          }}
          onRequireAuth={() => handleOpenAuth(activeRole)}
        />

        {/* 3D Interactive Topology + GIS Fiber Map Preview (Independent Suspense so Dashboard paints instantly) */}
        <Suspense fallback={<PortalFastSkeleton label="Streaming 3D Optical Topology…" />}>
          <ThreeTopologyVisualizer
            routers={routers}
            olts={olts}
            splitters={splitters}
            subscribers={subscribers}
            authToken={authToken}
            focusedSubscriberId={focusedSubId}
            onInspectOnu={(sub: Subscriber) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
            }}
            onLocateInGis={(splitterId: string, subId?: string) => {
              setFocusedSplitterId(splitterId);
              if (subId) setFocusedSubId(subId);
              setActiveNav('topology');
            }}
          />
        </Suspense>

        {/* Quick Action Bar + Connection Mix & Revenue */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ConnectionMixChart subscribers={subscribers} />
          </div>
          <div className="lg:col-span-7">
            <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />
          </div>
        </div>

        {/* Quick Ops Controls */}
        <div className="noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-5">
          <div className="flex items-center gap-3 text-xs">
            <Globe className="h-4 w-4 text-cyan-400" />
            <div>
              <div className="font-semibold text-slate-100">
                {ispProfile?.companyName || 'ALOBD Ltd'} · Selfcare Sync:{' '}
                <span className="font-mono text-emerald-400">
                  {ispProfile?.portalUrl || 'https://portal.alobd.com'}
                </span>
              </div>
              <div className="text-slate-400">
                Quick master actions for subscriber creation, manual bill adjustment, wallet transfers & hardware setup
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer') && (
              <>
                {hasPerm('create_customer') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubscriber(null);
                      setPrefillRequest(null);
                      setEngineerEditOnly(false);
                      setSubscriberModalOpen(true);
                    }}
                    className="glass-neu-cta inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-cyan-500 to-sky-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add Subscriber</span>
                  </button>
                )}
                {(activeRole === 'system' || activeRole === 'admin') && (
                  <>
                <button
                  type="button"
                  onClick={() => {
                    if (!authToken) {
                      handleOpenAuth(activeRole);
                      return;
                    }
                    setAdjustUserId('');
                    setAdjustModalOpen(true);
                  }}
                  className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                  <span>Adjust Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!authToken) {
                      handleOpenAuth(activeRole);
                      return;
                    }
                    setTransferModalOpen(true);
                  }}
                  className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200"
                >
                    <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Transfer Balance</span>
                  </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const baseTenantBrand = activeTenantBrand || effectiveData?.activeTenant || portalMeta?.activeTenant || null;
  const resolvedTenantBrand: TenantBrandPublic | null = whiteLabelOverride
    ? {
        ...(baseTenantBrand || {
          id: 'whitelabel-preview',
          customDomain: 'portal.isp.com.bd',
          logoUrl: '',
          logoMonogram: whiteLabelOverride.brandName.slice(0, 2).toUpperCase(),
          plan: 'National ISP Pro' as const,
          licenseStatus: 'Active' as const,
          maxOnuLimit: 250000,
          expiryDate: '2027-12-31',
          vendorCompany: whiteLabelOverride.brandName,
          vendorSupportEmail: 'support@alobd.com',
          vendorHotline: '+8809612-000111',
        }),
        companyName: whiteLabelOverride.brandName,
        primaryColor: whiteLabelOverride.accentColor,
      }
    : baseTenantBrand;

  // Hidden Software Company Owner Portal (/master-owner) — strictly isolated from tenant nav
  if (isMasterOwnerRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Opening Master Owner Portal…" />}>
        <MasterOwnerPortal
          session={masterOwnerSession}
          onSessionChange={setMasterOwnerSession}
          onBrandUpdated={(brand) => {
            setActiveTenantBrand(brand);
            void loadNocPreview();
          }}
          onPreviewTenantPortal={(targetRole, brand) => {
            setActiveTenantBrand(brand);
            setIsMasterOwnerRoute(false);
            setActiveRole(targetRole);
            setActiveNav(defaultNavForRole(targetRole));
            pushPortalUrl(targetRole);
            void loadNocPreview();
          }}
          onOpenShowcase={() => {
            setIsMasterOwnerRoute(false);
            pushCustomPath('/');
            setIsPublicShowcaseRoute(true);
          }}
          onOpenPortalViaBridge={(bridge) => {
            setMasterOwnerBridgeActive(true);
            setIsMasterOwnerRoute(false);
            setIsPublicShowcaseRoute(false);
            if (bridge.activeTenant) {
              setActiveTenantBrand(bridge.activeTenant);
            }
            if (bridge.targetPortal === 'iig') {
              setIigBridgeToken(bridge.token);
              setIsIigPortalRoute(true);
              pushCustomPath('/iig-portal');
              return;
            }
            const nextRole: PortalRole = bridge.role || 'system';
            const nextAuth: AuthSession = {
              token: bridge.token,
              role: nextRole,
              actorId: bridge.actorId || `owner-bridge-${nextRole}`,
              actorName: bridge.actorName,
              userId: bridge.userId || bridge.actorId || `owner-bridge-${nextRole}`,
              employeeCode: bridge.employeeCode,
              permissions: bridge.permissions,
            };
            setIsIigPortalRoute(false);
            setSession(nextAuth);
            setSuperAdminToken(nextRole === 'system' ? nextAuth.token : null);
            setActiveRole(nextRole);
            setActiveNav(
              (bridge.initialNav as EnterpriseNavKey | undefined) || defaultNavForRole(nextRole)
            );
            pushPortalUrl(nextRole, nextAuth.userId);
            showNotice(
              `Entered ${PORTAL_META[nextRole].title} (${PORTAL_META[nextRole].path}) via Master Owner bridge.`
            );
            void loadWorkspace(nextAuth);
          }}
        />
      </Suspense>
    );
  }

  // Dedicated Standalone Corporate / B2B Client Self-Service Portal at /corporate-client
  if (isCorporateClientRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading Corporate B2B Portal…" />}>
        <CorporateClientSelfPortal
          onBackHome={() => {
            pushCustomPath('/');
            setIsCorporateClientRoute(false);
            setIsPublicShowcaseRoute(true);
          }}
        />
      </Suspense>
    );
  }

  // Dedicated Standalone Optical Fiber Attenuation & Link Budget Calculator at /optical-budget, /fiber-calculator, /link-budget
  if (isOpticalBudgetRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading Optical Link Budget Calculator…" />}>
        <OpticalLinkBudgetCalculator
          standalone
          onBackHome={() => {
            pushCustomPath('/');
            setIsOpticalBudgetRoute(false);
            setIsPublicShowcaseRoute(true);
          }}
          onOpenPortal={() => {
            pushCustomPath('/login');
            setIsOpticalBudgetRoute(false);
          }}
          onNotify={showNotice}
        />
      </Suspense>
    );
  }

  // Dedicated Standalone Multinational IIG Company Portal & Role Management at /iig-portal
  if (isIigPortalRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading Multinational IIG Portal…" />}>
        <MultinationalIigPortal
          onBackHome={() => {
            pushCustomPath('/');
            setIsIigPortalRoute(false);
            setIsPublicShowcaseRoute(true);
          }}
          onOpenIspApp={() => {
            pushCustomPath('/login');
            setIsIigPortalRoute(false);
          }}
          onEnterHeadPortalSession={enterHeadPortalSession}
          initialBridgeToken={iigBridgeToken || undefined}
          onBackToMasterOwner={
            masterOwnerBridgeActive
              ? () => {
                  setIigBridgeToken('');
                  setIsIigPortalRoute(false);
                  setMasterOwnerBridgeActive(false);
                  setIsMasterOwnerRoute(true);
                  pushCustomPath('/master-owner');
                }
              : undefined
          }
        />
      </Suspense>
    );
  }

  // Flagship Enterprise Telecom SaaS Landing & Home Page at / (and /showcase, /pricing, /iig, /looking-glass, /coverage)
  if (isPublicShowcaseRoute) {
    const showcasePathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const sectionTarget = getPublicShowcaseSectionTarget(showcasePathname);
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading ISP Platform Showcase…" />}>
        <PublicSaasShowcasePage
          initialSectionTarget={sectionTarget}
          activeTenant={resolvedTenantBrand}
          portalSession={session}
          masterOwnerSession={masterOwnerSession}
          onOpenPortalLogin={() => {
            pushCustomPath('/login');
            setIsPublicShowcaseRoute(false);
          }}
          onOpenPublicStatus={() => {
            pushCustomPath('/status');
            setIsPublicShowcaseRoute(false);
            setIsPublicStatusRoute(true);
          }}
          onOpenMasterOwner={() => {
            pushCustomPath('/master-owner');
            setIsPublicShowcaseRoute(false);
            setIsMasterOwnerRoute(true);
          }}
          onOpenStaffErp={() => {
            pushCustomPath('/staff-erp');
            setIsPublicShowcaseRoute(false);
            setIsStaffErpRoute(true);
          }}
          onOpenCorporateClient={() => {
            pushCustomPath('/corporate-client');
            setIsPublicShowcaseRoute(false);
            setIsCorporateClientRoute(true);
          }}
          onOpenIigPortal={() => {
            pushCustomPath('/iig-portal');
            setIsPublicShowcaseRoute(false);
            setIsIigPortalRoute(true);
          }}
          onLaunchDemoSession={(demoSession) => {
            setSession(demoSession);
            if (demoSession.role === 'system') {
              setSuperAdminToken(demoSession.token);
            } else {
              setSuperAdminToken(null);
            }
            setIsPublicShowcaseRoute(false);
            setActiveRole(demoSession.role);
            setActiveNav(defaultNavForRole(demoSession.role));
            pushPortalUrl(demoSession.role, demoSession.userId);
            showNotice(
              `Launched 48-hour live sandbox as ${demoSession.actorName} (${PORTAL_META[demoSession.role].path}).`
            );
            void loadWorkspace(demoSession);
          }}
        />
      </Suspense>
    );
  }

  // Standalone ISP Internal Operations, HR, WebAttendance & CBAS Sequential Approval ERP at /staff-erp
  if (isStaffErpRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading Staff ERP & CBAS Console…" />}>
        <StaffErpPortal
          token={authToken || null}
          embedded={false}
          onBackHome={() => {
            pushCustomPath('/');
            setIsStaffErpRoute(false);
            setIsPublicShowcaseRoute(true);
          }}
          onOpenPortalLogin={() => {
            pushCustomPath('/login');
            setIsStaffErpRoute(false);
          }}
          onOpenMasterOwner={() => {
            pushCustomPath('/master-owner');
            setIsStaffErpRoute(false);
            setIsMasterOwnerRoute(true);
          }}
          onNotify={showNotice}
        />
      </Suspense>
    );
  }

  // Non-destructive Subscription Lock Screen when active tenant license is Suspended
  if (resolvedTenantBrand && resolvedTenantBrand.licenseStatus === 'Suspended') {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Verifying license status…" />}>
        <TenantSuspendedLockScreen tenant={resolvedTenantBrand} />
      </Suspense>
    );
  }

  // Candidate Technical Interview & Multi-Stage Assessment Portal at /interview
  if (isInterviewRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Opening Assessment Portal…" />}>
        <CandidateInterviewPortal
          onBackToLogin={() => {
            pushCustomPath('/login');
            setIsInterviewRoute(false);
          }}
        />
      </Suspense>
    );
  }

  // Zero-Login Public Live Network Status Page at /status
  if (isPublicStatusRoute) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Checking Live POP Status…" />}>
        <PublicNetworkStatusPage
          standalone={true}
          onBackToLogin={() => {
            pushCustomPath('/login');
            setIsPublicStatusRoute(false);
          }}
          onNotify={showNotice}
        />
      </Suspense>
    );
  }

  // Full-Screen 3D Optical Network Visual Login Page at /login (and tenant portal routes when unauthenticated)
  if (!session) {
    return (
      <Suspense fallback={<PortalFastSkeleton fullScreen label="Loading Secure Portal Login…" />}>
        <LoginPage3D
          needsMasterSetup={authStatus.needsMasterSetup}
          loginBanner={portalMeta?.loginBanner || effectiveData?.loginBanner}
          activeTenant={resolvedTenantBrand}
          error={authError}
          requires2fa={authRequires2fa}
          busy={authBusy}
          onLogin={handleStaffLogin}
          onSetupMaster={handleSetupMaster}
          onOpenPublicStatus={() => {
            pushCustomPath('/status');
            setIsPublicStatusRoute(true);
          }}
          onOpenInterview={() => {
            pushCustomPath('/interview');
            setIsInterviewRoute(true);
          }}
          onOpenShowcase={() => {
            pushCustomPath('/');
            setIsPublicShowcaseRoute(true);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="portal-glass-3d-canvas flex min-h-screen text-slate-100">
      <EnterpriseSidebar
        activeRole={activeRole}
        activeNav={activeNav}
        onSelectNav={handleNavigateToNav}
        companyName={resolvedTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd'}
        brandLogoUrl={resolvedTenantBrand?.logoUrl}
        brandMonogram={resolvedTenantBrand?.logoMonogram}
        brandColor={resolvedTenantBrand?.primaryColor}
        brandDomain={resolvedTenantBrand?.customDomain}
        actorName={session?.actorName || PORTAL_META[activeRole].title}
        employeeCode={session?.employeeCode || effectiveData?.employeeCode}
        staffTier={session?.staffTier}
        marketingLevel={activeMarketingLevel}
        permissions={activePermissions}
        roleFeatureOverride={activeRoleFeatureOverride}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        openTicketsCount={openTicketsCount}
        dueCount={totalDueCount}
        pendingInstallsCount={
          (effectiveData?.connectionOrders || []).filter(
            (o) => o.status === 'Pending Technical Setup'
          ).length
        }
        pinnedKeys={pinnedNavKeys}
        onTogglePin={handleTogglePinNav}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        licensedModules={resolvedTenantBrand?.licensedModules}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBarPortalSwitcher
          activeRole={activeRole}
          activeNavKey={activeNavItem?.key || activeNav}
          activeNavLabel={activeNavItem?.label || 'Dashboard'}
          session={session}
          showPortalSwitcher={isSuperAdmin}
          previewMode={!session}
          loginBanner={portalMeta?.loginBanner || effectiveData?.loginBanner}
          activeTenant={resolvedTenantBrand}
          popStations={effectiveData?.popStations || []}
          selectedPopId={effectiveData?.assignedPopId || selectedPopId}
          lockedPopName={effectiveData?.assignedPopName}
          onSelectPop={(nextPopId) => {
            if (effectiveData?.assignedPopId) return;
            setSelectedPopId(nextPopId);
          }}
          onSwitchPortal={(nextRole) => void handleSwitchPortal(nextRole)}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onOpenPayBill={() => {
            setPaymentUserId(activeRole === 'client' ? previewUserId : 'FC-1001');
            setPaymentModalOpen(true);
          }}
          onOpenAuth={() => handleOpenAuth(activeRole)}
          onOpenQuickSearch={() => {
            setCommandPaletteOpen(false);
            setQuickSearchOpen(true);
          }}
          onOpenNotifications={() => setNotificationDrawerOpen(true)}
          onOpenOutageHub={() => {
            setOutageHubTab(activeOutagesCount > 0 ? 'outage' : 'handover');
            setOutageHubOpen(true);
          }}
          onOpenShortcuts={() => setShortcutsModalOpen(true)}
          onOpenPresentation={() => setPresentationModalOpen(true)}
          onOpenPackageOrder={() => setPackageOrderModalOpen(true)}
          unreadAlertsCount={unreadNotificationsCount}
          activeOutagesCount={activeOutagesCount}
          openHandoversCount={openHandoversCount}
          onLogout={handleLogout}
        />

        <GlobalOutageBroadcastBanner
          role={activeRole}
          outages={opsOutages}
          onManageOutage={() => {
            setOutageHubTab('outage');
            setOutageHubOpen(true);
          }}
        />

        {activeDemoTrial && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 lg:px-6">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold uppercase tracking-wider text-amber-300">
                7-Day Branded Trial
              </span>
              <span>
                Prepared for <strong className="text-white">{activeDemoTrial.prospectCompany}</strong> ({activeDemoTrial.customDomain})
              </span>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-amber-300">
              {activeDemoTrial.daysRemaining} day(s) remaining · Auto-locks {activeDemoTrial.expiresAt.slice(0, 10)}
            </span>
          </div>
        )}

        <main
          className={`mx-auto w-full max-w-[1440px] flex-1 p-4 pb-20 lg:p-6 lg:pb-6 transition-[filter] duration-200 ${
            mobileMenuOpen ? 'blur-[2px] lg:blur-none' : ''
          }`}
        >
          <AnimatePresence>
            {notice && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="no-print glass-toast-card fixed right-4 top-20 z-[70] flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-medium text-slate-100"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <span className="leading-snug">{notice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss notification"
                  className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {loadingWorkspace && (
            <div className="mb-4 flex items-center gap-2 font-mono text-xs text-cyan-300">
              <HardDrive className="h-3.5 w-3.5 animate-pulse" />
              <span>Synchronizing live NOC workspace...</span>
            </div>
          )}

          {(activeRole === 'system' || activeRole === 'admin') && gpsOffAlerts.length > 0 && (
            <div
              role="alert"
              className="no-print mb-5 rounded-xl border border-rose-500/60 bg-rose-950/60 p-4 text-xs text-rose-100"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/30 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>
                    FIELD ENGINEER GPS-OFF RED ALERT ({gpsOffAlerts.length} Active During Duty Hours)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('staff-erp')}
                  className="font-mono text-[11px] font-semibold text-rose-200 underline hover:text-white whitespace-nowrap"
                >
                  Open Staff ERP
                </button>
              </div>
              <div className="mt-2.5 space-y-2">
                {gpsOffAlerts.slice(0, 3).map((al) => (
                  <div
                    key={al.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-[#1a0910] px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-white">{al.employeeName}</span>{' '}
                      <span className="font-mono text-[11px] text-rose-300">
                        ({al.employeeCode} · {al.phone})
                      </span>
                      <span className="mx-2 text-rose-500">·</span>
                      <span className="text-rose-200">{al.reason}</span>
                      <div className="mt-0.5 font-mono text-[10px] text-rose-300/80 tabular-nums">
                        Last POP: {al.lastKnownPop} ({al.lastLat}, {al.lastLng}) · Detected{' '}
                        {new Date(al.disabledAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!authToken) return;
                        try {
                          const res = await specializedOpsApi.acknowledgeGpsOffAlert(authToken, al.id);
                          setGpsOffAlerts(res.policy.gpsOffAlerts.filter((a) => !a.acknowledged));
                          showNotice(res.message);
                        } catch (err) {
                          showNotice(err instanceof Error ? err.message : 'Unable to acknowledge alert');
                        }
                      }}
                      className="rounded-md border border-rose-400/50 bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500 whitespace-nowrap"
                    >
                      Acknowledge
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeRole === 'system' && activeNav !== 'sla-escalation' && effectiveData?.tickets && (
            <Suspense fallback={null}>
              <ExecutiveSlaAlertBanner
                tickets={effectiveData.tickets}
                onOpenMatrix={() => setActiveNav('sla-escalation')}
              />
            </Suspense>
          )}

          <Suspense fallback={<PortalFastSkeleton label={`Loading ${activeNavItem?.label || 'module'}…`} />}>
            {renderMainContent()}
          </Suspense>
        </main>
      </div>

      {/* On-Demand Lazy Modals — zero JS/render overhead until opened */}
      {authModalOpen && (
        <Suspense fallback={null}>
          <PortalLoginGate
            open={authModalOpen}
            portal={loginPortal}
            needsMasterSetup={authStatus.needsMasterSetup}
            loginBanner={portalMeta?.loginBanner || effectiveData?.loginBanner}
            activeTenant={resolvedTenantBrand}
            onSelectPortal={setLoginPortal}
            onStaffLogin={handleStaffLogin}
            onClientLogin={handleClientLogin}
            onSetupMaster={handleSetupMaster}
            canOpenPreview={!session || isSuperAdmin}
            onEnterPreview={(targetPortal) => {
              if (session && !isSuperAdmin) {
                setAuthModalOpen(false);
                showNotice(
                  `Access restricted: Only Head of Operations (/head) can preview or switch into other portals.`
                );
                return;
              }
              setAuthModalOpen(false);
              void handleSwitchPortal(targetPortal);
            }}
            onClose={() => setAuthModalOpen(false)}
            error={authError}
            requires2fa={authRequires2fa}
            busy={authBusy}
          />
        </Suspense>
      )}

      {paymentModalOpen && (
        <Suspense fallback={null}>
          <PaymentModal
            open={paymentModalOpen}
            initialUserId={paymentUserId}
            onClose={() => setPaymentModalOpen(false)}
            onSuccess={() => {
              showNotice('Payment applied and MikroTik line synchronized.');
              handleRefresh();
            }}
          />
        </Suspense>
      )}

      {subscriberModalOpen && (
        <Suspense fallback={null}>
          <SubscriberModal
            open={subscriberModalOpen}
            token={authToken}
            routers={routers}
            olts={olts}
            splitters={splitters}
            subscribers={subscribers}
            packages={packages}
            prefillRequest={prefillRequest}
            editingSubscriber={editingSubscriber}
            engineerOnly={engineerEditOnly}
            onClose={() => {
              setSubscriberModalOpen(false);
              setEditingSubscriber(null);
              setPrefillRequest(null);
            }}
            onSaved={(msg) => {
              showNotice(msg);
              handleRefresh();
            }}
            onPreviewSave={handlePreviewAddSubscriber}
          />
        </Suspense>
      )}

      {adjustModalOpen && (
        <Suspense fallback={null}>
          <BillAdjustModal
            open={adjustModalOpen}
            token={authToken}
            subscribers={subscribers}
            initialUserId={adjustUserId}
            onClose={() => setAdjustModalOpen(false)}
            onAdjusted={(msg) => {
              showNotice(msg);
              handleRefresh();
            }}
          />
        </Suspense>
      )}

      {transferModalOpen && (
        <Suspense fallback={null}>
          <BalanceTransferModal
            open={transferModalOpen}
            token={authToken}
            role={session?.role || activeRole}
            actorId={effectiveData?.actorId || ''}
            systemWalletBalance={effectiveData?.systemWalletBalance ?? 0}
            staff={staff}
            subscribers={subscribers}
            onClose={() => setTransferModalOpen(false)}
            onTransferred={(msg) => {
              showNotice(msg);
              handleRefresh();
            }}
          />
        </Suspense>
      )}

      {Boolean(invoiceTarget) && (
        <Suspense fallback={null}>
          <InvoiceModal
            open={Boolean(invoiceTarget)}
            subscriber={invoiceTarget?.sub}
            transaction={invoiceTarget?.tx}
            allTransactions={transactions}
            ispProfile={ispProfile}
            resellerBrand={
              activeRole === 'reseller' && effectiveData?.reseller
                ? {
                    brandName: effectiveData.reseller.resellerBrandName || effectiveData.reseller.fullName,
                    phone: effectiveData.reseller.phone,
                    senderId: effectiveData.reseller.smsSenderId,
                    zone: effectiveData.reseller.zone,
                  }
                : null
            }
            onClose={() => setInvoiceTarget(null)}
          />
        </Suspense>
      )}

      {quickSearchOpen && (
        <Suspense fallback={null}>
          <GlobalQuickSearchDrawer
            open={quickSearchOpen}
            onClose={() => setQuickSearchOpen(false)}
            role={activeRole}
            token={authToken}
            subscribers={subscribers}
            olts={olts}
            splitters={splitters}
            transactions={transactions}
            onRefresh={handleRefresh}
            onNotify={showNotice}
            onOpenPayBill={(uid) => {
              setPaymentUserId(uid);
              setPaymentModalOpen(true);
            }}
            onOpenAdjustBill={(uid) => {
              setAdjustUserId(uid);
              setAdjustModalOpen(true);
            }}
            onOpenInvoice={(sub, tx) => setInvoiceTarget({ sub, tx })}
            onLocateInGis={(sub) => {
              setFocusedSubId(sub.id);
              setFocusedSplitterId(sub.splitterId);
              setActiveNav('topology');
            }}
            onEditSubscriber={(sub) => {
              setEditingSubscriber(sub);
              setPrefillRequest(null);
              setEngineerEditOnly(activeRole === 'engineer');
              setSubscriberModalOpen(true);
            }}
            onRequireAuth={() => handleOpenAuth(activeRole)}
          />
        </Suspense>
      )}

      {Boolean(tr069UserId) && (
        <Suspense fallback={null}>
          <Tr069RouterModal
            open={Boolean(tr069UserId)}
            userId={tr069UserId}
            subscriber={
              tr069UserId
                ? subscribers.find((s) => s.userId.toUpperCase() === tr069UserId.toUpperCase()) || null
                : null
            }
            initialRouter={
              tr069UserId
                ? tr069Routers.find((r) => r.userId.toUpperCase() === tr069UserId.toUpperCase()) || null
                : null
            }
            token={authToken || null}
            onClose={() => setTr069UserId(null)}
            onRequireAuth={() => handleOpenAuth(activeRole)}
            onUpdated={handleRefresh}
          />
        </Suspense>
      )}

      {Boolean(tjSpliceAsset) && (
        <Suspense fallback={null}>
          <TjBoxSpliceDiagramModal
            open={Boolean(tjSpliceAsset)}
            asset={
              tjSpliceAsset
                ? fieldAssets.find((a) => a.id === tjSpliceAsset.id) || tjSpliceAsset
                : null
            }
            splitters={splitters}
            token={authToken || null}
            onClose={() => setTjSpliceAsset(null)}
            onRequireAuth={() => handleOpenAuth(activeRole)}
            onSaved={() => {
              showNotice('Saved TIA-598 TJ Box splice tray mapping.');
              handleRefresh();
            }}
          />
        </Suspense>
      )}

      {slaModalOpen && (
        <Suspense fallback={null}>
          <CorporateSlaCertificateModal
            open={slaModalOpen}
            companyName={activeTenantBrand?.companyName || ispProfile?.companyName || 'ALOBD Ltd'}
            corporateTunnels={corporateTunnels}
            subscribers={subscribers}
            initialClientKey={slaClientKey}
            onClose={() => setSlaModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Floating AI NOC Assistant (Available on /head, /noc, /system, /engr) */}
      {activeRole !== 'client' && activeRole !== 'marketing' && !isMasterOwnerRoute && (
        <Suspense fallback={null}>
          <AiNocAssistantWidget
            token={authToken || null}
            companyName={activeTenantBrand?.companyName || ispProfile?.companyName || 'NOC Operations'}
            onRequireAuth={() => handleOpenAuth(activeRole)}
          />
        </Suspense>
      )}

      {/* Global Ctrl+K Quick Module Command Palette */}
      <GlobalCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        activeRole={activeRole}
        activeNav={activeNav}
        marketingLevel={activeMarketingLevel}
        permissions={activePermissions}
        pinnedKeys={pinnedNavKeys}
        recentKeys={recentNavKeys}
        onSelectNav={handleNavigateToNav}
        onTogglePin={handleTogglePinNav}
      />

      {/* Unified Cross-Panel Notification & Alert Drawer */}
      <GlobalNotificationDrawer
        open={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        role={activeRole}
        token={authToken || undefined}
        notifications={unifiedNotifications}
        readIds={readNotificationSet}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onResetRead={handleResetReadNotifications}
        onJumpToModule={(nav) => {
          handleNavigateToNav(nav);
          setNotificationDrawerOpen(false);
        }}
        onOpenOutageHub={
          activeRole !== 'client'
            ? () => {
                setNotificationDrawerOpen(false);
                setOutageHubTab('outage');
                setOutageHubOpen(true);
              }
            : undefined
        }
        onNotify={showNotice}
      />

      {/* Global POP Outage Broadcast & Shift Handover Log Drawer */}
      {activeRole !== 'client' && (
        <OutageAndHandoverDrawer
          open={outageHubOpen}
          initialTab={outageHubTab}
          onClose={() => setOutageHubOpen(false)}
          token={authToken || null}
          role={activeRole}
          popStations={popStations}
          outages={opsOutages}
          handovers={opsHandovers}
          onUpdated={(next) => {
            if (next.outages) setOpsOutages(next.outages);
            if (next.handovers) setOpsHandovers(next.handovers);
          }}
          onNotify={showNotice}
          onRequireAuth={() => handleOpenAuth(activeRole)}
        />
      )}

      {/* Conflict-Free Keyboard Shortcuts Guide Modal */}
      <KeyboardShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        activeRole={activeRole}
        isSuperAdmin={isSuperAdmin}
      />

      {/* 10-Slide Widescreen Executive Presentation & PDF Exporter */}
      <ExecutivePresentationModal
        open={presentationModalOpen}
        onClose={() => setPresentationModalOpen(false)}
        defaultCompanyName={
          resolvedTenantBrand?.companyName ||
          effectiveData?.ispProfile?.companyName ||
          'ALOBD Ltd'
        }
        defaultPresenterName={session?.actorName || 'Head of Operations'}
        defaultHotline={effectiveData?.ispProfile?.hotline || '16715'}
        defaultEmail={effectiveData?.ispProfile?.supportEmail || 'info@alobd.com'}
        defaultPortalUrl={effectiveData?.ispProfile?.portalUrl || 'portal.alobd.com'}
        metrics={{
          totalSubscribers: (effectiveData?.subscribers || []).length,
          activeSubscribers: (effectiveData?.subscribers || []).filter((s) => s.status === 'Active')
            .length,
          popCount: (effectiveData?.popStations || []).length,
          routerCount: (effectiveData?.routers || []).length,
          oltCount: (effectiveData?.olts || []).length,
          splitterCount: (effectiveData?.splitters || []).length,
          resellerCount:
            (effectiveData?.staff || []).filter((s) => s.role === 'reseller').length ||
            (effectiveData?.reseller ? 1 : 0),
          monthlyRevenueBdt: (effectiveData?.subscribers || []).reduce(
            (sum, s) => sum + (s.status === 'Active' ? s.monthlyFee || 0 : 0),
            0
          ),
          opticalHealthyPct: (() => {
            const subs = effectiveData?.subscribers || [];
            if (subs.length === 0) return 96;
            const healthy = subs.filter((s) => s.opticalHealth === 'Optimal').length;
            return Math.round((healthy / subs.length) * 100);
          })(),
          openTicketsCount: (effectiveData?.tickets || []).filter((t) => t.status !== 'Resolved')
            .length,
          packagesCount: (effectiveData?.packages || []).length,
        }}
        onNotify={showNotice}
      />

      {/* In-Demo 1-Click SaaS Portal License Order & Checkout Modal */}
      <PackageOrderModal
        open={packageOrderModalOpen}
        onClose={() => setPackageOrderModalOpen(false)}
        vendorBrandName={
          resolvedTenantBrand?.companyName ||
          effectiveData?.ispProfile?.companyName ||
          'ALOBD Ltd'
        }
        hotline={effectiveData?.ispProfile?.hotline || '16715'}
        onNotify={showNotice}
      />

      {/* Role-Aware Mobile Bottom Action Bar (4 ergonomic touch targets) */}
      <MobileBottomActionBar
        activeRole={activeRole}
        activeNav={activeNav}
        unreadAlertsCount={unreadNotificationsCount}
        activeOutagesCount={activeOutagesCount}
        onNavigate={handleNavigateToNav}
        onOpenSearch={() => {
          setCommandPaletteOpen(false);
          setQuickSearchOpen(true);
        }}
        onOpenNotifications={() => setNotificationDrawerOpen(true)}
        onOpenOutageHub={() => {
          setOutageHubTab(activeOutagesCount > 0 ? 'outage' : 'handover');
          setOutageHubOpen(true);
        }}
        onOpenPayBill={() => {
          setPaymentUserId(activeRole === 'client' ? previewUserId : 'FC-1001');
          setPaymentModalOpen(true);
        }}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Global PWA Offline Indicator & Field Sync Queue */}
      <OfflineIndicator
        token={authToken || undefined}
        role={activeRole}
        onNotify={showNotice}
        onSynced={handleRefresh}
      />

      {masterOwnerBridgeActive && (
        <button
          type="button"
          onClick={() => {
            setMasterOwnerBridgeActive(false);
            setIigBridgeToken('');
            setIsIigPortalRoute(false);
            setIsMasterOwnerRoute(true);
            pushCustomPath('/master-owner');
          }}
          className="fixed bottom-20 right-4 z-50 inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-slate-950/95 px-4 py-2 text-xs font-bold text-amber-300 shadow-lg shadow-amber-500/15 backdrop-blur hover:bg-amber-500/20 lg:bottom-5"
        >
          <span>← Back to Master Owner</span>
        </button>
      )}
    </div>
  );
}
