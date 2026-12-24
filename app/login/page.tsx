import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "../../components/AuthForm.tsx";
import { getCurrentUser } from "../../lib/auth.ts";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="narrow">
      <h1>Log in</h1>
      <p>Log in to open the challenges and submit flags.</p>
      <AuthForm mode="login" />
    </div>
  );
}
