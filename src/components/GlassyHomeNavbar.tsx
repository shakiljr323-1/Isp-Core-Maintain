import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Globe,
  Home,
  Layers,
  MapPin,
  Menu,
  Network,
  PhoneForwarded,
  Radio,
  Tv,
  X,
  Zap,
} from 'lucide-react';

import { useTheme } from '../contexts/ThemeContext';
import type { PublicLocale } from '../types';
import { PUBLIC_I18N } from '../utils/iigGenerators';
import { ThemeTogglePill } from './ThemeTogglePill';

export type HomeNavId =
  | 'home'
  | 'packages'
  | 'coverage'
  | 'fttx'
  | 'livetv'
  | 'iptsp'
  | 'iig'
  | 'isp';

interface NavItem {
  id: HomeNavId;
  label: string;
  bnLabel: string;
  href: string;
  sectionId: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const HOME_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', bnLabel: 'হোম', href: '#home', sectionId: 'home', icon: Home },
  { id: 'packages', label: 'Packages', bnLabel: 'প্যাকেজ', href: '#packages', sectionId: 'packages', icon: Zap },
  { id: 'coverage', label: 'Coverage', bnLabel: 'কাভারেজ', href: '#coverage', sectionId: 'coverage', icon: MapPin },
  { id: 'fttx', label: 'FTTX', bnLabel: 'FTTX', href: '#fttx', sectionId: 'fttx', icon: Network },
  { id: 'livetv', label: 'Live TV', bnLabel: 'লাইভ টিভি', href: '#livetv', sectionId: 'livetv', icon: Tv },
  { id: 'iptsp', label: 'IPTSP', bnLabel: 'IPTSP', href: '#iptsp', sectionId: 'iptsp', icon: PhoneForwarded },
  { id: 'iig', label: 'IIG', bnLabel: 'IIG', href: '#iig', sectionId: 'iig', icon: Globe },
  { id: 'isp', label: 'ISP', bnLabel: 'ISP', href: '#isp', sectionId: 'isp', icon: Layers },
];

interface GlassyHomeNavbarProps {
  vendorCompany: string;
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
  locale?: PublicLocale;
  onChangeLocale?: (next: PublicLocale) => void;
  onSelectSection?: (sectionId: string) => void;
  activeNavOverride?: HomeNavId | null;
}

