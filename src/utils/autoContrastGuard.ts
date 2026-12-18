/**
 * Sitewide Automatic Contrast & Adaptive Text Highlight Guard
 * Ensures readable WCAG contrast across both White & Gold (light) and Dark NOC modes,
 * dynamically adjusting blended text/background pairs and adding protective highlight scrims
 * whenever dynamic components or overlays fall below contrast thresholds.
 */

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const DARK_INK: Rgba = { r: 20, g: 18, b: 14, a: 1 }; // #14120e
const LIGHT_INK: Rgba = { r: 248, g: 250, b: 252, a: 1 }; // #f8fafc

function parseCssColor(raw: string | null | undefined): Rgba | null {
  if (!raw || raw === 'transparent') return null;
  const match = raw.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)/i);
  if (!match) return null;
  const r = Math.max(0, Math.min(255, Number(match[1])));
  const g = Math.max(0, Math.min(255, Number(match[2])));
  const b = Math.max(0, Math.min(255, Number(match[3])));
  let a = 1;
  if (match[4] !== undefined) {
    a = match[4].endsWith('%') ? parseFloat(match[4]) / 100 : Number(match[4]);
    if (Number.isNaN(a)) a = 1;
  }
  return { r, g, b, a: Math.max(0, Math.min(1, a)) };
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
  if (a <= 0.001) return bg;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function relativeLuminance(c: Rgba): number {
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
}

function contrastRatio(c1: Rgba, c2: Rgba): number {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function extractFirstGradientColor(bgImage: string): Rgba | null {
  if (!bgImage || bgImage === 'none' || !bgImage.includes('gradient')) return null;
  const match = bgImage.match(/rgba?\([^)]+\)/i);
  if (!match) return null;
  return parseCssColor(match[0]);
}

function getBaseCanvasColor(): Rgba {
  const theme = document.documentElement.dataset.theme;
  return theme === 'light'
    ? { r: 252, g: 251, b: 247, a: 1 } // #fcfbf7
    : { r: 7, g: 11, b: 20, a: 1 }; // #070b14
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYGON',
  'POLYLINE',
  'DEFS',
  'LINEARGRADIENT',
  'RADIALGRADIENT',
  'STOP',
  'VIDEO',
  'AUDIO',
  'CANVAS',
  'IFRAME',
  'IMG',
  'BR',
  'HR',
  'OPTION',
]);

function shouldSkipElement(el: Element): boolean {
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('svg, .leaflet-tile-pane, .leaflet-marker-pane, .leaflet-overlay-pane')) {
    return true;
  }
  if (el.classList.contains('sr-only') || el.getAttribute('aria-hidden') === 'true') {
    return true;
  }
  return false;
}

function hasDirectReadableText(el: Element): boolean {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    const type = (el as HTMLInputElement).type;
    return type !== 'checkbox' && type !== 'radio' && type !== 'range' && type !== 'hidden';
  }
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim().length > 0) {
      return true;
    }
  }
  return false;
}

function resolveEffectiveBackground(el: Element): { bg: Rgba; overGradientOrMedia: boolean } {
  const chain: Array<{ color: Rgba | null; grad: Rgba | null; hasMedia: boolean }> = [];
  let cur: Element | null = el;
  let overGradientOrMedia = false;

  while (cur && cur.nodeType === Node.ELEMENT_NODE) {
    const cs = window.getComputedStyle(cur);
    const bgColor = parseCssColor(cs.backgroundColor);
    const bgGrad = extractFirstGradientColor(cs.backgroundImage);
    const isAbsoluteOverlay = cs.position === 'absolute' || cs.position === 'fixed';
    const hasImgBackdrop =
      isAbsoluteOverlay &&
      Boolean(cur.parentElement && cur.parentElement.querySelector('img, video, canvas'));

    if (bgGrad || hasImgBackdrop) {
      overGradientOrMedia = true;
    }

    chain.push({
      color: bgColor,
      grad: bgGrad,
      hasMedia: hasImgBackdrop,
    });

    if (bgColor && bgColor.a >= 0.96 && !bgGrad) {
      break;
    }
    if (cur === document.body || cur === document.documentElement) break;
    cur = cur.parentElement;
  }

  let acc = getBaseCanvasColor();
  for (let i = chain.length - 1; i >= 0; i--) {
    const layer = chain[i];
    if (layer.hasMedia && !layer.color) {
      // Dark photo scrim baseline when overlaid on imagery
      acc = compositeOver({ r: 10, g: 14, b: 24, a: 0.65 }, acc);
    }
    if (layer.color && layer.color.a > 0.01) {
      acc = compositeOver(layer.color, acc);
    } else if (layer.grad && layer.grad.a > 0.05) {
      acc = compositeOver({ ...layer.grad, a: Math.max(0.75, layer.grad.a) }, acc);
    }
  }

  return { bg: acc, overGradientOrMedia };
}

