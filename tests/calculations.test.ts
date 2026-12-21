import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decimal,
  fuelAmount,
  safeSum,
  efficiency,
  reminderStatus,
  addDays,
  validDate,
  csvCell,
  type Fill,
} from "../src/lib/calculations.ts";
test("decimal money parsing is exact and bounds precision", () => {
  assert.equal(decimal("0.1", 2) + decimal("0.2", 2), 30);
  assert.equal(decimal("12.345", 3), 12345);
  assert.throws(() => decimal("-1", 2));
  assert.throws(() => decimal("1.001", 2));
  assert.throws(() => decimal("9007199254740992", 0));
});
test("fuel totals round once using fixed point arithmetic", () => {
  assert.equal(fuelAmount(32500, 140000000), 455000);
  assert.equal(fuelAmount(1000, 1005000), 101);
  assert.equal(fuelAmount(1000, 1005000, 0), 1);
  assert.equal(fuelAmount(1000, 1005000, 3), 1005);
  assert.throws(() => fuelAmount(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER));
});
test("financial summaries reject unsafe aggregates", () => {
  assert.equal(safeSum([10, 20, 30]), 60);
  assert.throws(() => safeSum([Number.MAX_SAFE_INTEGER, 1]));
});
const fill = (date: string, km: number, q: number, full = true): Fill => ({
  occurredOn: date,
  odometerM: km * 1000,
  quantityMilli: q * 1000,
  unit: "L",
  fuelType: "Petrol",
  full,
  valid: true,
  amountMinor: q * 10000,
});
test("full tank intervals include partial fills and exclude starting purchase", () => {
  const result = efficiency([
    fill("2026-01-01", 1000, 50),
    fill("2026-01-10", 1100, 10, false),
    fill("2026-01-20", 1400, 30),
  ]);
  assert.equal(result.kmPerL, 10);
  assert.equal(result.distanceKm, 400);
  assert.equal(result.fuelCostPerKmMinor, 1000);
});
test("efficiency weights intervals by actual fuel and distance", () => {
  const result = efficiency([
    fill("2026-01-01", 1000, 40),
    fill("2026-01-10", 1400, 40),
    fill("2026-01-20", 1500, 20),
  ]);
  assert.equal(result.kmPerL, 500 / 60);
});
test("missing, ambiguous, decreasing and electric observations do not invent mileage", () => {
  assert.equal(efficiency([fill("2026-01-01", 1000, 40)]).kmPerL, null);
  assert.equal(
    efficiency([fill("2026-01-01", 1000, 40), { ...fill("2026-01-10", 1400, 40), valid: false }])
      .kmPerL,
    null,
  );
  assert.equal(
    efficiency([fill("2026-01-01", 1000, 40), fill("2026-01-01", 1400, 40)]).kmPerL,
    null,
  );
  assert.equal(
    efficiency([fill("2026-01-01", 1000, 40), fill("2026-01-10", 900, 40)]).kmPerL,
    null,
  );
  assert.equal(
    efficiency([
      fill("2026-01-01", 1000, 40),
      { ...fill("2026-01-10", 1400, 40), fuelType: "Electricity", unit: "kWh" },
    ]).kmPerL,
    null,
  );
});
test("calendar dates and leap years remain date-only", () => {
  assert.equal(validDate("2024-02-29"), true);
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2026-13-01"), false);
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("reminder precedence uses either target and exact threshold", () => {
  const reminder = { completedAt: null, dueDate: "2027-01-01", dueOdometerM: 1000000 };
  assert.equal(reminderStatus(reminder, 1000001, 30, 500000, "2026-12-01"), "Overdue");
  assert.equal(
    reminderStatus({ ...reminder, completedAt: 1 }, 1000001, 30, 500000, "2026-12-01"),
    "Completed",
  );
  assert.equal(reminderStatus(reminder, 1000000, 30, 500000, "2026-12-01"), "Due soon");
  assert.equal(
    reminderStatus({ ...reminder, dueOdometerM: null }, 0, 30, 500000, "2026-11-01"),
    "Upcoming",
  );
  assert.equal(
    reminderStatus({ ...reminder, dueOdometerM: null }, 0, 30, 500000, "2027-01-02"),
    "Overdue",
  );
});
test("CSV quotes embedded text and neutralizes formula cells", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=SUM(A1)"), '"\'=SUM(A1)"');
  assert.equal(csvCell("  @command"), '"\'  @command"');
  assert.equal(csvCell("normal"), '"normal"');
});
