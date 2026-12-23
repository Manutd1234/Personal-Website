import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { currentRoles, roleSpan } from "../content/role-dates.ts";

const source = readFileSync(new URL("../content/portfolio.ts", import.meta.url), "utf8");
const block = source.slice(source.indexOf("export const experience = ["), source.indexOf("export const earlierExperience"));
const labels = [...block.matchAll(/^    dates: "([^"]+)"/gm)].map((match) => match[1]);

test("every date style on the site gives a first and last day", () => {
  assert.deepEqual(roleSpan("Dec 2026 — Jan 2027"), { first: "2026-12-01", last: "2027-01-31" });
  assert.deepEqual(roleSpan("Jul — Dec 2026"), { first: "2026-07-01", last: "2026-12-31" });
  assert.deepEqual(roleSpan("Nov 2023 — Feb 2024"), { first: "2023-11-01", last: "2024-02-29" });
  assert.deepEqual(roleSpan("Mar 2026"), { first: "2026-03-01", last: "2026-03-31" });
  assert.deepEqual(roleSpan("From Dec 2026"), { first: "2026-12-01", last: null });
  assert.deepEqual(roleSpan("Dec 2026 — Present"), { first: "2026-12-01", last: null });
});

test("an unreadable date is reported, never treated as current", () => {
  assert.equal(roleSpan("Sometime soon"), null);
  assert.deepEqual(currentRoles([{ dates: "Sometime soon" }], "2026-12-23"), []);
});

test("every experience record has a readable date", () => {
  assert.ok(labels.length > 5, "expected to find the experience dates");
  for (const label of labels) assert.ok(roleSpan(label), `unreadable date: ${label}`);
});

test("roles appear on their first day and leave after their last", () => {
  const roles = [
    { name: "winter", dates: "Dec 2026 — Jan 2027" },
    { name: "open", dates: "From Dec 2026" },
    { name: "past", dates: "Aug — Sep 2026" },
    { name: "hidden", dates: "Jul — Dec 2026", rightNow: false },
  ];
  const on = (day) => currentRoles(roles, day).map((role) => role.name);
  assert.deepEqual(on("2026-11-30"), []);
  assert.deepEqual(on("2026-12-01"), ["winter", "open"]);
  assert.deepEqual(on("2027-01-31"), ["winter", "open"]);
  assert.deepEqual(on("2027-02-01"), ["open"]);
});
