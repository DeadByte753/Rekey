import type { Metadata } from "next";
import { Dela_Gothic_One } from "next/font/google";
import Link from "next/link";
import { Countdown } from "../components/Countdown.tsx";
import { RingList } from "../components/RingList.tsx";
import { RingLock } from "../components/RingLock.tsx";
import { RingLockDemo } from "../components/RingLockDemo.tsx";
import { getCurrentUser } from "../lib/auth.ts";
import { challenges, summarize } from "../lib/challenges/index.ts";
import { getPlayerRank, getSolvedSlugs } from "../lib/game.ts";
import { currentWeek, nextReset } from "../lib/week.ts";
import styles from "./home.module.css";

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--display-font" });

export const metadata: Metadata = {
  description:
    "Ten small hacking challenges for beginners. Each one sets a ring of the lock. Spell the password before it scrambles on Monday.",
};

export default async function HomePage() {
  const user = await getCurrentUser();
  const [solvedSlugs, standing] = user
    ? await Promise.all([getSolvedSlugs(user.id), getPlayerRank(user.id, currentWeek())])
    : [[], null];
  const solved = challenges.map((c) => solvedSlugs.includes(c.slug));
  const count = solved.filter(Boolean).length;
  const next = challenges[solved.indexOf(false)];

  return (
    // globals.css recolours the header and page background when it sees data-theme.
    <div className={display.variable} data-theme="sesame">
      <div className={styles.hero}>
        {user ? (
          <>
            <h1 className={styles.headline}>
              {next ? `${count} of ${solved.length} rings set` : "Open sesame"}
            </h1>
            <div className={styles.side}>
              <p className={styles.standing}>
                {standing
                  ? `${standing.points} points, rank ${standing.rank} this week`
                  : "No points yet this week"}
              </p>
              <Countdown resetAt={nextReset().toISOString()} />
              <p className={styles.actions}>
                {next ? (
                  <Link className={styles.primary} href={`/challenges/${next.slug}`}>
                    Next: {next.title}
                  </Link>
                ) : (
                  <Link className={styles.primary} href="/leaderboard">
                    See the leaderboard
                  </Link>
                )}
              </p>
            </div>
          </>
        ) : (
          <>
            <h1 className={styles.headline}>
              <span>Ten rings.</span> <span>One password.</span> <span>Until Monday.</span>
            </h1>
            <div className={styles.side}>
              <p>
                Every hacking challenge you solve rolls one ring to its letter. Solve all ten to
                spell the password. On Monday the rings scramble and the flags change.
              </p>
              <p className={styles.actions}>
                <Link className={styles.primary} href="/signup">
                  Create account
                </Link>
                <Link className={styles.secondary} href="/login">
                  Log in
                </Link>
              </p>
            </div>
          </>
        )}
      </div>

      {user ? <RingLock solved={solved} /> : <RingLockDemo rings={solved.length} />}

      <section className={styles.challenges} aria-labelledby="challenges">
        <h2 id="challenges" className={styles.subhead}>
          This week&apos;s challenges
        </h2>
        <RingList challenges={challenges.map(summarize)} solved={solvedSlugs} />
      </section>
    </div>
  );
}
