import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, Command, Pin, Search, X } from 'lucide-react';
import {
  ENTERPRISE_NAV_GROUPS,
  type EnterpriseNavKey,
} from './EnterpriseSidebar';
import type { PortalRole, StaffPermission } from '../types';

interface GlobalCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  activeRole: PortalRole;
  activeNav: EnterpriseNavKey;
  marketingLevel?: 'officer' | 'leader';
  permissions?: StaffPermission[];
  pinnedKeys: EnterpriseNavKey[];
  recentKeys: EnterpriseNavKey[];
  onSelectNav: (key: EnterpriseNavKey) => void;
  onTogglePin: (key: EnterpriseNavKey) => void;
}

interface FlatNavItem {
  key: EnterpriseNavKey;
  label: string;
  groupTitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  open,
  onClose,
  activeRole,
  activeNav,
  marketingLevel,
  permissions,
  pinnedKeys,
  recentKeys,
  onSelectNav,
  onTogglePin,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const shouldEnforcePerms =
    Array.isArray(permissions) &&
    (activeRole === 'noc' ||
      activeRole === 'engineer' ||
      activeRole === 'callcenter' ||
      (activeRole === 'marketing' && marketingLevel !== 'leader'));

  const allowedItems = useMemo<FlatNavItem[]>(() => {
    const list: FlatNavItem[] = [];
    for (const grp of ENTERPRISE_NAV_GROUPS) {
      for (const item of grp.items) {
        if (!item.roles.includes(activeRole)) continue;
        if (item.leaderOnlyForMarketing && activeRole === 'marketing' && marketingLevel !== 'leader') {
          continue;
        }
        if (shouldEnforcePerms && item.requiredPermission && !permissions!.includes(item.requiredPermission)) {
          continue;
        }
        let label = item.label;
        if (item.key === 'staff-roles') {
          if (activeRole === 'system' || activeRole === 'admin') label = 'User Management (8 Roles)';
          else if (activeRole === 'marketing') label = 'Marketing Team Manager';
        }
        list.push({
          key: item.key,
          label,
          groupTitle: grp.title,
          icon: item.icon,
        });
      }
    }
    return list;
  }, [activeRole, marketingLevel, permissions, shouldEnforcePerms]);

  const filteredItems = useMemo<FlatNavItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Prioritize pinned, then recent, then all remaining items
      const pinnedSet = new Set(pinnedKeys);
      const recentSet = new Set(recentKeys);
      const itemMap = new Map(allowedItems.map((i) => [i.key, i]));
      const ordered: FlatNavItem[] = [];
      const seen = new Set<EnterpriseNavKey>();

      for (const k of pinnedKeys) {
        const it = itemMap.get(k);
        if (it && !seen.has(k)) {
          ordered.push(it);
          seen.add(k);
        }
      }
      for (const k of recentKeys) {
        const it = itemMap.get(k);
        if (it && !seen.has(k) && !pinnedSet.has(k)) {
          ordered.push(it);
          seen.add(k);
        }
      }
      for (const it of allowedItems) {
        if (!seen.has(it.key) && !recentSet.has(it.key)) {
          ordered.push(it);
          seen.add(it.key);
        }
      }
      return ordered.slice(0, 40);
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    return allowedItems
      .filter((it) => {
        const hay = `${it.label} ${it.groupTitle} ${it.key}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 30);
  }, [query, allowedItems, pinnedKeys, recentKeys]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        onSelectNav(filteredItems[selectedIndex].key);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, filteredItems, selectedIndex, onSelectNav, onClose]);

  if (!open) return null;

  const pinnedSet = new Set(pinnedKeys);
  const recentSet = new Set(recentKeys);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/75 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick module launcher"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Jump to any of ${allowedItems.length} permitted modules (e.g. MikroTik Backup, Fiber Cut, Billing, BGP)...`}
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:text-slate-200"
          >
            ESC
          </button>
        </div>

        {/* Result List */}
        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-800/60">
          {filteredItems.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-400">
              No permitted module matches &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              const isCurrent = item.key === activeNav;
              const isPinned = pinnedSet.has(item.key);
              const isRecent = !isPinned && recentSet.has(item.key);

              return (
                <div
                  key={`${item.groupTitle}-${item.key}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors duration-100 ${
                    isSelected ? 'bg-slate-800/80' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectNav(item.key);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected || isCurrent ? 'text-cyan-400' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-xs font-semibold ${
                            isSelected || isCurrent ? 'text-slate-100' : 'text-slate-200'
                          }`}
                        >
                          {item.label}
                        </span>
                        {isCurrent && (
                          <span className="font-mono text-[10px] text-cyan-400">· Active</span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span>{item.groupTitle}</span>
                        {isPinned && <span className="text-amber-400">· Pinned</span>}
                        {isRecent && (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            · <Clock className="h-2.5 w-2.5" /> Recent
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(item.key);
                      }}
                      title={isPinned ? 'Unpin from sidebar shortcuts' : 'Pin to top of sidebar'}
                      className={`rounded-md p-1.5 transition-colors ${
                        isPinned
                          ? 'text-amber-400 hover:bg-slate-700'
                          : 'text-slate-500 hover:bg-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNav(item.key);
                        onClose();
                      }}
                      aria-label={`Open ${item.label}`}
                      className={`rounded-md p-1.5 ${
                        isSelected ? 'text-cyan-300' : 'text-slate-600'
                      }`}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Clean Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/70 px-4 py-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono">
              <Command className="h-3 w-3" />K to open
            </span>
            <span>↑↓ Navigate</span>
            <span>↵ Open module</span>
          </div>
          <span className="font-mono tabular-nums">
            {filteredItems.length} / {allowedItems.length} modules
          </span>
        </div>
      </div>
    </div>
  );
};
