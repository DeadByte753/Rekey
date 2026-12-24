// Gives a player the admin page, or takes it away. Only possible from the server:
//   npm run make-admin -- <username>
//   npm run make-admin -- <username> --remove
import pg from "pg";

const [username, option] = process.argv.slice(2);
if (!username || (option && option !== "--remove")) {
  console.error("Usage: npm run make-admin -- <username> [--remove]");
  process.exit(1);
}
const admin = !option;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(
  "update users set is_admin = $2 where lower(username) = lower($1) returning username",
  [username, admin],
);
await client.end();
if (rows.length === 0) {
  console.error(`There is no player called ${username}. Create the account on the site first.`);
  process.exit(1);
}
console.log(admin ? `${rows[0].username} is now an admin. The page is /admin.` : `${rows[0].username} is no longer an admin.`);
