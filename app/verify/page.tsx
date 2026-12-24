import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountForm } from "../../components/AccountForm.tsx";
import { getCurrentUser } from "../../lib/auth.ts";
import { getEmail, whoseLink } from "../../lib/email-links.ts";
import { sendVerification, verifyEmail } from "../actions.ts";

export const metadata: Metadata = { title: "Confirm your email" };

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function VerifyPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const user = await getCurrentUser();

  if (typeof token === "string") {
    const username = await whoseLink(token, "verify");
    // Opening the link changes nothing, because mail scanners open links too.
    return (
      <div className="narrow">
        <h1>Confirm your email</h1>
        <AccountForm
          action={verifyEmail.bind(null, token)}
          button="Confirm email"
          next={{ href: user ? "/" : "/login", label: user ? "Go to the challenges" : "Log in" }}
          expired={!username}
        >
          {username ? (
            <p>
              This confirms the address for the Rekey account <strong>{username}</strong>. If that
              is not your account, close this page.
            </p>
          ) : (
            <p>
              This link has expired or was already used.{" "}
              {user?.verified ? (
                <Link href="/">Go to the challenges</Link>
              ) : (
                <Link href={user ? "/verify" : "/login"}>Get a new link</Link>
              )}
            </p>
          )}
        </AccountForm>
      </div>
    );
  }

  if (!user) redirect("/login");
  if (user.verified) redirect("/");
  return (
    <div className="narrow">
      <h1>Confirm your email</h1>
      <p>
        We send a link when you create an account. Open it to submit flags and join the leaderboard.
        If it has not arrived, check your spam folder or send it again.
      </p>
      <AccountForm
        action={sendVerification}
        field="email"
        email={(await getEmail(user.id)) ?? undefined}
        button="Send a new link"
      />
    </div>
  );
}
