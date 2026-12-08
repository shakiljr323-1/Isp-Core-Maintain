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
  X,
  Zap,
} from 'lucide-react';

export type HomeNavId = 'home' | 'packages' | 'coverage' | 'fttx' | 'support';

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
  { id: 'coverage', label: 'Coverage', href: '#comparison', sectionId: 'comparison', icon: MapPin },
  { id: 'fttx', label: 'FTTX & BDIX', href: '#modular-services', sectionId: 'modular-services', icon: Network },
  { id: 'support', label: 'Support', href: '#demo-sandbox', sectionId: 'demo-sandbox', icon: Headphones },
];

interface GlassyHomeNavbarProps {
  vendorCompany: string;
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
}

export const GlassyHomeNavbar: React.FC<GlassyHomeNavbarProps> = ({
  vendorCompany,
  onOpenPortalLogin,
  onOpenPublicStatus,
}) => {
  const [activeId, setActiveId] = useState<HomeNavId>('home');
  const [hoveredId, setHoveredId] = useState<HomeNavId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visualActiveId: HomeNavId = hoveredId ?? activeId;
  const activeItem = HOME_NAV_ITEMS.find((item) => item.id === activeId) ?? HOME_NAV_ITEMS[0];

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
    const target = document.getElementById(item.sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="fixed top-5 inset-x-0 z-40 px-4 pointer-events-none">
      {/* Outer Floating Glassmorphism Pill Bar (Glassy Navbar V10) */}
      <div className="pointer-events-auto mx-auto max-w-4xl rounded-full px-2.5 py-2 flex items-center justify-between gap-2 bg-white/15 dark:bg-slate-900/50 backdrop-blur-xl border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_12px_32px_rgba(0,0,0,0.28)]">
        {/* Left Brand Emblem Button */}
        <motion.button
          type="button"
          onClick={() => navigateToSection(HOME_NAV_ITEMS[0])}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          aria-label={`${vendorCompany} — Back to top`}
          title={vendorCompany}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8c6b3f] via-[#2b211a] to-[#0a0c12] border border-amber-200/30 shadow-[inset_0_1px_2px_rgba(255,244,214,0.48),0_6px_16px_rgba(0,0,0,0.45)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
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
            className="relative h-5 w-5 text-white drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]"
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
                  isHighlighted
                    ? 'text-slate-950 font-medium'
                    : 'text-white/80 hover:text-white font-normal'
                }`}
              >
                {isHighlighted && (
                  <motion.span
                    layoutId="ispActiveNavPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white/90 shadow-sm"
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
          <span className="truncate text-xs font-semibold tracking-tight text-white/95">
            {vendorCompany}
            <span className="mx-1.5 text-amber-300/80">·</span>
            <span className="text-white/75 font-medium">{activeItem.label}</span>
          </span>
        </div>

        {/* Right CTA Button (Desktop) & Menu Toggle (Mobile) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="group hidden md:inline-flex items-center gap-2 rounded-full px-5 py-2.5 bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 border-t-white/25 text-white text-sm font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] hover:brightness-110 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Client Portal</span>
            <ArrowRight className="h-4 w-4 text-amber-300 transition-transform duration-200 group-hover:translate-x-[3px]" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-full bg-white/15 border border-white/25 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] hover:bg-white/25 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Frosted-Glass Dropdown Card (< 768px) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="pointer-events-auto md:hidden mt-2.5 mx-auto max-w-4xl rounded-3xl bg-slate-950/80 backdrop-blur-2xl border border-white/20 p-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_18px_42px_rgba(0,0,0,0.5)]"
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
                      isActive
                        ? 'bg-white/90 text-slate-950 font-semibold shadow-sm'
                        : 'text-white/85 hover:bg-white/10 hover:text-white font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      <span>{item.label}</span>
                    </span>
                    <ArrowRight className={`h-3.5 w-3.5 ${isActive ? 'text-slate-700' : 'text-white/40'}`} />
                  </a>
                );
              })}
            </nav>

            <div className="my-2.5 h-px bg-white/15" />

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPublicStatus();
                }}
                className="flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition"
              >
                <span className="inline-flex items-center gap-2">
                  <Radio className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Live Network Status</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-white/40" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPortalLogin();
                }}
                className="group flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 bg-gradient-to-b from-slate-800 to-slate-950 border border-white/15 border-t-white/30 text-white text-sm font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
              >
                <span>Client Portal</span>
                <ArrowRight className="h-4 w-4 text-amber-300 transition-transform duration-200 group-hover:translate-x-[3px]" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
