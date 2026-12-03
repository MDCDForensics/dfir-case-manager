import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { createProtocolAction, deactivateProtocolAction } from "@/app/actions/catalog";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { ToolsNav } from "@/components/ToolsNav";
import { PROTOCOL_SCOPE_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function ProtocolsPage() {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");

  const protocols = await prisma.testingProtocol.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    include: {
      createdBy: true,
      _count: { select: { tests: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Testing protocols</h1>
        <p className="text-slate-600">
          Document what is being tested and the procedure used. Protocols are selected when
          logging Pass/Fail results against catalog entities.
        </p>
      </div>
      <ToolsNav current="/tools/protocols" />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Create protocol">
          <form action={createProtocolAction} className="space-y-3">
            <Field label="Protocol name" required>
              <TextInput
                name="name"
                required
                placeholder="e.g. Write-blocker verification"
              />
            </Field>
            <Field label="What is being tested" required>
              <TextArea
                name="description"
                required
                rows={3}
                placeholder="Purpose / target of the test (hash integrity, imaging path, etc.)"
              />
            </Field>
            <Field label="Procedure / what test is performed" required>
              <TextArea
                name="procedure"
                required
                rows={5}
                placeholder="Step-by-step or summary of the test that will be performed and recorded"
              />
            </Field>
            <Field label="Applies to">
              <Select name="scope" defaultValue="BOTH">
                {Object.entries(PROTOCOL_SCOPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit">Save protocol</Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {protocols.length === 0 ? (
            <Card title="No protocols yet">
              <p className="text-sm text-slate-500">
                Create your first testing protocol to start logging ISO 17025 validation work.
              </p>
            </Card>
          ) : (
            protocols.map((p) => (
              <Card
                key={p.id}
                title={p.name}
                action={
                  <form
                    action={async () => {
                      "use server";
                      await deactivateProtocolAction(p.id);
                    }}
                  >
                    <Button type="submit" variant="secondary">
                      Retire
                    </Button>
                  </form>
                }
              >
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {PROTOCOL_SCOPE_LABELS[p.scope]} · {p._count.tests} logged tests
                  {p.createdBy ? ` · created by ${p.createdBy.name}` : ""} ·{" "}
                  {fmtDate(p.createdAt)}
                </p>
                <div className="mt-3 space-y-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">What is tested</p>
                    <p className="whitespace-pre-wrap text-slate-600">{p.description}</p>
                  </div>
                  <div>
                    <p className="font-medium text-slate-800">Procedure</p>
                    <p className="whitespace-pre-wrap text-slate-600">{p.procedure}</p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
