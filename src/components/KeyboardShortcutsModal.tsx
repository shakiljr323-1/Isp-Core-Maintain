import React from 'react';
import { Keyboard, X } from 'lucide-react';
import type { PortalRole } from '../types';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  activeRole: PortalRole;
  isSuperAdmin: boolean;
}

const PORTAL_SHORTCUTS = [
  { key: 'Alt + 1', label: 'Head Ops (/head)' },
  { key: 'Alt + 2', label: 'System Engr (/system-engr)' },
  { key: 'Alt + 3', label: 'NOC Desk (/noc)' },
  { key: 'Alt + 4', label: 'Field Engineer (/engineer)' },
  { key: 'Alt + 5', label: 'Call Center (/call-center)' },
  { key: 'Alt + 6', label: 'Zone Reseller (/reseller)' },
  { key: 'Alt + 7', label: 'Marketing (/marketing)' },
  { key: 'Alt + 8', label: 'Client Portal (/client)' },
  { key: 'Alt + 9', label: 'Account Team (/accounts)' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
  activeRole,
  isSuperAdmin,
}) => {
  if (!open) return null;

  const navigationShortcuts = [
    {
      keys: ['Ctrl', 'K'],
      altKeys: ['⌘', 'K'],
      title: 'Quick Module Command Palette',
      detail: 'Jump directly to any module, switch tabs, or pin favorites.',
      available: true,
    },
    {
      keys: ['Ctrl', '/'],
      altKeys: ['⌘', '/'],
      title: 'Global Subscriber / MAC / PPPoE / IP Search',
      detail: 'Find any customer instantly without leaving your current screen.',
      available: activeRole !== 'client',
    },
    {
      keys: ['Shift', '?'],
      title: 'Keyboard Shortcuts Guide',
      detail: 'Open or close this shortcuts reference from anywhere.',
      available: true,
    },
    {
      keys: ['Esc'],
      title: 'Close Active Overlay',
      detail: 'Dismiss drawers, search panels, command palette, or modals.',
      available: true,
    },
  ].filter((item) => item.available);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-[#0b1324] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Keyboard Shortcuts</h2>
              <p className="text-xs text-slate-400">
                Conflict-free shortcuts for mouse-free portal control
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close shortcuts guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          <section>
            <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Global Navigation & Search
            </h3>
            <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/50">
              {navigationShortcuts.map((item) => (
                <div
                  key={item.title}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100">{item.title}</div>
                    <div className="text-[11px] text-slate-400">{item.detail}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 font-mono text-[11px]">
                    {item.keys.map((k, idx) => (
                      <React.Fragment key={k}>
                        {idx > 0 && <span className="text-slate-500">+</span>}
                        <kbd className="rounded border border-slate-600/80 bg-slate-800 px-1.5 py-0.5 font-semibold text-cyan-200">
                          {k}
                        </kbd>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {isSuperAdmin && (
            <section>
              <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Head Ops Instant Portal Switch
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PORTAL_SHORTCUTS.map((p) => (
                  <div
                    key={p.key}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-200">{p.label}</span>
                    <kbd className="rounded border border-slate-600/80 bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                      {p.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
