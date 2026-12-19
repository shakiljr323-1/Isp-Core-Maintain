import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Headphones,
  Home,
  MapPin,
  Menu,
  Network,
  Radio,
  Tv,
  X,
  Zap,
} from 'lucide-react';

import { useTheme } from '../contexts/ThemeContext';
import type { PublicLocale } from '../types';
import { PUBLIC_I18N } from '../utils/iigGenerators';
import { ThemeTogglePill } from './ThemeTogglePill';

export type HomeNavId = 'home' | 'packages' | 'coverage' | 'fttx' | 'livetv' | 'support';

interface NavItem {
  id: HomeNavId;
  label: string;
  href: string;
  sectionId: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const HOME_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home', sectionId: 'home', icon: Home },
  { id: 'packages', label: 'Packages', href: '#micro-isp-store', sectionId: 'micro-isp-store', icon: Zap },
  { id: 'coverage', label: 'Coverage', href: '#coverage', sectionId: 'coverage', icon: MapPin },
  { id: 'fttx', label: 'FTTX & BDIX', href: '#modular-services', sectionId: 'modular-services', icon: Network },
  { id: 'livetv', label: 'Live TV', href: '#live-tv-showcase', sectionId: 'live-tv-showcase', icon: Tv },
  { id: 'support', label: 'Support', href: '#demo-sandbox', sectionId: 'demo-sandbox', icon: Headphones },
];

interface GlassyHomeNavbarProps {
  vendorCompany: string;
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
  locale?: PublicLocale;
  onSelectSection?: (sectionId: string) => void;
  activeNavOverride?: HomeNavId | null;
}

