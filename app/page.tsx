import type { Metadata } from "next";
import { Big_Shoulders } from "next/font/google";
import Link from "next/link";
import { Countdown } from "../components/Countdown.tsx";
import { Vault } from "../components/Vault.tsx";
import { VaultBoxes } from "../components/VaultBoxes.tsx";
import { VaultDemo } from "../components/VaultDemo.tsx";
import { getCurrentUser } from "../lib/auth.ts";
import { challenges, summarize } from "../lib/challenges/index.ts";
import { getPlayerRank, getSolvedSlugs } from "../lib/game.ts";
import { currentWeek, nextReset } from "../lib/week.ts";
import styles from "./home.module.css";

const display = Big_Shoulders({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--display-font",
  adjustFontFallback: false, // Next has no metrics for this font
});

export const metadata: Metadata = {
  description:
    "Ten small hacking challenges for beginners. Solve them all to open the vault, before it locks again on Monday.",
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
    <div className={display.variable} data-theme="vault">
      <div className={styles.hero}>
        <div className={styles.words}>
          {user ? (
            <>
              <h1 className={styles.headline}>
                {next ? `${count} of ${solved.length} bolts drawn` : "The vault is open"}
              </h1>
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
            </>
          ) : (
            <>
              <h1 className={styles.headline}>Open the vault before Monday</h1>
              <p className={styles.intro}>
                Every hacking challenge you solve draws back one bolt. Solve all ten and the door
                swings open. On Monday it locks again, with new flags.
              </p>
              <p className={styles.actions}>
                <Link className={styles.primary} href="/signup">
                  Create account
                </Link>
                <Link className={styles.secondary} href="/login">
                  Log in
                </Link>
              </p>
            </>
          )}
        </div>
        {user ? <Vault solved={solved} /> : <VaultDemo bolts={solved.length} />}
      </div>

      <section className={styles.band} aria-labelledby="challenges">
        <h2 id="challenges" className={styles.subhead}>
          This week&apos;s challenges
        </h2>
        <VaultBoxes challenges={challenges.map(summarize)} solved={solvedSlugs} />
      </section>
    </div>
  );
}
