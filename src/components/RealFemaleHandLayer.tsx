import React, { useEffect, useState } from 'react';
import { motion, MotionValue, useSpring, useTransform } from 'motion/react';
import femaleHandPointingImg from '../assets/images/female_hand_pointing_1796818214926.jpg';
import femaleHandPinchingImg from '../assets/images/female_hand_pinching_1796818260275.jpg';

export type FemaleHandPose = 'point' | 'pinch';

interface RealFemaleHandLayerProps {
  pose: FemaleHandPose;
  companyName: string;
  accentHex: string;
  accentGlow: string;
  tapSignal: number;
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  reducedMotion?: boolean;
}

// Module-level cache so the cutout PNG data URL is computed only once per image
const cutoutCache = new Map<string, string>();

/**
 * Performs a border-seeded BFS flood-fill alpha cutout on a pure-black studio JPEG
 * so the real female hand sits with razor-sharp transparent edges (preserving 100% of
 * internal skin creases, shadows, fingernails, and rim highlights).
 */
function createTransparentHandCutout(src: string): Promise<string> {
  const cached = cutoutCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 920;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // 1. Border-seeded BFS flood fill removing connected pure-black studio backdrop
        const bgMask = new Uint8Array(w * h); // 1 = background
        const queue = new Int32Array(w * h);
        let qHead = 0;
        let qTail = 0;

        const isDarkBackdrop = (idx: number): boolean => {
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          // Pure black / very dark purple studio backdrop threshold
          const maxCh = r > g ? (r > b ? r : b) : g > b ? g : b;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          return maxCh <= 32 && lum <= 24;
        };

        const trySeed = (x: number, y: number) => {
          const idx = y * w + x;
          if (bgMask[idx] === 0 && isDarkBackdrop(idx)) {
            bgMask[idx] = 1;
            queue[qTail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          trySeed(x, 0);
          trySeed(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          trySeed(0, y);
          trySeed(w - 1, y);
        }

        while (qHead < qTail) {
          const cur = queue[qHead++];
          const cx = cur % w;
          const cy = (cur - cx) / w;

          if (cx > 0) {
            const n = cur - 1;
            if (bgMask[n] === 0 && isDarkBackdrop(n)) {
              bgMask[n] = 1;
              queue[qTail++] = n;
            }
          }
          if (cx < w - 1) {
            const n = cur + 1;
            if (bgMask[n] === 0 && isDarkBackdrop(n)) {
              bgMask[n] = 1;
              queue[qTail++] = n;
            }
          }
          if (cy > 0) {
            const n = cur - w;
            if (bgMask[n] === 0 && isDarkBackdrop(n)) {
              bgMask[n] = 1;
              queue[qTail++] = n;
            }
          }
          if (cy < h - 1) {
            const n = cur + w;
            if (bgMask[n] === 0 && isDarkBackdrop(n)) {
              bgMask[n] = 1;
              queue[qTail++] = n;
            }
          }
        }

        // 2. Also clear any tiny enclosed pure-black pockets between curled fingers (e.g. pinch pose)
        for (let i = 0; i < w * h; i++) {
          if (bgMask[i] === 0) {
            const p = i * 4;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            if (r <= 11 && g <= 11 && b <= 14) {
              bgMask[i] = 1;
            }
          }
        }

        // 3. Apply clean alpha with 2-pixel anti-aliased edge feathering along silhouette
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            const p = idx * 4;

            if (bgMask[idx] === 1) {
              data[p + 3] = 0;
              continue;
            }

            // Check if this foreground pixel borders background (1px or 2px silhouette ring)
            let touchesBg = false;
            if (
              (x > 0 && bgMask[idx - 1] === 1) ||
              (x < w - 1 && bgMask[idx + 1] === 1) ||
              (y > 0 && bgMask[idx - w] === 1) ||
              (y < h - 1 && bgMask[idx + w] === 1)
            ) {
              touchesBg = true;
            }

            if (touchesBg) {
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              const maxCh = Math.max(r, g, b);
              // Smoothly ramp dark edge pixels so zero black fringe remains
              if (maxCh < 72) {
                const factor = Math.max(0, Math.min(1, (maxCh - 22) / 50));
                data[p + 3] = Math.round(factor * 255);
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        cutoutCache.set(src, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export const RealFemaleHandLayer: React.FC<RealFemaleHandLayerProps> = ({
  pose,
  companyName,
  accentHex,
  accentGlow,
  tapSignal,
  mouseX,
  mouseY,
  reducedMotion = false,
}) => {
  const [pointingUrl, setPointingUrl] = useState<string | null>(
    () => cutoutCache.get(femaleHandPointingImg) ?? null
  );
  const [pinchingUrl, setPinchingUrl] = useState<string | null>(
    () => cutoutCache.get(femaleHandPinchingImg) ?? null
  );

  useEffect(() => {
    let mounted = true;
    createTransparentHandCutout(femaleHandPointingImg).then((url) => {
      if (mounted) setPointingUrl(url);
    });
    createTransparentHandCutout(femaleHandPinchingImg).then((url) => {
      if (mounted) setPinchingUrl(url);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Fluid cursor-tracking 3D wrist motion so the real female hand gracefully follows pointer movement
  const handTiltX = useSpring(useTransform(mouseY, [-1, 1], [6, -7]), {
    stiffness: 150,
    damping: 22,
  });
  const handTiltY = useSpring(useTransform(mouseX, [-1, 1], [-11, 11]), {
    stiffness: 150,
    damping: 22,
  });
  const handRotateZ = useSpring(useTransform(mouseX, [-1, 1], [-4.5, 4.5]), {
    stiffness: 140,
    damping: 22,
  });
  const handShiftX = useSpring(useTransform(mouseX, [-1, 1], [-14, 14]), {
    stiffness: 140,
    damping: 24,
  });
  const handShiftY = useSpring(useTransform(mouseY, [-1, 1], [-8, 10]), {
    stiffness: 140,
    damping: 24,
  });

  const isPinch = pose === 'pinch';
  const activeUrl = isPinch ? pinchingUrl : pointingUrl;
  const fallbackSrc = isPinch ? femaleHandPinchingImg : femaleHandPointingImg;
  const usingCutout = Boolean(activeUrl && activeUrl.startsWith('data:image/png'));

  const tipLeft = isPinch ? '69%' : '50.5%';
  const tipTop = isPinch ? '12.5%' : '12.5%';

  return (
    <motion.div
      style={{
        rotateX: reducedMotion ? 0 : handTiltX,
        rotateY: reducedMotion ? 0 : handTiltY,
        rotateZ: reducedMotion ? 0 : handRotateZ,
        x: reducedMotion ? 0 : handShiftX,
        y: reducedMotion ? 0 : handShiftY,
        transformOrigin: '50% 96%',
        transformStyle: 'preserve-3d',
      }}
      className="pointer-events-none relative h-full w-full flex items-end justify-center select-none"
    >
      {/* Subtle tap-reach impulse wrapper */}
      <motion.div
        key={`hand-pose-${pose}`}
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0.4, scale: 0.96, y: 12 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          x: isPinch ? -42 : 0,
        }}
        transition={{ type: 'spring', stiffness: 210, damping: 24 }}
        className="relative h-[430px] sm:h-[490px] w-[320px] sm:w-[370px]"
      >
        {/* LUMINOUS COMPANY NAME FLOATING DIRECTLY AT THE TIP OF HER INDEX FINGER */}
        <motion.div
          key={`brand-holo-${companyName}-${tapSignal}`}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0.85, y: 3, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-full flex flex-col items-center"
          style={{
            left: tipLeft,
            top: `calc(${tipTop} - 6px)`,
          }}
        >
          <div
            className="relative whitespace-nowrap px-3 py-1 font-display text-base sm:text-xl font-extrabold tracking-tight text-transparent bg-clip-text"
            style={{
              backgroundImage:
                'linear-gradient(180deg, #ffffff 0%, #fef3c7 52%, #f59e0b 100%)',
              filter: `drop-shadow(0 0 14px ${accentGlow}) drop-shadow(0 2px 10px rgba(8, 4, 24, 0.95))`,
            }}
          >
            {companyName}
          </div>
          {/* Delicate luminous energy underline & light filament touching the fingertip spark */}
          <div
            aria-hidden="true"
            className="h-[1.5px] w-20 rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${accentHex} 50%, transparent 100%)`,
              boxShadow: `0 0 12px ${accentGlow}`,
            }}
          />
          <div
            aria-hidden="true"
            className="h-3.5 w-[1.5px]"
            style={{
              background: `linear-gradient(180deg, ${accentHex} 0%, #ffffff 100%)`,
              boxShadow: `0 0 10px ${accentGlow}`,
            }}
          />
        </motion.div>

        {/* Radiant Aura + Tap Spark anchored right at the tip of her extended index finger */}
        <motion.div
          key={`tip-spark-${tapSignal}-${pose}`}
          initial={{ scale: 0.65, opacity: 1 }}
          animate={{ scale: [0.85, 1.45, 1.0], opacity: [1, 0.9, 0.72] }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full blur-md"
          style={{
            left: tipLeft,
            top: tipTop,
            background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(254,240,138,0.85) 18%, ${accentGlow} 52%, transparent 76%)`,
          }}
        />
        {/* Crisp white starburst core at fingertip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
          style={{
            left: tipLeft,
            top: tipTop,
            boxShadow: `0 0 18px 6px rgba(255,255,255,0.9), 0 0 36px 12px ${accentHex}`,
          }}
        />

        {/* Photorealistic Real Female Hand (Transparent Alpha Cutout with Warm/Violet Rim Lighting) */}
        <img
          src={activeUrl ?? fallbackSrc}
          alt={
            isPinch
              ? `Real female hand holding illuminated ${companyName} package card`
              : `Real female hand with ${companyName} glowing at her fingertip and ISP packages orbiting around her finger`
          }
          referrerPolicy="no-referrer"
          draggable={false}
          className={`h-full w-full object-contain object-bottom transition-all duration-300 ${
            usingCutout ? '' : 'mix-blend-screen'
          }`}
          style={{
            filter: `drop-shadow(0 0 26px ${accentGlow}) drop-shadow(0 18px 30px rgba(8, 4, 24, 0.72))`,
            maskImage: 'linear-gradient(to top, transparent 0%, black 14%, black 100%)',
            WebkitMaskImage: 'linear-gradient(to top, transparent 0%, black 14%, black 100%)',
          }}
        />
      </motion.div>
    </motion.div>
  );
};
