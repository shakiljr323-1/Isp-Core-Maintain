import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';

export interface SoftGoldHighlightItem {
  icon: React.ReactNode;
  title: string;
  description?: string;
}

interface SoftGoldSplitCardProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  crestIcon: React.ReactNode;
  highlights?: SoftGoldHighlightItem[];
  asideExtra?: React.ReactNode;
  asideFooter?: React.ReactNode;
  formHeaderEyebrow?: string;
  formHeaderTitle?: string;
  formHeaderRight?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  asideColSpan?: 'lg:col-span-5' | 'lg:col-span-4';
  children: React.ReactNode;
  className?: string;
}

export const SoftGoldSplitCard: React.FC<SoftGoldSplitCardProps> = ({
  eyebrow,
  title,
  subtitle,
  crestIcon,
  highlights = [],
  asideExtra,
  asideFooter,
  formHeaderEyebrow,
  formHeaderTitle,
  formHeaderRight,
  onClose,
  closeLabel = 'Close',
  asideColSpan = 'lg:col-span-5',
  children,
  className = '',
}) => {
  const formColSpan = asideColSpan === 'lg:col-span-4' ? 'lg:col-span-8' : 'lg:col-span-7';

  return (
    <div
      className={`neu-gold-shell relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 ${className}`}
    >
      {/* Left Pearl-White & Brushed-Gold Identity Panel */}
      <aside
        className={`neu-gold-aside ${asideColSpan} flex flex-col justify-between p-6 sm:p-8 lg:border-r lg:border-[#c99b2e]/25 border-b lg:border-b-0 border-[#c99b2e]/25`}
      >
        {/* Subtle sculpted champagne radial aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-60 w-60 rounded-full opacity-55 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(226, 184, 76, 0.34) 0%, rgba(255, 253, 248, 0) 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-20 h-56 w-56 rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(201, 155, 46, 0.28) 0%, rgba(255, 253, 248, 0) 72%)',
          }}
        />

        <div className="relative space-y-5">
          {/* Tactile Gold Medallion Crest & Eyebrow */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="neu-gold-crest flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[#9c6e11]">
                {crestIcon}
              </div>
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9c6e11]">
                  {eyebrow}
                </p>
                <div className="mt-1 h-[2px] w-10 rounded-full bg-gradient-to-r from-[#d4a538] to-transparent" />
              </div>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="neu-gold-raised-sm flex h-9 w-9 shrink-0 items-center justify-center text-[#5c513e] hover:text-[#1c1914] lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1a1610] leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-[13px] leading-relaxed text-[#5c5344]">
                {subtitle}
              </p>
            )}
          </div>

          {highlights.length > 0 && (
            <div className="space-y-2.5 pt-1">
              {highlights.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="neu-gold-raised-sm flex items-start gap-3 px-3.5 py-3"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f4df9e] to-[#ddb044] text-[#453107] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1d1912]">{item.title}</div>
                    {item.description && (
                      <div className="mt-0.5 text-[11px] leading-relaxed text-[#665c4b]">
                        {item.description}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {asideExtra && <div className="pt-1">{asideExtra}</div>}
        </div>

        {asideFooter && (
          <div className="relative mt-6 pt-4">
            <div className="neu-gold-divider mb-4" />
            {asideFooter}
          </div>
        )}
      </aside>

      {/* Right Matte Alabaster Carved Form Panel */}
      <div className={`${formColSpan} relative flex flex-col justify-between p-6 sm:p-8`}>
        <div>
          {(formHeaderEyebrow || formHeaderTitle || formHeaderRight || onClose) && (
            <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#c99b2e]/20 pb-4">
              <div className="min-w-0">
                {formHeaderEyebrow && (
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9c6e11]">
                    {formHeaderEyebrow}
                  </p>
                )}
                {formHeaderTitle && (
                  <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold tracking-tight text-[#1a1610]">
                    {formHeaderTitle}
                  </h3>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {formHeaderRight}
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={closeLabel}
                    className="neu-gold-raised-sm hidden lg:flex h-9 w-9 items-center justify-center text-[#5c513e] hover:text-[#1c1914]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {children}
        </div>
      </div>
    </div>
  );
};

interface CarvedOtpInputProps {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  idPrefix?: string;
}

export const CarvedOtpInput: React.FC<CarvedOtpInputProps> = ({
  value,
  onChange,
  length = 6,
  label = '6-Digit Verification Code',
  helperText,
  disabled = false,
  idPrefix = 'otp-digit',
}) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  function handleChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const nextArr = [...digits];
      nextArr[index] = '';
      onChange(nextArr.join(''));
      return;
    }
    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, length);
      onChange(merged);
      const focusIdx = Math.min(merged.length, length - 1);
      refs.current[focusIdx]?.focus();
      return;
    }
    const nextArr = [...digits];
    nextArr[index] = cleaned;
    onChange(nextArr.join(''));
    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, length - 1);
    refs.current[focusIdx]?.focus();
  }

  return (
    <div className="space-y-2">
      {label && (
        <label
          htmlFor={`${idPrefix}-0`}
          className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a5812]"
        >
          {label}
        </label>
      )}
      <div className="flex items-center justify-between gap-2 sm:gap-2.5">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            id={`${idPrefix}-${idx}`}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            disabled={disabled}
            value={digit}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            aria-label={`Verification digit ${idx + 1}`}
            placeholder="•"
            className="neu-gold-otp h-12 w-full max-w-[52px] text-center font-mono text-base font-bold tabular-nums placeholder:text-[#b7ab94]"
          />
        ))}
      </div>
      {helperText && <p className="text-[11px] text-[#6d6250]">{helperText}</p>}
    </div>
  );
};

