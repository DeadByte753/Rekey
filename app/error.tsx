"use client";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="narrow">
      <h1>The lock jammed</h1>
      <p>
        This page could not load because of a fault on our side. Flags you already submitted are
        saved. Try again, and if it still fails, come back in a few minutes.
      </p>
      <p>
        <button type="button" className="button" onClick={retry}>
          Try again
        </button>
      </p>
    </div>
  );
}
