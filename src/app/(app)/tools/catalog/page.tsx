import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { createCatalogItemAction } from "@/app/actions/catalog";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { ToolsNav } from "@/components/ToolsNav";
import { CATALOG_KIND_LABELS } from "@/lib/constants";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sp = await searchParams;
  const kindFilter =
    sp.kind === "SOFTWARE" || sp.kind === "HARDWARE" ? sp.kind : undefined;

  const items = await prisma.catalogItem.findMany({
    where: { active: true, ...(kindFilter ? { kind: kindFilter } : {}) },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
    include: { _count: { select: { tests: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Catalog</h1>
        <p className="text-slate-600">
          Software and hardware entities. Starts empty — add only what your lab uses.
        </p>
      </div>
      <ToolsNav current="/tools/catalog" />

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/tools/catalog" className="rounded border px-2 py-1 hover:bg-white">
          All
        </Link>
        <Link
          href="/tools/catalog?kind=SOFTWARE"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Software
        </Link>
        <Link
          href="/tools/catalog?kind=HARDWARE"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Hardware
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Add entity">
          <form action={createCatalogItemAction} className="space-y-3">
            <Field label="Type" required>
              <Select name="kind" required defaultValue="SOFTWARE">
                <option value="SOFTWARE">Software (AXIOM, FTK, EnCase, …)</option>
                <option value="HARDWARE">Hardware (FRED, write blocker, …)</option>
              </Select>
            </Field>
            <Field label="Name" required>
              <TextInput name="name" required placeholder="Magnet AXIOM / FRED-1" />
            </Field>
            <Field label="Vendor">
              <TextInput name="vendor" placeholder="Magnet Forensics / AccessData" />
            </Field>
            <Field label="Version (software)">
              <TextInput name="version" placeholder="e.g. 8.0.1" />
            </Field>
            <Field label="Model (hardware)">
              <TextInput name="model" placeholder="e.g. Tableau T35u" />
            </Field>
            <Field label="Serial / asset ID">
              <TextInput name="serialNumber" />
            </Field>
            <Field label="Location">
              <TextInput name="location" placeholder="Lab bench / imaging station" />
            </Field>
            <Field label="Notes">
              <TextArea name="notes" rows={2} />
            </Field>
            <Button type="submit">Add to catalog</Button>
          </form>
        </Card>

        <div className="lg:col-span-2">
          <Card title={`Entities (${items.length})`}>
            {items.length === 0 ? (
              <p className="text-sm text-slate-500">
                Catalog is empty. Add software and hardware your cases will touch.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Type</th>
                      <th className="py-2 pr-4">Details</th>
                      <th className="py-2">Tests</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="py-2 pr-4">
                          <Link
                            href={`/tools/catalog/${item.id}`}
                            className="font-medium text-teal-900 underline"
                          >
                            {item.name}
                          </Link>
                        </td>
                        <td className="py-2 pr-4">{CATALOG_KIND_LABELS[item.kind]}</td>
                        <td className="py-2 pr-4 text-slate-600">
                          {[item.vendor, item.version || item.model, item.serialNumber]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </td>
                        <td className="py-2">{item._count.tests}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
