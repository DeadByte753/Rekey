"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn, signUp } from "../app/actions.ts";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(signingUp ? signUp : logIn, {});
  // A failed login never says which field was wrong. Sign-up errors name the field.
  const wrongLogin = (!signingUp && state.error !== undefined) || undefined;
  const describedBy = (help: string) =>
    [signingUp && help, state.error && "auth-error"].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <form
        action={action}
        className="form"
        onSubmit={(event) => pending && event.preventDefault()}
      >
        <div aria-live="polite">
          {state.error && !pending && (
            <p id="auth-error" className="error">
              {state.error}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            className="input"
            defaultValue={state.username}
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={wrongLogin}
            aria-describedby={describedBy("username-help")}
          />
          {signingUp && (
            <p id="username-help" className="muted">
              3 to 20 characters. Use letters, numbers, _ and -.
            </p>
          )}
        </div>
        {signingUp && (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              defaultValue={state.email}
              required
              maxLength={254}
              autoComplete="email"
              aria-describedby={describedBy("email-help")}
            />
            <p id="email-help" className="muted">
              We send a link to confirm it. Other players never see it.
            </p>
          </div>
        )}
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            required
            autoComplete={signingUp ? "new-password" : "current-password"}
            aria-invalid={wrongLogin}
            aria-describedby={describedBy("password-help")}
          />
          {signingUp && (
            <p id="password-help" className="muted">
              At least 8 characters.
            </p>
          )}
        </div>
        {/* Not disabled: that would drop the keyboard focus. */}
        <button className="button" aria-disabled={pending}>
          {signingUp
            ? pending
              ? "Creating account"
              : "Create account"
            : pending
              ? "Logging in"
              : "Log in"}
        </button>
      </form>
      <p>
        {signingUp ? "Already have an account? " : "New here? "}
        <Link className="link-tall" href={signingUp ? "/login" : "/signup"}>
          {signingUp ? "Log in" : "Create account"}
        </Link>
      </p>
      {!signingUp && (
        <p>
          <Link className="link-tall" href="/forgot">
            Forgot your password?
          </Link>
        </p>
      )}
    </>
  );
}