function evaluateElementContrast(el: Element): void {
  if (!(el instanceof HTMLElement)) return;
  if (shouldSkipElement(el) || !hasDirectReadableText(el)) {
    if (el.hasAttribute('data-auto-contrast')) {
      el.removeAttribute('data-auto-contrast');
    }
    return;
  }

  const cs = window.getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.08) {
    return;
  }

  // Respect gradient-clipped decorative display typography
  const webkitClip = cs.getPropertyValue('-webkit-background-clip') || cs.backgroundClip;
  if (webkitClip === 'text') {
    return;
  }

  const fg = parseCssColor(cs.color);
  if (!fg || fg.a < 0.05) return;

  const { bg, overGradientOrMedia } = resolveEffectiveBackground(el);
  const effectiveFg = fg.a < 0.99 ? compositeOver(fg, bg) : fg;
  const ratio = contrastRatio(effectiveFg, bg);

  const fontSize = parseFloat(cs.fontSize) || 14;
  const fontWeight = parseInt(cs.fontWeight, 10) || 400;
  const isLargeText = fontSize >= 18 || (fontSize >= 14 && fontWeight >= 600);
  const minRatio = isLargeText ? 3.25 : 4.45;

  if (ratio >= minRatio) {
    if (el.hasAttribute('data-auto-contrast')) {
      el.removeAttribute('data-auto-contrast');
    }
    return;
  }

  const darkContrast = contrastRatio(DARK_INK, bg);
  const lightContrast = contrastRatio(LIGHT_INK, bg);
  const chooseDarkInk = darkContrast >= lightContrast;

  if (overGradientOrMedia) {
    el.setAttribute('data-auto-contrast', chooseDarkInk ? 'scrim-dark-ink' : 'scrim-light-ink');
  } else {
    el.setAttribute('data-auto-contrast', chooseDarkInk ? 'dark-ink' : 'light-ink');
  }
}

function scanRoot(root: Element): void {
  evaluateElementContrast(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    if (node instanceof Element) {
      evaluateElementContrast(node);
    }
    node = walker.nextNode();
  }
}

export function installAutoContrastGuard(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const pendingRoots = new Set<Element>();
  let rafId = 0;
  let debounceTimer = 0;
  let themeResetRequested = false;

  const flush = () => {
    rafId = 0;
    if (themeResetRequested) {
      themeResetRequested = false;
      const marked = document.querySelectorAll('[data-auto-contrast]');
      marked.forEach((el) => el.removeAttribute('data-auto-contrast'));
      if (document.body) scanRoot(document.body);
      pendingRoots.clear();
      return;
    }

    if (pendingRoots.has(document.body)) {
      pendingRoots.clear();
      if (document.body) scanRoot(document.body);
      return;
    }

    const roots = Array.from(pendingRoots).slice(0, 40);
    pendingRoots.clear();
    for (const r of roots) {
      if (r.isConnected) {
        scanRoot(r);
      }
    }
  };

  const scheduleFlush = (delayMs = 160) => {
    if (debounceTimer || rafId) return;
    debounceTimer = window.setTimeout(() => {
      debounceTimer = 0;
      rafId = window.requestAnimationFrame(flush);
    }, delayMs);
  };

  const scheduleFullThemeRescan = () => {
    themeResetRequested = true;
    scheduleFlush(60);
  };

  const scheduleRootScan = (root: Element) => {
    if (pendingRoots.size > 60) {
      pendingRoots.clear();
      if (document.body) pendingRoots.add(document.body);
    } else if (!pendingRoots.has(document.body)) {
      pendingRoots.add(root);
    }
    scheduleFlush(180);
  };

  // Initial pass deferred so first paint renders without blocking
  if (document.body) {
    scheduleRootScan(document.body);
  }

  // Re-evaluate whenever data-theme changes between White & Gold and Dark NOC
  const themeObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes' && m.attributeName === 'data-theme') {
        scheduleFullThemeRescan();
        break;
      }
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Re-evaluate dynamically mounted modals, tabs, drawers, or route portals
  // Observe class transitions only (avoid style attribute churn during animations)
  const domObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'childList') {
        for (let i = 0; i < m.addedNodes.length; i++) {
          const added = m.addedNodes[i];
          if (added instanceof Element) {
            scheduleRootScan(added);
          } else if (added.nodeType === Node.TEXT_NODE && added.parentElement) {
            scheduleRootScan(added.parentElement);
          }
        }
      } else if (m.type === 'attributes' && m.target instanceof Element) {
        if (m.attributeName === 'class') {
          scheduleRootScan(m.target);
        }
      }
    }
  });

  if (document.body) {
    domObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  // Instant hover & focus contrast protection (throttled per-element)
  const handleHoverOrFocus = (evt: Event) => {
    const target = evt.target;
    if (target instanceof Element) {
      scheduleRootScan(target);
    }
  };

  document.addEventListener('pointerenter', handleHoverOrFocus, true);
  document.addEventListener('focusin', handleHoverOrFocus, true);

  return () => {
    themeObserver.disconnect();
    domObserver.disconnect();
    document.removeEventListener('pointerenter', handleHoverOrFocus, true);
    document.removeEventListener('focusin', handleHoverOrFocus, true);
    if (debounceTimer) window.clearTimeout(debounceTimer);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}
