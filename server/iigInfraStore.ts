import fs from 'fs';
import path from 'path';

export interface IigPortalInfraSnapshot {
  portalId: string;
  devices: unknown[];
  ipamPools: unknown[];
  asnPeers: unknown[];
  updatedAt: string;
  updatedBy: string;
}

interface IigInfraStoreFile {
  portals: Record<string, IigPortalInfraSnapshot>;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'iig-infra-store.json');

export function normalizeInfraPortalId(portalId?: string | null): string {
  const cleaned = (portalId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  return cleaned || 'primary-iig-portal';
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): IigInfraStoreFile {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<IigInfraStoreFile>;
      return {
        portals: parsed.portals && typeof parsed.portals === 'object' ? parsed.portals : {},
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fall back to empty store
  }
  const initial: IigInfraStoreFile = {
    portals: {},
    updatedAt: new Date().toISOString(),
  };
  saveStore(initial);
  return initial;
}

function saveStore(data: IigInfraStoreFile): void {
  ensureDir();
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getPortalInfraSnapshot(portalId?: string | null): IigPortalInfraSnapshot | null {
  const key = normalizeInfraPortalId(portalId);
  const store = loadStore();
  return store.portals[key] || null;
}

export function upsertPortalInfraSnapshot(
  portalId: string,
  patch: Partial<{
    devices: unknown[];
    ipamPools: unknown[];
    asnPeers: unknown[];
  }>,
  actorName = 'System Engineer'
): IigPortalInfraSnapshot {
  const key = normalizeInfraPortalId(portalId);
  const store = loadStore();
  const prev = store.portals[key] || {
    portalId: key,
    devices: [],
    ipamPools: [],
    asnPeers: [],
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };

  const next: IigPortalInfraSnapshot = {
    portalId: key,
    devices: Array.isArray(patch.devices) ? patch.devices.slice(0, 300) : prev.devices,
    ipamPools: Array.isArray(patch.ipamPools) ? patch.ipamPools.slice(0, 400) : prev.ipamPools,
    asnPeers: Array.isArray(patch.asnPeers) ? patch.asnPeers.slice(0, 300) : prev.asnPeers,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };

  store.portals[key] = next;
  saveStore(store);
  return next;
}
