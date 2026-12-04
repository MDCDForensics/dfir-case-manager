import Link from "next/link";
import { Role } from "@prisma/client";
import { SessionUser } from "@/lib/session";

export function AppFooter({ user }: { user: SessionUser }) {
  const admin = user.role === Role.SYSTEM_ADMIN;
  const canTemplates =
    admin || user.role === Role.EXAMINER || user.role === Role.INTAKE_ADMIN;

  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm text-slate-600">
        <p>DFIR Case Manager</p>
        <nav className="flex flex-wrap gap-4">
          <Link href="/help" className="hover:text-teal-900 hover:underline">
            Help
          </Link>
          {canTemplates ? (
            <Link href="/admin/note-templates" className="hover:text-teal-900 hover:underline">
              Note templates
            </Link>
          ) : null}
          {admin ? (
            <>
              <Link href="/admin/lookups" className="hover:text-teal-900 hover:underline">
                Dropdown catalogs
              </Link>
              <Link href="/admin/intake-fields" className="hover:text-teal-900 hover:underline">
                Intake fields
              </Link>
              <Link href="/admin/audit" className="hover:text-teal-900 hover:underline">
                Audit log
              </Link>
              <Link href="/admin" className="hover:text-teal-900 hover:underline">
                Administration
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
