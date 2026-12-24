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
}: {
  /** The challenge's place in the list, from 0. */
  position: number;
  solved: boolean;
  small?: boolean;
}) {
  const names = [styles.tile, solved && styles.set, small && styles.small];
  return (
    <span className={names.filter(Boolean).join(" ")} aria-hidden="true">
      {solved ? ringWord[position] : "?"}
    </span>
  );
}
