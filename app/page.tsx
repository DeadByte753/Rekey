import Link from "next/link";
import { ChallengeList } from "../components/ChallengeList.tsx";
import { Countdown } from "../components/Countdown.tsx";
import { Lock } from "../components/Lock.tsx";
import { getCurrentUser } from "../lib/auth.ts";
import { challenges, summarize } from "../lib/challenges/index.ts";
import { getPlayerRank, getSolvedSlugs } from "../lib/game.ts";
import { currentWeek, nextReset } from "../lib/week.ts";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [solved, standing] = user
    ? await Promise.all([getSolvedSlugs(user.id), getPlayerRank(user.id, currentWeek())])
    : [[], null];
  const summaries = challenges.map(summarize);
  const pins = summaries.map((c) => ({ ...c, solved: solved.includes(c.slug) }));
  const solvedCount = pins.filter((pin) => pin.solved).length;
  const open = solvedCount === pins.length;

  return (
    <>
      <div className="hero">
        {user ? (
          <>
            <h1 className="display">
              {open ? "The lock is open" : `${solvedCount} of ${pins.length} pins set`}
            </h1>
            <div className="hero-side">
              <p className="standing">
                {standing
                  ? `${standing.points} points, rank ${standing.rank} this week`
                  : "No points yet this week"}
              </p>
              <Countdown resetAt={nextReset().toISOString()} />
            </div>
          </>
        ) : (
          <>
            <h1 className="display">Pick the lock before Monday changes it</h1>
            <div className="hero-side">
              <p>
                Rekey is ten small hacking puzzles for beginners. Each one hides a flag. Find it,
                submit it, and one pin in the lock lifts into place. Every Monday the flags change
                and all ten puzzles open again.
              </p>
              <p className="button-row">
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

      <figure className="lock-figure">
        <Lock pins={pins} />
        <figcaption>
          {open
            ? "All ten pins sit on the shear line and the bolt is back. On Monday the pins change and this key stops working."
            : "Each coloured pin is a challenge, in the same order as the list below. Longer pins are worth more points. Solve one and your key is cut to lift that pin to the shear line."}
        </figcaption>
      </figure>

      <section aria-labelledby="challenges">
        <h2 id="challenges">This week&apos;s challenges</h2>
        <ChallengeList challenges={summaries} solved={user ? solved : undefined} />
      </section>
    </>
  );
}