export const GlassyHomeNavbar: React.FC<GlassyHomeNavbarProps> = ({
  vendorCompany,
  onOpenPortalLogin,
  onOpenPublicStatus,
  locale = 'en',
  onChangeLocale,
  onSelectSection,
  activeNavOverride = 'home',
}) => {
  const t = PUBLIC_I18N[locale];
  const isBn = locale === 'bn';
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [hoveredId, setHoveredId] = useState<HomeNavId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentActive: HomeNavId = activeNavOverride ?? 'home';
  const visualActiveId: HomeNavId = hoveredId ?? currentActive;
  const activeItem = HOME_NAV_ITEMS.find((item) => item.id === currentActive) ?? HOME_NAV_ITEMS[0];

  function navigateToSection(item: NavItem) {
    setMobileMenuOpen(false);
    if (onSelectSection) {
      onSelectSection(item.id);
      return;
    }
    if (item.id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(item.sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="fixed top-4 inset-x-0 z-40 px-3 sm:px-4 pointer-events-none">
      {/* Floating Glassmorphism Pill Bar */}
      <div
        className={`pointer-events-auto mx-auto max-w-7xl rounded-full px-2.5 py-2 flex items-center justify-between gap-2 backdrop-blur-2xl transition-colors ${
          isLight
            ? 'theme-black-surface bg-[#14110c]/78 border border-[#d4a538]/58 shadow-[inset_0_1px_1px_rgba(255,243,207,0.22),0_14px_34px_rgba(14,12,8,0.24)]'
            : 'bg-slate-900/58 border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.42),0_12px_32px_rgba(0,0,0,0.28)]'
        }`}
      >
        {/* Brand Emblem */}
        <motion.button
          type="button"
          onClick={() => navigateToSection(HOME_NAV_ITEMS[0])}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          aria-label={`${vendorCompany} — Home`}
          title={vendorCompany}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 ${
            isLight
              ? 'bg-gradient-to-br from-[#ebd074] via-[#c99b2e] to-[#9c6e11] border-[#fff0bd]/70'
              : 'bg-gradient-to-br from-[#8c6b3f] via-[#2b211a] to-[#0a0c12] border-amber-200/30'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={`relative h-4 w-4 ${
              isLight ? 'text-[#14120e]' : 'text-[#f7df98]'
            }`}
          >
            <path
              d="M12 2.25C12.75 7.45 16.55 11.25 21.75 12C16.55 12.75 12.75 16.55 12 21.75C11.25 16.55 7.45 12.75 2.25 12C7.45 11.25 11.25 7.45 12 2.25Z"
              fill="currentColor"
            />
          </svg>
        </motion.button>

        {/* Desktop Section Navigation */}
        <nav
          aria-label="Primary home navigation"
          onMouseLeave={() => setHoveredId(null)}
          className="hidden lg:flex items-center gap-0.5"
        >
          {HOME_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isHighlighted = visualActiveId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToSection(item);
                }}
                onMouseEnter={() => setHoveredId(item.id)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] transition-colors whitespace-nowrap shrink-0 focus:outline-none ${
                  isLight
                    ? isHighlighted
                      ? 'text-[#14120e] font-bold'
                      : 'text-[#ede6d4] hover:text-white font-medium'
                    : isHighlighted
                      ? 'text-slate-950 font-semibold'
                      : 'text-white/80 hover:text-white font-medium'
                }`}
              >
                {isHighlighted && (
                  <motion.span
                    layoutId="ispActiveNavPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className={`absolute inset-0 rounded-full shadow-sm ${
                      isLight
                        ? 'bg-gradient-to-r from-[#ebd074] to-[#d4a538] border border-[#fff0bd]/70'
                        : 'bg-white/92'
                    }`}
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                <span className="relative z-10">{isBn ? item.bnLabel : item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Tablet/Mobile Center Label */}
        <div className="flex lg:hidden flex-1 items-center justify-center min-w-0 px-2">
          <span className="truncate text-xs font-semibold tracking-tight text-white">
            {vendorCompany}
            <span className="mx-1.5 text-[#f5d061]">·</span>
            <span className="text-[#d6cdb8] font-medium">{isBn ? activeItem.bnLabel : activeItem.label}</span>
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onChangeLocale && (
            <button
              type="button"
              onClick={() => onChangeLocale(isBn ? 'en' : 'bn')}
              aria-label={isBn ? 'Switch language to English' : 'Switch language to Bangla'}
              title={isBn ? 'Switch to English' : 'বাংলায় দেখুন'}
              className={`inline-flex items-center justify-center rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                isLight
                  ? 'border-[#d4a538]/55 bg-[#211c14] text-[#f5d061] hover:bg-[#2d251a]'
                  : 'border-white/25 bg-white/10 text-amber-200 hover:bg-white/20'
              }`}
            >
              {isBn ? 'EN' : 'বাংলা'}
            </button>
          )}
          <div className="hidden sm:flex">
            <ThemeTogglePill compact />
          </div>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className={`group hidden lg:inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105 ${
              isLight
                ? 'bg-gradient-to-b from-[#ebd074] to-[#c99b2e] border border-[#fff0bd]/70 text-[#14120e]'
                : 'bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 text-white'
            }`}
          >
            <span>{t.navClientPortal}</span>
            <ArrowRight
              className={`h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 ${
                isLight ? 'text-[#14120e]' : 'text-amber-300'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`flex lg:hidden h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
              isLight
                ? 'bg-[#211c14] border-[#c99b2e]/50 text-[#f5d061]'
                : 'bg-white/15 border-white/25 text-white'
            }`}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Scrim */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
            className="pointer-events-auto fixed inset-0 -z-10 bg-slate-950/25 backdrop-blur-[6px] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Mobile / Tablet Dropdown */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className={`pointer-events-auto lg:hidden mt-2.5 mx-auto max-w-4xl rounded-3xl backdrop-blur-2xl p-3 ${
              isLight
                ? 'theme-black-surface bg-[#14110c]/84 border border-[#d4a538]/60 shadow-2xl'
                : 'bg-slate-950/78 border border-white/25 shadow-2xl'
            }`}
          >
            <nav aria-label="Mobile home navigation" className="grid grid-cols-2 gap-1.5">
              {HOME_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentActive === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSection(item);
                    }}
                    className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs transition ${
                      isLight
                        ? isActive
                          ? 'bg-gradient-to-r from-[#ebd074] to-[#d4a538] text-[#14120e] font-bold'
                          : 'text-[#ede6d4] hover:bg-white/10 font-medium'
                        : isActive
                          ? 'bg-white/92 text-slate-950 font-semibold'
                          : 'text-white/85 hover:bg-white/10 font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                      <span>{isBn ? item.bnLabel : item.label}</span>
                    </span>
                    <ArrowRight className="h-3 w-3 opacity-60" />
                  </a>
                );
              })}
            </nav>

            <div className={`my-2.5 h-px ${isLight ? 'bg-[#c99b2e]/25' : 'bg-white/15'}`} />

            <div className="flex flex-col gap-2">
              {onChangeLocale && (
                <div className="flex items-center justify-between rounded-2xl px-3.5 py-1.5 text-xs font-medium text-[#ede6d4]">
                  <span>{isBn ? 'ভাষা (Language)' : 'Language'}</span>
                  <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#14120e] p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => onChangeLocale('en')}
                      className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                        !isBn ? 'bg-[#f5d061] text-[#14120e]' : 'text-[#cfc6b2] hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLocale('bn')}
                      className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                        isBn ? 'bg-[#f5d061] text-[#14120e]' : 'text-[#cfc6b2] hover:text-white'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl px-3.5 py-1.5 text-xs font-medium text-[#ede6d4]">
                <span>{isBn ? 'থিম (Theme)' : 'Theme Appearance'}</span>
                <ThemeTogglePill />
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPublicStatus();
                }}
                className="flex w-full items-center justify-between rounded-2xl px-3.5 py-2 text-xs font-medium text-[#ede6d4] hover:bg-white/10"
              >
                <span className="inline-flex items-center gap-2">
                  <Radio className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{t.navStatus}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPortalLogin();
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold ${
                  isLight
                    ? 'bg-gradient-to-b from-[#ebd074] to-[#c99b2e] text-[#14120e]'
                    : 'bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 text-white'
                }`}
              >
                <span>{t.navClientPortal}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
