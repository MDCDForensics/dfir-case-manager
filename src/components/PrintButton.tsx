"use client";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded bg-teal-800 px-3 py-1.5 text-sm text-white hover:bg-teal-900 print:hidden"
    >
      {label}
    </button>
  );
}
