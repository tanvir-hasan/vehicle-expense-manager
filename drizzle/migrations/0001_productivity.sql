CREATE TABLE recurring_templates (
 id TEXT PRIMARY KEY NOT NULL,
 vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
 category_id TEXT NOT NULL REFERENCES expense_categories(id),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
 amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor>0 AND amount_minor<=9007199254740991),
 payment_method TEXT NOT NULL, description TEXT,
 frequency TEXT NOT NULL CHECK(frequency IN ('weekly','monthly','yearly')),
 anchor_date TEXT NOT NULL, next_due_date TEXT NOT NULL,
 paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX recurring_due ON recurring_templates(paused,next_due_date);
CREATE INDEX recurring_vehicle ON recurring_templates(vehicle_id);
CREATE TABLE recurring_occurrences (
 template_id TEXT NOT NULL REFERENCES recurring_templates(id),
 due_on TEXT NOT NULL, expense_id TEXT NOT NULL UNIQUE REFERENCES expenses(id),
 completed_at INTEGER NOT NULL, PRIMARY KEY(template_id,due_on)
);
CREATE TABLE import_batches (
 fingerprint TEXT PRIMARY KEY NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('vehicles','expenses')),
 imported INTEGER NOT NULL, skipped INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE backup_policy (
 id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 interval_hours INTEGER NOT NULL DEFAULT 24 CHECK(interval_hours IN (24,168)),
 retention INTEGER NOT NULL DEFAULT 7 CHECK(retention BETWEEN 1 AND 90),
 last_success_at INTEGER, last_error TEXT
);
INSERT INTO backup_policy(id) VALUES(1);
CREATE TRIGGER recurring_category_insert BEFORE INSERT ON recurring_templates WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"='other') BEGIN SELECT RAISE(ABORT,'Fixed expenses require an Other category'); END;
CREATE TRIGGER recurring_category_update BEFORE UPDATE ON recurring_templates WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"='other') BEGIN SELECT RAISE(ABORT,'Fixed expenses require an Other category'); END;
DROP TRIGGER currency_guard;
CREATE TRIGGER currency_guard BEFORE UPDATE OF currency,exponent ON app_settings WHEN (NEW.currency!=OLD.currency OR NEW.exponent!=OLD.exponent) AND (EXISTS(SELECT 1 FROM expenses) OR EXISTS(SELECT 1 FROM vehicles WHERE purchase_price_minor IS NOT NULL) OR EXISTS(SELECT 1 FROM recurring_templates)) BEGIN SELECT RAISE(ABORT,'Currency is locked while monetary records exist'); END;
CREATE TRIGGER recurring_category_group_guard BEFORE UPDATE OF "group" ON expense_categories WHEN EXISTS(SELECT 1 FROM recurring_templates WHERE category_id=OLD.id) BEGIN SELECT RAISE(ABORT,'Used categories cannot change group'); END;
PRAGMA user_version=2;
