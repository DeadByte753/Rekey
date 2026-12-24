import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "../../components/AccountForm.tsx";
import { forgotPassword } from "../actions.ts";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <div className="narrow">
      <h1>Reset your password</h1>
      <p>Enter the email address you confirmed. We will send a link to choose a new password.</p>
      <AccountForm action={forgotPassword} field="email" button="Send the link" />
      <p>
        <Link className="link-tall" href="/login">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
