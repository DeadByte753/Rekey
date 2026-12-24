"use client";

import { useState } from "react";

/** Copies the text of the element with the given id. */
export function CopyButton({ targetId }: { targetId: string }) {
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(document.getElementById(targetId)?.textContent ?? "");
      setMessage("Copied");
    } catch {
      setMessage("Could not copy. Select the text and copy it yourself.");
    }
  }

  return (
    <div className="copy">
      <span role="status" className="muted">
        {message}
      </span>
      <button type="button" className="button button-quiet" onClick={copy}>
        Copy
      </button>
    </div>
  );
}
