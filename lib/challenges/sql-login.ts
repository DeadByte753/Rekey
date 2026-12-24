import { constants, DatabaseSync } from "node:sqlite";
import type { Challenge } from "../types.ts";
import { bytes, type Seed } from "../derive.ts";
import { html, page, readForm, type Html } from "./html.ts";

// This lab runs SQL written by strangers, on purpose. What keeps it harmless:
//  - each request gets its own in-memory database holding only fictional rows
//  - the authorizer allows reading `staff` and the schema and nothing else, so
//    no ATTACH (files), no functions (randomblob), no PRAGMA, no recursion
//  - tooComplex() bounds the work. SQLite runs on the event loop and Node
//    offers no way to interrupt it, so a big join would freeze the whole site.

const SITE = { name: "Fernhill Garden Centre", accent: "#2f6130" };
const MAX_INPUT = 64;
const MAX_SOURCES = 6;
const READABLE = new Set(["staff", "sqlite_master", "sqlite_schema"]);
const STAFF = ["mara", "colin", "yusuf", "admin", "beth"]; // admin is not first on purpose

/**
 * Every table in a join needs its own comma, JOIN, FROM or IN, so counting them
 * anywhere in the input caps the rows visited at about 5 to the power of
 * MAX_SOURCES. WITH is refused because reusing one subquery many times would
 * get around that count.
 */
function tooComplex(input: string): boolean {
  return (
    /\bwith\b/i.test(input) ||
    (input.match(/,|\b(?:join|from|in)\b/gi)?.length ?? 0) > MAX_SOURCES
  );
}

function openDatabase(seed: Seed): DatabaseSync {
  const db = new DatabaseSync(":memory:", { allowExtension: false });
  try {
    db.exec("CREATE TABLE staff (username TEXT, password TEXT, role TEXT)");
    const insert = db.prepare("INSERT INTO staff VALUES (?, ?, ?)");
    for (const name of STAFF) {
      insert.run(name, bytes(seed, `password:${name}`, 12).toString("hex"), name === "admin" ? "admin" : "staff");
    }
    db.setAuthorizer((action, table) =>
      action === constants.SQLITE_SELECT ||
      (action === constants.SQLITE_READ && table !== null && READABLE.has(table))
        ? constants.SQLITE_OK
        : constants.SQLITE_DENY,
    );
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

type Outcome = { user?: string; error?: string };

function runLogin(seed: Seed, query: string): Outcome {
  const db = openDatabase(seed);
  try {
    // prepare() compiles the first statement only; get() reads one row.
    const row = db.prepare(query).get();
    return row ? { user: String(row.username) } : {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unknown error" };
  } finally {
    db.close();
  }
}

function form(username: string, message: Html | string = ""): Html {
  return html`${message}
<form class="card" method="post" action="/lab/sql-login">
<label for="username">Username</label>
<input id="username" name="username" value="${username}" maxlength="${MAX_INPUT}" autocomplete="off" autocapitalize="off" spellcheck="false">
<label for="password">Password</label>
<input id="password" name="password" type="password" maxlength="${MAX_INPUT}" autocomplete="off">
<button>Log in</button>
</form>`;
}

const alert = (text: string) => html`<p class="card note" role="alert">${text}</p>`;
const ranQuery = (query: string) => html`<h2>Query that ran</h2>
<pre>${query}</pre>`;

export const sqlLogin: Challenge = {
  slug: "sql-login",
  title: "The login that trusts you",
  category: "web",
  difficulty: "medium",
  points: 200,
  brief: [
    "A garden centre has a staff login page. It builds its database query by pasting whatever you type straight into the SQL text. To help you learn, the page shows you the query after each attempt.",
    "Log in as the user called admin to see the flag. The password is long and random, so guessing will not work. You need to change what the query means instead.",
  ],
  hint: "Try a single quote as the username and read the query that comes back. Your quote closes the text early, so anything after it is treated as SQL. In SQL, two dashes turn the rest of the line into a comment, including the part that checks the password.",
  lesson:
    "The database could not tell the developer's SQL from your input, because both arrived as one piece of text. Developers prevent this with parameterised queries, such as WHERE username = ?, which send the values separately so they are never run as SQL. Passwords should also be stored as slow, salted hashes and never compared as plain text.",
  lab: {
    label: "Open the staff login",
    handle: async (req, { seed, flag }) => {
      if (req.method !== "POST") return page(SITE, "Staff login", form(""));
      const body = await readForm(req);
      if (body instanceof Response) return body;

      const username = body.get("username") ?? "";
      const password = body.get("password") ?? "";
      if (username.length > MAX_INPUT || password.length > MAX_INPUT) {
        return page(SITE, "Staff login", form("", alert(`Each field can hold at most ${MAX_INPUT} characters.`)), { status: 400 });
      }
      if (tooComplex(`${username}\n${password}`)) {
        return page(
          SITE,
          "Staff login",
          form(username, alert("This practice database refuses large joins and WITH. A much shorter input is enough.")),
          { status: 400 },
        );
      }

      // The vulnerability. Never build a query like this in real code.
      const query =
        "SELECT username, role FROM staff WHERE username = '" + username + "' AND password = '" + password + "'";
      const { user, error } = runLogin(seed, query);

      if (user === "admin") {
        return page(
          SITE,
          "Welcome, admin",
          html`<p class="card note">Safe combination: <code>${flag}</code></p>
${ranQuery(query)}`,
        );
      }
      const message =
        error !== undefined
          ? alert(`Database error: ${error}`)
          : user !== undefined
            ? alert(`Logged in as ${user}. There is nothing to see in this account. The flag is only shown to admin.`)
            : alert("Wrong username or password.");
      return page(SITE, "Staff login", html`${form(username, message)}
${ranQuery(query)}`);
    },
  },
};
