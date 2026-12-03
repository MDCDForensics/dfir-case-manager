import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import {
  createUserAction,
  deleteUserAction,
  restoreBackupAction,
  runBackupAction,
  updateBaseUrlAction,
} from "@/app/actions/admin";
import { Button, Card, Field, Select, TextInput } from "@/components/Field";
import { ROLE_LABELS } from "@/lib/constants";
import { listBackups } from "@/lib/backup";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/settings";
import { requireUser } from "@/lib/session";

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");

  const [users, baseUrl, backups] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    getAppBaseUrl(),
    listBackups(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Administration</h1>
        <p className="text-slate-600">Users, LAN base URL for labels, and rolling backups.</p>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <Link href="/admin/lookups" className="text-teal-900 underline">
            Dropdown catalogs
          </Link>
          <Link href="/admin/audit" className="text-teal-900 underline">
            Audit log
          </Link>
          <Link href="/help" className="text-teal-900 underline">
            Help guide
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="LAN base URL (barcode links)">
          <form action={updateBaseUrlAction} className="space-y-3">
            <Field label="APP_BASE_URL" required>
              <TextInput name="appBaseUrl" required defaultValue={baseUrl} />
            </Field>
            <p className="text-xs text-slate-500">
              Example: http://192.168.1.50:3000 or http://dfir-nas.local:3000
            </p>
            <Button type="submit">Save</Button>
          </form>
        </Card>

        <Card title="Rolling backups">
          <form
            action={async () => {
              "use server";
              await runBackupAction();
            }}
            className="mb-4"
          >
            <Button type="submit">Run backup now</Button>
          </form>
          <p className="mb-3 text-xs text-slate-500">
            Backups are SQL dumps kept on the server. Restore replaces the current database with the
            selected dump — use carefully.
          </p>
          <ul className="space-y-2 text-sm">
            {backups.slice(0, 10).map((b) => (
              <li
                key={b.filename}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2"
              >
                <div>
                  <span className="font-mono text-xs">{b.filename}</span>
                  <div className="text-slate-500">
                    {Math.round(b.sizeBytes / 1024)} KB · {fmtDate(b.mtime)}
                  </div>
                </div>
                <form
                  action={async () => {
                    "use server";
                    await restoreBackupAction(b.filename);
                  }}
                >
                  <Button type="submit" variant="danger">
                    Restore
                  </Button>
                </form>
              </li>
            ))}
            {backups.length === 0 ? <li className="text-slate-500">No backups yet.</li> : null}
          </ul>
        </Card>
      </div>

      <Card title="Create user">
        <form action={createUserAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" required>
            <TextInput name="name" required />
          </Field>
          <Field label="Email" required>
            <TextInput name="email" type="email" required />
          </Field>
          <Field label="Role" required>
            <Select name="role" defaultValue="SUBMITTER">
              {Object.entries(ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Password" required>
            <TextInput name="password" type="password" required />
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-2 text-xs text-slate-500">
              Min 12 chars with upper, lower, number, and symbol.
            </p>
            <Button type="submit">Create user</Button>
          </div>
        </form>
      </Card>

      <Card title="Users">
        <table className="min-w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Active</th>
              <th className="py-2">Admin</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="py-2 pr-4">{u.name}</td>
                <td className="py-2 pr-4">{u.email}</td>
                <td className="py-2 pr-4">{ROLE_LABELS[u.role]}</td>
                <td className="py-2 pr-4">{u.active ? "Yes" : "No"}</td>
                <td className="py-2">
                  {u.id !== user.id ? (
                    <form
                      action={async () => {
                        "use server";
                        await deleteUserAction(u.id);
                      }}
                    >
                      <Button type="submit" variant="danger">
                        Delete
                      </Button>
                    </form>
                  ) : (
                    <span className="text-slate-400">You</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">
          Delete removes users with no linked records. Users tied to cases are deactivated instead.
        </p>
      </Card>
    </div>
  );
}
