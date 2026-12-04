"use client";

import { useMemo, useState } from "react";
import { groupLocations, locationShortName, type LocationRow } from "@/lib/locations";

const ADD_VALUE = "__add_new__";

type Props = {
  label?: string;
  name?: string;
  newName?: string;
  locations: LocationRow[];
  defaultValue?: string;
  required?: boolean;
  /** When set, also post location id under this name. */
  idName?: string;
  allowAdd?: boolean;
};

export function HierarchicalLocationSelect({
  label = "Location",
  name = "locationPurpose",
  newName = "newLocationPurpose",
  locations,
  defaultValue = "",
  required = false,
  idName = "locationId",
  allowAdd = true,
}: Props) {
  const groups = useMemo(() => groupLocations(locations), [locations]);
  const flatOptions = useMemo(() => {
    const opts: { id: string; label: string }[] = [];
    for (const g of groups) {
      if (g.children.length === 0) {
        opts.push({ id: g.root.id, label: g.root.name });
      } else {
        for (const c of g.children) {
          opts.push({
            id: c.id,
            label: c.name.includes(" › ")
              ? c.name
              : `${g.root.name} › ${locationShortName(c, g.root)}`,
          });
        }
      }
    }
    return opts;
  }, [groups]);

  const defaultId =
    flatOptions.find((o) => o.id === defaultValue || o.label === defaultValue)?.id ||
    (required ? flatOptions[0]?.id || "" : "");

  const [mode, setMode] = useState<"list" | "add">("list");
  const [selectedId, setSelectedId] = useState(defaultId);
  const selectedLabel = flatOptions.find((o) => o.id === selectedId)?.label || "";

  return (
    <div className="block space-y-1 text-sm">
      <span className="block font-medium text-slate-700">
        {label}
        {required ? <span className="text-rose-600"> *</span> : null}
      </span>
      {mode === "list" ? (
        <>
          <select
            required={required}
            value={selectedId}
            onChange={(e) => {
              if (e.target.value === ADD_VALUE) {
                setMode("add");
                return;
              }
              setSelectedId(e.target.value);
            }}
            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
          >
            {!required ? <option value="">— Select —</option> : null}
            {flatOptions.length === 0 && required ? (
              <option value="">No locations configured</option>
            ) : null}
            {groups.map((g) =>
              g.children.length === 0 ? (
                <option key={g.root.id} value={g.root.id}>
                  {g.root.name}
                </option>
              ) : (
                <optgroup key={g.root.id} label={g.root.name}>
                  {g.children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locationShortName(c, g.root)}
                    </option>
                  ))}
                </optgroup>
              )
            )}
            {allowAdd ? <option value={ADD_VALUE}>Add new location…</option> : null}
          </select>
          <input type="hidden" name={name} value={selectedLabel} />
          <input type="hidden" name={idName} value={selectedId} />
          <input type="hidden" name={newName} value="" />
        </>
      ) : (
        <div className="space-y-2">
          <input type="hidden" name={name} value="" />
          <input type="hidden" name={idName} value="" />
          <select
            name="newLocationParentId"
            defaultValue=""
            className="w-full rounded border border-slate-300 px-3 py-2"
          >
            <option value="">Top-level location (category)</option>
            {groups.map((g) => (
              <option key={g.root.id} value={g.root.id}>
                Under: {g.root.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              name={newName}
              required={required}
              autoFocus
              placeholder="e.g. Locker 1 or A1"
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
            <button
              type="button"
              onClick={() => setMode("list")}
              className="shrink-0 rounded border border-slate-300 px-2 text-xs text-slate-600 hover:bg-slate-50"
            >
              List
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
