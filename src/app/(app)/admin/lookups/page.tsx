import Link from "next/link";
import { LookupKind, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import {
  addLookupOptionAction,
  createLockerLocationAction,
  deactivateLockerLocationAction,
  deactivateLookupOptionAction,
  renameLockerLocationAction,
} from "@/app/actions/lookups";
import { Button, Card, Field, Select, TextInput } from "@/components/Field";
import { LOOKUP_KIND_LABELS } from "@/lib/constants";
import { groupLocations, locationShortName } from "@/lib/locations";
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
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  const groups = groupLocations(locations);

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
          Manage selectable values for case type, device type, image type, COC parties, and
          hierarchical evidence locations (e.g. Locker 1 → A1).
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

      <Card title="Evidence locations (categories & slots)">
        <p className="mb-4 text-sm text-slate-600">
          Add a top-level category such as <strong>Locker 1</strong>, then add slots under it (
          <strong>A1</strong>, <strong>A2</strong>, <strong>B1</strong>). Movement Location dropdowns
          use these groups.
        </p>
        <form action={createLockerLocationAction} className="mb-4 grid gap-3 sm:grid-cols-3">
          <Field label="Name" required>
            <TextInput name="name" required placeholder="Locker 1 or A1" />
          </Field>
          <Field label="Under category">
            <Select name="parentId" defaultValue="">
              <option value="">— Top-level category —</option>
              {groups.map((g) => (
                <option key={g.root.id} value={g.root.id}>
                  {g.root.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button type="submit">Add location</Button>
          </div>
        </form>

        <ul className="space-y-4 text-sm">
          {groups.map((g) => (
            <li key={g.root.id} className="rounded border border-slate-200 p-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <form
                  action={async (fd) => {
                    "use server";
                    await renameLockerLocationAction(g.root.id, fd);
                  }}
                  className="flex min-w-[240px] flex-1 flex-wrap items-end gap-2"
                >
                  <div className="min-w-[180px] flex-1">
                    <Field label="Category">
                      <TextInput name="name" required defaultValue={g.root.name} />
                    </Field>
                  </div>
                  <input type="hidden" name="parentId" value="" />
                  <Button type="submit" variant="secondary">
                    Save
                  </Button>
                </form>
                <form
                  action={async () => {
                    "use server";
                    await deactivateLockerLocationAction(g.root.id);
                  }}
                >
                  <Button type="submit" variant="danger">
                    Remove
                  </Button>
                </form>
              </div>

              {g.children.length > 0 ? (
                <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                  {g.children.map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-end justify-between gap-2 rounded bg-slate-50 px-2 py-2"
                    >
                      <form
                        action={async (fd) => {
                          "use server";
                          await renameLockerLocationAction(c.id, fd);
                        }}
                        className="flex min-w-[240px] flex-1 flex-wrap items-end gap-2"
                      >
                        <div className="min-w-[160px] flex-1">
                          <Field label={`Slot under ${g.root.name}`}>
                            <TextInput
                              name="name"
                              required
                              defaultValue={
                                c.name.includes(" › ")
                                  ? locationShortName(c, g.root)
                                  : c.name
                              }
                            />
                          </Field>
                        </div>
                        <input type="hidden" name="parentId" value={g.root.id} />
                        <Button type="submit" variant="secondary">
                          Save
                        </Button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          await deactivateLockerLocationAction(c.id);
                        }}
                      >
                        <button type="submit" className="text-xs text-rose-700 underline">
                          Remove
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No slots yet — add one with this category selected under “Under category”.
                </p>
              )}
            </li>
          ))}
          {groups.length === 0 ? (
            <li className="text-slate-500">No locations yet. Add a category like Locker 1.</li>
          ) : null}
        </ul>
      </Card>
    </div>
  );
}
