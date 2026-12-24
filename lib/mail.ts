import { createTransport, type Transporter } from "nodemailer";
import type { Mail } from "./types.ts";

// On your own computer there is no mail server, so emails go to the terminal.
const isLocal = () => process.env.NODE_ENV !== "production" || process.env.LOCAL_POSTGRES === "true";

/** A link for an email. Never built from the request, whose Host can be faked. */
export function siteUrl(path: string): string {
  const base = process.env.APP_URL || (isLocal() ? "http://localhost:3000" : undefined);
  if (!base) throw new Error("APP_URL must be set");
  return new URL(path, base).href;
}

let transport: Transporter | undefined;

export async function sendMail({ to, subject, text }: Mail): Promise<void> {
  const { SMTP_URL, MAIL_FROM } = process.env;
  if (!SMTP_URL && isLocal()) {
    console.log(`\n--- Email to ${to}: ${subject} ---\n${text}\n---\n`);
    return;
  }
  if (!SMTP_URL || !MAIL_FROM) throw new Error("SMTP_URL and MAIL_FROM must be set");
  transport ??= createTransport(SMTP_URL);
  await transport.sendMail({ from: MAIL_FROM, to, subject, text });
}
