import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// A server action bound inside a client component makes React retry forever when
// the form is sent before JavaScript has loaded, which keeps the server busy.
// Bind it in the server page and pass it down instead.
test("no client component binds a server action", () => {
  const root = path.resolve(import.meta.dirname, "..");
  let checked = 0;
  for (const folder of ["app", "components"]) {
    for (const file of readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" })) {
      if (!file.endsWith(".tsx")) continue;
      const source = readFileSync(path.join(root, folder, file), "utf8");
      if (!/^["']use client["']/.test(source)) continue;
      checked++;
      assert.doesNotMatch(source, /\.bind\(null\b/, `${folder}/${file}`);
    }
  }
  assert.ok(checked > 0);
});
