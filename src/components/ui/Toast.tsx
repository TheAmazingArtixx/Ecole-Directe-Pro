import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { ToastTone } from "../../types/school";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, { icon: typeof CheckCircle2; iconClass: string; ring: string }> = {
  success: { icon: CheckCircle2, iconClass: "text-emerald-500", ring: "ring-emerald-100" },
  error: { icon: AlertCircle, iconClass: "text-rose-500", ring: "ring-rose-100" },
  info: { icon: Info, iconClass: "text-brand-600", ring: "ring-brand-100" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counterRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());

  const remove = useCallback((id: number) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(id);
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastTone = "success") => {
      counterRef.current += 1;
      const id = counterRef.current;
      setToasts((previous) => [...previous.slice(-2), { id, message, tone }]);
      const timer = window.setTimeout(() => remove(id), 3800);
      timersRef.current.set(id, timer);
    },
    [remove],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== "undefined"
        ? createPortal(
            <div
              className="pointer-events-none fixed inset-x-0 bottom-24 z-[95] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end lg:px-0"
              aria-live="polite"
              role="status"
            >
              {toasts.map((item) => {
                const tone = TONE_STYLES[item.tone];
                const Icon = tone.icon;
                return (
                  <div
                    key={item.id}
                    className={`pointer-events-auto flex max-w-[min(420px,100%)] animate-toast-in items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-panel ring-1 ${tone.ring}`}
                  >
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${tone.iconClass}`} aria-hidden="true" />
                    <span>{item.message}</span>
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast doit être utilisé dans ToastProvider.");
  return context;
}
