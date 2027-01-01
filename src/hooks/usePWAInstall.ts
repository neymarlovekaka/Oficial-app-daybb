import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Module-level singletons so beforeinstallprompt and SW registration happen ONCE globally
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalIsInstalled = false;
let initialized = false;
let swPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/**
 * Single centralized Service Worker registration helper used by both PWA install & Web Push.
 */
export function registerAppServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !window.isSecureContext) {
    return Promise.resolve(null);
  }
  if (!swPromise) {
    swPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => {});
        return reg;
      })
      .catch(() => {
        swPromise = null;
        return null;
      });
  }
  return swPromise;
}

export function initPWACapture() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  globalIsInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalIsInstalled = true;
    globalDeferredPrompt = null;
    notifyListeners();
  });

  const mql = window.matchMedia?.('(display-mode: standalone)');
  if (mql) {
    const onChange = (ev: MediaQueryListEvent) => {
      globalIsInstalled = ev.matches || detectStandalone();
      if (globalIsInstalled) globalDeferredPrompt = null;
      notifyListeners();
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
    }
  }

  // Register Service Worker once at boot so Chromium qualifies for 1-tap install & push immediately
  void registerAppServiceWorker();
}

export function usePWAInstall() {
  const [, forceUpdate] = useState(0);
  const [isIOS, setIsIOS] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  useEffect(() => {
    initPWACapture();
    const ua = typeof window !== 'undefined' ? window.navigator.userAgent.toLowerCase() : '';
    setIsIOS(/iphone|ipad|ipod/.test(ua));
    setIsInAppBrowser(/instagram|fbav|fban|tiktok|whatsapp|line\/|twitter|snapchat/.test(ua));

    const handleChange = () => forceUpdate((n) => n + 1);
    listeners.add(handleChange);
    return () => {
      listeners.delete(handleChange);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!globalDeferredPrompt) return 'unavailable';
    try {
      await globalDeferredPrompt.prompt();
      const { outcome } = await globalDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        globalIsInstalled = true;
        globalDeferredPrompt = null;
        notifyListeners();
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(globalDeferredPrompt),
    isInstalled: globalIsInstalled,
    isIOS,
    isInAppBrowser,
    install,
  };
}
