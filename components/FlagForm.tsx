"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitFlagAction } from "../app/actions.ts";
import type { SubmitResult } from "../lib/types.ts";

function messageFor(result: SubmitResult | null, solved: boolean): string {
  switch (result?.status) {
    case "correct":
      return `Ring set. ${result.points} points.`;
    case "already-solved":
      return "You already solved this challenge this week.";
    case "wrong":
      return "That is not the flag. Check that you copied all of it, then submit again.";
    case "expired":
      return "That is last week's flag. The challenge has reset, so find the new one.";
    case "rate-limited":
      return "Too many tries. Wait a minute, then submit again.";
    default:
      return solved ? "Ring set." : "";
  }
}

/** Stays mounted once solved, so the result message survives the page refresh. */
export function FlagForm({ slug, solved }: { slug: string; solved: boolean }) {
  const router = useRouter();
  const [result, action, pending] = useActionState(submitFlagAction.bind(null, slug), null);
  const [flag, setFlag] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const done = result?.status === "correct" || result?.status === "already-solved";
  const failed = result !== null && !done;

  // Make sure the page is the solved version, which includes the lesson.
  useEffect(() => {
    if (done && !solved) router.refresh();
  }, [done, solved, router]);

  // The form, and the focus inside it, disappears once the page is solved.
  useEffect(() => {
    if (done && solved) status.current?.focus();
  }, [done, solved]);

  return (
    <>
      {!solved && (
        <form action={action} className="form">
          <div className="field">
            <label htmlFor="flag">Flag</label>
            <input
              id="flag"
              name="flag"
              className="input input-code"
              value={flag}
              onChange={(event) => setFlag(event.target.value)}
              required
              maxLength={200}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={failed || undefined}
              aria-describedby="flag-help flag-status"
            />
            <p id="flag-help" className="muted">
              It looks like <code>FLAG{"{0123456789abcdef}"}</code>
            </p>
          </div>
          <button className="button" disabled={pending}>
            {pending ? "Submitting flag" : "Submit flag"}
          </button>
        </form>
      )}
      <p
        id="flag-status"
        ref={status}
        tabIndex={-1}
        aria-live="polite"
        className={failed ? "flag-status error" : "flag-status"}
      >
        {pending ? "" : messageFor(result, solved)}
      </p>
    </>
  );
}