export const GlassyHomeNavbar: React.FC<GlassyHomeNavbarProps> = ({
  vendorCompany,
  onOpenPortalLogin,
  onOpenPublicStatus,
  locale = 'en',
  onSelectSection,
  activeNavOverride = null,
}) => {
  const t = PUBLIC_I18N[locale];
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [activeId, setActiveId] = useState<HomeNavId>('home');
  const [hoveredId, setHoveredId] = useState<HomeNavId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visualActiveId: HomeNavId = hoveredId ?? activeNavOverride ?? activeId;
  const activeItem = HOME_NAV_ITEMS.find((item) => item.id === (activeNavOverride ?? activeId)) ?? HOME_NAV_ITEMS[0];

  useEffect(() => {
    let rafId = 0;

    const updateActiveFromScroll = () => {
      rafId = 0;
      if (window.scrollY < 160) {
        setActiveId('home');
        return;
      }

      const probeY = window.scrollY + 200;
      let matched: HomeNavId = 'home';
      let bestTop = -Infinity;

      for (const item of HOME_NAV_ITEMS) {
        const el = document.getElementById(item.sectionId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const absTop = rect.top + window.scrollY;
        if (absTop <= probeY && absTop > bestTop) {
          bestTop = absTop;
          matched = item.id;
        }
      }

      setActiveId(matched);
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActiveFromScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateActiveFromScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  function navigateToSection(item: NavItem) {
    setActiveId(item.id);
    setMobileMenuOpen(false);
    if (item.id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (onSelectSection) {
      onSelectSection(item.sectionId);
      return;
    }
    const target = document.getElementById(item.sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="fixed top-5 inset-x-0 z-40 px-4 pointer-events-none">
      {/* Outer Floating Glassmorphism Pill Bar (Soft Translucent Fill + Highlight Rim) */}
      <div
        className={`pointer-events-auto mx-auto max-w-5xl rounded-full px-2.5 py-2 flex items-center justify-between gap-2 backdrop-blur-2xl transition-colors ${
          isLight
            ? 'theme-black-surface bg-[#14110c]/74 border border-[#d4a538]/58 shadow-[inset_0_1px_1px_rgba(255,243,207,0.22),0_14px_34px_rgba(14,12,8,0.24),0_0_24px_-6px_rgba(212,165,56,0.28)]'
            : 'bg-slate-900/52 border border-white/28 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_12px_32px_rgba(0,0,0,0.26),0_0_24px_-6px_rgba(56,189,248,0.22)]'
        }`}
      >
        {/* Left Brand Emblem Button */}
        <motion.button
          type="button"
          onClick={() => navigateToSection(HOME_NAV_ITEMS[0])}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          aria-label={`${vendorCompany} — Back to top`}
          title={vendorCompany}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 ${
            isLight
              ? 'bg-gradient-to-br from-[#ebd074] via-[#c99b2e] to-[#9c6e11] border-[#fff0bd]/70 shadow-[inset_0_1px_2px_rgba(255,252,235,0.6),0_6px_14px_rgba(201,155,46,0.35)]'
              : 'bg-gradient-to-br from-[#8c6b3f] via-[#2b211a] to-[#0a0c12] border-amber-200/30 shadow-[inset_0_1px_2px_rgba(255,244,214,0.48),0_6px_16px_rgba(0,0,0,0.45)]'
          }`}
        >
          {/* Inner glossy top rim sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2px] rounded-full bg-gradient-to-b from-white/25 via-transparent to-transparent"
          />
          {/* Crisp 4-point sparkle SVG emblem */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={`relative h-5 w-5 ${
              isLight ? 'text-[#14120e]' : 'text-[#f7df98] drop-shadow-[0_0_8px_rgba(212,165,56,0.65)]'
            }`}
          >
            <path
              d="M12 2.25C12.75 7.45 16.55 11.25 21.75 12C16.55 12.75 12.75 16.55 12 21.75C11.25 16.55 7.45 12.75 2.25 12C7.45 11.25 11.25 7.45 12 2.25Z"
              fill="currentColor"
            />
          </svg>
        </motion.button>

        {/* Center Navigation Links with Framer Motion Morphing Active Pill (Desktop) */}
        <nav
          aria-label="Primary home navigation"
          onMouseLeave={() => setHoveredId(null)}
          className="hidden md:flex items-center gap-0.5"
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
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] transition-colors whitespace-nowrap shrink-0 focus:outline-none ${
                  isLight
                    ? isHighlighted
                      ? 'text-[#14120e] font-bold'
                      : 'text-[#ede6d4] hover:text-white font-medium'
                    : isHighlighted
                      ? 'text-slate-950 font-medium'
                      : 'text-white/80 hover:text-white font-normal'
                }`}
              >
                {isHighlighted && (
                  <motion.span
                    layoutId="ispActiveNavPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className={`absolute inset-0 rounded-full shadow-sm ${
                      isLight
                        ? 'bg-gradient-to-r from-[#ebd074] to-[#d4a538] border border-[#fff0bd]/70 shadow-[0_4px_14px_rgba(212,165,56,0.38)]'
                        : 'bg-white/90'
                    }`}
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                <span className="relative z-10">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Mobile Center Active Section Indicator */}
        <div className="flex md:hidden flex-1 items-center justify-center min-w-0 px-2">
          <span className="truncate text-xs font-semibold tracking-tight text-white">
            {vendorCompany}
            <span className="mx-1.5 text-[#f5d061]">·</span>
            <span className="text-[#d6cdb8] font-medium">{activeItem.label}</span>
          </span>
        </div>

        {/* Right CTA Button (Desktop) & Theme/Menu Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex">
            <ThemeTogglePill compact />
          </div>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className={`group hidden md:inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105 active:scale-[0.98] ${
              isLight
                ? 'bg-gradient-to-b from-[#ebd074] to-[#c99b2e] border border-[#fff0bd]/70 text-[#14120e] shadow-[0_6px_18px_rgba(201,155,46,0.36)]'
                : 'bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 border-t-white/25 text-white shadow-[0_8px_20px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.22)]'
            }`}
          >
            <span>{t.navClientPortal}</span>
            <ArrowRight
              className={`h-4 w-4 transition-transform duration-200 group-hover:translate-x-[3px] ${
                isLight ? 'text-[#14120e]' : 'text-amber-300'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`flex md:hidden h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
              isLight
                ? 'bg-[#211c14] border-[#c99b2e]/50 text-[#f5d061] hover:bg-[#2c251a]'
                : 'bg-white/15 border-white/25 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] hover:bg-white/25'
            }`}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Gentle Full-Screen Blurred Scrim when Mobile Menu is Open (Keeps Main Page Visible & Softly Blurred) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
            className="noc-drawer-backdrop pointer-events-auto fixed inset-0 -z-10 bg-slate-950/20 backdrop-blur-[6px] md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Mobile Frosted-Glass Dropdown Card (< 768px) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className={`pointer-events-auto md:hidden mt-2.5 mx-auto max-w-4xl rounded-3xl backdrop-blur-2xl p-3 ${
              isLight
                ? 'theme-black-surface bg-[#14110c]/78 border border-[#d4a538]/60 shadow-[inset_0_1px_1px_rgba(255,243,207,0.2),0_20px_46px_rgba(14,12,8,0.38),0_0_28px_-6px_rgba(212,165,56,0.32)]'
                : 'bg-slate-950/66 border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.38),0_20px_46px_rgba(0,0,0,0.45),0_0_28px_-6px_rgba(56,189,248,0.25)]'
            }`}
          >
            <nav aria-label="Mobile home navigation" className="grid gap-1">
              {HOME_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeId === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSection(item);
                    }}
                    className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm transition ${
                      isLight
                        ? isActive
                          ? 'bg-gradient-to-r from-[#ebd074] to-[#d4a538] text-[#14120e] font-bold shadow-sm'
                          : 'text-[#ede6d4] hover:bg-white/10 hover:text-white font-medium'
                        : isActive
                          ? 'bg-white/90 text-slate-950 font-semibold shadow-sm'
                          : 'text-white/85 hover:bg-white/10 hover:text-white font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      <span>{item.label}</span>
                    </span>
                    <ArrowRight
                      className={`h-3.5 w-3.5 ${
                        isLight
                          ? isActive
                            ? 'text-[#14120e]'
                            : 'text-[#f5d061]/60'
                          : isActive
                            ? 'text-slate-700'
                            : 'text-white/40'
                      }`}
                    />
                  </a>
                );
              })}
            </nav>

            <div className={`my-2.5 h-px ${isLight ? 'bg-[#c99b2e]/25' : 'bg-white/15'}`} />

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between rounded-2xl px-4 py-2 text-xs font-medium text-[#ede6d4]">
                <span>Theme Appearance</span>
                <ThemeTogglePill />
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPublicStatus();
                }}
                className="flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-medium text-[#ede6d4] hover:bg-white/10 hover:text-white transition"
              >
                <span className="inline-flex items-center gap-2">
                  <Radio className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{t.navStatus}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]/60" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPortalLogin();
                }}
                className={`group flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold ${
                  isLight
                    ? 'bg-gradient-to-b from-[#ebd074] to-[#c99b2e] border border-[#fff0bd]/70 text-[#14120e] shadow-[0_8px_20px_rgba(201,155,46,0.35)]'
                    : 'bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 border-t-white/30 text-white shadow-[0_8px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]'
                }`}
              >
                <span>{t.navClientPortal}</span>
                <ArrowRight
                  className={`h-4 w-4 transition-transform duration-200 group-hover:translate-x-[3px] ${
                    isLight ? 'text-[#14120e]' : 'text-amber-300'
                  }`}
                />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
