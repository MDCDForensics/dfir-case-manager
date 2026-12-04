"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Hit = {
  evidenceNumber: string;
  caseNumber: string;
  propertyTag: string | null;
  serviceTag: string | null;
};

export function DuplicateTagWarning({
  propertyTagName = "propertyTag",
  serviceTagName = "serviceTag",
  excludeEvidenceId,
  formId,
}: {
  propertyTagName?: string;
  serviceTagName?: string;
  excludeEvidenceId?: string;
  /** Optional: watch inputs inside this form id */
  formId?: string;
}) {
  const [hits, setHits] = useState<Hit[]>([]);

  useEffect(() => {
    const root = formId ? document.getElementById(formId) : document;
    if (!root) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    function check() {
      const prop = (root!.querySelector(`[name="${propertyTagName}"]`) as HTMLInputElement | null)
        ?.value;
      const svc = (root!.querySelector(`[name="${serviceTagName}"]`) as HTMLInputElement | null)
        ?.value;
      if (!prop?.trim() && !svc?.trim()) {
        setHits([]);
        return;
      }
      const qs = new URLSearchParams();
      if (prop?.trim()) qs.set("propertyTag", prop.trim());
      if (svc?.trim()) qs.set("serviceTag", svc.trim());
      if (excludeEvidenceId) qs.set("excludeEvidenceId", excludeEvidenceId);
      fetch(`/api/evidence/duplicates?${qs}`)
        .then((r) => r.json())
        .then((data) => setHits(data.duplicates || []))
        .catch(() => setHits([]));
    }

    function onInput() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(check, 350);
    }

    root.addEventListener("input", onInput);
    return () => {
      root.removeEventListener("input", onInput);
      if (timer) clearTimeout(timer);
    };
  }, [propertyTagName, serviceTagName, excludeEvidenceId, formId]);

  if (hits.length === 0) return null;

  return (
    <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <p className="font-medium">Possible duplicate identifier</p>
      <ul className="mt-1 list-disc pl-5">
        {hits.map((h) => (
          <li key={h.evidenceNumber}>
            <Link href={`/evidence/${h.evidenceNumber}`} className="underline">
              {h.evidenceNumber}
            </Link>{" "}
            on case{" "}
            <Link href={`/cases/${h.caseNumber}`} className="underline">
              {h.caseNumber}
            </Link>
            {h.propertyTag ? ` · property ${h.propertyTag}` : ""}
            {h.serviceTag ? ` · service ${h.serviceTag}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
