"use server";

import { redirect } from "next/navigation";
import { verifyLogin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/session";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const result = await verifyLogin(email, password);
  if ("error" in result && result.error) {
    await audit("login.failed", { detail: `${email}: ${result.error}` });
    return { error: result.error };
  }
  const session = await getSession();
  session.user = result.user!;
  await session.save();
  await audit("login", { userId: result.user!.id });
  redirect("/dashboard");
}

export async function logoutAction() {
  const session = await getSession();
  const userId = session.user?.id;
  session.destroy();
  if (userId) await audit("logout", { userId });
  redirect("/login");
}
