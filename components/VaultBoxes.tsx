import Link from "next/link";
import type { ChallengeSummary } from "../lib/types.ts";
import { categoryNames } from "./Pin.tsx";
import styles from "./VaultBoxes.module.css";

/** The week's challenges as deposit boxes. A solved one stands open. */
export function VaultBoxes({
  challenges,
  solved,
}: {
  challenges: ChallengeSummary[];
  solved: string[];
}) {
  return (
    <ul className={styles.boxes}>
      {challenges.map(({ slug, title, category, difficulty, points }) => {
        const isSolved = solved.includes(slug);
        return (
          <li key={slug} className={isSolved ? `${styles.item} ${styles.solved}` : styles.item}>
            <span className={styles.box} aria-hidden="true">
              <svg viewBox="0 0 58 58">
                <path
                  d="M20 12V48M20 13H42L36 21L42 29H20"
                  fill="#d42a3f"
                  stroke="#3b0b18"
                  strokeWidth="3"
                />
              </svg>
              <svg className={styles.door} viewBox="0 0 58 58">
                <rect width="58" height="58" fill="#c3c9d0" />
                <path d="M4 54V4H54" fill="none" stroke="#f3f5f6" strokeWidth="3" />
                <circle cx="29" cy="25" r="7" fill="#2f353d" />
                <path d="M26 27h6l3 15h-12z" fill="#2f353d" />
              </svg>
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
