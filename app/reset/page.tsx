import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "../../components/AccountForm.tsx";
import { whoseLink } from "../../lib/email-links.ts";
import { choosePassword } from "../actions.ts";

export const metadata: Metadata = { title: "Choose a new password" };

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function ResetPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const link = typeof token === "string" ? token : "";
  const username = await whoseLink(link, "reset");
  return (
    <div className="narrow">
      <h1>Choose a new password</h1>
      <AccountForm
        action={choosePassword.bind(null, link)}
        field="password"
        button="Change password"
        next={{ href: "/login", label: "Log in" }}
        expired={!username}
      >
        {username ? (
          <p>
            For the account <strong>{username}</strong>. Every device will be logged out.
          </p>
        ) : (
          <p>
            This link has expired or was already used. <Link href="/forgot">Get a new link</Link>
          </p>
        )}
      </AccountForm>
    </div>
  );
}
