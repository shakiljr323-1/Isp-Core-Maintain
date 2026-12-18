import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { OfflineSyncQueueItem } from '../api/client';
import { useOfflineSyncQueue } from '../hooks/useOfflineSyncQueue';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PortalRole } from '../types';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Automatically suppress when running inside an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  if (canPromptNative) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/50 bg-amber-400/15 font-semibold text-amber-300 transition-colors hover:bg-amber-400/25 ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/45 bg-slate-900 font-medium text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-semibold">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-slate-300">
                <li>
                  1. Tap the <strong className="text-white">Share</strong> button in the Safari
                  toolbar.
                </li>
                <li>
                  2. Scroll down and choose{' '}
                  <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong className="text-white">Add</strong> to launch in full-screen app
                  mode with offline job-sheet caching.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-slate-800 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

interface OfflineIndicatorProps {
  token?: string;
  role?: PortalRole;
  onNotify?: (msg: string) => void;
  onSynced?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  token,
  role,
  onNotify,
  onSynced,
}) => {
  const { isOnline, queue, syncing, addQueueItem, removeQueueItem, syncNow } = useOfflineSyncQueue(
    token,
    (msg) => {
      onNotify?.(msg);
      onSynced?.();
    }
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [kind, setKind] = useState<OfflineSyncQueueItem['kind']>('Fiber Cut Update');
  const [targetRef, setTargetRef] = useState('FC-1001');
  const [detail, setDetail] = useState('');
  const [amountBdt, setAmountBdt] = useState('');

  const isFieldEligible =
    role === 'engineer' ||
    role === 'reseller' ||
    role === 'noc' ||
    role === 'admin' ||
    role === 'system';

  if (isOnline && queue.length === 0 && !drawerOpen) return null;

  function handleAddOfflineDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!detail.trim()) return;
    addQueueItem({
      kind,
      targetRef: targetRef.trim() || 'FIELD-OPS',
      detail: detail.trim(),
      amountBdt: kind === 'Cash Collection Receipt' ? Number(amountBdt) || 0 : undefined,
    });
    setDetail('');
    setAmountBdt('');
    onNotify?.(
      isOnline
        ? 'Queued field update — syncing automatically...'
        : 'Saved to local Offline Queue — will auto-sync once signal returns.'
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2">
      {drawerOpen && (
        <div className="w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-700 bg-[#0b1220] p-4 text-xs text-slate-100 shadow-2xl space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2 font-bold text-white">
              <CloudUpload className="h-4 w-4 text-cyan-400" />
              <span>Field Offline Sync Queue ({queue.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close offline queue"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070b14] px-3 py-2 text-[11px]">
            <span className={isOnline ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
              {isOnline ? 'Online · Auto-Replay Armed' : 'Offline · Storing Locally'}
            </span>
            {queue.length > 0 && isOnline && token && (
              <button
                type="button"
                disabled={syncing}
                onClick={() => void syncNow()}
                className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            )}
          </div>

          {isFieldEligible && (
            <form onSubmit={handleAddOfflineDraft} className="space-y-2 rounded-xl border border-slate-800 bg-[#070b14] p-3">
              <div className="text-[11px] font-semibold text-slate-300">
                Queue Field Job / Cash Receipt
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as OfflineSyncQueueItem['kind'])}
                  className="rounded-lg border border-slate-700 bg-[#0b1220] px-2 py-1.5 text-[11px] text-white"
                >
                  <option value="Fiber Cut Update">Fiber Cut Update</option>
                  <option value="Ticket Note">Ticket Note</option>
                  <option value="Cash Collection Receipt">Cash Collection</option>
                  <option value="ONU Swap">ONU Swap</option>
                </select>
                <input
                  type="text"
                  value={targetRef}
                  onChange={(e) => setTargetRef(e.target.value)}
                  placeholder="Sub ID / TJ Box"
                  className="rounded-lg border border-slate-700 bg-[#0b1220] px-2 py-1.5 font-mono text-[11px] text-white"
                />
              </div>
              {kind === 'Cash Collection Receipt' && (
                <input
                  type="number"
                  min={1}
                  value={amountBdt}
                  onChange={(e) => setAmountBdt(e.target.value)}
                  placeholder="Collected BDT Amount"
                  className="w-full rounded-lg border border-slate-700 bg-[#0b1220] px-2.5 py-1.5 font-mono text-[11px] text-white"
                />
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="Splice loss, note, or cash slip..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0b1220] px-2.5 py-1.5 text-[11px] text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  <Plus className="h-3 w-3" />
                  <span>Queue</span>
                </button>
              </div>
            </form>
          )}

          {queue.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-3 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>All field updates synced to server.</span>
            </div>
          ) : (
            <div className="max-h-44 space-y-1.5 overflow-y-auto">
              {queue.map((item) => (
                <div
                  key={item.clientQueueId}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-[#070b14] p-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-amber-200">
                      {item.kind} · <span className="font-mono text-cyan-300">{item.targetRef}</span>
                    </div>
                    <div className="truncate text-slate-300">
                      {item.detail}
                      {item.amountBdt ? ` · ৳${item.amountBdt.toLocaleString()}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQueueItem(item.clientQueueId)}
                    aria-label="Discard queued item"
                    className="rounded p-1 text-slate-500 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen((prev) => !prev)}
        role="status"
        aria-live="polite"
        className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg transition ${
          !isOnline
            ? 'border-amber-400/45 bg-amber-950/95 text-amber-100 hover:bg-amber-900/95'
            : 'border-cyan-400/45 bg-[#0b1220]/95 text-cyan-100 hover:border-cyan-300'
        }`}
      >
        {!isOnline ? (
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        ) : (
          <CloudUpload className={`h-3.5 w-3.5 shrink-0 text-cyan-300 ${syncing ? 'animate-pulse' : ''}`} />
        )}
        <span>
          {!isOnline
            ? `Offline Mode (${queue.length} queued)`
            : syncing
              ? `Syncing ${queue.length} field update(s)...`
              : `${queue.length} Field Update(s) Queued`}
        </span>
      </button>
    </div>
  );
};

