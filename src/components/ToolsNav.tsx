import Link from "next/link";

const links = [
  { href: "/tools", label: "Overview" },
  { href: "/tools/catalog", label: "Catalog" },
  { href: "/tools/protocols", label: "Protocols" },
  { href: "/tools/run", label: "Run test" },
  { href: "/tools/results", label: "All results" },
];

export function ToolsNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap gap-2 text-sm">
      {links.map((l) => {
        const active = current === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded px-3 py-1.5 ${
              active
                ? "bg-teal-800 text-white"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
