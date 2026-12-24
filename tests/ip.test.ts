import assert from "node:assert/strict";
import { test } from "node:test";
import { clientKey } from "../lib/ip.ts";

test("only the entry added by our own proxy counts", () => {
  assert.equal(clientKey("203.0.113.7"), "203.0.113.7");
  // The visitor sent "1.1.1.1" themselves and the proxy added the real address.
  assert.equal(clientKey("1.1.1.1, 203.0.113.7"), "203.0.113.7");
  assert.equal(clientKey("1.1.1.1, 203.0.113.7, 10.0.0.2", 2), "203.0.113.7");
  assert.equal(clientKey("203.0.113.7", 2), "203.0.113.7");
});

test("the same visitor gets the same key however the address is written", () => {
  for (const text of ["203.0.113.7:5050", "::ffff:203.0.113.7", "[::ffff:203.0.113.7]:80"]) {
    assert.equal(clientKey(text), "203.0.113.7", text);
  }
  const home = "2001:db8:0:1::/64";
  for (const text of [
    "2001:db8:0:1::5",
    "2001:0DB8:0000:0001:aaaa:bbbb:cccc:dddd",
    "[2001:db8:0:1:1:2:3:4]:443",
    "2001:db8:0:1::5%eth0",
    "2001:db8:0:1::1.2.3.4",
  ]) {
    assert.equal(clientKey(text), home, text);
  }
  assert.notEqual(clientKey("2001:db8:0:2::5"), home);
  assert.equal(clientKey("::1"), "0:0:0:0::/64");
});

test("anything that isn't an address shares one key", () => {
  for (const text of [null, "", "unknown", "1.2.3", "x".repeat(10_000), "1.2.3.4, "]) {
    assert.equal(clientKey(text), "unknown");
  }
});
