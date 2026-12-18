import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { installAutoContrastGuard } from './utils/autoContrastGuard';
import './index.css';

// Clean up any stale Workbox/PWA dev service worker in development so it never blocks '/' navigation
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((registration) => {
          void registration.unregister();
        });
      })
      .catch(() => {});
  }
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => {
        keys.forEach((key) => {
          if (key.includes('workbox') || key.includes('vite-pwa')) {
            void caches.delete(key);
          }
        });
      })
      .catch(() => {});
  }
}

// Prevent uncaught errors injected by third-party browser extensions from disrupting the app
if (typeof window !== 'undefined') {
  const isBrowserExtensionNoise = (message: string, source: string, stack: string) => {
    const combined = `${source} ${stack} ${message}`;
    return (
      /chrome-extension:\/\/|moz-extension:\/\/|safari-extension:\/\//i.test(combined) ||
      /Could not establish connection\.\s*Receiving end does not exist/i.test(message)
    );
  };

  window.addEventListener(
    'error',
    (event) => {
      const msg = String(event.message || event.error?.message || '');
      const src = String(event.filename || '');
      const stack = String(event.error?.stack || '');
      if (isBrowserExtensionNoise(msg, src, stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event) => {
      const reason = event.reason;
      const msg = typeof reason === 'string' ? reason : String(reason?.message || '');
      const stack = typeof reason === 'object' && reason ? String(reason.stack || '') : '';
      if (isBrowserExtensionNoise(msg, '', stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected interface error.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080d19] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4 text-center">
            <h1 className="text-lg font-bold text-white">Workspace Recovery Needed</h1>
            <p className="text-xs text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <ThemeProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  </RootErrorBoundary>
);

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    window.requestAnimationFrame(() => {
      installAutoContrastGuard();
    });
  }, 220);
}
