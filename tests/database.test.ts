import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const migration = readFileSync(
  new URL("../drizzle/migrations/0000_initial.sql", import.meta.url),
  "utf8",
);
test("10,000-entry ledger reconciles and indexed history pagination stays bounded",(t)=>{
  const db=fixture();
  try{
    db.exec("BEGIN");
    for(let i=0;i<10000;i++)expense(db,`bulk-${i}`);
    db.exec("COMMIT");
    const start=performance.now();
    const rows=db.prepare("SELECT id FROM expenses WHERE vehicle_id=? AND occurred_on BETWEEN ? AND ? ORDER BY occurred_on,id LIMIT 25").all("v1","2026-01-01","2026-12-31");
    const elapsed=performance.now()-start;
    assert.equal(rows.length,25);
    assert.equal(db.prepare("SELECT sum(amount_minor) AS total FROM expenses").get()?.total,1000000);
    const plan=db.prepare("EXPLAIN QUERY PLAN SELECT id FROM expenses WHERE vehicle_id=? AND occurred_on BETWEEN ? AND ? ORDER BY occurred_on,id LIMIT 25").all("v1","2026-01-01","2026-12-31");
    assert.ok(plan.some(row=>String(row.detail).includes("expense_vehicle_date")));
    t.diagnostic(`Indexed 25-row history read over 10,000 records: ${elapsed.toFixed(2)} ms (Node ${process.version}, ${process.platform}).`);
  }finally{db.close();}
});
function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;");
  db.exec(migration);
  db.exec(
    "INSERT INTO app_settings VALUES(1,'Vehicle Expense Manager','BDT',2,'dd MMM yyyy','km','L','system','Cash',30,500000,1,1);",
  );
  for (const group of ["other", "fuel", "maintenance"])
    db.prepare(
      'INSERT INTO expense_categories(id,name,name_key,"group",created_at,updated_at) VALUES(?,?,?,?,1,1)',
    ).run(group, group, group, group);
  vehicle(db, "v1");
  return db;
}
function vehicle(db: DatabaseSync, id: string) {
  db.prepare(
    "INSERT INTO vehicles(id,name,type,fuel_type,baseline_odometer_m,baseline_date,current_odometer_m,current_odometer_date,created_at,updated_at) VALUES(?,'Test vehicle','Car','Petrol',1000000,'2026-01-01',1000000,'2026-01-01',1,1)",
  ).run(id);
}
function expense(
  db: DatabaseSync,
  id = "e1",
  kind = "general",
  amount = 100,
  currency = "BDT",
  vehicle = "v1",
) {
  db.prepare(
    "INSERT INTO expenses(id,vehicle_id,category_id,kind,title,amount_minor,currency,occurred_on,payment_method,submission_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,1,1)",
  ).run(
    id,
    vehicle,
    kind === "general" ? "other" : kind,
    kind,
    "Test expense",
    amount,
    currency,
    "2026-01-01",
    "Cash",
    id,
  );
}
test("migration enables a normalized empty ledger with no fake entries", () => {
  const db = fixture();
  try {
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM expenses").get()?.n, 0);
    assert.equal(db.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
  } finally {
    db.close();
  }
});
test("foreign keys, positive integer amounts and locked currency protect ledger", () => {
  const db = fixture();
  try {
    assert.throws(() => expense(db, "missing", "general", 100, "BDT", "missing"));
    assert.throws(() => expense(db, "zero", "general", 0));
    assert.throws(() => expense(db, "fraction", "general", 1.5));
    assert.throws(() => expense(db, "currency", "general", 100, "USD"));
    expense(db);
    assert.throws(() => db.exec("UPDATE app_settings SET currency='USD'"));
    assert.throws(() => db.exec("DELETE FROM vehicles WHERE id='v1'"));
    assert.throws(() => expense(db));
  } finally {
    db.close();
  }
});
test("archiving preserves all financial records and restore retains links", () => {
  const db = fixture();
  try {
    expense(db);
    db.exec("UPDATE vehicles SET archived_at=10 WHERE id='v1'");
    assert.equal(db.prepare("SELECT sum(amount_minor) AS n FROM expenses").get()?.n, 100);
    db.exec("UPDATE vehicles SET archived_at=NULL WHERE id='v1'");
    assert.equal(db.prepare("SELECT vehicle_id FROM expenses").get()?.vehicle_id, "v1");
  } finally {
    db.close();
  }
});
test("fuel and service extensions cannot attach to the wrong expense kind", () => {
  const db = fixture();
  try {
    expense(db);
    assert.throws(() =>
      db.exec("INSERT INTO fuel_logs VALUES('e1','Petrol',1000,'L',1000000,NULL,1,1,NULL)"),
    );
    assert.throws(() => db.exec("INSERT INTO maintenance_records(expense_id) VALUES('e1')"));
    expense(db, "f1", "fuel");
    db.exec("INSERT INTO fuel_logs VALUES('f1','Petrol',1000,'L',1000000,NULL,1,1,NULL)");
    assert.equal(db.prepare("SELECT sum(amount_minor) AS n FROM expenses").get()?.n, 200);
    assert.throws(() => db.exec("UPDATE fuel_logs SET unit='kWh'"));
    db.exec("DELETE FROM expenses WHERE id='f1'");
    assert.equal(db.prepare("SELECT count(*) AS n FROM fuel_logs").get()?.n, 0);
  } finally {
    db.close();
  }
});
test("specialized workflow rollback leaves no half-created financial record", () => {
  const db = fixture();
  try {
    db.exec("BEGIN");
    expense(db, "fuel", "fuel");
    assert.throws(() =>
      db.exec("INSERT INTO fuel_logs VALUES('fuel','Petrol',0,'L',1000000,NULL,1,1,NULL)"),
    );
    db.exec("ROLLBACK");
    assert.equal(db.prepare("SELECT count(*) AS n FROM expenses").get()?.n, 0);
  } finally {
    db.close();
  }
});
test("reminder completion enforces matching vehicle and service category", () => {
  const db = fixture();
  try {
    vehicle(db, "v2");
    expense(db, "s1", "maintenance");
    db.exec("INSERT INTO maintenance_records(expense_id) VALUES('s1')");
    assert.throws(() =>
      db.exec(
        "INSERT INTO maintenance_reminders(id,vehicle_id,category_id,title,due_date,completed_service_id,completed_at,created_at,updated_at) VALUES('r1','v2','maintenance','Oil','2026-02-01','s1',1,1,1)",
      ),
    );
    db.exec(
      "INSERT INTO maintenance_reminders(id,vehicle_id,category_id,title,due_date,completed_service_id,completed_at,created_at,updated_at) VALUES('r1','v1','maintenance','Oil','2026-02-01','s1',1,1,1)",
    );
    assert.throws(() => db.exec("DELETE FROM expenses WHERE id='s1'"));
    assert.throws(() =>
      db.exec("UPDATE expense_categories SET \"group\"='other' WHERE id='maintenance'"),
    );
  } finally {
    db.close();
  }
});
test("registration uniqueness and attachment ownership protect historical links", () => {
  const db = fixture();
  try {
    vehicle(db, "v2");
    db.exec("UPDATE vehicles SET registration_key='DHA1234' WHERE id='v1'");
    assert.throws(() => db.exec("UPDATE vehicles SET registration_key='DHA1234' WHERE id='v2'"));
    expense(db);
    assert.throws(() =>
      db.exec(
        "INSERT INTO attachments VALUES('a','e1','v1','receipt','key','file','image/png',1,'hash',1)",
      ),
    );
    db.exec(
      "INSERT INTO attachments VALUES('a','e1',NULL,'receipt','key','file','image/png',1,'hash',1)",
    );
    assert.throws(() => db.exec("DELETE FROM expenses WHERE id='e1'"));
    assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally {
    db.close();
  }
});
test("on-disk SQLite survives restart", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "vehicle-expense-test-"));
  const file = path.join(dir, "test.sqlite");
  try {
    const db = new DatabaseSync(file);
    db.exec(migration);
    db.close();
    const reopened = new DatabaseSync(file);
    assert.equal(reopened.prepare("PRAGMA user_version").get()?.user_version, 1);
    assert.equal(reopened.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
