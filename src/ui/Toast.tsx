"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { cn } from "./cn";

type ToastItem = { id: number; message: ReactNode; tone: "default" | "success" | "danger" };
const Ctx = createContext<(message: ReactNode, tone?: ToastItem["tone"]) => void>(() => undefined);

/** Bottom-centered toasts. Use: `const toast = useToast(); toast(t("saved"), "success")`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: ReactNode, tone: ToastItem["tone"] = "default") => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[1100] flex flex-col items-center gap-2 px-4">
        {items.map((x) => (
          <div key={x.id} role="status" className={cn("pointer-events-auto max-w-[520px] rounded-full px-5 py-3 text-sm font-bold shadow-[var(--shadow-pop)]", x.tone === "danger" ? "bg-danger text-white" : x.tone === "success" ? "bg-success text-white" : "bg-ink text-white")}>
            {x.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
