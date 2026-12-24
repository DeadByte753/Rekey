import type { Metadata } from "next";
import Link from "next/link";
import { Countdown } from "../components/Countdown.tsx";
import { RingList } from "../components/RingList.tsx";
import { RingLock } from "../components/RingLock.tsx";
import { RingLockDemo } from "../components/RingLockDemo.tsx";
import { getCurrentUser } from "../lib/auth.ts";
import { challenges, summarize } from "../lib/challenges/index.ts";
import { getPlayerRank, getSolvedSlugs, getStreak } from "../lib/game.ts";
import type { Streak } from "../lib/types.ts";
import { currentWeek, nextReset } from "../lib/week.ts";
import styles from "./home.module.css";

export const metadata: Metadata = {
  description:
    "Ten small hacking challenges for beginners. Each one sets a ring of the lock. Spell the password before it scrambles on Monday.",
};

function describeStreak({ weeks, thisWeek }: Streak): string {
  if (weeks === 0) return "Solve a challenge to start a weekly streak.";
  return thisWeek
    ? `${weeks}-week streak, this week included.`
    : `${weeks}-week streak. Solve one challenge before the reset to keep it.`;
}

export default async function HomePage() {
  const user = await getCurrentUser();
  const [solvedSlugs, standing, streak] = user
    ? await Promise.all([
        getSolvedSlugs(user.id),
        getPlayerRank(user.id, currentWeek()),
        getStreak(user.id, currentWeek()),
      ])
    : [[] as string[], null, null];
  const solved = challenges.map((c) => solvedSlugs.includes(c.slug));
  const count = solved.filter(Boolean).length;
  const next = challenges[solved.indexOf(false)];

  return (
    <>
      <div className="hero">
        {user ? (
          <>
            <h1 className={`display ${styles.headline}`}>
              {next ? `${count} of ${solved.length} rings set` : "Open sesame"}
            </h1>
            <div className="hero-side">
              <div>
                <p className="standing">
                  {standing
                    ? `${standing.points} points, rank ${standing.rank} this week`
                    : "No points yet this week"}
                </p>
                {streak && <p className="muted">{describeStreak(streak)}</p>}
              </div>
              <Countdown resetAt={nextReset().toISOString()} />
              <p className={styles.actions}>
                {next ? (
                  <Link className="button" href={`/challenges/${next.slug}`}>
                    Next: {next.title}
                  </Link>
                ) : (
                  <Link className="button" href="/leaderboard">
                    See the leaderboard
                  </Link>
                )}
              </p>
            </div>
          </>
        ) : (
          <>
            <h1 className={`display ${styles.headline}`}>
              <span>Ten rings.</span> <span>One password.</span> <span>Until Monday.</span>
            </h1>
            <div className="hero-side">
              <p>
                Every hacking challenge you solve rolls one ring to its letter. Solve all ten to
                spell the password. On Monday the rings scramble and the flags change.
              </p>
              <p className={styles.actions}>
                <Link className="button" href="/signup">
                  Create account
                </Link>
                <Link className="button button-quiet" href="/login">
                  Log in
                </Link>
              </p>
            </div>
          </>
        )}
      </div>

      {user ? <RingLock solved={solved} /> : <RingLockDemo rings={solved.length} />}

      <section className={styles.challenges} aria-labelledby="challenges">
        <h2 id="challenges">This week&apos;s challenges</h2>
        <RingList challenges={challenges.map(summarize)} solved={solvedSlugs} />
      </section>
    </>
  );
}