interface EvasiveSubmitButtonProps {
  isReady: boolean;
  busy?: boolean;
  missingHint: string;
  children: React.ReactNode;
  className?: string;
}

export const EvasiveSubmitButton: React.FC<EvasiveSubmitButtonProps> = ({
  isReady,
  busy = false,
  missingHint,
  children,
  className = '',
}) => {
  const laneRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const stepRef = useRef(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dodgeCount, setDodgeCount] = useState(0);

  useEffect(() => {
    if (isReady || busy) {
      setOffset({ x: 0, y: 0 });
      setDodgeCount(0);
      stepRef.current = 0;
    }
  }, [isReady, busy]);

  function triggerDodge() {
    if (isReady || busy) return;
    const laneWidth = laneRef.current?.clientWidth ?? 360;
    const btnWidth = buttonRef.current?.offsetWidth ?? 220;
    const maxX = Math.max(28, Math.min(140, Math.floor((laneWidth - btnWidth) / 2)));
    const maxY = 16;

    // Deterministic-feeling agile quadrant pattern with slight organic jitter
    const pattern: Array<[number, number]> = [
      [1, -0.75],
      [-1, 0.75],
      [0.85, 0.8],
      [-0.9, -0.8],
      [0.45, -1],
      [-0.6, 1],
    ];
    const [dirX, dirY] = pattern[stepRef.current % pattern.length];
    stepRef.current += 1;

    const jitterX = (Math.random() - 0.5) * 14;
    const nextX = Math.max(-maxX, Math.min(maxX, Math.round(dirX * maxX + jitterX)));
    const nextY = Math.round(dirY * maxY);

    setOffset({ x: nextX, y: nextY });
    setDodgeCount((c) => c + 1);
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={laneRef}
        className="relative flex min-h-[76px] w-full items-center justify-center py-3"
      >
        <motion.button
          ref={buttonRef}
          type={isReady ? 'submit' : 'button'}
          disabled={busy}
          animate={{ x: isReady ? 0 : offset.x, y: isReady ? 0 : offset.y }}
          transition={{ type: 'spring', stiffness: 460, damping: 24, mass: 0.7 }}
          onMouseEnter={() => {
            if (!isReady && !busy) triggerDodge();
          }}
          onPointerDown={(e) => {
            if (!isReady && !busy) {
              e.preventDefault();
              triggerDodge();
            }
          }}
          onClick={(e) => {
            if (!isReady && !busy) {
              e.preventDefault();
              triggerDodge();
            }
          }}
          className={`neu-gold-btn inline-flex items-center justify-center gap-2 text-xs font-bold transition-[width] duration-200 ${
            isReady ? 'w-full px-5 py-3.5 cursor-pointer' : 'w-auto max-w-[88%] px-5 py-3 cursor-not-allowed select-none'
          } ${className}`}
        >
          {children}
        </motion.button>
      </div>

      {!isReady && dodgeCount > 0 && (
        <p className="text-center font-mono text-[11px] font-medium text-[#9c6e11]">
          {missingHint}
        </p>
      )}
    </div>
  );
};

