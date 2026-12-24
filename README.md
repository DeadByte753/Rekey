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
| `npm run make-admin -- <username>` | Gives a player the admin page (`--remove` takes it away) |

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

## Accounts and email

Players confirm an email address before they can submit flags. They can use the same
address to reset a forgotten password, which also logs them out on every device. On
your own computer no email is sent: the message and its link appear in the terminal
where `npm run dev` is running.

| Limit | Allowed |
|---|---|
| New accounts from one network address | 10 an hour |
| Logins from one network address | 50 in 10 minutes |
| Wrong passwords for one username | 10 in 5 minutes from one address, 100 an hour in total |
| Emails to one mailbox | 3 an hour |
| Emails asked for from one network address | 20 an hour |

Admins can search players and suspend, restore or delete them at `/admin`. The only
way to become one is `npm run make-admin` on the server. Admins can't change each
other from the page, and every change is logged there.

## Add a challenge

Add an entry to a file in `lib/challenges/` using the `Challenge` type in
`lib/types.ts`, list it in `lib/challenges/index.ts`, and add a solver to
`tests/challenges.test.ts`. Take anything random from `lib/derive.ts` so that it also
changes each week.

## Put it online

On Vercel, every push to `main` updates the tables and then the site. Other branches
are not deployed. If a setting is missing or a step fails, the old version stays online.

1. Import the repository in Vercel.
2. In the project, open Storage and create a Neon database in Singapore. This sets
   `DATABASE_URL`. The site runs there too (`regions` in `vercel.json`), so keep them together.
3. Add these under Settings, Environment Variables, for Production:

| Name | Value |
|---|---|
| `FLAG_SECRET` | At least 32 random characters. Changing it changes every flag at once |
| `APP_URL` | The address of the site, such as `https://rekey.example` |
| `SMTP_URL` | From the email provider, such as `smtps://user:password@smtp.example.com:465` |
| `MAIL_FROM` | The sender, such as `Rekey <no-reply@rekey.example>` |

To make yourself an admin, create your account on the site, then run this in the SQL
editor of the database with your own username:

```sql
update users set is_admin = true where lower(username) = lower('your-username');
```

On any other server, set the same values plus `DATABASE_URL`, leave `LOCAL_POSTGRES`
unset, and run `npm run build` and `npm start` behind HTTPS. Set `TRUSTED_PROXIES` to
the number of proxies in front of the site. It must not be reachable without going
through them, or visitors could fake their address and avoid the limits.

Login needs HTTPS in production because the session cookie is only sent over secure
connections. (Browsers make an exception for localhost.)
