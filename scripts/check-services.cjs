// Runs real server services with local packages and mocked Next request/cache boundaries.
// Does not replace a production Next build or browser test.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const Module = require("node:module");
const assert = require("node:assert/strict");
const vendor = process.argv[2] ?? path.resolve("node_modules");
const driver = process.argv[3] ?? path.resolve("node_modules/better-sqlite3");
if (!vendor || !driver)
  throw new Error("Supply a local node_modules directory and better-sqlite3 package directory.");
const ts = require(path.join(vendor, "typescript/lib/typescript.js"));
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "vehicle-services-"));
process.env.APP_DATA_DIR = directory;
const originalLoad = Module._load;
const sourceCache = new Map();
Module._load = function (request, parent, isMain) {
  if (request === "server-only") return {};
  // Only request-bound authentication is mocked here; real session/isolation tests use HTTP.
  if (request === "@/lib/auth") return { accountWork: work => work(), actionWork: work => work() };
  if (request === "next/cache") return { revalidatePath() {} };
  if (request === "next/headers")
    return {
      headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }),
    };
  if (request === "better-sqlite3") return originalLoad.call(this, driver, parent, isMain);
  const local = request.startsWith("@/")
    ? path.resolve("src", request.slice(2))
    : request.startsWith(".") && parent?.filename.includes(path.join(process.cwd(), "src"))
      ? path.resolve(path.dirname(parent.filename), request)
      : null;
  if (local) {
    const file = [local + ".ts", path.join(local, "index.ts")].find((f) => fs.existsSync(f));
    if (file) {
      if (sourceCache.has(file)) return sourceCache.get(file).exports;
      const m = new Module(file, parent);
      m.filename = file;
      m.paths = Module._nodeModulePaths(path.dirname(file));
      sourceCache.set(file, m);
      const output = ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      }).outputText;
      m._compile(output, file);
      return m.exports;
    }
  }
  try {
    return originalLoad.call(this, request, parent, isMain);
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND" || request.startsWith(".") || path.isAbsolute(request))
      throw error;
    return originalLoad.call(this, path.join(vendor, request), parent, isMain);
  }
};
const form = (values) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, String(v));
  return f;
};
async function main() {
  const actions = require("@/app/actions");
  const services = require("@/lib/services");
  const storage = require("@/lib/db");
  const backup = require("@/lib/backup");
  try {
    let w = services.workspace();
    assert.equal(w.vehicles.length, 0);
    assert.equal(services.ledger().length, 0);
    for (const theme of ["dark", "light", "system"]) {
      const result = await actions.saveTheme(theme);
      assert.equal(result.ok, true, result.message);
      assert.equal(services.workspace().settings.theme, theme);
      assert.equal(services.workspace().settings.currency, w.settings.currency);
      assert.equal(services.workspace().settings.applicationName, w.settings.applicationName);
    }
    assert.equal((await actions.saveTheme("invalid")).ok, false);
    assert.equal(services.workspace().settings.theme, "system");
    const input = {
      name: "Integration car",
      type: "Car",
      manufacturer: "Toyota",
      model: "Corolla",
      year: "2020",
      registration: "DHA-1234",
      registrationDate: "",
      purchaseDate: "",
      purchasePrice: "1000000",
      fuelType: "Petrol",
      engineCc: "1500",
      odometer: "1000",
      baselineDate: "2026-01-01",
      currentOdometerDate: "2026-01-01",
      notes: "Test only",
      revision: 0,
    };
    const vehicle = await actions.saveVehicle(form(input));
    assert.equal(vehicle.ok, true, vehicle.message);
    assert.equal((await actions.saveVehicle(form(input))).ok, false);
    w = services.workspace();
    const v = vehicle.id;
    const cat = (name) => w.categories.find((c) => c.name === name).id;
    const expense = {
      submissionKey: crypto.randomUUID(),
      vehicleId: v,
      categoryId: cat("Parking"),
      title: "Parking",
      occurredOn: "2026-01-02",
      amount: "100.25",
      odometer: "1010",
      paymentMethod: "Cash",
      description: "Integration expense",
      revision: 0,
    };
    const general = await actions.saveExpense(form(expense));
    assert.equal(general.ok, true, general.message);
    assert.equal((await actions.saveExpense(form(expense))).ok, true);
    assert.equal(services.ledger().length, 1);
    const row = services.ledger()[0];
    const edit = await actions.saveExpense(
      form({ ...expense, id: general.id, amount: "125.50", revision: row.expense.revision }),
    );
    assert.equal(edit.ok, true, edit.message);
    assert.equal(services.totals(services.ledger()).total, 12550);
    assert.equal(
      (await actions.saveExpense(form({ ...expense, id: general.id, revision: 0 }))).ok,
      false,
    );
    assert.equal(
      (
        await actions.saveExpense(
          form({ ...expense, submissionKey: crypto.randomUUID(), amount: "-1" }),
        )
      ).ok,
      false,
    );
    for (const [date, odo, quantity, full] of [
      ["2026-01-03", "1100", "50", true],
      ["2026-01-10", "1200", "10", false],
      ["2026-01-20", "1500", "30", true],
    ]) {
      const r = await actions.saveExpense(
        form({
          ...expense,
          submissionKey: crypto.randomUUID(),
          categoryId: cat("Petrol"),
          title: "Fuel",
          occurredOn: date,
          odometer: odo,
          quantity,
          unitPrice: "100",
          fuelType: "Petrol",
          unit: "L",
          full: full ? "on" : "",
          valid: "on",
        }),
      );
      assert.equal(r.ok, true, r.message);
    }
    assert.equal(services.fuelStats(services.ledger({ vehicle: v, group: "fuel" })).kmPerL, 10);
    const reminder = await actions.saveReminder(
      form({
        vehicleId: v,
        categoryId: cat("Engine oil change"),
        title: "Oil service",
        dueDate: "2026-02-01",
        dueOdometer: "1600",
        intervalDays: "90",
        intervalDistance: "5000",
      }),
    );
    assert.equal(reminder.ok, true, reminder.message);
    const reminderId = services.workspace().reminders[0].id;
    const service = await actions.saveExpense(
      form({
        ...expense,
        submissionKey: crypto.randomUUID(),
        categoryId: cat("Engine oil change"),
        title: "Oil service",
        occurredOn: "2026-01-25",
        odometer: "1600",
        amount: "2500",
        reminderId,
      }),
    );
    assert.equal(service.ok, true, service.message);
    assert.equal(services.workspace().reminders.length, 2);
    assert.ok(services.workspace().reminders.find((r) => r.id === reminderId).completedAt);
    assert.equal((await actions.operate("deleteExpense", service.id)).ok, false);
    const attachment = form({
      ...expense,
      submissionKey: crypto.randomUUID(),
      occurredOn: "2026-01-26",
      odometer: "",
      title: "Receipt example",
    });
    attachment.set(
      "attachment",
      new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], "receipt.png", {
        type: "image/png",
      }),
    );
    assert.equal((await actions.saveExpense(attachment)).ok, true);
    const total = services.totals(services.ledger()).total;
    assert.equal(services.ledgerSummary({ vehicle: v }).amount, total);
    assert.equal(services.ledgerSummary({ vehicle: v }).count, 6);
    assert.equal(services.ledger({ q: "%" }).length, 0);
    assert.equal(services.ledger({ q: "Parking" }).length, 1);
    assert.equal(
      services.ledger({ vehicle: v }, { page: 0, size: 2, sort: "amount", direction: "asc" })
        .length,
      2,
    );
    const bytes = await backup.createBackup();
    const inspection = backup.inspectBackup(bytes);
    assert.equal(inspection.attachments, 1);
    assert.equal(inspection.expenses, 6);
    await backup.clearData();
    assert.equal(services.ledger().length, 0);
    assert.equal(services.workspace().vehicles.length, 0);
    await backup.restoreBackup(bytes, inspection.checksum);
    assert.equal(services.totals(services.ledger()).total, total);
    assert.equal(services.workspace().vehicles.length, 1);
    assert.equal(backup.inspectBackup(await backup.createBackup()).attachments, 1);
    assert.equal((await actions.operate("archive", v)).ok, true);
    assert.equal(services.totals(services.ledger()).total, total);
    assert.equal((await actions.operate("deleteVehicle", v)).ok, false);
    assert.equal((await actions.operate("restore", v)).ok, true);
    assert.equal((await actions.operate("archiveCategory", cat("Parking"))).ok, true);
    assert.equal(services.totals(services.ledger()).total, total);
    assert.equal((await actions.operate("restoreCategory", cat("Parking"))).ok, true);
    assert.throws(() => backup.inspectBackup(Buffer.from("invalid")));
    const { gzipSync, gunzipSync } = require("node:zlib");
    const broken = JSON.parse(gunzipSync(bytes).toString());
    broken.attachments[0].checksum = "invalid";
    assert.throws(() => backup.inspectBackup(gzipSync(Buffer.from(JSON.stringify(broken)))));
    await assert.rejects(() => backup.restoreBackup(bytes, "wrong-checksum"));
    assert.equal(services.totals(services.ledger()).total, total);
    for (const mutate of [
      b=>{b.schema=99;},
      b=>{b.attachments=[];},
      b=>{b.attachments[0].key="../outside";},
    ]) {
      const invalid=JSON.parse(gunzipSync(bytes).toString());mutate(invalid);
      assert.throws(()=>backup.inspectBackup(gzipSync(Buffer.from(JSON.stringify(invalid)))));
    }
    // Simulate a process interruption after the old dataset was moved aside.
    storage.closeDb();
    fs.renameSync(storage.activeRoot(),path.join(directory,"rollback"));
    fs.mkdirSync(storage.activeRoot());
    fs.writeFileSync(path.join(storage.activeRoot(),"incomplete.txt"),"incomplete candidate");
    fs.writeFileSync(path.join(directory,"restore-journal.json"),"{}");
    assert.equal(services.totals(services.ledger()).total,total);
    assert.equal(services.workspace().vehicles.length,1);
    assert.equal(fs.existsSync(path.join(directory,"restore-journal.json")),false);
    assert.equal(backup.inspectBackup(await backup.createBackup()).attachments,1);
    await require("./check-productivity.cjs")({actions,services,storage,backup,form,directory});
    console.log(
      "PASS: actual Drizzle/better-sqlite3 vehicle, expense/edit/replay, fuel, recurring service, attachment, backup, clear, restore and archive workflows.",
    );
  } finally {
    storage.closeDb();
    fs.rmSync(directory, { recursive: true, force: true });
  }
}
require("@/lib/storage-context").usingWorkspace(directory,main).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
