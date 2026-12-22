import { integer, text, sqliteTable, index, uniqueIndex, check, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
const timestamps = () => ({
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
export const vehicles = sqliteTable(
  "vehicles",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull(),
    manufacturer: text("manufacturer"),
    model: text("model"),
    year: integer("year"),
    registration: text("registration"),
    registrationKey: text("registration_key").unique(),
    registrationDate: text("registration_date"),
    purchaseDate: text("purchase_date"),
    purchasePriceMinor: integer("purchase_price_minor"),
    fuelType: text("fuel_type").notNull(),
    engineCc: integer("engine_cc"),
    baselineOdometerM: integer("baseline_odometer_m").notNull(),
    baselineDate: text("baseline_date").notNull(),
    currentOdometerM: integer("current_odometer_m").notNull(),
    currentOdometerDate: text("current_odometer_date").notNull(),
    notes: text("notes"),
    archivedAt: integer("archived_at"),
    revision: integer("revision").notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    check(
      "vehicle_odometer",
      sql`${t.currentOdometerM} >= ${t.baselineOdometerM} AND ${t.baselineOdometerM} >= 0`,
    ),
  ],
);
export const categories = sqliteTable(
  "expense_categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    group: text("group", { enum: ["fuel", "maintenance", "other"] }).notNull(),
    systemKey: text("system_key").unique(),
    archivedAt: integer("archived_at"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("category_name").on(t.group, t.nameKey)],
);
export const expenses = sqliteTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    vehicleId: text("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    kind: text("kind", { enum: ["general", "fuel", "maintenance"] }).notNull(),
    title: text("title").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull(),
    occurredOn: text("occurred_on").notNull(),
    odometerM: integer("odometer_m"),
    paymentMethod: text("payment_method").notNull(),
    description: text("description"),
    submissionKey: text("submission_key").notNull().unique(),
    revision: integer("revision").notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    index("expense_vehicle_date").on(t.vehicleId, t.occurredOn, t.id),
    index("expense_date").on(t.occurredOn, t.id),
    index("expense_category_date").on(t.categoryId, t.occurredOn),
    check("positive_expense", sql`${t.amountMinor}>0 AND ${t.amountMinor}<=9007199254740991`),
  ],
);
export const fuelLogs = sqliteTable("fuel_logs", {
  expenseId: text("expense_id")
    .primaryKey()
    .references(() => expenses.id, { onDelete: "cascade" }),
  fuelType: text("fuel_type").notNull(),
  quantityMilli: integer("quantity_milli").notNull(),
  unit: text("unit").notNull(),
  unitPriceMicro: integer("unit_price_micro").notNull(),
  station: text("station"),
  full: integer("full", { mode: "boolean" }).notNull(),
  valid: integer("valid", { mode: "boolean" }).notNull(),
  notes: text("notes"),
});
export const maintenance = sqliteTable("maintenance_records", {
  expenseId: text("expense_id")
    .primaryKey()
    .references(() => expenses.id, { onDelete: "cascade" }),
  workshop: text("workshop"),
  parts: text("parts"),
  notes: text("notes"),
});
export const reminders = sqliteTable("maintenance_reminders", {
  id: text("id").primaryKey(),
  vehicleId: text("vehicle_id")
    .notNull()
    .references(() => vehicles.id),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  title: text("title").notNull(),
  dueDate: text("due_date"),
  dueOdometerM: integer("due_odometer_m"),
  intervalDays: integer("interval_days"),
  intervalDistanceM: integer("interval_distance_m"),
  sourceServiceId: text("source_service_id").references(() => maintenance.expenseId),
  completedServiceId: text("completed_service_id").references(() => maintenance.expenseId),
  completedAt: integer("completed_at"),
  notes: text("notes"),
  ...timestamps(),
});
export const settings = sqliteTable("app_settings", {
  id: integer("id").primaryKey(),
  applicationName: text("application_name").notNull(),
  currency: text("currency").notNull(),
  exponent: integer("exponent").notNull(),
  dateFormat: text("date_format").notNull(),
  distanceUnit: text("distance_unit").notNull(),
  volumeUnit: text("volume_unit").notNull(),
  theme: text("theme").notNull(),
  paymentMethod: text("payment_method").notNull(),
  dueSoonDays: integer("due_soon_days").notNull(),
  dueSoonDistanceM: integer("due_soon_distance_m").notNull(),
  ...timestamps(),
});
export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  expenseId: text("expense_id").references(() => expenses.id),
  vehicleId: text("vehicle_id").references(() => vehicles.id),
  role: text("role").notNull(),
  storageKey: text("storage_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  byteSize: integer("byte_size").notNull(),
  checksum: text("checksum").notNull(),
  createdAt: integer("created_at").notNull(),
});
export type Vehicle = typeof vehicles.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;
export const recurringTemplates = sqliteTable("recurring_templates", {
  id:text("id").primaryKey(), vehicleId:text("vehicle_id").notNull().references(()=>vehicles.id),
  categoryId:text("category_id").notNull().references(()=>categories.id), title:text("title").notNull(),
  amountMinor:integer("amount_minor").notNull(), paymentMethod:text("payment_method").notNull(), description:text("description"),
  frequency:text("frequency",{enum:["weekly","monthly","yearly"]}).notNull(), anchorDate:text("anchor_date").notNull(), nextDueDate:text("next_due_date").notNull(),
  paused:integer("paused",{mode:"boolean"}).notNull().default(false),revision:integer("revision").notNull().default(0),...timestamps(),
});
export const recurringOccurrences = sqliteTable("recurring_occurrences", {
  templateId:text("template_id").notNull().references(()=>recurringTemplates.id),dueOn:text("due_on").notNull(),
  expenseId:text("expense_id").notNull().unique().references(()=>expenses.id), completedAt:integer("completed_at").notNull(),
}, t => [primaryKey({columns:[t.templateId,t.dueOn]})]);
export const importBatches = sqliteTable("import_batches",{fingerprint:text("fingerprint").primaryKey(),mode:text("mode").notNull(),imported:integer("imported").notNull(),skipped:integer("skipped").notNull(),createdAt:integer("created_at").notNull()});
export const backupPolicy = sqliteTable("backup_policy",{id:integer("id").primaryKey(),enabled:integer("enabled",{mode:"boolean"}).notNull(),intervalHours:integer("interval_hours").notNull(),retention:integer("retention").notNull(),lastSuccessAt:integer("last_success_at"),lastError:text("last_error")});
export type RecurringTemplate=typeof recurringTemplates.$inferSelect;
