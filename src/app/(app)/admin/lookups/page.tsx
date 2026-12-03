import Link from "next/link";
import { LookupKind, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { addLookupOptionAction, deactivateLookupOptionAction } from "@/app/actions/lookups";
import { Button, Card, Field, Select, TextInput } from "@/components/Field";
import { LOOKUP_KIND_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function AdminLookupsPage() {
  const user = await requireUser();
  if (user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");

  const [lookups, locations] = await Promise.all([
    prisma.lookupOption.findMany({
      where: { active: true },
      orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { value: "asc" }],
    }),
    prisma.evidenceLocation.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          <Link href="/admin" className="underline">
            Administration
          </Link>{" "}
          / Dropdown catalogs
        </p>
        <h1 className="font-display text-3xl">Dropdown catalogs</h1>
        <p className="text-slate-600">
          Manage selectable values for case type, device type, image type, COC fields, and locker
          locations. Users can also add values inline while working a case.
        </p>
      </div>

      <Card title="Add catalog value">
        <form action={addLookupOptionAction} className="grid gap-3 sm:grid-cols-3">
          <Field label="Catalog" required>
            <Select name="kind" required defaultValue="CASE_TYPE">
              {Object.entries(LOOKUP_KIND_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="New value" required>
            <TextInput name="value" required placeholder="e.g. Insider Threat" />
          </Field>
          <div className="flex items-end">
            <Button type="submit">Add value</Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(LOOKUP_KIND_LABELS) as LookupKind[]).map((kind) => (
          <Card key={kind} title={LOOKUP_KIND_LABELS[kind]}>
            <ul className="space-y-1 text-sm">
              {lookups
                .filter((l) => l.kind === kind)
                .map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-100 px-2 py-1"
                  >
                    <span>{l.value}</span>
                    <form
                      action={async () => {
                        "use server";
                        await deactivateLookupOptionAction(l.id);
                      }}
                    >
                      <button type="submit" className="text-xs text-rose-700 underline">
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              {lookups.filter((l) => l.kind === kind).length === 0 ? (
                <li className="text-slate-500">None yet.</li>
              ) : null}
            </ul>
          </Card>
        ))}
      </div>

      <Card title="Evidence locker locations">
        <ul className="space-y-1 text-sm">
          {locations.map((l) => (
            <li key={l.id} className="rounded border border-slate-100 px-2 py-1">
              {l.name}
            </li>
          ))}
          {locations.length === 0 ? (
            <li className="text-slate-500">Add lockers when creating evidence.</li>
          ) : null}
        </ul>
      </Card>
    </div>
  );
}
