import type { CSSProperties } from "react";
import { ringWord } from "./ringWord.ts";
import styles from "./RingLock.module.css";

const FACES = 10; // letters around each ring
const TURN = 360 / FACES;
const OPEN = 4; // letters in the first word
const filler = "QKTBXFVHRZWCGJLUDYIN";
// How many faces away from its letter each unsolved ring rests. Never 0.
const offsets = [3, 7, 4, 8, 2, 6, 3, 7, 5, 8];
// Fixed shading over the turning rings, by how far a face leans away.
const shades = [
  { face: 1, opacity: 0.16 },
  { face: 2, opacity: 0.42 },
  { face: -1, opacity: 0.06 },
  { face: -2, opacity: 0.3 },
];

type Props = {
  /** One entry per challenge, in display order. */
  solved: boolean[];
  /**
   * What moves when it appears:
   * - progress: every set ring rolls to its letter in turn
   * - demo: spells the password once and scrambles again, for visitors
   * - calm: one ring clicks round by a letter, beside a form
   * - unlock: only the latest ring moves, and snaps into place
   * - finale: the latest ring, then all of them, then the two words part
   */
  play?: "progress" | "demo" | "calm" | "unlock" | "finale";
  /** The ring that was just set, for unlock and finale. */
  latest?: number;
};

/**
 * A combination lock with one ring per challenge. It is drawn in its final
 * state, and CSS animates towards that, so it is right without JavaScript and
 * under reduced motion.
 */
export function RingLock({ solved, play = "progress", latest }: Props) {
  const count = solved.filter(Boolean).length;
  const label = play === "demo" || play === "calm"
    ? "A combination lock with ten scrambled letter rings"
    : `A combination lock. ${count} of ${solved.length} rings set.` +
      (count === solved.length ? " It spells open sesame." : "");

  return (
    <div className={`${styles.stage} ${styles[play]}`} role="img" aria-label={label}>
      <div className={styles.lock} aria-hidden="true">
        {solved.map((isSolved, i) => {
          const style = {
            "--rest": `${offsets[i] * TURN}deg`,
            // Set rings roll in turn, without waiting for the ones that stay put.
            "--order": play === "progress" ? solved.slice(0, i).filter(Boolean).length : i,
          } as CSSProperties;
          const names = [styles.ring, isSolved && styles.set, i === latest && styles.latest];
          return (
            <div key={i} className={i < OPEN ? styles.cell : `${styles.cell} ${styles.second}`}>
              <div className={names.filter(Boolean).join(" ")} style={style}>
                {Array.from({ length: FACES }, (_, face) => (
                  <span
                    key={face}
                    className={styles.face}
                    style={{ transform: `rotateX(${face * TURN}deg) translateZ(1.385em)` }}
                  >
                    <span className={styles.letter}>
                      {face === 0 ? ringWord[i] : filler[(i * 3 + face * 7) % filler.length]}
                    </span>
                  </span>
                ))}
                <span className={`${styles.cap} ${styles.left}`} />
                <span className={`${styles.cap} ${styles.right}`} />
              </div>
              {shades.map(({ face, opacity }) => (
                <span
                  key={face}
                  className={styles.shade}
                  style={{ opacity, transform: `rotateX(${face * -TURN}deg) translateZ(1.397em)` }}
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
