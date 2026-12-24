import type { CSSProperties } from "react";
import { ringWord } from "./ringWord.ts";
import styles from "./RingTile.module.css";

/**
 * The face of one challenge's ring: its letter once solved, a question mark
 * until then. Decorative, so it always sits beside text that says the same.
 */
export function RingTile({
  position,
  solved,
  small = false,
  turn = false,
}: {
  /** The challenge's place in the list, from 0. */
  position: number;
  solved: boolean;
  small?: boolean;
  /** Turn into view once, and again when it is solved. */
  turn?: boolean;
}) {
  const names = [styles.tile, solved && styles.set, small && styles.small, turn && styles.turn];
  const style = { "--position": position } as CSSProperties;
  return (
    // The key makes a new tile when the ring is set, which plays the turn again.
    <span
      key={String(solved)}
      className={names.filter(Boolean).join(" ")}
      style={style}
      aria-hidden="true"
    >
      {solved ? ringWord[position] : "?"}
    </span>
  );
}
