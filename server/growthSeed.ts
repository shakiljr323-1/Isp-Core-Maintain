import type {
  ClientReferralRecord,
  FeatureFlagsConfig,
  NocHandoverLog,
  NocShiftEntry,
  PopExpansionScenario,
  SlaCompensationEvent,
  TurboBoostRequest,
} from './types.ts';

export function createDefaultFeatureFlags(): FeatureFlagsConfig {
  return {
    slaCompensatorEnabled: true,
    qrAssetTagsEnabled: true,
    nocShiftHandoverEnabled: true,
    clientSelfDiagnosticsEnabled: true,
    clientReferralRewardsEnabled: true,
    clientTurboBoostEnabled: true,
    expansionRoiSimulatorEnabled: true,
    ddosBgpShieldEnabled: true,
    ipamCgnatManagerEnabled: true,
    iptvVoipMonitorEnabled: true,
    popEnergyFuelEnabled: true,
    configDriftAuditorEnabled: true,
    publicShowcaseEnabled: true,
    saasSalesCrmEnabled: true,
    salesPitchBroadcasterEnabled: true,
    perTenantModulesEnabled: true,
    saasInvoicingGraceEnabled: true,
    channelPartnersEnabled: true,
    clientOnboardingTrackerEnabled: true,
    btrcCompliancePackEnabled: true,
    otdrFaultLocatorEnabled: true,
    bgpRpkiWatchdogEnabled: true,
    oltFirmwareRolloutEnabled: true,
    franchiseSettlementEnabled: true,
    hardwareRmaTrackerEnabled: true,
    masterB2bSupportOverageEnabled: true,
    updatedBy: 'Head of Operations',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultSlaCompensations(): SlaCompensationEvent[] {
  const now = Date.now();
  return [
    {
      id: 'sla-comp-01',
      popId: 'pop-mirpur-01',
      popName: 'Dhaka Core — Mirpur-10 NOC POP',
      incidentTitle: 'Road-widening NTTN 24-Core Trunk Cut (Pallabi Link)',
      downtimeHours: 3.5,
      validityExtensionDays: 2,
      corporateCreditPct: 5,
      affectedSubscribersCount: 6,
      totalCreditValueBdt: 1450,
      appliedBy: 'Head of Operations',
      createdAt: new Date(now - 5 * 86400_000).toISOString(),
    },
  ];
}

export function createDefaultNocShiftRoster(): NocShiftEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'shift-morning',
      shiftName: 'Morning (08:00-16:00)',
      nocOperatorName: 'Sadia Afrin (NOC-01)',
      nocPhone: '01711-220011',
      onCallFieldEngineer: 'Rafiqul Islam (ENG-04)',
      fieldPhone: '01711-445504',
      popCoverage: 'Mirpur-10, Uttara, Gazipur',
      status: 'On Duty',
      updatedAt: now,
    },
    {
      id: 'shift-evening',
      shiftName: 'Evening (16:00-00:00)',
      nocOperatorName: 'Tariqul Hasan (NOC-02)',
      nocPhone: '01711-220022',
      onCallFieldEngineer: 'Mahmudul Karim (ENG-07)',
      fieldPhone: '01819-778807',
      popCoverage: 'Gulshan, Banani, Dhanmondi',
      status: 'Standby',
      updatedAt: now,
    },
    {
      id: 'shift-night',
      shiftName: 'Night (00:00-08:00)',
      nocOperatorName: 'Nayeem Ahmed (NOC-03)',
      nocPhone: '01911-334499',
      onCallFieldEngineer: 'Emergency Fiber Splicing Van #1',
      fieldPhone: '01700-991100',
      popCoverage: 'All National Core & BDIX POPs',
      status: 'Off Shift',
      updatedAt: now,
    },
  ];
}

export function createDefaultNocHandoverLogs(): NocHandoverLog[] {
  const now = Date.now();
  return [
    {
      id: 'hnd-01',
      fromShift: 'Night (00:00-08:00)',
      toShift: 'Morning (08:00-16:00)',
      outgoingEngineer: 'Nayeem Ahmed (NOC-03)',
      openCriticalTickets: 2,
      lowBatteryPops: 'Gazipur POP UPS at 64% (mains restored at 06:40 AM)',
      pendingInstallsCount: 3,
      handoverNotes:
        'GPON 0/3 Mirpur optical splice completed at 02:45 AM; monitor SPL-PAL-B Rx dBm for 4 hours. Two corporate SLA tickets awaiting morning field dispatch.',
      acknowledgedBy: 'Sadia Afrin (NOC-01)',
      acknowledgedAt: new Date(now - 3 * 3600_000).toISOString(),
      createdAt: new Date(now - 3.5 * 3600_000).toISOString(),
    },
  ];
}

export function createDefaultReferralRecords(): ClientReferralRecord[] {
  const now = Date.now();
  return [
    {
      id: 'ref-01',
      referrerUserId: 'U-1001',
      referrerName: 'Tanvir Hossain',
      referralCode: 'REF-U1001-ALO',
      friendName: 'Kamrul Hasan',
      friendPhone: '01715-889900',
      rewardBdt: 150,
      status: 'Credited',
      createdAt: new Date(now - 10 * 86400_000).toISOString(),
      creditedAt: new Date(now - 8 * 86400_000).toISOString(),
    },
  ];
}

export function createDefaultTurboBoostRequests(): TurboBoostRequest[] {
  return [];
}

export function createDefaultExpansionScenarios(): PopExpansionScenario[] {
  return [
    {
      id: 'roi-01',
      popProposedName: 'Narayanganj Chashara New GPON POP',
      district: 'Narayanganj',
      capexBdt: 850000,
      monthlyOpexBdt: 145000,
      avgArpuBdt: 1050,
      targetSubscribers12m: 320,
      breakEvenSubscribers: 139,
      paybackMonths: 8.6,
      netProfit12mBdt: 782000,
      netProfit24mBdt: 3074000,
      createdBy: 'Head of Operations',
      createdAt: new Date().toISOString(),
    },
  ];
}
