"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface DialogProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/** A sheet on phones, a panel on larger screens. The browser traps focus for us. */
export function Dialog({ title, open, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7">
          <header className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-3xl font-medium">{title}</h2>
            <button
              type="button"
              className="icon-button -mr-2"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="size-5" strokeWidth={1.7} />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
