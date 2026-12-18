import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { PortalRole } from './types.ts';

export type OutageSeverity = 'Critical' | 'Degraded' | 'Maintenance';
export type ShiftWindow =
  | 'Morning (08:00-16:00)'
  | 'Evening (16:00-00:00)'
  | 'Night (00:00-08:00)';
export type HandoverPriority = 'Urgent' | 'Normal' | 'FYI';

export interface PopOutageBroadcast {
  id: string;
  popId: string;
  popName: string;
  zone: string;
  severity: OutageSeverity;
  title: string;
  message: string;
  etaMinutes: number;
  affectedCount: number;
  smsQueuedCount: number;
  showOnClientPortal: boolean;
  showOnCallCenter: boolean;
  status: 'Active' | 'Resolved';
  createdBy: string;
  createdByRole: PortalRole;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ShiftHandoverNote {
  id: string;
  shift: ShiftWindow;
  priority: HandoverPriority;
  title: string;
  details: string;
  popName: string;
  status: 'Open' | 'Done';
  authorName: string;
  authorRole: PortalRole;
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

export interface OpsControlHubState {
  outages: PopOutageBroadcast[];
  handovers: ShiftHandoverNote[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const HUB_FILE = path.join(DATA_DIR, 'ops_control_hub.json');

function buildInitialState(): OpsControlHubState {
  const now = new Date();
  const h1 = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
  const h2 = new Date(now.getTime() - 5 * 3600 * 1000).toISOString();
  return {
    outages: [],
    handovers: [
      {
        id: 'shn-seed-01',
        shift: 'Morning (08:00-16:00)',
        priority: 'Urgent',
        title: 'Monitor Mirpur-POP-02 SFP+ optical attenuation (-22.1 dBm)',
        details:
          'Optical Rx dropped 2.4 dB overnight on sfp-sfpplus1-OLT. Field splicing team scheduled to inspect TJ Box #14 at 14:30 BST; keep Call Center informed if LOS triggers.',
        popName: 'Mirpur Core POP',
        status: 'Open',
        authorName: 'Tariqul Islam (NOC Lead)',
        authorRole: 'noc',
        createdAt: h1,
      },
      {
        id: 'shn-seed-02',
        shift: 'Night (00:00-08:00)',
        priority: 'Normal',
        title: 'Verify bKash webhook auto-reconnect queue after 03:00 billing cycle',
        details:
          'All 3 MikroTik CCR AES-256 cloud backups completed cleanly. Follow up on 2 pending corporate DIA installations in Banani zone.',
        popName: 'All POPs (National)',
        status: 'Open',
        authorName: 'Mehedi Hasan (Shift Engr)',
        authorRole: 'admin',
        createdAt: h2,
      },
    ],
    updatedAt: now.toISOString(),
  };
}

export function loadOpsControlHubState(): OpsControlHubState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(HUB_FILE)) {
      const initial = buildInitialState();
      saveOpsControlHubState(initial);
      return initial;
    }
    const raw = fs.readFileSync(HUB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<OpsControlHubState>;
    return {
      outages: Array.isArray(parsed.outages) ? parsed.outages : [],
      handovers: Array.isArray(parsed.handovers) ? parsed.handovers : buildInitialState().handovers,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return buildInitialState();
  }
}

export function saveOpsControlHubState(state: OpsControlHubState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = new Date().toISOString();
  const tmpFile = `${HUB_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, HUB_FILE);
}
