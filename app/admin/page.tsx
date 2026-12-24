import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayerControls } from "../../components/PlayerControls.tsx";
import { getAdminLog, getStats, listPlayers } from "../../lib/admin.ts";
import { getCurrentUser } from "../../lib/auth.ts";
import { currentWeek } from "../../lib/week.ts";
import { changePlayerAction } from "../actions.ts";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

type Param = string | string[] | undefined;
type Props = { searchParams: Promise<{ q?: Param; page?: Param }> };

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const moment = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function pageLink(search: string, page: number): string {
  return `/admin?${new URLSearchParams({ q: search, page: String(page) })}`;
}

export default async function AdminPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  // The same answer as for a page that doesn't exist.
  if (!user?.isAdmin) notFound();

  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 254) : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? +params.page : 0;
  const week = currentWeek();
  const [stats, { players, more }, log] = await Promise.all([
    getStats(user.id, week),
    listPlayers(user.id, search, page, week),
    getAdminLog(user.id),
  ]);
  if (!stats) notFound();

  return (
    <div className="admin">
      <h1>Admin</h1>
      <p className="standing">
        {stats.players} {stats.players === 1 ? "player" : "players"}, {stats.verified} with a
        confirmed email, {stats.suspended} suspended. {stats.active} solved something this week.
      </p>

      <section className="admin-section" aria-labelledby="players">
        <h2 id="players">Players</h2>
        <form className="admin-search" role="search">
          <div className="field">
            <label htmlFor="q">Username or email</label>
            <input id="q" name="q" type="search" className="input" defaultValue={search} />
          </div>
          <button className="button">Search</button>
        </form>
        {players.length === 0 ? (
          <p>
            No players found. <Link href="/admin">Show all players</Link>
          </p>
        ) : (
          <ul className="players">
            {players.map((player) => (
              <li key={player.id} className="player">
                <div>
                  <p>
                    <strong>{player.username}</strong>
                    {player.isAdmin && " (admin)"}
                    {player.suspended && " (suspended)"}
                  </p>
                  <p className="muted player-email">
                    {player.email ?? "No email"}
                    {player.email && !player.verified && ", not confirmed"}
                  </p>
                  <p className="muted">
                    Joined {day.format(player.joined)}, {player.weekPoints} points this week
                  </p>
                </div>
                {!player.isAdmin && (
                  <PlayerControls
                    action={changePlayerAction.bind(null, player.id)}
                    username={player.username}
                    suspended={player.suspended}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {(page > 0 || more) && (
          <nav className="week-nav" aria-label="Pages of players">
            {page > 0 && (
              <Link className="link-tall" href={pageLink(search, page - 1)}>
                Newer players
              </Link>
            )}
            {more && (
              <Link className="link-tall" href={pageLink(search, page + 1)}>
                Older players
              </Link>
            )}
          </nav>
        )}
      </section>

      <section className="admin-section" aria-labelledby="log">
        <h2 id="log">Latest changes</h2>
        {log.length === 0 ? (
          <p>No admin has changed an account yet.</p>
        ) : (
          <ul className="admin-log">
            {log.map((entry) => (
              <li key={entry.id}>
                {entry.admin} {entry.action} {entry.player}{" "}
                <span className="muted">{moment.format(entry.at)} UTC</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
