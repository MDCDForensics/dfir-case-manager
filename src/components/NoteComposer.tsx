"use client";

import { useState } from "react";
import { Button, Field, TextArea, TextInput } from "@/components/Field";

type Template = { id: string; name: string; action: string | null; body: string };

export function NoteComposer({
  action,
  templates = [],
  showPrivileged = false,
  submitLabel = "Save note",
}: {
  action: (formData: FormData) => void | Promise<void>;
  templates?: Template[];
  showPrivileged?: boolean;
  submitLabel?: string;
}) {
  const [body, setBody] = useState("");
  const [noteAction, setNoteAction] = useState("");

  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setBody(t.body);
    if (t.action) setNoteAction(t.action);
  }

  return (
    <form action={action} className="mt-4 space-y-3">
      {templates.length > 0 ? (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Insert template</span>
          <select
            className="w-full rounded border border-slate-300 px-3 py-2"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) applyTemplate(e.target.value);
              e.target.value = "";
            }}
          >
            <option value="">— Select template —</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <Field label="Action (brief)">
        <TextInput
          name="action"
          value={noteAction}
          onChange={(e) => setNoteAction(e.target.value)}
          placeholder="e.g. Phone call, Imaging started"
        />
      </Field>
      <Field label="Note" required>
        <TextArea
          name="body"
          required
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      {showPrivileged ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="privileged" className="size-4" />
          Privileged / supervisory (lab only)
        </label>
      ) : null}
      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}
