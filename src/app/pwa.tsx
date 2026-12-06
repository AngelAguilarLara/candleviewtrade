import { useEffect, useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useToast } from '../ui/toast';

/**
 * PWA: aviso de versión nueva (el service worker está en modo "prompt") e instalación.
 */

/** Muestra "Hay una versión nueva · Actualizar" cuando el service worker tiene otra versión lista. */
export function PwaUpdater() {
  const show = useToast((s) => s.show);
  // Si otro aviso sustituye a este ("Caché borrada", un error…), vuelve a salir cuando ese se va.
  const toastVisible = useToast((s) => s.toast !== null);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (!r) return;
      // Una PWA instalada rara vez se recarga: comprobar actualizaciones cada hora y, como en el móvil los
      // temporizadores se congelan en segundo plano, también al volver a la app (como mucho cada 30 min).
      let last = Date.now();
      const check = () => {
        if (Date.now() - last < 30 * 60 * 1000) return;
        last = Date.now();
        void r.update().catch(() => {});
      };
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });
  useEffect(() => {
    if (needRefresh && !toastVisible) {
      show('Hay una versión nueva de la app', { label: 'Actualizar', run: () => void updateServiceWorker(true) }, Infinity);
    }
  }, [needRefresh, toastVisible, show, updateServiceWorker]);
  return null;
}

// ---------- Instalación ----------

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  // iPadOS se presenta como Mac con pantalla táctil.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** Llamar al arrancar (antes del primer render): el evento puede llegar muy pronto. */
export function initInstall() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // se ofrece desde Ajustes, no con el banner del navegador
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    emit();
  });
  // Instalada: pedir almacenamiento persistente para que el navegador no borre la caché de velas.
  // (Fuera de la app instalada no se pide: Firefox mostraría un permiso al usuario.)
  if (isStandalone()) void navigator.storage?.persist?.().catch(() => {});
}

export type InstallState = 'installed' | 'available' | 'ios' | 'unavailable';

function installState(): InstallState {
  if (installed || isStandalone()) return 'installed';
  if (deferred) return 'available';
  if (isIos()) return 'ios';
  return 'unavailable';
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    installState,
  );
}

export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  deferred = null;
  emit();
  return outcome === 'accepted';
}
