import assert from "node:assert/strict";
import { test } from "node:test";
import { currentWeek, nextReset, shiftWeek } from "../lib/week.ts";

test("a week runs from Monday 00:00 UTC to just before the next Monday", () => {
  assert.equal(currentWeek(new Date("2026-12-21T00:00:00.000Z")), "2026-12-21");
  assert.equal(currentWeek(new Date("2026-12-24T12:00:00.000Z")), "2026-12-21");
  assert.equal(currentWeek(new Date("2026-12-27T23:59:59.999Z")), "2026-12-21");
  assert.equal(currentWeek(new Date("2026-12-28T00:00:00.000Z")), "2026-12-28");
});

test("the UTC date counts, not the local one", () => {
  // Already Monday in Manila, still Sunday in UTC.
  assert.equal(currentWeek(new Date("2026-12-28T07:59:59+08:00")), "2026-12-21");
  assert.equal(currentWeek(new Date("2026-12-28T08:00:00+08:00")), "2026-12-28");
});

test("a week can span two years", () => {
  assert.equal(currentWeek(new Date("2026-12-31T23:59:59.999Z")), "2026-12-28");
  assert.equal(currentWeek(new Date("2027-01-01T00:00:00.000Z")), "2026-12-28");
  assert.equal(currentWeek(new Date("2027-01-04T00:00:00.000Z")), "2027-01-04");
});

test("nextReset is always the coming Monday, never now", () => {
  const reset = (now: string) => nextReset(new Date(now)).toISOString();
  assert.equal(reset("2026-12-27T23:59:59.999Z"), "2026-12-28T00:00:00.000Z");
  assert.equal(reset("2026-12-28T00:00:00.000Z"), "2027-01-04T00:00:00.000Z");
});

test("shiftWeek moves by whole weeks in both directions", () => {
  assert.equal(shiftWeek("2026-12-28", 1), "2027-01-04");
  assert.equal(shiftWeek("2027-01-04", -1), "2026-12-28");
  assert.equal(shiftWeek("2026-12-28", 0), "2026-12-28");
  assert.equal(shiftWeek("2026-03-23", 1), "2026-03-30"); // across a clock change in Europe
});
