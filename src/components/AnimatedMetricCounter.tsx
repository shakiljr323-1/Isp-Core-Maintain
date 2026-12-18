import React, { useEffect, useRef, useState } from 'react';

interface AnimatedMetricCounterProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  formatter?: (val: number) => string;
  className?: string;
}

export const AnimatedMetricCounter: React.FC<AnimatedMetricCounterProps> = ({
  value,
  durationMs = 950,
  prefix = '',
  suffix = '',
  formatter,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [displayValue, setDisplayValue] = useState<number>(value);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || value <= 0) {
      setDisplayValue(value);
      return;
    }

    const startAnimation = () => {
      if (hasAnimatedRef.current) {
        setDisplayValue(value);
        return;
      }
      hasAnimatedRef.current = true;
      const startTime = performance.now();
      let rafId = 0;

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // easeOutCubic
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplayValue(Math.round(value * eased));
        if (t < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(value);
        }
      };

      rafId = window.requestAnimationFrame(step);
      return () => window.cancelAnimationFrame(rafId);
    };

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return startAnimation();
    }

    let cleanupAnim: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          cleanupAnim = startAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (cleanupAnim) cleanupAnim();
    };
  }, [value, durationMs]);

  const rendered = formatter
    ? formatter(displayValue)
    : displayValue.toLocaleString('en-BD');

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {rendered}
      {suffix}
    </span>
  );
};
