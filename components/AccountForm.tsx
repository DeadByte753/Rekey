"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "../lib/types.ts";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** The one thing to fill in, if any. */
  field?: "email" | "password";
  email?: string;
  button: string;
  /** Where to go once it worked. Without this the form stays, to send again. */
  next?: { href: string; label: string };
  /** The link that led here no longer works, so there is nothing to fill in. */
  expired?: boolean;
  /** Text above the form, gone once it worked. */
  children?: ReactNode;
};

/** The small forms for confirming an email and choosing a new password. */
export function AccountForm({ action, field, email, button, next, expired, children }: Props) {
  const [state, submit, pending] = useActionState(action, {});

  return (
    <>
      {!(state.done && next) && children}
      <div aria-live="polite">
        {!pending && state.error && (
          <p id="form-error" className="error">
            {state.error}
          </p>
        )}
        {!pending && state.done && <p className="done">{state.done}</p>}
      </div>
      {state.done && next ? (
        <p>
          <Link className="button" href={next.href}>
            {next.label}
          </Link>
        </p>
      ) : expired ? null : (
        <form
          action={submit}
          className="form"
          onSubmit={(event) => pending && event.preventDefault()}
        >
          {field === "email" && (
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                className="input"
                defaultValue={state.email ?? email}
                required
                maxLength={254}
                autoComplete="email"
                aria-describedby={state.error && "form-error"}
              />
            </div>
          )}
          {field === "password" && (
            <div className="field">
              <label htmlFor="password">New password</label>
              <input
                id="password"
                name="password"
                type="password"
                className="input"
                required
                autoComplete="new-password"
                aria-describedby={state.error ? "password-help form-error" : "password-help"}
              />
              <p id="password-help" className="muted">
                At least 8 characters.
              </p>
            </div>
          )}
          {/* Not disabled: that would drop the keyboard focus. */}
          <button className="button" aria-disabled={pending}>
            {button}
          </button>
        </form>
      )}
    </>
  );
}
