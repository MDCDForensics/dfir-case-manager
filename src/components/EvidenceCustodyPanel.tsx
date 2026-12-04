"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { addBulkCustodyMovementAction } from "@/app/actions/evidence";
import { HierarchicalLocationSelect } from "@/components/HierarchicalLocationSelect";
import { SelectOrAdd } from "@/components/SelectOrAdd";
import { SignaturePad } from "@/components/SignaturePad";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import type { LocationRow } from "@/lib/locations";

type EvidenceItem = {
  id: string;
  evidenceNumber: string;
  deviceType: string;
  manufacturer: string | null;
  model: string | null;
  labStatus: "IN_LAB" | "RETURNED";
  location: { id?: string; name: string } | null;
  custodyEvents: {
    id: string;
    eventDate: string | Date;
    objectType: string;
    releasedBy: string;
    receivedBy: string;
    locationPurpose: string;
    notes: string | null;
    createdBy: { name: string } | null;
  }[];
};

type Lookup = { id: string; value: string };

function lastDocumentedLocation(e: EvidenceItem) {
  const lastMove = [...e.custodyEvents].sort(
    (a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime()
  )[0];
  return {
    locker: e.location?.name || null,
    lastMove: lastMove?.locationPurpose || null,
  };
}

export function EvidenceCustodyPanel({
  caseNumber,
  evidence,
  isLab,
  userName,
  parties,
  locations,
}: {
  caseNumber: string;
  evidence: EvidenceItem[];
  isLab: boolean;
  userName: string;
  parties: Lookup[];
  locations: LocationRow[];
}) {
  const [panel, setPanel] = useState<"closed" | "select" | "form" | "log">("closed");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const partyOptions = useMemo(
    () => [userName, ...parties.map((p) => p.value)].filter((v, i, a) => a.indexOf(v) === i),
    [userName, parties]
  );

  const logRows = useMemo(() => {
    return evidence
      .flatMap((e) =>
        e.custodyEvents.map((ev) => ({
          ...ev,
          evidenceNumber: e.evidenceNumber,
        }))
      )
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  }, [evidence]);

  const selectedItems = useMemo(
    () => evidence.filter((e) => selected.includes(e.id)),
    [evidence, selected]
  );

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function selectAll() {
    setSelected(evidence.map((e) => e.id));
  }

  function clearSelection() {
    setSelected([]);
  }

  function openMovement() {
    setError(null);
    setSelected(evidence.map((e) => e.id));
    setPanel("select");
  }

  async function onSubmit(formData: FormData) {
    setError(null);
    for (const id of selected) formData.append("evidenceId", id);
    startTransition(async () => {
      try {
        await addBulkCustodyMovementAction(caseNumber, formData);
        setPanel("closed");
        setSelected([]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to add movement");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Evidence</h2>
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-200 px-2 text-xs font-medium text-slate-800">
            {evidence.length}
          </span>
        </div>
        {evidence.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/cases/${caseNumber}/inventory`}
              className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
            >
              Explore
            </Link>
            {isLab ? (
              <>
                <button
                  type="button"
                  onClick={() => setPanel("log")}
                  className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
                >
                  Log
                </button>
                <button
                  type="button"
                  onClick={openMovement}
                  className="rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white hover:bg-teal-900"
                >
                  Movement
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {evidence.length === 0 ? (
        <p className="text-sm text-slate-500">
          No evidence yet. Add items after intake — custody stays with each evidence record.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {evidence.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <Link
                  href={`/evidence/${e.evidenceNumber}`}
                  className="font-medium text-teal-900 underline"
                >
                  {e.evidenceNumber}
                </Link>
                <p className="text-sm text-slate-600">
                  {labelDeviceType(e.deviceType)}
                  {e.manufacturer || e.model
                    ? ` · ${[e.manufacturer, e.model].filter(Boolean).join(" ")}`
                    : ""}
                  {e.location ? ` · ${e.location.name}` : ""}
                  {` · ${LAB_STATUS_LABELS[e.labStatus]}`}
                </p>
              </div>
              <Link href={`/evidence/${e.evidenceNumber}`} className="text-sm text-teal-800 underline">
                Open evidence
              </Link>
            </li>
          ))}
        </ul>
      )}

      {panel !== "closed" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-lg bg-white p-5 shadow-xl">
            {panel === "select" ? (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">Chain of custody movement</h3>
                    <p className="text-sm text-slate-600">
                      Select evidence items to include in this internal movement.
                    </p>
                  </div>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-sky-600 px-2 text-xs font-medium text-white">
                    {selected.length}
                  </span>
                </div>
                <div className="mb-3 flex gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="rounded border px-2 py-1 text-sm hover:bg-slate-50"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded border px-2 py-1 text-sm hover:bg-slate-50"
                  >
                    None
                  </button>
                </div>
                <ul className="mb-4 max-h-72 space-y-2 overflow-auto">
                  {evidence.map((e) => {
                    const on = selected.includes(e.id);
                    const prev = lastDocumentedLocation(e);
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => toggle(e.id)}
                          className={`flex w-full items-start justify-between rounded border px-3 py-2 text-left text-sm ${
                            on
                              ? "border-teal-700 bg-teal-50"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <span>
                            <span className="font-medium">{e.evidenceNumber}</span>
                            <span className="text-slate-600">
                              {" "}
                              · {labelDeviceType(e.deviceType)}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              Last location:{" "}
                              {prev.lastMove || prev.locker || "Not documented yet"}
                              {prev.lastMove && prev.locker && prev.lastMove !== prev.locker
                                ? ` · Current locker: ${prev.locker}`
                                : ""}
                            </span>
                          </span>
                          <span className="text-xs">{on ? "Selected" : "Click to select"}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPanel("closed")}
                    className="rounded border px-3 py-2 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={selected.length === 0}
                    onClick={() => setPanel("form")}
                    className="rounded bg-teal-800 px-3 py-2 text-sm text-white disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : null}

            {panel === "form" ? (
              <>
                <h3 className="mb-1 text-lg font-semibold">Add movement</h3>
                <p className="mb-3 text-sm text-slate-600">
                  Recording movement for {selected.length} item{selected.length === 1 ? "" : "s"}.
                </p>
                <div className="mb-4 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                  <p className="mb-1 font-medium text-slate-800">Previously documented location</p>
                  <ul className="space-y-1 text-slate-600">
                    {selectedItems.map((e) => {
                      const prev = lastDocumentedLocation(e);
                      return (
                        <li key={e.id}>
                          <span className="font-medium text-slate-800">{e.evidenceNumber}</span>
                          {": "}
                          {prev.lastMove || prev.locker || "Not documented yet"}
                          {prev.locker && prev.lastMove && prev.locker !== prev.lastMove
                            ? ` (locker index: ${prev.locker})`
                            : ""}
                        </li>
                      );
                    })}
                  </ul>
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
                      <HierarchicalLocationSelect
                        label="Location"
                        required
                        locations={locations}
                        defaultValue={selectedItems[0]?.location?.id || ""}
                      />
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
                    Mark selected evidence as returned (out of lab)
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
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPanel("select")}
                      className="rounded border px-3 py-2 text-sm"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanel("closed")}
                      className="rounded border px-3 py-2 text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={pending}
                      className="rounded bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {pending ? "Saving…" : "Add Movement"}
                    </button>
                  </div>
                </form>
              </>
            ) : null}

            {panel === "log" ? (
              <>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">Evidence log / chain of custody</h3>
                    <p className="text-sm text-slate-600">
                      Combined internal movements for all evidence on this case.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanel("closed")}
                    className="rounded border px-3 py-2 text-sm"
                  >
                    Close
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Evidence</th>
                        <th className="py-2 pr-3">Object</th>
                        <th className="py-2 pr-3">Released</th>
                        <th className="py-2 pr-3">Received</th>
                        <th className="py-2">Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logRows.map((row) => (
                        <tr key={row.id} className="border-t border-slate-100 align-top">
                          <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(row.eventDate)}</td>
                          <td className="py-2 pr-3">{row.evidenceNumber}</td>
                          <td className="py-2 pr-3">
                            {row.objectType === "IMAGE" ? "Image" : "Item"}
                          </td>
                          <td className="py-2 pr-3">{row.releasedBy}</td>
                          <td className="py-2 pr-3">{row.receivedBy}</td>
                          <td className="py-2">
                            {row.locationPurpose}
                            {row.notes ? (
                              <div className="text-xs text-slate-500">{row.notes}</div>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                      {logRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-slate-500">
                            No custody movements recorded yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
