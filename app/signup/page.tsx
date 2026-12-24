import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "../../components/AuthForm.tsx";
import { RingLock } from "../../components/RingLock.tsx";
import { getCurrentUser } from "../../lib/auth.ts";
import { challenges } from "../../lib/challenges/index.ts";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="entry">
      <div className="narrow">
        <h1>Create account</h1>
        <p>Your username appears on the public leaderboard.</p>
        <AuthForm mode="signup" />
      </div>
      <RingLock solved={challenges.map(() => false)} play="calm" />
    </div>
  );
}
