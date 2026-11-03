"use client";

import * as RadixToast from "@radix-ui/react-toast";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type ToastInput = { title: string; tone?: "success" | "danger"; description?: string };
type ToastItem = ToastInput & { id: number };

let nextId = 1;
const listeners = new Set<(t: ToastItem) => void>();

/** Show a toast from any client component (e.g. after a server action resolves). */
export function toast(input: ToastInput): void {
  const item = { ...input, id: nextId++ };
  listeners.forEach((l) => l(item));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const add = (t: ToastItem) => setItems((prev) => [...prev, t]);
    listeners.add(add);
    return () => {
      listeners.delete(add);
    };
  }, []);

  return (
    <RadixToast.Provider duration={4000} swipeDirection="down">
      {items.map(({ id, title, description, tone = "success" }) => {
        const Icon = tone === "danger" ? CircleAlert : CircleCheck;
        return (
          <RadixToast.Root
            key={id}
            onOpenChange={(open) => !open && setItems((prev) => prev.filter((t) => t.id !== id))}
            className="anim-toast flex items-start gap-3 rounded-card bg-ink px-5 py-4 text-white shadow-float"
          >
            <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", tone === "danger" ? "text-rose-from" : "text-mint-from")} />
            <div className="flex flex-col gap-0.5">
              <RadixToast.Title className="text-sm font-semibold">{title}</RadixToast.Title>
              {description && <RadixToast.Description className="text-sm text-white/80">{description}</RadixToast.Description>}
            </div>
          </RadixToast.Root>
        );
      })}
      <RadixToast.Viewport className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 outline-none md:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))]" />
    </RadixToast.Provider>
  );
}
