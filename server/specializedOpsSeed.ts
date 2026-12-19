import crypto from 'crypto';
import type {
  IspDatabase,
  OfficeCctvArchiveState,
  RechargeReversalAuditEntry,
  SipAiCallCenterState,
  StaffPinGpsPolicyState,
} from './types.ts';

export function hashClockOutPin(pin: string): string {
  const salt = 'fibercore-staff-clockout-pin-v1';
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

export function verifyClockOutPin(pin: string, expectedHash: string): boolean {
  if (!pin || !expectedHash) return false;
  try {
    const derived = Buffer.from(hashClockOutPin(pin), 'hex');
    const target = Buffer.from(expectedHash, 'hex');
    if (derived.length !== target.length) return false;
    return crypto.timingSafeEqual(derived, target);
  } catch {
    return false;
  }
}

export function createSeedOfficeCctvState(): OfficeCctvArchiveState {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

  return {
    storageQuotaGb: 250,
    cameras: [
      {
        id: 'cam-noc-01',
        name: 'NOC Operations Floor PTZ',
        location: 'Head Office · Level 4 NOC',
        protocol: 'HLS',
        streamUrl: 'https://cctv-edge.alobd.net/hls/noc-floor-01/index.m3u8',
        resolution: '4K UHD',
        fps: 30,
        bitrateKbps: 4200,
        status: 'Live',
        ptzCapable: true,
        panDeg: 18,
        tiltDeg: -12,
        zoomLevel: 1.4,
        audioEnabled: true,
        autoRecordMotion: true,
        lastMotionAt: iso(4),
      },
      {
        id: 'cam-rack-02',
        popId: 'pop-mirpur-01',
        name: 'Core BNG & OLT Server Rack',
        location: 'Mirpur-10 Core POP · Rack Room A',
        protocol: 'RTSP',
        streamUrl: 'rtsp://10.20.99.12:554/Streaming/Channels/101',
        resolution: '1080p HD',
        fps: 25,
        bitrateKbps: 2600,
        status: 'Recording',
        ptzCapable: true,
        panDeg: -45,
        tiltDeg: -8,
        zoomLevel: 1.0,
        audioEnabled: false,
        autoRecordMotion: true,
        lastMotionAt: iso(17),
      },
      {
        id: 'cam-cash-03',
        name: 'Billing Cash Counter & Reception',
        location: 'Head Office · Ground Floor Desk',
        protocol: 'HLS',
        streamUrl: 'https://cctv-edge.alobd.net/hls/cash-desk-03/index.m3u8',
        resolution: '1080p HD',
        fps: 25,
        bitrateKbps: 2400,
        status: 'Live',
        ptzCapable: true,
        panDeg: 0,
        tiltDeg: -15,
        zoomLevel: 1.2,
        audioEnabled: true,
        autoRecordMotion: true,
        lastMotionAt: iso(2),
      },
      {
        id: 'cam-pop-04',
        popId: 'pop-uttara-01',
        name: 'Uttara POP Battery & Generator Bay',
        location: 'Uttara Sector-7 POP · Power Vault',
        protocol: 'RTSP',
        streamUrl: 'rtsp://10.20.99.24:554/Streaming/Channels/101',
        resolution: '1080p HD',
        fps: 20,
        bitrateKbps: 1850,
        status: 'Live',
        ptzCapable: false,
        panDeg: 0,
        tiltDeg: -10,
        zoomLevel: 1.0,
        audioEnabled: false,
        autoRecordMotion: true,
        lastMotionAt: iso(58),
      },
      {
        id: 'cam-gulshan-05',
        popId: 'pop-gulshan-01',
        name: 'Gulshan-2 Fiber Patch & OLT Bay',
        location: 'Gulshan POP · Floor 3 Core Cabinet',
        protocol: 'HLS',
        streamUrl: 'https://cctv-edge.alobd.net/hls/gulshan-pop-05/index.m3u8',
        resolution: '1080p HD',
        fps: 25,
        bitrateKbps: 2200,
        status: 'Live',
        ptzCapable: true,
        panDeg: 12,
        tiltDeg: -6,
        zoomLevel: 1.1,
        audioEnabled: false,
        autoRecordMotion: true,
        lastMotionAt: iso(11),
      },
    ],
    clips: [
      {
        id: 'clip-1001',
        cameraId: 'cam-rack-02',
        cameraName: 'Core BNG & OLT Server Rack',
        location: 'Mirpur-10 Core POP · Rack Room A',
        trigger: 'POP Door Open',
        recordedAt: iso(17),
        durationSec: 185,
        sizeMb: 68.4,
        resolution: '1080p HD',
        retentionDays: 30,
      },
      {
        id: 'clip-1002',
        cameraId: 'cam-cash-03',
        cameraName: 'Billing Cash Counter & Reception',
        location: 'Head Office · Ground Floor Desk',
        trigger: 'Motion Detected',
        recordedAt: iso(42),
        durationSec: 120,
        sizeMb: 44.2,
        resolution: '1080p HD',
        retentionDays: 30,
      },
      {
        id: 'clip-1003',
        cameraId: 'cam-noc-01',
        cameraName: 'NOC Operations Floor PTZ',
        location: 'Head Office · Level 4 NOC',
        trigger: 'Scheduled Backup',
        recordedAt: iso(115),
        durationSec: 600,
        sizeMb: 312.5,
        resolution: '4K UHD',
        retentionDays: 14,
      },
      {
        id: 'clip-1004',
        cameraId: 'cam-pop-04',
        cameraName: 'Uttara POP Battery & Generator Bay',
        location: 'Uttara Sector-7 POP · Power Vault',
        trigger: 'Motion Detected',
        recordedAt: iso(210),
        durationSec: 95,
        sizeMb: 28.9,
        resolution: '1080p HD',
        retentionDays: 30,
      },
    ],
    updatedAt: new Date(now).toISOString(),
  };
}

export function createSeedSipAiCallCenterState(): SipAiCallCenterState {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

  return {
    enabled: true,
    sipServer: 'sip-gw1.btcl-iptsp.net.bd',
    sipPort: 5060,
    transport: 'UDP',
    usernameHotline: '09611671500',
    sipPasswordStored: '',
    bengaliVoice: 'bn-BD-NabanitaNeural',
    greetingPromptBn:
      'আসসালামু আলাইকুম, ALOBD Ltd ব্রডব্যান্ড সাপোর্টে স্বাগতম। আপনার ইন্টারনেট লাইন বন্ধ থাকলে বা লাল বাতি জ্বললে বলুন, আমি সাথে সাথে এনওসি টিমকে জানিয়ে দিচ্ছি।',
    autoCreateTicketOnLineDown: true,
    autoDispatchWhatsapp: true,
    selectedWhatsappGroupId: 'wa-grp-mirpur',
    whatsappGroups: [
      {
        id: 'wa-grp-mirpur',
        name: 'Mirpur NOC Emergency & Fiber Squad',
        groupJid: '120363044819201421@g.us',
        zoneScope: 'Mirpur-10 / Pallabi / Kazipara',
        memberCount: 18,
        active: true,
      },
      {
        id: 'wa-grp-uttara',
        name: 'Uttara & Banani Field Restoration',
        groupJid: '120363044912334892@g.us',
        zoneScope: 'Uttara Sec 1–14 / Banani / Gulshan',
        memberCount: 14,
        active: true,
      },
      {
        id: 'wa-grp-core',
        name: '24/7 Core OLT & Line-Down Escalation',
        groupJid: '120363045108876210@g.us',
        zoneScope: 'All Zones · Priority P1',
        memberCount: 24,
        active: true,
      },
    ],
    dispatchLogs: [
      {
        id: 'wa-disp-1',
        ticketId: 'TKT-9041',
        groupId: 'wa-grp-mirpur',
        groupName: 'Mirpur NOC Emergency & Fiber Squad',
        zoneOlt: 'Mirpur-10 POP / VSOL-OLT-01 · PON 0/2',
        pppoeId: 'fc_tanvir_m10',
        mobile: '01711-234567',
        opticalDbm: -31.8,
        callerTranscriptBn: 'আমার রাউটারে লাল বাতি জ্বলছে, সকাল থেকে নেট পাচ্ছি না।',
        formattedMessage:
          '🚨 LINE-DOWN AUTO-DISPATCH\n[TKT-9041]\nZone/OLT: Mirpur-10 POP / VSOL-OLT-01 · PON 0/2\nPPPoE ID: fc_tanvir_m10\nMobile: 01711-234567\nOptical: -31.8 dBm (LOS)\nVoice AI Summary: ONU Red LOS reported via Bengali IVR.',
        source: 'Bengali AI Voice Call',
        status: 'Delivered',
        dispatchedAt: iso(24),
        dispatchedBy: 'Bengali AI IVR (bn-BD-NabanitaNeural)',
      },
      {
        id: 'wa-disp-2',
        ticketId: 'TKT-9038',
        groupId: 'wa-grp-uttara',
        groupName: 'Uttara & Banani Field Restoration',
        zoneOlt: 'Uttara-07 POP / BDCOM-GP3600 · PON 0/4',
        pppoeId: 'fc_farhana_u7',
        mobile: '01819-882311',
        opticalDbm: -27.4,
        formattedMessage:
          '🚨 LINE-DOWN AUTO-DISPATCH\n[TKT-9038]\nZone/OLT: Uttara-07 POP / BDCOM-GP3600 · PON 0/4\nPPPoE ID: fc_farhana_u7\nMobile: 01819-882311\nOptical: -27.4 dBm (Weak Signal)\nAction: Check TJ Box splice & drop cable.',
        source: 'Call Center Desk',
        status: 'Delivered',
        dispatchedAt: iso(78),
        dispatchedBy: 'CC-01 · Nusrat Jahan',
      },
    ],
    updatedAt: new Date(now).toISOString(),
  };
}

export function createSeedStaffSecurityPolicyState(): StaffPinGpsPolicyState {
  const now = Date.now();
  const defaultPin = '4829';
  return {
    pinLockEnabled: true,
    pinHash: hashClockOutPin(defaultPin),
    pinHintMasked: '•••• (Admin-issued 4–6 digit PIN)',
    activeShiftPinCode: defaultPin,
    activeShiftPinExpiresAt: new Date(now + 12 * 3600_000).toISOString(),
    gpsEnforcementDuringDuty: true,
    gpsOffAlerts: [
      {
        id: 'gps-alert-01',
        employeeId: 'emp-03',
        employeeCode: 'ENG-03',
        employeeName: 'Kamrul Hasan',
        department: 'Field Fiber & Splicing',
        phone: '01715-663201',
        lastKnownPop: 'Mirpur-10 Core POP',
        lastLat: 23.8074,
        lastLng: 90.3692,
        disabledAt: new Date(now - 14 * 60_000).toISOString(),
        acknowledged: false,
        reason: 'Android Location Services toggled OFF during active field shift',
      },
    ],
    updatedAt: new Date(now).toISOString(),
    updatedBy: 'Head of Operations',
  };
}

export function ensureSpecializedOpsState(db: IspDatabase): {
  officeCctv: OfficeCctvArchiveState;
  sipAiCallCenter: SipAiCallCenterState;
  rechargeReversals: RechargeReversalAuditEntry[];
  staffSecurityPolicy: StaffPinGpsPolicyState;
} {
  let dirty = false;
  if (!db.officeCctv) {
    db.officeCctv = createSeedOfficeCctvState();
    dirty = true;
  }
  if (!db.sipAiCallCenter) {
    db.sipAiCallCenter = createSeedSipAiCallCenterState();
    dirty = true;
  }
  if (!Array.isArray(db.rechargeReversals)) {
    db.rechargeReversals = [];
    dirty = true;
  }
  if (!db.staffSecurityPolicy) {
    db.staffSecurityPolicy = createSeedStaffSecurityPolicyState();
    dirty = true;
  }
  if (db.billingCycleConfig) {
    if (typeof db.billingCycleConfig.defaultFixedBillingDay !== 'number') {
      db.billingCycleConfig.defaultFixedBillingDay = 5;
      dirty = true;
    }
    if (typeof db.billingCycleConfig.resellerFixedBillingDay !== 'number') {
      db.billingCycleConfig.resellerFixedBillingDay = 10;
      dirty = true;
    }
    if (typeof db.billingCycleConfig.proRataAutoEnabled !== 'boolean') {
      db.billingCycleConfig.proRataAutoEnabled = true;
      dirty = true;
    }
  }
  // Ensure at least one corporate subscriber has VIP Postpaid & Real IP demoed cleanly
  if (Array.isArray(db.subscribers) && db.subscribers.length > 0) {
    const corp = db.subscribers.find((s) => s.connectionType === 'Corporate' || s.connectionType === 'Static');
    if (corp && corp.vipPostpaid === undefined) {
      corp.vipPostpaid = true;
      corp.realPublicIp = corp.realPublicIp || '103.145.120.44';
      corp.nat1to1Enabled = true;
      corp.vipNotes = 'Enterprise SLA 99.95% — Auto-disconnect protected';
      dirty = true;
    }
  }
  void dirty;
  return {
    officeCctv: db.officeCctv,
    sipAiCallCenter: db.sipAiCallCenter,
    rechargeReversals: db.rechargeReversals,
    staffSecurityPolicy: db.staffSecurityPolicy,
  };
}
