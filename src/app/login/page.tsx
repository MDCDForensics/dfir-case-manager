import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { Button, Field, TextInput } from "@/components/Field";
import { getSession } from "@/lib/session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (session.user) redirect("/dashboard");
  const sp = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const result = await loginAction(formData);
    if (result?.error) {
      redirect(`/login?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-3xl text-slate-900">DFIR Case Manager</h1>
        <p className="mt-2 text-sm text-slate-600">
          Local corporate forensics case management. Sign in with your lab account.
        </p>
        {sp.error ? (
          <p className="mt-4 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {sp.error}
          </p>
        ) : null}
        <form action={action} className="mt-6 space-y-4">
          <Field label="Email" required>
            <TextInput name="email" type="email" required autoComplete="username" />
          </Field>
          <Field label="Password" required>
            <TextInput name="password" type="password" required autoComplete="current-password" />
          </Field>
          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
