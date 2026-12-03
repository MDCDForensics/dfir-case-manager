"use client";

import { useId, useState } from "react";

const ADD_VALUE = "__add_new__";

type Props = {
  label: string;
  name: string;
  newName: string;
  options: string[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  addLabel?: string;
  newPlaceholder?: string;
};

/** Dropdown with a final “Add new…” choice that swaps in a text field. */
export function SelectOrAdd({
  label,
  name,
  newName,
  options,
  defaultValue = "",
  required,
  allowEmpty,
  emptyLabel = "— Select —",
  addLabel = "Add new…",
  newPlaceholder = "Enter new value",
}: Props) {
  const id = useId();
  const unique = options.filter((v, i, a) => v && a.indexOf(v) === i);
  const initial =
    defaultValue && unique.includes(defaultValue)
      ? defaultValue
      : allowEmpty
        ? ""
        : unique[0] || ADD_VALUE;
  const [mode, setMode] = useState<"list" | "add">(
    initial === ADD_VALUE && unique.length === 0 ? "add" : "list"
  );
  const [selected, setSelected] = useState(initial === ADD_VALUE ? "" : initial);

  return (
    <div className="block space-y-1 text-sm">
      <label htmlFor={id} className="block font-medium text-slate-700">
        {label}
        {required ? <span className="text-rose-600"> *</span> : null}
      </label>
      {mode === "list" ? (
        <>
          <select
            id={id}
            name={name}
            required={required}
            value={selected}
            onChange={(e) => {
              if (e.target.value === ADD_VALUE) {
                setMode("add");
                setSelected("");
                return;
              }
              setSelected(e.target.value);
            }}
            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
          >
            {allowEmpty ? <option value="">{emptyLabel}</option> : null}
            {unique.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value={ADD_VALUE}>{addLabel}</option>
          </select>
          <input type="hidden" name={newName} value="" />
        </>
      ) : (
        <div className="flex gap-2">
          <input type="hidden" name={name} value="" />
          <input
            id={id}
            name={newName}
            required={required}
            autoFocus
            placeholder={newPlaceholder}
            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
          />
          {unique.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setMode("list");
                setSelected(allowEmpty ? "" : unique[0] || "");
              }}
              className="shrink-0 rounded border border-slate-300 px-2 text-xs text-slate-600 hover:bg-slate-50"
            >
              List
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
