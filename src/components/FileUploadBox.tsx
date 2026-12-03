"use client";

import { useRef, useState } from "react";

type Props = {
  name?: string;
  noteName?: string;
  accept?: string;
  multiple?: boolean;
  label?: string;
};

export function FileUploadBox({
  name = "file",
  noteName = "note",
  accept,
  multiple = false,
  label = "Drop files here or click to browse",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);

  function applyFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const next = multiple ? Array.from(list) : [list[0]];
    setFiles(next);
    if (inputRef.current) {
      const dt = new DataTransfer();
      next.forEach((f) => dt.items.add(f));
      inputRef.current.files = dt.files;
    }
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          applyFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded border-2 border-dashed px-4 py-8 text-center transition ${
          dragging
            ? "border-teal-700 bg-teal-50"
            : "border-slate-300 bg-slate-50 hover:border-teal-600 hover:bg-white"
        }`}
      >
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <p className="mt-1 text-xs text-slate-500">
          {multiple ? "Multiple files allowed" : "One file at a time"}
          {accept ? ` · ${accept}` : ""}
        </p>
        <input
          ref={inputRef}
          type="file"
          name={name}
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => applyFiles(e.target.files)}
        />
      </div>

      {files.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {files.map((f) => (
            <li key={`${f.name}-${f.size}`} className="rounded border border-slate-200 px-3 py-2">
              <div className="font-medium text-slate-800">{f.name}</div>
              <div className="text-xs text-slate-500">
                {(f.size / 1024).toFixed(1)} KB · {f.type || "unknown type"}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">Note / what is this?</span>
        <textarea
          name={noteName}
          rows={2}
          placeholder="e.g. Defender detection CSV from SOC"
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </label>
    </div>
  );
}
