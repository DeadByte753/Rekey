import type { Category, ChallengeSummary } from "../lib/types.ts";

export const categoryNames: Record<Category, string> = {
  web: "Web",
  crypto: "Crypto",
  forensics: "Forensics",
  code: "Code",
};

/** Key pin length in lock units: 50 points is 40 long, 300 points is 100 long. */
export function pinLength(points: number): number {
  return 40 + ((points - 50) / 250) * 60;
}

/** A key pin, 34 wide: flat on top, tapered at the tip that rides on the key. */
export function pinPath(cx: number, top: number, bottom: number): string {
  return [
    `M${cx - 17} ${top + 3}`,
    `l3 -3h28l3 3`,
    `V${bottom - 10}`,
    `L${cx + 8} ${bottom}`,
    `H${cx - 8}`,
    `L${cx - 17} ${bottom - 10}`,
    "Z",
  ].join("");
}

/** Small decorative pin. Always sits beside text that says the same thing. */
export function Pin({
  challenge,
  size,
  set = true,
}: {
  challenge: Pick<ChallengeSummary, "category" | "points">;
  /** Width in pixels. */
  size: number;
  /** An unset pin is drawn as an outline. */
  set?: boolean;
}) {
  const length = pinLength(challenge.points);
  return (
    <svg
      className="mini-pin"
      viewBox={`0 0 40 ${length + 6}`}
      width={size}
      height={(size * (length + 6)) / 40}
      aria-hidden="true"
    >
      <path
        className={set ? `pin pin-${challenge.category}` : "pin pin-unset"}
        d={pinPath(20, 3, length + 3)}
      />
    </svg>
  );
}
