import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="narrow">
      <h1>No keyway here</h1>
      <p>This page does not exist. Check the address, or pick a challenge from the list.</p>
      <p>
        <Link className="button" href="/#challenges">
          See all challenges
        </Link>
      </p>
    </div>
  );
}
