"use client";

import { useState, type ReactNode } from "react";

/** Button that reveals a form panel; Cancel closes it without submitting. */
export function ExpandableFormPanel({
  buttonLabel,
  title,
  children,
  className = "",
}: {
  buttonLabel: string;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white hover:bg-teal-900"
        >
          {buttonLabel}
        </button>
      </div>
    );
  }

  return (
    <div className={`rounded border border-slate-200 bg-slate-50/50 p-3 ${className}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title || buttonLabel}</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
      {children}
    </div>
  );
}
