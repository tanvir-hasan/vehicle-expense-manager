import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, autoMapping } from "../src/lib/csv.ts";
import { nextOccurrence } from "../src/lib/recurrence.ts";
test("CSV handles BOM, quoted delimiters, escaped quotes, CRLF and multiline values", () => {
    assert.deepEqual(parseCsv('\ufeffName,Notes\r\nCar,"Line 1, \"\"quoted\"\"\r\nLine 2"\r\n'), {
        headers: ["Name", "Notes"], rows: [["Car", 'Line 1, "quoted"\r\nLine 2']],
    });
    assert.deepEqual(parseCsv("Name;Amount\nCar;100", ";").rows, [["Car", "100"]]);
    assert.deepEqual(parseCsv("Name\tAmount\nCar\t100", "\t").rows, [["Car", "100"]]);
});
test("CSV rejects ambiguous, malformed and oversized input", () => {
    for (const source of ["Name,name\na,b", "Name,\na,b", 'Name\n"unterminated', 'Name\n"closed"extra', "A,B\nx", "Name\n", "Name\n\0", "A".repeat(1048577)]) {
        assert.throws(() => parseCsv(source));
    }
    assert.throws(() => parseCsv("Name\n" + "Car\n".repeat(1001)));
    assert.throws(() => parseCsv("Name|Amount\nCar|100", "|"));
});
test("CSV mappings recognize application exports and blank import templates", () => {
    const fields = autoMapping(["Vehicle", "Expense", "Amount (BDT)", "Payment", "Odometer (m)", "Fuel / energy", "Quantity unit", "Unit price (BDT)", "History complete"], "expenses");
    assert.equal(fields.paymentMethod, "Payment");
    assert.equal(fields.amount, "Amount (BDT)");
    assert.equal(fields.odometer, "Odometer (m)");
    assert.equal(fields.fuelType, "Fuel / energy");
    assert.equal(fields.valid, "History complete");
    assert.equal(autoMapping(["baselineDate", "name", "odometer"], "vehicles").baselineDate, "baselineDate");
});
test("recurrence keeps the original month-end and leap-day anchors", () => {
    assert.equal(nextOccurrence("2026-01-31", "monthly", "2026-01-31"), "2026-02-28");
    assert.equal(nextOccurrence("2026-02-28", "monthly", "2026-01-31"), "2026-03-31");
    assert.equal(nextOccurrence("2024-02-29", "yearly", "2024-02-29"), "2025-02-28");
    assert.equal(nextOccurrence("2027-02-28", "yearly", "2024-02-29"), "2028-02-29");
    assert.equal(nextOccurrence("2026-12-29", "weekly", "2026-12-29"), "2027-01-05");
    assert.throws(() => nextOccurrence("2026-02-30", "monthly", "2026-01-31"));
    assert.throws(() => nextOccurrence("9999-12-31", "monthly", "9999-12-31"));
    assert.throws(() => nextOccurrence("9999-12-31", "weekly", "9999-12-31"));
});
