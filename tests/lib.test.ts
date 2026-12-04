import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedToUtc, utcToZoned, addDays, daysBetween } from "../src/lib/time.ts";
import { resolveRule, suggestedDeadlines } from "../src/lib/deadlines.ts";
import { grantEntries, balances } from "../src/lib/credits.ts";
import { eligibility } from "../src/lib/rides.ts";

test("zonedToUtc handles EST and EDT", () => {
  assert.equal(zonedToUtc("2027-01-10", "06:00", "America/New_York").toISOString(), "2027-01-10T11:00:00.000Z");
  assert.equal(zonedToUtc("2027-07-10", "06:00", "America/New_York").toISOString(), "2027-07-10T10:00:00.000Z");
  assert.deepEqual(utcToZoned(new Date("2027-07-10T10:00:00Z"), "America/New_York"), { date: "2027-07-10", time: "06:00" });
});

test("date arithmetic", () => {
  assert.equal(addDays("2027-03-01", -60), "2026-12-31");
  assert.equal(daysBetween("2027-03-01", "2027-03-15"), 14);
});

test("ADR rule: check-in minus 60 days at 06:00 Eastern", () => {
  const d = resolveRule("resort_check_in - 60d @ 06:00 America/New_York", { resort_check_in: "2027-04-10" });
  assert.equal(d?.toISOString(), "2027-02-09T11:00:00.000Z"); // EST in February
});

test("flight rule is relative to the departure instant", () => {
  const d = resolveRule("flight_dep - 24h", { flight_dep: new Date("2027-04-09T10:30:00Z") });
  assert.equal(d?.toISOString(), "2027-04-08T10:30:00.000Z");
});

test("park_day anchor and unknown anchors", () => {
  assert.equal(resolveRule("park_day:2027-04-12 - 3d @ 07:00 America/New_York", {})?.toISOString(), "2027-04-09T11:00:00.000Z");
  assert.equal(resolveRule("resort_check_in - 60d", {}), null);
  assert.equal(resolveRule("nonsense!!", {}), null);
});

test("suggested deadlines use 7-day LL for resort guests", () => {
  const s = suggestedDeadlines({ hasDisneyResort: true, adr60plus10: true, ll7day: true, hasFlight: true, parkDays: ["2027-04-11", "2027-04-12"] });
  assert.equal(s.filter((x) => x.title.startsWith("Lightning Lane")).length, 1);
  const s2 = suggestedDeadlines({ hasDisneyResort: false, adr60plus10: false, ll7day: false, hasFlight: false, parkDays: ["2027-04-11", "2027-04-12"] });
  assert.equal(s2.filter((x) => x.title.startsWith("Lightning Lane")).length, 2);
});

test("credit grants and balances", () => {
  const grants = grantEntries({ nights: 7, qsPerNight: 2, snackPerNight: 1 }, [
    { diningBand: "adult" }, { diningBand: "adult" }, { diningBand: "child" }, { diningBand: "under3" },
  ]);
  const b = balances([...grants, { band: "adult", creditType: "qs", delta: -2 }, { band: "child", creditType: "snack", delta: -1 }]);
  assert.equal(b.adult.qs.granted, 28);
  assert.equal(b.adult.qs.left, 26);
  assert.equal(b.child.snack.left, 6);
  assert.equal(b.mug, 3);
});

test("ride eligibility by height", () => {
  const e = eligibility(102, [{ name: "A", heightCm: 180 }, { name: "B", heightCm: 99 }, { name: "C", heightCm: null }]);
  assert.deepEqual(e.can, ["A"]); assert.deepEqual(e.cannot, ["B"]); assert.deepEqual(e.unknown, ["C"]);
});
