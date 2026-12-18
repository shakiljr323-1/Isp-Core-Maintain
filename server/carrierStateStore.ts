import fs from 'fs';
import path from 'path';

export const ALLOWED_CARRIER_SYNC_KEYS = [
  'fibercore_dark_fiber_leasing_v1',
  'fibercore_pop_colocation_racks_v1',
  'fibercore_wholesale_subisp_v1',
  'fibercore_upstream_capacity_pool_v1',
  'fibercore_corporate_dia_v1',
  'fibercore_ip_compliance_vault_v1',
  'fibercore_smart_bw_shaper_v1',
  'fibercore_sla_contract_vault_v1',
  'fibercore_bgp_peering_orchestrator_v1',
  'fibercore_fiber_cut_dispatch_v1',
  'fibercore_executive_pnl_v1',
] as const;

export type CarrierSyncKey = (typeof ALLOWED_CARRIER_SYNC_KEYS)[number];

const ALLOWED_KEY_SET = new Set<string>(ALLOWED_CARRIER_SYNC_KEYS);
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB per module key safety cap

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'carrier_modules_state.json');

export interface CarrierSyncedEntry {
  rawJson: string;
  updatedAt: string;
  updatedBy: string;
  revision: number;
}

interface CarrierStateDiskFormat {
  version: 1;
  updatedAt: string;
  entries: Partial<Record<CarrierSyncKey, CarrierSyncedEntry>>;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function isValidCarrierSyncKey(key: string): key is CarrierSyncKey {
  return ALLOWED_KEY_SET.has(key);
}

function loadCarrierStore(): CarrierStateDiskFormat {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      entries: {},
    };
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CarrierStateDiskFormat>;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
    };
  } catch {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      entries: {},
    };
  }
}

function saveCarrierStoreAtomic(store: CarrierStateDiskFormat): void {
  ensureDataDir();
  const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, STORE_FILE);
}

function validateJsonString(rawJson: unknown): string {
  if (typeof rawJson !== 'string' || rawJson.length === 0) {
    throw new Error('Module state payload must be a non-empty JSON string.');
  }
  if (Buffer.byteLength(rawJson, 'utf8') > MAX_PAYLOAD_BYTES) {
    throw new Error('Module state payload exceeds 2MB safety limit.');
  }
  // Ensure payload is valid JSON before storing
  JSON.parse(rawJson);
  return rawJson;
}

export function getAllCarrierSyncedStates(): {
  updatedAt: string;
  syncedModuleCount: number;
  entries: Partial<Record<CarrierSyncKey, CarrierSyncedEntry>>;
} {
  const store = loadCarrierStore();
  return {
    updatedAt: store.updatedAt,
    syncedModuleCount: Object.keys(store.entries).length,
    entries: store.entries,
  };
}

export function putCarrierSyncedState(
  key: string,
  rawJson: unknown,
  actorName: string
): CarrierSyncedEntry {
  if (!isValidCarrierSyncKey(key)) {
    throw new Error('Unsupported module sync key.');
  }
  const validated = validateJsonString(rawJson);
  const store = loadCarrierStore();
  const existing = store.entries[key];
  const nowIso = new Date().toISOString();

  const nextEntry: CarrierSyncedEntry = {
    rawJson: validated,
    updatedAt: nowIso,
    updatedBy: actorName || 'System Admin',
    revision: (existing?.revision || 0) + 1,
  };

  store.entries[key] = nextEntry;
  store.updatedAt = nowIso;
  saveCarrierStoreAtomic(store);
  return nextEntry;
}

export function bootstrapCarrierSyncedStates(
  incomingEntries: Record<string, unknown>,
  actorName: string
): {
  seededKeys: string[];
  updatedAt: string;
  entries: Partial<Record<CarrierSyncKey, CarrierSyncedEntry>>;
} {
  const store = loadCarrierStore();
  const seededKeys: string[] = [];
  const nowIso = new Date().toISOString();

  if (incomingEntries && typeof incomingEntries === 'object') {
    for (const [key, value] of Object.entries(incomingEntries)) {
      if (!isValidCarrierSyncKey(key)) continue;
      // Never overwrite an already server-synced module during bootstrap; only seed missing ones
      if (store.entries[key]) continue;
      try {
        const validated = validateJsonString(value);
        store.entries[key] = {
          rawJson: validated,
          updatedAt: nowIso,
          updatedBy: actorName || 'Initial Sync',
          revision: 1,
        };
        seededKeys.push(key);
      } catch {
        // Ignore malformed local browser drafts
      }
    }
  }

  if (seededKeys.length > 0) {
    store.updatedAt = nowIso;
    saveCarrierStoreAtomic(store);
  }

  return {
    seededKeys,
    updatedAt: store.updatedAt,
    entries: store.entries,
  };
}
