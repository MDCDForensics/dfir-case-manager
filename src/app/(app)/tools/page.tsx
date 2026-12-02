import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { addValidationAction, createCatalogItemAction } from "@/app/actions/catalog";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { CATALOG_KIND_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function ToolsPage() {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");

  const items = await prisma.catalogItem.findMany({
    where: { active: true },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
    include: {
      validations: {
        orderBy: { validatedAt: "desc" },
        take: 5,
        include: { validatedBy: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Tools & hardware</h1>
          <p className="text-slate-600">Catalog and validation log for ISO 17025 records.</p>
        </div>
        <a
          href="/api/tools/export"
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          Export validations CSV
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Add catalog item">
          <form action={createCatalogItemAction} className="space-y-3">
            <Field label="Kind">
              <Select name="kind" defaultValue="TOOL">
                {Object.entries(CATALOG_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Name" required>
              <TextInput name="name" required />
            </Field>
            <Field label="Vendor">
              <TextInput name="vendor" />
            </Field>
            <Field label="Version">
              <TextInput name="version" />
            </Field>
            <Field label="Serial">
              <TextInput name="serialNumber" />
            </Field>
            <Field label="Notes">
              <TextArea name="notes" rows={2} />
            </Field>
            <Button type="submit">Add</Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {items.map((item) => (
            <Card
              key={item.id}
              title={`${CATALOG_KIND_LABELS[item.kind]} · ${item.name}`}
            >
              <p className="text-sm text-slate-600">
                {[item.vendor, item.version, item.serialNumber].filter(Boolean).join(" · ") ||
                  "No vendor details"}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {item.validations.map((v) => (
                  <li key={v.id} className="rounded bg-slate-50 px-3 py-2">
                    <strong>{v.result}</strong> · {fmtDate(v.validatedAt)} · {v.validatedBy.name}
                    {v.notes ? <div className="text-slate-500">{v.notes}</div> : null}
                  </li>
                ))}
                {item.validations.length === 0 ? (
                  <li className="text-slate-500">No validations logged.</li>
                ) : null}
              </ul>
              <form action={addValidationAction} className="mt-4 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="catalogItemId" value={item.id} />
                <Field label="Validated at" required>
                  <TextInput
                    name="validatedAt"
                    type="datetime-local"
                    required
                    defaultValue={new Date().toISOString().slice(0, 16)}
                  />
                </Field>
                <Field label="Result" required>
                  <TextInput name="result" required placeholder="Pass / Fail / notes" />
                </Field>
                <Field label="Notes">
                  <TextInput name="notes" />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" variant="secondary">
                    Log validation
                  </Button>
                </div>
              </form>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
