"use client";

import { useState } from "react";

type IntakeFields = Record<string, string | boolean>;

export function IntakeDocxImport() {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | null) {
    if (!file) return;
    setBusy(true);
    setStatus("Parsing intake document…");
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/intake/parse", { method: "POST", body });
      const data = (await res.json()) as { error?: string; fields?: IntakeFields };
      if (!res.ok || !data.fields) throw new Error(data.error || "Parse failed");

      const form = document.getElementById("intake-form") as HTMLFormElement | null;
      if (!form) throw new Error("Intake form not found");

      for (const [key, value] of Object.entries(data.fields)) {
        if (key === "urgent") {
          const box = form.querySelector('input[name="urgent"]') as HTMLInputElement | null;
          if (box) box.checked = Boolean(value);
          continue;
        }
        const el = form.querySelector(`[name="${key}"]`) as
          | HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
          | null;
        if (!el) continue;
        const str = String(value ?? "");
        if (el instanceof HTMLSelectElement) {
          const match = Array.from(el.options).find(
            (o) => o.value.toLowerCase() === str.toLowerCase() || o.text.toLowerCase() === str.toLowerCase()
          );
          if (match) el.value = match.value;
          else if (str) {
            const opt = document.createElement("option");
            opt.value = str;
            opt.text = str;
            el.appendChild(opt);
            el.value = str;
          }
        } else {
          el.value = str;
        }
      }
      setStatus("Intake fields populated from the Word document. Review and submit.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-slate-200 bg-slate-50 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-slate-800">Import intake Word document</p>
          <p className="text-slate-600">
            Download the blank template, send it to the requestor, then import the completed DOCX
            here to fill the form.
          </p>
        </div>
        <a
          href="/api/intake/template"
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-white"
        >
          Download template (.docx)
        </a>
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-slate-700">Completed intake DOCX</span>
        <input
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={busy}
          onChange={(e) => onFile(e.target.files?.[0] || null)}
          className="block w-full text-sm"
        />
      </label>
      {status ? <p className="mt-2 text-teal-900">{status}</p> : null}
    </div>
  );
}
