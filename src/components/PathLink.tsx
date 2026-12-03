"use client";

import { useState } from "react";

/** Shows a Synology/UNC/local path with copy + Windows file:// open attempt. */
export function PathLink({ pathValue }: { pathValue: string }) {
  const [copied, setCopied] = useState(false);
  if (!pathValue) return <span>—</span>;

  function toFileUrl(p: string) {
    const trimmed = p.trim();
    if (trimmed.startsWith("file:")) return trimmed;
    if (/^[A-Za-z]:[\\/]/.test(trimmed)) return `file:///${trimmed.replace(/\\/g, "/")}`;
    const normalized = trimmed.replace(/^\\\\/, "").replace(/\\/g, "/");
    return `file://${normalized}`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pathValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <code className="break-all rounded bg-slate-50 px-2 py-1 text-xs">{pathValue}</code>
      <button type="button" onClick={copy} className="rounded border px-2 py-1 text-xs">
        {copied ? "Copied" : "Copy path"}
      </button>
      <a
        href={toFileUrl(pathValue)}
        className="rounded border px-2 py-1 text-xs text-teal-800"
        title="Works best from Windows when the Synology share is mapped/available"
      >
        Open path
      </a>
    </div>
  );
}
