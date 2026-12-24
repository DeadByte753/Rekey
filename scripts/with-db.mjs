// Makes sure the database is ready, then runs a command:
//   node scripts/with-db.mjs next dev
// With no command it only creates/updates the tables.
//
// On first run it writes .env.local with a random FLAG_SECRET. When
// LOCAL_POSTGRES=true it also runs a private PostgreSQL from node_modules,
// with its data in .pgdata. Otherwise it uses DATABASE_URL as given.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");
const envFile = path.join(root, ".env.local");
const dataDir = path.join(root, ".pgdata");

// On Vercel a missing setting is a mistake to report, not a database to create.
if (!existsSync(envFile) && !process.env.DATABASE_URL && !process.env.VERCEL) {
  const password = randomBytes(18).toString("hex");
  writeFileSync(
    envFile,
    `DATABASE_URL=postgres://postgres:${password}@127.0.0.1:54329/rekey\n` +
      `FLAG_SECRET=${randomBytes(32).toString("hex")}\nLOCAL_POSTGRES=true\n`,
  );
  console.log("Created .env.local with a new flag secret.");
}
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) fail("Set DATABASE_URL.");
if ((process.env.FLAG_SECRET ?? "").length < 32) fail("Set FLAG_SECRET to at least 32 characters.");

// Without these a live site would run, but nobody could confirm an email or reset a password.
const starting = process.argv[2] === "next" && process.argv[3] === "start";
if (process.env.VERCEL || (starting && process.env.LOCAL_POSTGRES !== "true")) {
  for (const name of ["APP_URL", "SMTP_URL", "MAIL_FROM"]) {
    if (!process.env[name]) fail(`Set ${name}. README.md explains it under "Put it online".`);
  }
  if (!process.env.APP_URL.startsWith("https://")) fail("APP_URL must start with https://");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function connect(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  return client;
}

// PostgreSQL cannot open files whose path is over 260 characters on Windows.
// If the project sits in a deep folder, reach its program files by a short link.
function shortenOnWindows(nativeDir) {
  if (process.platform !== "win32" || nativeDir.length < 150) return nativeDir;
  const id = createHash("sha256").update(nativeDir).digest("hex").slice(0, 10);
  const link = path.join(tmpdir(), `rekey-pg-${id}`);
  let target;
  try {
    target = readlinkSync(link);
  } catch {}
  if (target === undefined || path.resolve(target) !== nativeDir) {
    rmSync(link, { force: true });
    symlinkSync(nativeDir, link, "junction");
  }
  return link;
}

async function localPostgres() {
  const url = new URL(DATABASE_URL);
  const admin = new URL(DATABASE_URL);
  admin.pathname = "/postgres";

  const platform = process.platform === "win32" ? "windows" : process.platform;
  const binaries = await import(`@embedded-postgres/${platform}-${process.arch}`).catch(() =>
    fail("No bundled PostgreSQL for this system. Set LOCAL_POSTGRES=false and DATABASE_URL to your own server."),
  );
  const native = shortenOnWindows(path.resolve(path.dirname(binaries.initdb), ".."));
  const bin = (name) => path.join(native, "bin", path.basename(binaries[name]));
  const run = (name, args) =>
    spawnSync(bin(name), args, { stdio: ["ignore", "ignore", "inherit"], windowsHide: true }).status === 0;
  const isRunning = () => run("pg_ctl", ["status", "-D", dataDir]);

  let started = false;
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
    console.log("Setting up a local PostgreSQL in .pgdata ...");
    const passwordFile = path.join(root, ".env.pgpass.tmp");
    writeFileSync(passwordFile, decodeURIComponent(url.password), { mode: 0o600 });
    const ok = run("initdb", [
      "-D", dataDir, "-U", decodeURIComponent(url.username), `--pwfile=${passwordFile}`,
      "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C",
    ]);
    rmSync(passwordFile, { force: true });
    if (!ok) fail("Could not set up the local PostgreSQL.");
  }
  if (!isRunning()) {
    const log = path.join(dataDir, "server.log");
    const options = `-p ${url.port || 5432} -c listen_addresses=127.0.0.1`;
    if (!run("pg_ctl", ["start", "-w", "-D", dataDir, "-l", log, "-o", options])) {
      console.error(existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-8).join("\n") : "");
      fail("Could not start the local PostgreSQL.");
    }
    started = true;
  }

  const client = await connect(admin.href);
  const name = decodeURIComponent(url.pathname.slice(1));
  const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
  if (!rowCount) await client.query(`create database ${pg.escapeIdentifier(name)}`);
  await client.end();

  return () => started && isRunning() && run("pg_ctl", ["stop", "-m", "fast", "-D", dataDir]);
}

const stop = process.env.LOCAL_POSTGRES === "true" ? await localPostgres() : () => {};
let exitCode = 1;
try {
  // Neon gives a second address for changing tables, which skips its connection pool.
  const client = await connect(process.env.DATABASE_URL_UNPOOLED || DATABASE_URL);
  await client.query(readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  await client.end();

  const [command, ...args] = process.argv.slice(2);
  if (command) {
    const script = command === "next" ? [path.join(root, "node_modules/next/dist/bin/next")] : [];
    const program = command === "next" || command === "node" ? process.execPath : command;
    const child = spawn(program, [...script, ...args], { cwd: root, stdio: "inherit" });
    // Let the child handle Ctrl+C itself, so the database is stopped after it.
    process.on("SIGINT", () => {});
    process.on("SIGTERM", () => child.kill("SIGTERM"));
    exitCode = await new Promise((resolve, reject) => {
      child.on("error", reject);
      child.on("exit", (code) => resolve(code ?? 0));
    });
  } else {
    console.log("Database is ready.");
    exitCode = 0;
  }
} catch (error) {
  console.error(error);
} finally {
  stop();
}
process.exit(exitCode);
