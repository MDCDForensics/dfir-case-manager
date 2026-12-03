"use client";

import { useMemo, useState } from "react";
import { runEntityTestAction } from "@/app/actions/catalog";
import { Button, Field, Select, TextArea, TextInput } from "@/components/Field";

type Item = {
  id: string;
  kind: "SOFTWARE" | "HARDWARE";
  name: string;
  version: string | null;
  model: string | null;
};

type Protocol = {
  id: string;
  name: string;
  description: string;
  procedure: string;
  scope: "SOFTWARE" | "HARDWARE" | "BOTH";
};

const KIND_LABEL = { SOFTWARE: "Software", HARDWARE: "Hardware" } as const;

export function RunTestForm({
  items,
  protocols,
  initialItemId,
}: {
  items: Item[];
  protocols: Protocol[];
  initialItemId?: string;
}) {
  const [itemId, setItemId] = useState(initialItemId || items[0]?.id || "");
  const selectedItem = items.find((i) => i.id === itemId) || items[0];
  const available = useMemo(
    () =>
      protocols.filter(
        (p) => !selectedItem || p.scope === "BOTH" || p.scope === selectedItem.kind
      ),
    [protocols, selectedItem]
  );
  const [protocolId, setProtocolId] = useState(available[0]?.id || "");
  const selectedProtocol =
    available.find((p) => p.id === protocolId) || available[0] || null;

  return (
    <form action={runEntityTestAction} className="mx-auto max-w-2xl space-y-4">
      <Field label="Software / hardware entity" required>
        <Select
          name="catalogItemId"
          required
          value={itemId}
          onChange={(e) => {
            const nextId = e.target.value;
            setItemId(nextId);
            const nextItem = items.find((i) => i.id === nextId);
            const nextProtocols = protocols.filter(
              (p) => !nextItem || p.scope === "BOTH" || p.scope === nextItem.kind
            );
            setProtocolId(nextProtocols[0]?.id || "");
          }}
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {KIND_LABEL[item.kind]} — {item.name}
              {item.version || item.model ? ` (${item.version || item.model})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Testing protocol" required>
        <Select
          name="protocolId"
          required
          value={selectedProtocol?.id || ""}
          onChange={(e) => setProtocolId(e.target.value)}
        >
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      {selectedProtocol ? (
        <div className="rounded border border-slate-100 bg-slate-50 p-3 text-sm text-slate-600">
          <p className="font-medium text-slate-800">Protocol summary</p>
          <p className="mt-1 whitespace-pre-wrap">{selectedProtocol.description}</p>
          <p className="mt-2 whitespace-pre-wrap text-slate-500">{selectedProtocol.procedure}</p>
        </div>
      ) : (
        <p className="text-sm text-amber-700">
          No protocols apply to this entity type. Create one under Protocols.
        </p>
      )}
      <Field label="Tested at" required>
        <TextInput
          name="testedAt"
          type="datetime-local"
          required
          defaultValue={new Date().toISOString().slice(0, 16)}
        />
      </Field>
      <Field label="Result" required>
        <Select name="result" required defaultValue="PASS">
          <option value="PASS">Pass</option>
          <option value="FAIL">Fail</option>
        </Select>
      </Field>
      <Field label="What test was performed / observed">
        <TextArea
          name="performedWork"
          rows={4}
          placeholder="Document the actual test run, tools used, hashes, observations…"
        />
      </Field>
      <Field label="Additional notes">
        <TextArea name="notes" rows={2} />
      </Field>
      <Button type="submit" disabled={!selectedProtocol}>
        Save test result
      </Button>
    </form>
  );
}
