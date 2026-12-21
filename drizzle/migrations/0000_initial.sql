CREATE TABLE vehicles (id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL CHECK(length(trim(name))>0),type TEXT NOT NULL CHECK(type IN ('Car','Sedan','SUV','Motorcycle','Scooter','Other')),manufacturer TEXT,model TEXT,year INTEGER CHECK(year BETWEEN 1886 AND 2200),registration TEXT,registration_key TEXT UNIQUE,registration_date TEXT,purchase_date TEXT,purchase_price_minor INTEGER CHECK(purchase_price_minor>=0 AND purchase_price_minor<=9007199254740991),fuel_type TEXT NOT NULL,engine_cc INTEGER CHECK(engine_cc>0),baseline_odometer_m INTEGER NOT NULL CHECK(baseline_odometer_m>=0),baseline_date TEXT NOT NULL,current_odometer_m INTEGER NOT NULL CHECK(current_odometer_m>=baseline_odometer_m),current_odometer_date TEXT NOT NULL,notes TEXT,archived_at INTEGER,revision INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE expense_categories (id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,name_key TEXT NOT NULL,"group" TEXT NOT NULL CHECK("group" IN ('fuel','maintenance','other')),system_key TEXT UNIQUE,archived_at INTEGER,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE UNIQUE INDEX category_name ON expense_categories("group",name_key);
CREATE TABLE app_settings (id INTEGER PRIMARY KEY CHECK(id=1),application_name TEXT NOT NULL,currency TEXT NOT NULL,exponent INTEGER NOT NULL CHECK(exponent BETWEEN 0 AND 3),date_format TEXT NOT NULL,distance_unit TEXT NOT NULL CHECK(distance_unit IN ('km','mi')),volume_unit TEXT NOT NULL CHECK(volume_unit IN ('L','us_gal','imp_gal')),theme TEXT NOT NULL CHECK(theme IN ('light','dark','system')),payment_method TEXT NOT NULL,due_soon_days INTEGER NOT NULL CHECK(due_soon_days>=0),due_soon_distance_m INTEGER NOT NULL CHECK(due_soon_distance_m>=0),created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE expenses (id TEXT PRIMARY KEY NOT NULL,vehicle_id TEXT NOT NULL REFERENCES vehicles(id),category_id TEXT NOT NULL REFERENCES expense_categories(id),kind TEXT NOT NULL CHECK(kind IN ('general','fuel','maintenance')),title TEXT NOT NULL CHECK(length(trim(title))>0),amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor>0 AND amount_minor<=9007199254740991),currency TEXT NOT NULL,occurred_on TEXT NOT NULL,odometer_m INTEGER CHECK(odometer_m>=0),payment_method TEXT NOT NULL,description TEXT,submission_key TEXT NOT NULL UNIQUE,revision INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE INDEX expense_vehicle_date ON expenses(vehicle_id,occurred_on,id);
CREATE INDEX expense_date ON expenses(occurred_on,id);
CREATE INDEX expense_category_date ON expenses(category_id,occurred_on);
CREATE INDEX expense_amount ON expenses(amount_minor,id);
CREATE TABLE fuel_logs (expense_id TEXT PRIMARY KEY NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,fuel_type TEXT NOT NULL,quantity_milli INTEGER NOT NULL CHECK(quantity_milli>0),unit TEXT NOT NULL CHECK(unit IN ('L','kWh','kg','m3')),unit_price_micro INTEGER NOT NULL CHECK(unit_price_micro>0),station TEXT,full INTEGER NOT NULL CHECK(full IN (0,1)),valid INTEGER NOT NULL CHECK(valid IN (0,1)),notes TEXT,CHECK((fuel_type='Electricity' AND unit='kWh' AND full=0) OR (fuel_type='CNG' AND unit IN ('kg','m3')) OR (fuel_type IN ('Petrol','Diesel','Octane','LPG') AND unit='L') OR fuel_type='Other'));
CREATE TABLE maintenance_records (expense_id TEXT PRIMARY KEY NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,workshop TEXT,parts TEXT,notes TEXT);
CREATE TABLE maintenance_reminders (id TEXT PRIMARY KEY NOT NULL,vehicle_id TEXT NOT NULL REFERENCES vehicles(id),category_id TEXT NOT NULL REFERENCES expense_categories(id),title TEXT NOT NULL,due_date TEXT,due_odometer_m INTEGER CHECK(due_odometer_m>=0),interval_days INTEGER CHECK(interval_days>0),interval_distance_m INTEGER CHECK(interval_distance_m>0),source_service_id TEXT REFERENCES maintenance_records(expense_id),completed_service_id TEXT REFERENCES maintenance_records(expense_id),completed_at INTEGER,notes TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,CHECK(due_date IS NOT NULL OR due_odometer_m IS NOT NULL),CHECK((completed_at IS NULL)=(completed_service_id IS NULL)));
CREATE INDEX reminder_vehicle ON maintenance_reminders(vehicle_id,completed_at);
CREATE INDEX reminder_due ON maintenance_reminders(due_date) WHERE completed_at IS NULL;
CREATE INDEX reminder_source ON maintenance_reminders(source_service_id);
CREATE INDEX reminder_completed ON maintenance_reminders(completed_service_id);
CREATE TABLE attachments (id TEXT PRIMARY KEY NOT NULL,expense_id TEXT REFERENCES expenses(id),vehicle_id TEXT REFERENCES vehicles(id),role TEXT NOT NULL,storage_key TEXT NOT NULL UNIQUE,original_name TEXT NOT NULL,mime TEXT NOT NULL,byte_size INTEGER NOT NULL CHECK(byte_size>0),checksum TEXT NOT NULL,created_at INTEGER NOT NULL,CHECK((expense_id IS NOT NULL AND vehicle_id IS NULL AND role='receipt') OR (vehicle_id IS NOT NULL AND expense_id IS NULL AND role='vehicle_image')));
CREATE INDEX attachment_expense ON attachments(expense_id);
CREATE UNIQUE INDEX vehicle_image ON attachments(vehicle_id) WHERE vehicle_id IS NOT NULL;
CREATE TRIGGER expense_insert_guard BEFORE INSERT ON expenses BEGIN
 SELECT CASE WHEN NEW.currency!=(SELECT currency FROM app_settings WHERE id=1) THEN RAISE(ABORT,'Currency mismatch') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"=CASE NEW.kind WHEN 'general' THEN 'other' ELSE NEW.kind END) THEN RAISE(ABORT,'Category group mismatch') END;
END;
CREATE TRIGGER expense_update_guard BEFORE UPDATE ON expenses BEGIN
 SELECT CASE WHEN NEW.currency!=(SELECT currency FROM app_settings WHERE id=1) THEN RAISE(ABORT,'Currency mismatch') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"=CASE NEW.kind WHEN 'general' THEN 'other' ELSE NEW.kind END) THEN RAISE(ABORT,'Category group mismatch') END;
END;
CREATE TRIGGER category_group_guard BEFORE UPDATE OF "group" ON expense_categories WHEN EXISTS(SELECT 1 FROM expenses WHERE category_id=OLD.id) BEGIN SELECT RAISE(ABORT,'Used categories cannot change group'); END;
CREATE TRIGGER currency_guard BEFORE UPDATE OF currency,exponent ON app_settings WHEN (NEW.currency!=OLD.currency OR NEW.exponent!=OLD.exponent) AND (EXISTS(SELECT 1 FROM expenses) OR EXISTS(SELECT 1 FROM vehicles WHERE purchase_price_minor IS NOT NULL)) BEGIN SELECT RAISE(ABORT,'Currency is locked while monetary records exist'); END;
CREATE TRIGGER fuel_kind_guard BEFORE INSERT ON fuel_logs WHEN NOT EXISTS(SELECT 1 FROM expenses WHERE id=NEW.expense_id AND kind='fuel') BEGIN SELECT RAISE(ABORT,'Fuel expense required'); END;
CREATE TRIGGER service_kind_guard BEFORE INSERT ON maintenance_records WHEN NOT EXISTS(SELECT 1 FROM expenses WHERE id=NEW.expense_id AND kind='maintenance') BEGIN SELECT RAISE(ABORT,'Maintenance expense required'); END;
CREATE TRIGGER reminder_insert_guard BEFORE INSERT ON maintenance_reminders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"='maintenance') THEN RAISE(ABORT,'Maintenance category required') END;
 SELECT CASE WHEN NEW.completed_service_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM expenses WHERE id=NEW.completed_service_id AND vehicle_id=NEW.vehicle_id AND kind='maintenance') THEN RAISE(ABORT,'Service vehicle mismatch') END;
 SELECT CASE WHEN NEW.source_service_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM expenses WHERE id=NEW.source_service_id AND vehicle_id=NEW.vehicle_id AND kind='maintenance') THEN RAISE(ABORT,'Service vehicle mismatch') END;
END;
CREATE TRIGGER reminder_update_guard BEFORE UPDATE ON maintenance_reminders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM expense_categories WHERE id=NEW.category_id AND "group"='maintenance') THEN RAISE(ABORT,'Maintenance category required') END;
 SELECT CASE WHEN NEW.completed_service_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM expenses WHERE id=NEW.completed_service_id AND vehicle_id=NEW.vehicle_id AND kind='maintenance') THEN RAISE(ABORT,'Service vehicle mismatch') END;
END;
PRAGMA user_version=1;
