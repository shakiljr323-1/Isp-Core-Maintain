export const SYNCED_CARRIER_KEYS = [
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

const SYNCED_KEY_SET = new Set<string>(SYNCED_CARRIER_KEYS);

export interface CarrierSyncStatus {
  syncedModules: number;
  lastSyncedAt: string | null;
  syncing: boolean;
}

interface CarrierSyncResponse {
  updatedAt: string;
  syncedModuleCount?: number;
  entries: Record<
    string,
    {
      rawJson: string;
      updatedAt: string;
      updatedBy: string;
      revision: number;
    }
  >;
}

/**
 * Installs a transparent, zero-regression multi-PC server sync bridge for the 11
 * FTTx/Carrier/NOC/Executive modules. Existing local browser records are bootstrapped
 * to the server on first sign-in so nothing is lost, and subsequent edits automatically
 * sync across all logged-in staff computers.
 */
export function startCarrierCloudSyncBridge(
  token: string,
  onStatus?: (status: CarrierSyncStatus) => void
): () => void {
  if (typeof window === 'undefined' || !token || token.startsWith('demo-local-token:')) {
    return () => {};
  }

  let disposed = false;
  let internalHydrating = false;
  const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const lastKnownRevisions = new Map<string, number>();

  const emitStatus = (syncedModules: number, lastSyncedAt: string | null, syncing: boolean) => {
    if (!disposed) {
      onStatus?.({ syncedModules, lastSyncedAt, syncing });
    }
  };

  const applyServerEntries = (
    entries: CarrierSyncResponse['entries'],
    originalSetItem: (key: string, value: string) => void
  ) => {
    internalHydrating = true;
    try {
      for (const [key, entry] of Object.entries(entries || {})) {
        if (!SYNCED_KEY_SET.has(key) || !entry?.rawJson) continue;
        const prevRev = lastKnownRevisions.get(key) || 0;
        if (entry.revision > prevRev) {
          originalSetItem.call(window.localStorage, key, entry.rawJson);
          lastKnownRevisions.set(key, entry.revision);
        }
      }
    } finally {
      internalHydrating = false;
    }
  };

  const originalSetItem = Storage.prototype.setItem;

  const pushKeyToServer = async (key: string, rawJson: string) => {
    if (disposed) return;
    emitStatus(lastKnownRevisions.size, null, true);
    try {
      const res = await fetch(`/api/carrier-sync/state/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rawJson }),
      });
      if (res.ok) {
        const data = (await res.json()) as { entry?: { revision: number; updatedAt: string } };
        if (data.entry) {
          lastKnownRevisions.set(key, data.entry.revision);
          emitStatus(lastKnownRevisions.size, data.entry.updatedAt, false);
          return;
        }
      }
      emitStatus(lastKnownRevisions.size, new Date().toISOString(), false);
    } catch {
      emitStatus(lastKnownRevisions.size, null, false);
    }
  };

  // Intercept setItem strictly for allowlisted carrier/NOC keys
  Storage.prototype.setItem = function patchedSetItem(key: string, value: string): void {
    originalSetItem.call(this, key, value);
    if (this === window.localStorage && !internalHydrating && SYNCED_KEY_SET.has(key)) {
      const prevTimer = debounceTimers.get(key);
      if (prevTimer) clearTimeout(prevTimer);
      debounceTimers.set(
        key,
        setTimeout(() => {
          debounceTimers.delete(key);
          void pushKeyToServer(key, String(value));
        }, 550)
      );
    }
  };

  const pullAndBootstrap = async (initial: boolean) => {
    if (disposed) return;
    emitStatus(lastKnownRevisions.size, null, true);
    try {
      const res = await fetch('/api/carrier-sync/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        emitStatus(lastKnownRevisions.size, null, false);
        return;
      }
      const serverData = (await res.json()) as CarrierSyncResponse;
      applyServerEntries(serverData.entries, originalSetItem);

      if (initial) {
        // Seed any local-only modules to server so nothing is ever lost
        const toSeed: Record<string, string> = {};
        for (const key of SYNCED_CARRIER_KEYS) {
          if (!serverData.entries?.[key]) {
            const localVal = window.localStorage.getItem(key);
            if (localVal && localVal.trim().length > 0) {
              toSeed[key] = localVal;
            }
          }
        }
        if (Object.keys(toSeed).length > 0) {
          const bootRes = await fetch('/api/carrier-sync/bootstrap', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ entries: toSeed }),
          });
          if (bootRes.ok) {
            const bootData = (await bootRes.json()) as CarrierSyncResponse;
            applyServerEntries(bootData.entries, originalSetItem);
            emitStatus(Object.keys(bootData.entries || {}).length, bootData.updatedAt, false);
            return;
          }
        }
      }

      emitStatus(Object.keys(serverData.entries || {}).length, serverData.updatedAt, false);
    } catch {
      emitStatus(lastKnownRevisions.size, null, false);
    }
  };

  void pullAndBootstrap(true);
  const pollHandle = setInterval(() => {
    void pullAndBootstrap(false);
  }, 30 * 1000);

  return () => {
    disposed = true;
    clearInterval(pollHandle);
    debounceTimers.forEach((t) => clearTimeout(t));
    debounceTimers.clear();
    Storage.prototype.setItem = originalSetItem;
  };
}
