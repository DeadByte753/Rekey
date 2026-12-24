import Link from "next/link";
import type { ChallengeSummary } from "../lib/types.ts";
import { categoryNames } from "./Pin.tsx";
import styles from "./RingList.module.css";
import { password } from "./RingLock.tsx";

/** The week's challenges, each with its ring's letter once it is solved. */
export function RingList({
  challenges,
  solved,
}: {
  challenges: ChallengeSummary[];
  solved: string[];
}) {
  return (
    <ul className={styles.list}>
      {challenges.map(({ slug, title, category, difficulty, points }, i) => {
        const isSolved = solved.includes(slug);
        return (
          <li key={slug} className={styles.item}>
            <span
              className={isSolved ? `${styles.tile} ${styles.set}` : styles.tile}
              aria-hidden="true"
            >
              {isSolved ? password[i] : "?"}
            </span>
            <span className={styles.text}>
              <Link className={styles.title} href={`/challenges/${slug}`}>
                {title}
              </Link>
              <span>
                {categoryNames[category]}, {difficulty}
              </span>
              <span>
                {points} points{isSolved && ", solved"}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
