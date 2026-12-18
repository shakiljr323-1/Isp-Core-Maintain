import React, { useId } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemeTogglePillProps {
  compact?: boolean;
  className?: string;
}

export const ThemeTogglePill: React.FC<ThemeTogglePillProps> = ({
  compact = false,
  className = '',
}) => {
  const { theme, setTheme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  const uid = useId();
  const compactThumbId = `compactThemePillThumb-${uid}`;
  const fullThumbId = `fullThemePillThumb-${uid}`;

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isLight ? 'Switch to Dark NOC Mode' : 'Switch to White & Gold Mode'}
        title={isLight ? 'Switch to Dark NOC Mode' : 'Switch to White & Gold Mode'}
        className={`relative inline-flex h-8 items-center gap-1 rounded-full border p-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          isLight
            ? 'border-[#d4a538]/55 bg-[#1b1710] text-[#faf7ee] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5),0_4px_12px_rgba(201,155,46,0.2)]'
            : 'border-cyan-400/35 bg-slate-900/80 text-slate-100 shadow-[inset_0_1px_2px_rgba(0,0,0,0.5),0_4px_12px_rgba(34,211,238,0.16)]'
        } ${className}`}
      >
        <span
          className={`relative z-10 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition-colors ${
            isLight ? 'text-[#14120e]' : 'text-slate-400'
          }`}
        >
          {isLight && (
            <motion.span
              layoutId={compactThumbId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-[#ebd074] to-[#c99b2e] shadow-sm"
            />
          )}
          <Sun className="h-3 w-3" />
          <span className="hidden xl:inline">Gold</span>
        </span>
        <span
          className={`relative z-10 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition-colors ${
            !isLight ? 'text-slate-950' : 'text-[#cfc6b2]'
          }`}
        >
          {!isLight && (
            <motion.span
              layoutId={compactThumbId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-cyan-300 to-sky-400 shadow-sm"
            />
          )}
          <Moon className="h-3 w-3" />
          <span className="hidden xl:inline">Dark</span>
        </span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme mode switcher"
      className={`inline-flex items-center rounded-full border p-1 transition-colors ${
        isLight
          ? 'border-[#c99b2e]/50 bg-[#17140e] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_6px_18px_rgba(20,18,14,0.16)]'
          : 'border-white/20 bg-slate-900/75 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5),0_6px_18px_rgba(0,0,0,0.3)]'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={isLight}
        className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
          isLight ? 'text-[#14120e]' : 'text-slate-300 hover:text-white'
        }`}
      >
        {isLight && (
          <motion.span
            layoutId={fullThumbId}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-[#ebd074] via-[#d4a538] to-[#c99b2e] shadow-[0_2px_10px_rgba(212,165,56,0.45)]"
          />
        )}
        <Sun className="h-3.5 w-3.5" />
        <span>White &amp; Gold</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={!isLight}
        className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
          !isLight ? 'text-slate-950' : 'text-[#d6cdb8] hover:text-white'
        }`}
      >
        {!isLight && (
          <motion.span
            layoutId={fullThumbId}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-cyan-300 to-sky-400 shadow-[0_2px_10px_rgba(56,189,248,0.45)]"
          />
        )}
        <Moon className="h-3.5 w-3.5" />
        <span>Dark NOC</span>
      </button>
    </div>
  );
};
