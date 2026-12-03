import { redirect } from "next/navigation";
import { AppFooter } from "@/components/AppFooter";
import { Nav } from "@/components/Nav";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session.user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <Nav user={session.user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
      <AppFooter user={session.user} />
    </div>
  );
}
