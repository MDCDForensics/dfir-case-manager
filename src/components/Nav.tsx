import Link from "next/link";
import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions/auth";
import { SessionUser } from "@/lib/session";
import { ROLE_LABELS } from "@/lib/constants";

export function Nav({ user }: { user: SessionUser }) {
  const lab =
    user.role === Role.EXAMINER ||
    user.role === Role.INTAKE_ADMIN ||
    user.role === Role.SYSTEM_ADMIN;
  const analytics = user.role === Role.ANALYTICS || user.role === Role.SYSTEM_ADMIN;
  const admin = user.role === Role.SYSTEM_ADMIN;

  const links = [
    { href: "/dashboard", label: "Dashboard", show: true },
    {
      href: "/cases/new",
      label: "New intake",
      show:
        user.role === Role.SUBMITTER ||
        user.role === Role.INTAKE_ADMIN ||
        user.role === Role.SYSTEM_ADMIN,
    },
    { href: "/cases", label: "Cases", show: true },
    { href: "/evidence", label: "Evidence", show: lab },
    { href: "/tools", label: "Tools", show: lab },
    { href: "/analytics", label: "Analytics", show: analytics },
    { href: "/admin", label: "Admin", show: admin },
  ].filter((l) => l.show);

  return (
    <header className="border-b border-slate-800 bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="font-display text-lg tracking-wide">
            DFIR Case Manager
          </Link>
          <nav className="flex flex-wrap gap-3 text-sm text-slate-300">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-white">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-400">
            {user.name} · {ROLE_LABELS[user.role]}
          </span>
          <form action={logoutAction}>
            <button className="rounded border border-slate-600 px-2 py-1 text-slate-200 hover:bg-slate-800">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
