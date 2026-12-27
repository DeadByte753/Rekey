"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import type { SubmitResult } from "../lib/types.ts";
import { Finale, Unlock } from "./Celebration.tsx";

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

type Props = {
  /**
   * Knows its challenge already. Binding the slug in this component would make
   * React retry forever when the form is sent before any JavaScript has loaded.
   */
  action: (state: SubmitResult | null, formData: FormData) => Promise<SubmitResult>;
  solved: boolean;
  /** The challenge's place in the list, from 0. */
  position: number;
  /** Which challenges the player has solved this week, in display order. */
  rings: boolean[];
  /** The player's points this week. */
  points: number;
};

/** Stays mounted once solved, so the result message survives the page refresh. */
export function FlagForm({ action, solved, position, rings, points }: Props) {
  const router = useRouter();
  const [result, submit, pending] = useActionState(action, null);
  const [flag, setFlag] = useState("");
  const field = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const done = result?.status === "correct" || result?.status === "already-solved";
  const failed = result !== null && !done;

  // The result can arrive just before the page that counts it.
  const nowSet = rings.map((set, i) => set || i === position);
  const total = result?.status === "correct" && !solved ? points + result.points : points;

  // Every refused flag shakes the field again, also when the message stays the same.
  useEffect(() => {
    if (result?.status !== "wrong" && result?.status !== "expired") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    field.current?.animate(
      { transform: [0, -9, 8, -6, 4, -2, 0].map((x) => `translateX(${x}px)`) },
      { duration: 380, easing: "ease-out" },
    );
  }, [result]);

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
        <form
          action={submit}
          className="form"
          onSubmit={(event) => pending && event.preventDefault()}
        >
          <div className="field" ref={field}>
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
          {/* Not disabled: that would drop the keyboard focus. */}
          <button className="button" aria-disabled={pending}>
            {pending ? "Submitting flag" : "Submit flag"}
          </button>
        </form>
      )}
      {result?.status === "correct" && (
        <>
          <Unlock rings={nowSet} latest={position} gained={result.points} total={total} />
          {nowSet.every(Boolean) && (
            <Finale
              rings={nowSet}
              latest={position}
              gained={result.points}
              total={total}
              onClose={() => status.current?.focus()}
            />
          )}
        </>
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
