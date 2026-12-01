import { create } from 'zustand';

interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

interface ToastState {
  toast: Toast | null;
  show: (message: string, action?: Toast['action'], ms?: number) => void;
  dismiss: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (message, action, ms = 5000) => {
    if (timer) clearTimeout(timer);
    const id = Date.now();
    set({ toast: { id, message, action } });
    // ms = Infinity: aviso persistente hasta que se pulse su acción (setTimeout(Infinity) dispararía ya).
    if (Number.isFinite(ms)) timer = setTimeout(() => set((s) => (s.toast?.id === id ? { toast: null } : {})), ms);
  },
  dismiss: () => set({ toast: null }),
}));

/** Aviso flotante (p. ej. "Quitado de favoritos · Deshacer"). */
export function ToastHost() {
  const toast = useToast((s) => s.toast);
  const dismiss = useToast((s) => s.dismiss);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-[60] flex justify-center px-4 md:bottom-6"
      role="status"
      aria-live="polite"
    >
      {toast ? (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-surface-2 py-2 pr-2 pl-4 text-sm shadow-xl"
        >
          <span>{toast.message}</span>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action!.run();
                dismiss();
              }}
              className="min-h-9 rounded-lg px-3 font-semibold text-accent hover:bg-surface"
            >
              {toast.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
