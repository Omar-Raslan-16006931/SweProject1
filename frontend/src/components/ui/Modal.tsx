"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { spring } from "@/lib/motion";

/**
 * iOS-style sheet that pops in.
 *
 * <Modal open={open} onClose={() => setOpen(false)} title="Edit comment">...</Modal>
 */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="absolute inset-0 bg-slate-900/25 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg rounded-2xl bg-surface p-6 shadow-lift"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={spring}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              {title && <h2 className="text-lg font-semibold">{title}</h2>}
              <button onClick={onClose} aria-label="Close" className="ml-auto cursor-pointer text-muted transition-colors hover:text-ink">
                <X size={20} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Yes/no confirm dialog built on Modal. */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Confirm",
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: ReactNode;
  confirmText?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="text-[15px] text-muted">{message}</div>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} className="h-11 cursor-pointer rounded-xl px-5 text-[15px] font-medium text-ink hover:bg-brand-50">
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className={`h-11 cursor-pointer rounded-xl px-5 text-[15px] font-medium text-white shadow-soft disabled:opacity-50 ${danger ? "bg-danger" : "bg-brand-500 hover:bg-brand-600"}`}
        >
          {loading ? "Please wait..." : confirmText}
        </button>
      </div>
    </Modal>
  );
}
