"use client";

import React, { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ToastMessage {
  type: "ok" | "err";
  text: string;
}

/**
 * Notificación flotante fija (bottom-right) que NO empuja el DOM ni provoca
 * saltos de layout (CLS = 0) ni pérdida de posición de scroll.
 */
export function ToastBanner({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => onCloseRef.current(), 5500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-[60] max-w-md w-[calc(100vw-2.5rem)] pointer-events-auto"
    >
      <div
        className={`px-4 py-3.5 rounded-xl border shadow-lg text-sm font-medium flex items-start gap-2.5 ${
          toast.type === "ok"
            ? "bg-emerald-950 text-emerald-50 border-emerald-700"
            : "bg-rose-950 text-rose-50 border-rose-700"
        }`}
      >
        {toast.type === "ok" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
        )}
        <span className="flex-1 leading-snug">{toast.text}</span>
        <button
          type="button"
          aria-label="Cerrar notificación"
          onClick={onClose}
          className="p-0.5 rounded hover:bg-white/10 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
