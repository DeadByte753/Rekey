import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before } from "node:test";
import { Client } from "pg";
import { closePool, query } from "../lib/db.ts";

/**
 * Runs the tests of the file that calls this in a database of their own, never
 * in yours. Needs DATABASE_URL.
 */
export function useScratchDatabase() {
  const adminUrl = process.env.DATABASE_URL;
  const scratch = `rekey_test_${process.pid}_${randomBytes(4).toString("hex")}`;

  async function asAdmin(sql: string) {
    const client = new Client({ connectionString: adminUrl });
    await client.connect();
    try {
      await client.query(sql);
    } finally {
      await client.end();
    }
  }

  async function dropScratch() {
    await closePool();
    await asAdmin(`drop database if exists ${scratch} with (force)`);
  }

  before(async () => {
    if (!adminUrl) throw new Error("Set DATABASE_URL to run these tests, or use npm test");
    await asAdmin(`create database ${scratch}`);
    try {
      const url = new URL(adminUrl);
      url.pathname = `/${scratch}`;
      process.env.DATABASE_URL = url.href;
      process.env.FLAG_SECRET = "test-secret-test-secret-test-secret";
      const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
      await query(schema);
      await query(schema); // it runs on every start, so it has to be repeatable
    } catch (error) {
      await dropScratch();
      throw error;
    }
  });

  after(async () => {
    if (adminUrl) await dropScratch();
  });
}
