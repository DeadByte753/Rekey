# Rekey

A weekly Capture the Flag site for people learning ethical hacking. Players solve
ten small challenges, submit the flags they find and climb the leaderboard. Every
Monday at 00:00 UTC the challenges reopen with new flags and the leaderboard starts
again.

Built with Next.js, React and PostgreSQL. Needs Node 24.10 or newer.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. The first run creates `.env.local` with a random secret
and sets up a private PostgreSQL in `.pgdata`, so there is no database to install.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the database and the development server |
| `npm run build`, `npm start` | Builds and runs the production version |
| `npm run migrate` | Creates or updates the tables, then exits |
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks the types |

## How the Monday reset works

Nothing runs on a schedule and nothing is deleted. Each solve is saved with the date
of that week's Monday, and the site only counts solves from the current week. When a
new week begins, last week's solves stop counting, so every challenge is open again.
Past leaderboards stay available at `/leaderboard?week=YYYY-MM-DD`.

Flags are calculated from `FLAG_SECRET`, the player, the challenge and the week. Every
player gets different flags, and last week's flags stop working on Monday.

## How weekly streaks work

A streak is the number of weeks in a row in which a player solved at least one
challenge. It is worked out from the saved solves each time, so the reset has nothing
to update. A new week does not end a streak, but a whole week without a solve does.

## Add a challenge

Add an entry to a file in `lib/challenges/` using the `Challenge` type in
`lib/types.ts`, list it in `lib/challenges/index.ts`, and add a solver to
`tests/challenges.test.ts`. Take anything random from `lib/derive.ts` so that it also
changes each week.

## Put it online

1. Create a PostgreSQL database and set `DATABASE_URL`.
2. Set `FLAG_SECRET` to at least 32 random characters and keep it private. Changing
   it changes every flag at once.
3. Leave `LOCAL_POSTGRES` unset or `false`.
4. Run `npm run migrate`, then `npm run build` and `npm start` behind HTTPS.

Login needs HTTPS in production because the session cookie is only sent over secure
connections. (Browsers make an exception for localhost.)

Not included yet: email verification, password reset and an admin page.
