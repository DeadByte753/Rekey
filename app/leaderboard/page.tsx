import type { Metadata } from "next";
import Link from "next/link";
import { Countdown } from "../../components/Countdown.tsx";
import { RingTile } from "../../components/RingTile.tsx";
import { getCurrentUser } from "../../lib/auth.ts";
import { challenges } from "../../lib/challenges/index.ts";
import { getLeaderboard, getPlayerRank } from "../../lib/game.ts";
import { currentWeek, nextReset, shiftWeek } from "../../lib/week.ts";

export const metadata: Metadata = { title: "Leaderboard" };

type Props = { searchParams: Promise<{ week?: string | string[] }> };

/** The requested week if it is a real Monday that has begun, otherwise this week. */
function weekFrom(param: string | string[] | undefined, current: string): string {
  if (typeof param !== "string" || !/^20\d\d-\d\d-\d\d$/.test(param)) return current;
  const date = new Date(param);
  if (Number.isNaN(date.getTime()) || currentWeek(date) !== param) return current;
  return param <= current ? param : current;
}

function longDate(week: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(week),
  );
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const current = currentWeek();
  const week = weekFrom((await searchParams).week, current);
  const isCurrent = week === current;
  const user = await getCurrentUser();
  const [rows, standing] = await Promise.all([
    getLeaderboard(week),
    user ? getPlayerRank(user.id, week) : null,
  ]);
  const listed = rows.some((row) => row.username === user?.username);

  return (
    <>
      <div className="hero">
        <h1 className="display">Leaderboard</h1>
        <div className="hero-side">
          <p className="standing">Week of {longDate(week)}</p>
          {isCurrent ? (
            <Countdown resetAt={nextReset().toISOString()} />
          ) : (
            <p className="muted">This week is over</p>
          )}
        </div>
      </div>

      <nav className="week-nav" aria-label="Weeks">
        <Link className="link-tall" href={`/leaderboard?week=${shiftWeek(week, -1)}`}>
          Previous week
        </Link>
        {!isCurrent && (
          <Link className="link-tall" href={`/leaderboard?week=${shiftWeek(week, 1)}`}>
            Next week
          </Link>
        )}
      </nav>

      {rows.length === 0 ? (
        <p className="empty">
          {isCurrent ? (
            <>
              Nobody has set a ring yet this week. Solve any challenge to take first place.{" "}
              <Link href="/#challenges">Choose a challenge</Link>
            </>
          ) : (
            <>
              Nobody set a ring that week. <Link href="/leaderboard">See this week</Link>
            </>
          )}
        </p>
      ) : (
        <table className="board">
          <caption className="visually-hidden">Players by points, week of {longDate(week)}</caption>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Player</th>
              <th scope="col">Rings set</th>
              <th scope="col" className="number">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isYou = row.username === user?.username;
              return (
                <tr key={row.username} className={isYou ? "board-you" : undefined}>
                  <td>{row.rank}</td>
                  <th scope="row" className="board-player">
                    {row.username}
                    {isYou && <span className="you"> (you)</span>}
                    {row.streak > 1 && (
                      <>
                        {" "}
                        <span className="board-streak">{row.streak}-week streak</span>
                      </>
                    )}
                  </th>
                  <td>
                    <span className="visually-hidden">
                      {row.solved.length} of {challenges.length}
                    </span>
                    <span className="board-rings">
                      {challenges.map(({ slug }, i) => (
                        <RingTile
                          key={slug}
                          position={i}
                          solved={row.solved.includes(slug)}
                          turn={row.solved.includes(slug)}
                          small
                        />
                      ))}
                    </span>
                  </td>
                  <td className="number">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {standing && !listed && (
        <p className="your-rank">
          {isCurrent ? "You are" : "You finished at"} rank {standing.rank} with {standing.points}{" "}
          points.
        </p>
      )}
    </>
  );
}
