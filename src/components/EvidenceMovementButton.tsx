"use client";

import { useState, useTransition } from "react";
import { addBulkCustodyMovementAction } from "@/app/actions/evidence";
import { HierarchicalLocationSelect } from "@/components/HierarchicalLocationSelect";
import { SelectOrAdd } from "@/components/SelectOrAdd";
import { SignaturePad } from "@/components/SignaturePad";
import type { LocationRow } from "@/lib/locations";

type Lookup = { id: string; value: string };

export function EvidenceMovementButton({
  caseNumber,
  evidenceId,
  userName,
  parties,
  locations,
  previousLocation,
  currentLocker,
}: {
  caseNumber: string;
  evidenceId: string;
  userName: string;
  parties: Lookup[];
  locations: LocationRow[];
  previousLocation?: string | null;
  currentLocker?: string | null;
  currentLockerId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const partyOptions = [userName, ...parties.map((p) => p.value)].filter(
    (v, i, a) => a.indexOf(v) === i
  );

  function onSubmit(formData: FormData) {
    setError(null);
    formData.append("evidenceId", evidenceId);
    startTransition(async () => {
      try {
        await addBulkCustodyMovementAction(caseNumber, formData);
        setOpen(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to add movement");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white hover:bg-teal-900"
      >
        Movement
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-lg bg-white p-5 shadow-xl">
            <h3 className="mb-1 text-lg font-semibold">Add movement</h3>
            <p className="mb-3 text-sm text-slate-600">
              Internal chain of custody for this evidence item.
            </p>
            <div className="mb-4 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <span className="font-medium">Previously documented location: </span>
              {previousLocation || currentLocker || "Not documented yet"}
              {previousLocation && currentLocker && previousLocation !== currentLocker
                ? ` (locker index: ${currentLocker})`
                : ""}
            </div>
            {error ? (
              <p className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {error}
              </p>
            ) : null}
            <form action={onSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Object</span>
                  <select
                    name="objectType"
                    defaultValue="ITEM"
                    className="w-full rounded border border-slate-300 px-3 py-2"
                  >
                    <option value="ITEM">Item (tangible device)</option>
                    <option value="IMAGE">Image (digital evidence)</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Date / time</span>
                  <input
                    name="eventDate"
                    type="datetime-local"
                    required
                    defaultValue={new Date().toISOString().slice(0, 16)}
                    className="w-full rounded border border-slate-300 px-3 py-2"
                  />
                </label>
                <div className="sm:col-span-2">
                  <HierarchicalLocationSelect label="Location" required locations={locations} />
                </div>
                <SelectOrAdd
                  label="Released by"
                  name="releasedBy"
                  newName="newReleasedBy"
                  required
                  options={partyOptions}
                  defaultValue={userName}
                  addLabel="Add new person…"
                  newPlaceholder="Name"
                />
                <SelectOrAdd
                  label="Received by"
                  name="receivedBy"
                  newName="newReceivedBy"
                  required
                  allowEmpty
                  options={partyOptions}
                  addLabel="Add new person…"
                  newPlaceholder="Name"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="markReturned" className="size-4" />
                Mark evidence as returned (out of lab)
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Notes</span>
                <textarea
                  name="notes"
                  rows={2}
                  className="w-full rounded border border-slate-300 px-3 py-2"
                />
              </label>
              <SignaturePad required />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded border px-3 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded bg-emerald-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {pending ? "Saving…" : "Add Movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
