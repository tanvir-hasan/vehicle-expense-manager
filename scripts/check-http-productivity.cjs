// Receives a disposable, initially empty server from check-http.cjs.
module.exports = async function ({ base, invoke, form, fetch }) {
    const assert = require("node:assert/strict");
    const { autoMapping, parseCsv } = await import("../src/lib/csv.ts");
    async function post(url, input) { const response = await fetch(base + url, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify(input) }); const body = await response.json(); assert.equal(response.status, 200, JSON.stringify(body)); return body; }
    const initial = await (await fetch(base + "/api/data?format=json")).json();
    assert.equal(initial.tables.vehicles.length, 0);
    assert.equal(initial.tables.expenses.length, 0);
    const originalPolicy = initial.tables.backup_policy[0];
    try {
        for (const route of ["/expenses/import", "/expenses/recurring", "/expenses/recurring/new"]) {
            const response = await fetch(base + route);
            assert.equal(response.status, 200, route);
            assert.equal((await response.text()).includes("We couldn’t open this view"), false);
        }
        const input = { mode: "vehicles", source: "name,registration,odometer,baselineDate\nHTTP import car,HTTP-CSV,0,2026-01-01", delimiter: ",", odometerUnit: "km" };
        input.mapping = autoMapping(parseCsv(input.source).headers, "vehicles");
        const preview = await post("/api/import", { action: "preview", input });
        assert.equal(preview.ready, 1);
        assert.equal((await post("/api/import", { action: "commit", input, fingerprint: preview.fingerprint })).imported, 1);
        assert.equal((await post("/api/import", { action: "commit", input, fingerprint: preview.fingerprint })).alreadyImported, true);
        let data = await (await fetch(base + "/api/data?format=json")).json();
        const vehicleId = data.tables.vehicles[0].id;
        const categoryId = data.tables.expense_categories.find(c => c.name === "Parking").id;
        await invoke("saveTemplate", [form({ vehicleId, categoryId, title: "HTTP monthly parking", amount: "100", frequency: "monthly", nextDueDate: "2026-01-31", paymentMethod: "Cash" })]);
        data = await (await fetch(base + "/api/data?format=json")).json();
        assert.equal(data.tables.expenses.length, 0);
        const template = data.tables.recurring_templates[0];
        for (const route of [`/expenses/recurring/${template.id}/edit`, `/expenses/new?template=${template.id}`]) {
            const response = await fetch(base + route);
            assert.equal(response.status, 200);
            assert.ok((await response.text()).includes("HTTP monthly parking"));
        }
        await invoke("saveExpense", [form({ vehicleId, categoryId, submissionKey: crypto.randomUUID(), title: template.title, amount: "105", occurredOn: "2026-02-01", paymentMethod: "Cash", odometer: "", templateId: template.id, templateDue: template.next_due_date })]);
        data = await (await fetch(base + "/api/data?format=json")).json();
        assert.equal(data.tables.expenses.length, 1);
        assert.equal(data.tables.recurring_templates[0].next_due_date, "2026-02-28");
        const csv = await (await fetch(base + "/api/data?preset=all")).text();
        const expenseInput = { mode: "expenses", source: csv, mapping: autoMapping(parseCsv(csv).headers, "expenses"), delimiter: ",", odometerUnit: "m" };
        assert.equal((await post("/api/import", { action: "preview", input: expenseInput })).duplicates, 1, "CSV export round-trip must detect an existing payment");
        await post("/api/backups/automatic", { action: "save", enabled: true, intervalHours: 168, retention: 2 });
        const status = await post("/api/backups/automatic", { action: "run" });
        assert.equal(status.policy.intervalHours, 168);
        assert.ok(status.policy.lastSuccessAt);
        const download = await fetch(base + "/api/backups/automatic?file=" + encodeURIComponent(status.files[0].name));
        assert.equal(download.status, 200);
        assert.ok((await download.arrayBuffer()).byteLength > 100);
        const denied = await fetch(base + "/api/import", { method: "POST", headers: { Origin: "https://example.com", "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", input }) });
        assert.equal(denied.status, 400);
        console.log("PASS: production CSV preview/import/retry/export round-trip, recurring template/payment Server Actions and pages, automatic backup policy/run/download and origin protection.");
    }
    finally {
        const clear = form({ action: "clear", confirmation: "CLEAR" });
        const response = await fetch(base + "/api/data", { method: "POST", headers: { Origin: base }, body: clear });
        assert.equal(response.status, 200, await response.text());
        await post("/api/backups/automatic", { action: "save", enabled: !!originalPolicy.enabled, intervalHours: originalPolicy.interval_hours, retention: originalPolicy.retention });
    }
};
