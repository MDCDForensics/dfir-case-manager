"use client";

import { useState } from "react";

type Photo = {
  id: string;
  filename: string;
  caption: string | null;
};

export function PhotoGallery({ photos }: { photos: Photo[] }) {
  const [active, setActive] = useState<Photo | null>(null);
  if (photos.length === 0) {
    return <p className="text-sm text-slate-500">No photographs uploaded yet.</p>;
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {photos.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setActive(p)}
            className="overflow-hidden rounded border border-slate-200 bg-slate-50 text-left hover:border-teal-700"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/evidence/photos/${p.id}`}
              alt={p.caption || p.filename}
              className="h-32 w-full object-cover"
            />
            <div className="truncate px-2 py-1 text-xs text-slate-600">
              {p.caption || p.filename}
            </div>
          </button>
        ))}
      </div>
      {active ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setActive(null)}
        >
          <div
            className="max-h-[90vh] max-w-5xl overflow-auto rounded bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/evidence/photos/${active.id}`}
              alt={active.caption || active.filename}
              className="max-h-[80vh] w-auto max-w-full"
            />
            <div className="mt-2 flex items-center justify-between gap-3 text-sm">
              <span>{active.caption || active.filename}</span>
              <button
                type="button"
                className="rounded border px-2 py-1"
                onClick={() => setActive(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
