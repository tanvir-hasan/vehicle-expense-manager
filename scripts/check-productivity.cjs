// Called by check-services.cjs inside its disposable APP_DATA_DIR and Next request mocks.
module.exports = async function checkProductivity({ actions, services, storage, backup, form, directory }) {
    const assert = require("node:assert/strict");
    const fs = require("node:fs");
    const path = require("node:path");
    const { gunzipSync } = require("node:zlib");
    const Database = require("better-sqlite3");
    const csv = require("@/lib/csv");
    const imports = require("@/lib/csv-import");
    const recurring = require("@/lib/recurring");
    const automatic = require("@/lib/automatic-backups");
    const migrations = require("@/lib/db/migrations");
    const originalTotal = services.totals(services.ledger()).total;
    // Recreate a populated schema-1 dataset including its referenced receipt.
    const legacy = new Database(path.join(directory, "legacy.sqlite"));
    legacy.exec(migrations.migrationSql(1));
    for (const table of ["app_settings", "expense_categories", "vehicles", "expenses", "fuel_logs", "maintenance_records", "maintenance_reminders", "attachments"]) {
        const rows = storage.connection().sqlite.prepare(`SELECT * FROM ${table}`).all();
        for (const row of rows) {
            const keys = Object.keys(row);
            legacy.prepare(`INSERT INTO ${table} (${keys.map(k => `"${k}"`).join(",")}) VALUES (${keys.map(() => "?").join(",")})`).run(...keys.map(k => row[k]));
        }
    }
    const legacyReceipt=legacy.prepare("SELECT storage_key FROM attachments LIMIT 1").get();
    const legacyReceiptPath=path.join(storage.activeRoot(),"attachments",legacyReceipt.storage_key);
    fs.renameSync(legacyReceiptPath,legacyReceiptPath+".held");
    try {
        assert.throws(()=>migrations.upgradeDatabase(legacy,directory,storage.activeRoot()));
        assert.equal(legacy.pragma("user_version",{simple:true}),1,"failed protection must leave the schema untouched");
        assert.equal(legacy.prepare("SELECT count(*) AS n FROM expenses").get().n,6);
    } finally {fs.renameSync(legacyReceiptPath+".held",legacyReceiptPath);}
    migrations.upgradeDatabase(legacy, directory, storage.activeRoot());
    assert.equal(legacy.pragma("user_version", { simple: true }), 2);
    assert.equal(legacy.prepare("SELECT sum(amount_minor) AS n FROM expenses").get().n, originalTotal);
    legacy.close();
    const legacyArchive = fs.readdirSync(path.join(directory, "backups")).find(f => f.startsWith("before-schema-2-"));
    assert.ok(legacyArchive);
    const legacyBytes = fs.readFileSync(path.join(directory, "backups", legacyArchive));
    assert.equal(JSON.parse(gunzipSync(legacyBytes)).schema, 1);
    assert.equal(backup.inspectBackup(legacyBytes).expenses, 6);
    const vInput = { mode: "vehicles", source: "name,registration,odometer,baselineDate\nImported car,CSV-001,0,2026-01-01\nImported car,CSV-001,0,2026-01-01", delimiter: ",", odometerUnit: "km" };
    vInput.mapping = csv.autoMapping(csv.parseCsv(vInput.source).headers, "vehicles");
    const vp = imports.importPreview(vInput);
    assert.equal(vp.ready, 1);
    assert.equal(vp.duplicates, 1);
    assert.equal(services.workspace().vehicles.length, 1, "preview must not write records");
    assert.deepEqual(await imports.commitImport(vInput, vp.fingerprint), { imported: 1, skipped: 1, alreadyImported: false });
    assert.equal((await imports.commitImport(vInput, vp.fingerprint)).alreadyImported, true);
    const v = services.workspace().vehicles.find(v => v.registration === "CSV-001");
    assert.ok(v);
    const headers = "vehicle,title,category,amount,date,odometer,paymentMethod,description,quantity,unitPrice,full,valid,workshop,parts";
    const general = 'CSV-001,Imported parking,Parking,100.25,2026-01-02,10,Card,"A comma, and \"\"quote\"\"",,,,,,';
    const source = [headers, general, general, "CSV-001,Imported fuel,Petrol,250,2026-01-03,20,Cash,,2.5,100,yes,no,,", "CSV-001,Imported service,Engine oil change,500,2026-01-04,30,Cash,,,,,,Workshop,Filter"].join("\n");
    const input = { mode: "expenses", source, mapping: csv.autoMapping(csv.parseCsv(source).headers, "expenses"), delimiter: ",", odometerUnit: "km" };
    const preview = imports.importPreview(input);
    assert.equal(preview.errors, 0, JSON.stringify(preview.rows));
    assert.equal(preview.ready, 3);
    assert.equal(preview.duplicates, 1);
    const before = services.ledger().length;
    const bad = { ...input, source: source + "\nCSV-001,Bad amount,Parking,-1,2026-01-02,,Cash,,,,,,," };
    const invalid = imports.importPreview(bad);
    assert.equal(invalid.errors, 1);
    await assert.rejects(() => imports.commitImport(bad, invalid.fingerprint));
    assert.equal(services.ledger().length, before);
    await imports.commitImport(input, preview.fingerprint);
    assert.equal(services.ledger().length, before + 3);
    assert.equal(imports.importPreview(input).duplicates, 4);
    assert.equal(services.ledger({ vehicle: v.id, group: "fuel" })[0].fuel.valid, false);
    assert.equal(services.ledger({ vehicle: v.id, group: "maintenance" })[0].service.parts, "Filter");
    assert.equal((await imports.commitImport(input, preview.fingerprint)).alreadyImported, true);
    assert.ok(fs.readdirSync(path.join(directory, "backups")).some(f => f.startsWith("before-import-")));
    const changed = { ...input, source: source.replaceAll("Imported parking", "Different parking") };
    const changedPreview = imports.importPreview(changed);
    await assert.rejects(() => imports.commitImport({ ...changed, source: changed.source.replaceAll("Different parking", "Changed again") }, changedPreview.fingerprint), /changed/);
    const wrongCurrency = { ...input, mapping: { ...input.mapping, amount: "Amount (USD)" }, source: source.replace(",amount,", ",Amount (USD),") };
    assert.throws(() => imports.importPreview(wrongCurrency), /USD/);
    const category = services.workspace().categories.find(c => c.name === "Parking").id;
    const templateInput = { vehicleId: v.id, categoryId: category, title: "Monthly parking", amount: "100", frequency: "monthly", nextDueDate: "2026-01-31", paymentMethod: "Cash", description: "Fixed cost" };
    const count = services.ledger().length;
    let result = await actions.saveTemplate(form(templateInput));
    assert.equal(result.ok, true, result.message);
    assert.equal(services.ledger().length, count, "templates must not automatically create payments");
    let template = recurring.listTemplates()[0];
    const payment = { submissionKey: crypto.randomUUID(), vehicleId: v.id, categoryId: category, title: template.title, amount: "110", occurredOn: "2026-02-01", odometer: "", paymentMethod: "Cash", description: "Actual paid amount", templateId: template.id, templateDue: "2026-01-31" };
    result = await actions.saveExpense(form(payment));
    assert.equal(result.ok, true, result.message);
    assert.equal(services.ledger().length, count + 1);
    assert.equal(recurring.listTemplates()[0].nextDueDate, "2026-02-28");
    assert.equal((await actions.saveExpense(form(payment))).ok, true, "same submission is idempotent");
    assert.equal((await actions.saveExpense(form({ ...payment, submissionKey: crypto.randomUUID() }))).ok, false, "a paid occurrence cannot be replayed");
    assert.equal((await actions.operate("deleteExpense", result.id)).ok, false);
    template = recurring.listTemplates()[0];
    assert.equal((await actions.toggleTemplate(template.id, template.revision)).ok, true);
    assert.equal((await actions.saveExpense(form({ ...payment, templateDue: "2026-02-28", submissionKey: crypto.randomUUID() }))).ok, false);
    template = recurring.listTemplates()[0];
    await actions.toggleTemplate(template.id, template.revision);
    result = await actions.saveExpense(form({ ...payment, templateDue: "2026-02-28", occurredOn: "2026-03-01", submissionKey: crypto.randomUUID() }));
    assert.equal(result.ok, true, result.message);
    assert.equal(recurring.listTemplates()[0].nextDueDate, "2026-03-31");
    storage.connection().sqlite.prepare("UPDATE backup_policy SET retention=2 WHERE id=1").run();
    const protectedBefore = fs.readdirSync(path.join(directory, "backups")).filter(f => !f.startsWith("auto-"));
    for (let i = 0; i < 3; i++)
        assert.equal(await automatic.runAutomaticBackup(Date.now() + i * 1000, true), true);
    const status = automatic.automaticStatus();
    assert.equal(status.files.length, 2);
    assert.equal(status.policy.lastError, null);
    assert.equal(await automatic.runAutomaticBackup(), false, "not due yet");
    for (const name of protectedBefore)
        assert.equal(fs.existsSync(path.join(directory, "backups", name)), true, "protected recovery archives must survive retention");
    const newest = fs.readFileSync(automatic.automaticFile(status.files[0].name));
    assert.equal(backup.inspectBackup(newest).expenses, services.ledger().length);
    assert.throws(() => automatic.automaticFile("../outside"));
    storage.setMaintenance(true, false);
    assert.equal(services.workspace().vehicles.length, 2, "snapshot allows reads");
    assert.throws(() => storage.assertWritable());
    assert.equal(await automatic.runAutomaticBackup(Date.now(), true), false);
    storage.setMaintenance(false);
    storage.connection().sqlite.prepare("UPDATE backup_policy SET enabled=0 WHERE id=1").run();
    assert.equal(await automatic.runAutomaticBackup(Date.now() + 86400000, true), false);
    // An unreadable attachment makes backup fail; existing archives are retained.
    storage.connection().sqlite.prepare("UPDATE backup_policy SET enabled=1 WHERE id=1").run();
    const receipt = storage.connection().sqlite.prepare("SELECT storage_key FROM attachments LIMIT 1").get();
    const receiptPath = path.join(storage.activeRoot(), "attachments", receipt.storage_key);
    fs.renameSync(receiptPath, receiptPath + ".held");
    try {
        assert.equal(await automatic.runAutomaticBackup(Date.now(), true), false);
        assert.ok(automatic.automaticStatus().policy.lastError);
        assert.deepEqual(automatic.automaticStatus().files, status.files);
    }
    finally {
        fs.renameSync(receiptPath + ".held", receiptPath);
    }
    // Clearing and restoring includes templates; schema-1 archives upgrade in staging.
    const full = await backup.createBackup();
    const fullInfo = backup.inspectBackup(full);
    await backup.clearData();
    assert.equal(recurring.listTemplates().length, 0);
    await backup.restoreBackup(full, fullInfo.checksum);
    assert.equal(recurring.listTemplates().length, 1);
    assert.equal(storage.connection().sqlite.prepare("SELECT count(*) AS n FROM recurring_occurrences").get().n, 2);
    const info = backup.inspectBackup(legacyBytes);
    await backup.restoreBackup(legacyBytes, info.checksum);
    assert.equal(storage.connection().sqlite.pragma("user_version", { simple: true }), 2);
    assert.equal(services.totals(services.ledger()).total, originalTotal);
    assert.equal(recurring.listTemplates().length, 0);
    assert.equal(backup.inspectBackup(await backup.createBackup()).attachments, 1);
    console.log("PASS: populated v1 migration/recovery, CSV preview/validation/duplicates/atomic import/replay, confirmed recurring payments, automatic backup/retention/failure and old/new restore workflows.");
};
