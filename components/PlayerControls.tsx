"use client";

import { useActionState, type FormEvent } from "react";
import type { FormState } from "../lib/types.ts";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  username: string;
  suspended: boolean;
};

/** What an admin can do to one player. */
export function PlayerControls({ action, username, suspended }: Props) {
  const [state, submit, pending] = useActionState(action, {});
  const guard = (event: FormEvent) => pending && event.preventDefault();
  const id = `delete-${username}`;

  return (
    <div className="player-controls">
      <form action={submit} onSubmit={guard}>
        <button
          className="button button-quiet"
          name="change"
          value={suspended ? "restore" : "suspend"}
          aria-disabled={pending}
        >
          {suspended ? "Restore" : "Suspend"}
          <span className="visually-hidden"> {username}</span>
        </button>
      </form>
      <details className="player-delete">
        <summary>
          Delete<span className="visually-hidden"> {username}</span>
        </summary>
        <form action={submit} className="form" onSubmit={guard}>
          <input type="hidden" name="change" value="delete" />
          <div className="field">
            <label htmlFor={id}>Type {username} to delete the account and its solves for good</label>
            <input
              id={id}
              name="typed"
              className="input"
              required
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>
          <button className="button" aria-disabled={pending}>
            Delete account
          </button>
        </form>
      </details>
      <div aria-live="polite">
        {!pending && state.error && <p className="error">{state.error}</p>}
      </div>
    </div>
  );
}
