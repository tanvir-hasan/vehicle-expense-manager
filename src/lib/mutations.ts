import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, assertWritable } from "@/lib/db";
import * as t from "@/lib/db/schema";
import { vehicleInput, expenseInput } from "@/lib/validation";
import { decimal, fuelAmount, today, validDate, addDays } from "@/lib/calculations";
import { localRequest } from "@/lib/security";
import { prepareAttachment, removeStored } from "@/lib/attachments";
import { nextOccurrence } from "./recurrence";
export type ActionResult = {
  ok: boolean;
  message: string;
  id?: string;
  errors?: Record<string, string[]>;
};
const refresh = () => revalidatePath("/", "layout");
const fail = (e: unknown): ActionResult => ({
  ok: false,
  message:
    e instanceof Error
      ? e.message.includes("UNIQUE")
        ? "A record with these details already exists."
        : e.message.includes("FOREIGN KEY")
          ? "This record is linked to history. Remove the links first, or archive it."
          : e.message
      : "The operation failed. Please try again.",
});
const string = (f: FormData, k: string) => String(f.get(k) ?? "");
const nullable = (s: string) => s.trim() || null;
function meters(value: string, unit: string) {
  const result = Math.round(decimal(value, 3) * (unit === "mi" ? 1.609344 : 1));
  if (!Number.isSafeInteger(result)) throw new Error("Distance is outside the supported range.");
  return result;
}
function requirePositive(n: number) {
  if (n <= 0) throw new Error("Amount and quantity must be greater than zero.");
  return n;
}
function checkOdometer(vehicle: t.Vehicle, date: string, reading: number | null, id?: string) {
  if (reading === null) return;
  if (date < vehicle.baselineDate || reading < vehicle.baselineOdometerM)
    throw new Error("Reading is before the tracking baseline. Correct the vehicle baseline first.");
  if (date < vehicle.currentOdometerDate && reading > vehicle.currentOdometerM)
    throw new Error(
      "Reading exceeds the vehicle's later current odometer. Correct that reading first.",
    );
  if (date >= vehicle.currentOdometerDate && reading < vehicle.currentOdometerM)
    throw new Error("Reading is below the vehicle's current odometer.");
  const history = getDb()
    .select()
    .from(t.expenses)
    .where(eq(t.expenses.vehicleId, vehicle.id))
    .all()
    .filter((e) => e.id !== id && e.odometerM !== null);
  if (
    history.some(
      (e) =>
        (e.occurredOn < date && e.odometerM! > reading) ||
        (e.occurredOn > date && e.odometerM! < reading),
    )
  )
    throw new Error("This odometer conflicts with another dated reading.");
}
export async function saveVehicle(form: FormData): Promise<ActionResult> {
  let upload: Awaited<ReturnType<typeof prepareAttachment>> = null;
  try {
    await localRequest(true);
    const raw = Object.fromEntries(form);
    const parsed = vehicleInput.safeParse(raw);
    if (!parsed.success)
      return {
        ok: false,
        message: "Please correct the vehicle details.",
        errors: parsed.error.flatten().fieldErrors,
      };
    const v = parsed.data;
    const db = getDb();
    const s = db.select().from(t.settings).get()!;
    const old = v.id
      ? db.select().from(t.vehicles).where(eq(t.vehicles.id, v.id)).get()
      : undefined;
    if (v.id && !old) throw new Error("Vehicle not found.");
    if (old && old.revision !== v.revision)
      throw new Error("Vehicle changed in another tab. Refresh before saving.");
    const current = meters(v.odometer, s.distanceUnit);
    const baseline = old ? old.baselineOdometerM : current;
    if (current < baseline)
      throw new Error("Current odometer cannot precede the tracking baseline.");
    const year = v.year ? Number(v.year) : null;
    if (year && (year < 1886 || year > new Date().getFullYear() + 1))
      throw new Error("Manufacturing year is outside the supported range.");
    if (v.currentOdometerDate > today() || v.baselineDate > v.currentOdometerDate)
      throw new Error("Check the odometer observation dates.");
    if (old) {
      const history = db.select().from(t.expenses).where(eq(t.expenses.vehicleId, old.id)).all();
      if (
        history.some(
          (e) =>
            e.odometerM !== null && e.odometerM > current && e.occurredOn <= v.currentOdometerDate,
        )
      )
        throw new Error("Current reading conflicts with recorded expense readings.");
    }
    upload = await prepareAttachment(form.get("attachment") as File | null, true);
    assertWritable();
    const id = old?.id ?? randomUUID();
    const now = Date.now();
    const values = {
      name: v.name,
      type: v.type,
      manufacturer: nullable(v.manufacturer),
      model: nullable(v.model),
      year,
      registration: nullable(v.registration),
      registrationKey: nullable(v.registration.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "")),
      registrationDate: nullable(v.registrationDate),
      purchaseDate: nullable(v.purchaseDate),
      purchasePriceMinor: v.purchasePrice ? decimal(v.purchasePrice, s.exponent) : null,
      fuelType: v.fuelType,
      engineCc: v.engineCc ? requirePositive(decimal(v.engineCc, 0)) : null,
      baselineOdometerM: baseline,
      baselineDate: old?.baselineDate ?? v.baselineDate,
      currentOdometerM: current,
      currentOdometerDate: v.currentOdometerDate,
      notes: nullable(v.notes),
      updatedAt: now,
    };
    const removed: string[] = [];
    db.transaction((tx) => {
      if (old) {
        const result = tx
          .update(t.vehicles)
          .set({ ...values, revision: old.revision + 1 })
          .where(and(eq(t.vehicles.id, id), eq(t.vehicles.revision, v.revision)))
          .run();
        if (!result.changes) throw new Error("Vehicle changed. Refresh before saving.");
      } else
        tx.insert(t.vehicles)
          .values({ ...values, id, createdAt: now })
          .run();
      if (upload) {
        for (const a of tx
          .select()
          .from(t.attachments)
          .where(eq(t.attachments.vehicleId, id))
          .all())
          removed.push(a.storageKey);
        tx.delete(t.attachments).where(eq(t.attachments.vehicleId, id)).run();
        tx.insert(t.attachments)
          .values({ ...upload, vehicleId: id, expenseId: null, role: "vehicle_image" })
          .run();
      }
    });
    removed.forEach(removeStored);
    refresh();
    return { ok: true, message: "Vehicle saved.", id };
  } catch (e) {
    if (upload) removeStored(upload.storageKey);
    return fail(e);
  }
}
export async function saveExpense(form: FormData): Promise<ActionResult> {
  let upload: Awaited<ReturnType<typeof prepareAttachment>> = null;
  try {
    await localRequest(true);
    const raw = {
      amount: "",
      odometer: "",
      quantity: "",
      unitPrice: "",
      fuelType: "Petrol",
      unit: "L",
      station: "",
      workshop: "",
      parts: "",
      dueDate: "",
      dueOdometer: "",
      description: "",
      ...Object.fromEntries(form),
      full: form.get("full") === "on",
      valid: form.get("valid") === "on",
    };
    const parsed = expenseInput.safeParse(raw);
    if (!parsed.success)
      return {
        ok: false,
        message: "Please correct the expense details.",
        errors: parsed.error.flatten().fieldErrors,
      };
    const e = parsed.data;
    const db = getDb();
    const s = db.select().from(t.settings).get()!;
    if (!e.id) {
      const duplicate = db
        .select()
        .from(t.expenses)
        .where(eq(t.expenses.submissionKey, e.submissionKey))
        .get();
      if (duplicate) return { ok: true, message: "Expense already saved.", id: duplicate.id };
    }
    const old = e.id
      ? db.select().from(t.expenses).where(eq(t.expenses.id, e.id)).get()
      : undefined;
    if (e.id && !old) throw new Error("Expense not found.");
    if (old && old.revision !== e.revision)
      throw new Error("Expense changed in another tab. Refresh before saving.");
    const v = db.select().from(t.vehicles).where(eq(t.vehicles.id, e.vehicleId)).get();
    if (!v || v.archivedAt)
      throw new Error(
        "Choose an active vehicle. Restore archived vehicles before editing expenses.",
      );
    const cat = db.select().from(t.categories).where(eq(t.categories.id, e.categoryId)).get();
    if (!cat || cat.archivedAt) throw new Error("Choose an active category.");
    if (e.occurredOn > today())
      throw new Error("Expenses cannot be dated in the future. Schedule a reminder instead.");
    const kind = cat.group === "other" ? "general" : cat.group;
    if (kind === "fuel" && cat.systemKey && cat.name !== e.fuelType)
      throw new Error("Choose the category matching the purchased fuel type.");
    const odo = e.odometer ? meters(e.odometer, s.distanceUnit) : null;
    checkOdometer(v, e.occurredOn, odo, e.id);
    const quantity = kind === "fuel" ? requirePositive(decimal(e.quantity, 3)) : 0;
    const price = kind === "fuel" ? requirePositive(decimal(e.unitPrice, 6)) : 0;
    const amount =
      kind === "fuel"
        ? requirePositive(fuelAmount(quantity, price, s.exponent))
        : requirePositive(decimal(e.amount, s.exponent));
    if (
      kind === "fuel" &&
      ((e.fuelType === "Electricity" && e.unit !== "kWh") ||
        (e.fuelType === "CNG" && !["kg", "m3"].includes(e.unit)) ||
        (["Petrol", "Diesel", "Octane", "LPG"].includes(e.fuelType) && e.unit !== "L"))
    )
      throw new Error("Fuel type and quantity unit are incompatible.");
    if (e.dueDate && e.dueDate < e.occurredOn)
      throw new Error("Next service date must follow the service date.");
    const dueOdo = e.dueOdometer ? meters(e.dueOdometer, s.distanceUnit) : null;
    if (dueOdo !== null && odo !== null && dueOdo <= odo)
      throw new Error("Next service mileage must exceed the service reading.");
    upload = await prepareAttachment(form.get("attachment") as File | null);
    assertWritable();
    const id = old?.id ?? randomUUID();
    const now = Date.now();
    db.transaction((tx) => {
      const values = {
        vehicleId: e.vehicleId,
        categoryId: e.categoryId,
        kind: kind as t.Expense["kind"],
        title: e.title,
        amountMinor: amount,
        currency: s.currency,
        occurredOn: e.occurredOn,
        odometerM: odo,
        paymentMethod: e.paymentMethod,
        description: nullable(e.description),
        updatedAt: now,
      };
      if (old) {
        if (old.kind !== kind || old.vehicleId !== e.vehicleId)
          throw new Error(
            "Keep the existing expense type and vehicle. Create a replacement if needed.",
          );
        const result = tx
          .update(t.expenses)
          .set({ ...values, revision: old.revision + 1 })
          .where(and(eq(t.expenses.id, id), eq(t.expenses.revision, e.revision)))
          .run();
        if (!result.changes) throw new Error("Expense changed. Refresh before saving.");
      } else
        tx.insert(t.expenses)
          .values({ ...values, id, submissionKey: e.submissionKey, createdAt: now })
          .run();
      const templateId=String(form.get("templateId")??"");
      if(templateId){
        if(old||kind!=="general")throw new Error("Recurring payments must be new fixed expenses.");
        const template=tx.select().from(t.recurringTemplates).where(eq(t.recurringTemplates.id,templateId)).get();
        const due=String(form.get("templateDue")??"");
        if(!template||template.paused||template.nextDueDate!==due||template.vehicleId!==v.id||template.categoryId!==cat.id)throw new Error("This occurrence changed or is unavailable. Reopen it from Recurring expenses.");
        tx.insert(t.recurringOccurrences).values({templateId,dueOn:due,expenseId:id,completedAt:now}).run();
        tx.update(t.recurringTemplates).set({nextDueDate:nextOccurrence(due,template.frequency,template.anchorDate),revision:template.revision+1,updatedAt:now}).where(eq(t.recurringTemplates.id,templateId)).run();
      }
      if (kind === "fuel")
        tx.insert(t.fuelLogs)
          .values({
            expenseId: id,
            fuelType: e.fuelType,
            quantityMilli: quantity,
            unit: e.unit,
            unitPriceMicro: price,
            station: nullable(e.station),
            full: e.fuelType !== "Electricity" && e.full,
            valid: e.valid,
            notes: null,
          })
          .onConflictDoUpdate({
            target: t.fuelLogs.expenseId,
            set: {
              fuelType: e.fuelType,
              quantityMilli: quantity,
              unit: e.unit,
              unitPriceMicro: price,
              station: nullable(e.station),
              full: e.fuelType !== "Electricity" && e.full,
              valid: e.valid,
            },
          })
          .run();
      if (kind === "maintenance") {
        tx.insert(t.maintenance)
          .values({
            expenseId: id,
            workshop: nullable(e.workshop),
            parts: nullable(e.parts),
            notes: null,
          })
          .onConflictDoUpdate({
            target: t.maintenance.expenseId,
            set: { workshop: nullable(e.workshop), parts: nullable(e.parts) },
          })
          .run();
        if (!old && (e.dueDate || dueOdo !== null))
          tx.insert(t.reminders)
            .values({
              id: randomUUID(),
              vehicleId: v.id,
              categoryId: cat.id,
              title: e.title,
              dueDate: nullable(e.dueDate),
              dueOdometerM: dueOdo,
              sourceServiceId: id,
              createdAt: now,
              updatedAt: now,
            })
            .run();
        if (e.reminderId && !old) {
          const reminder = tx
            .select()
            .from(t.reminders)
            .where(eq(t.reminders.id, e.reminderId))
            .get();
          if (!reminder || reminder.vehicleId !== v.id || reminder.completedAt)
            throw new Error("Reminder is no longer available for completion.");
          tx.update(t.reminders)
            .set({ completedAt: now, completedServiceId: id, updatedAt: now })
            .where(and(eq(t.reminders.id, reminder.id), isNull(t.reminders.completedAt)))
            .run();
          if (reminder.intervalDays || reminder.intervalDistanceM) {
            if (reminder.intervalDistanceM && odo === null)
              throw new Error("Odometer is required for recurring mileage maintenance.");
            tx.insert(t.reminders)
              .values({
                id: randomUUID(),
                vehicleId: v.id,
                categoryId: reminder.categoryId,
                title: reminder.title,
                dueDate: reminder.intervalDays
                  ? addDays(e.occurredOn, reminder.intervalDays)
                  : null,
                dueOdometerM: reminder.intervalDistanceM ? odo! + reminder.intervalDistanceM : null,
                intervalDays: reminder.intervalDays,
                intervalDistanceM: reminder.intervalDistanceM,
                sourceServiceId: id,
                createdAt: now,
                updatedAt: now,
              })
              .run();
          }
        }
      }
      if (upload)
        tx.insert(t.attachments)
          .values({ ...upload, expenseId: id, vehicleId: null, role: "receipt" })
          .run();
      if (odo !== null && e.occurredOn >= v.currentOdometerDate && odo >= v.currentOdometerM)
        tx.update(t.vehicles)
          .set({
            currentOdometerM: odo,
            currentOdometerDate: e.occurredOn,
            revision: sql`${t.vehicles.revision}+1`,
            updatedAt: now,
          })
          .where(eq(t.vehicles.id, v.id))
          .run();
    });
    refresh();
    return { ok: true, message: "Expense saved.", id };
  } catch (e) {
    if (upload) removeStored(upload.storageKey);
    return fail(e);
  }
}
export async function operate(action: string, id: string): Promise<ActionResult> {
  try {
    await localRequest(true);
    const db = getDb();
    const now = Date.now();
    const garbage: string[] = [];
    db.transaction((tx) => {
      const target = ["archive", "restore", "deleteVehicle"].includes(action)
        ? tx.select({id:t.vehicles.id}).from(t.vehicles).where(eq(t.vehicles.id,id)).get()
        : action === "deleteExpense"
          ? tx.select({id:t.expenses.id}).from(t.expenses).where(eq(t.expenses.id,id)).get()
          : action === "deleteReminder"
            ? tx.select({id:t.reminders.id}).from(t.reminders).where(eq(t.reminders.id,id)).get()
            : action === "deleteAttachment"
              ? tx.select({id:t.attachments.id}).from(t.attachments).where(eq(t.attachments.id,id)).get()
              : ["archiveCategory", "restoreCategory"].includes(action)
                ? tx.select({id:t.categories.id}).from(t.categories).where(eq(t.categories.id,id)).get()
                : undefined;
      if (!target) throw new Error("Record not found in this workspace.");
      if (action === "archive" || action === "restore")
        tx.update(t.vehicles)
          .set({
            archivedAt: action === "archive" ? now : null,
            revision: sql`${t.vehicles.revision}+1`,
            updatedAt: now,
          })
          .where(eq(t.vehicles.id, id))
          .run();
      else if (action === "deleteVehicle") {
        if(tx.select().from(t.recurringTemplates).where(eq(t.recurringTemplates.vehicleId,id)).get())throw new Error("This vehicle has recurring templates. Archive the vehicle to preserve them.");
        const linked = tx.select().from(t.expenses).where(eq(t.expenses.vehicleId, id)).get();
        const reminder = tx.select().from(t.reminders).where(eq(t.reminders.vehicleId, id)).get();
        if (linked || reminder)
          throw new Error("This vehicle has history. Archive it to preserve your records.");
        for (const a of tx
          .select()
          .from(t.attachments)
          .where(eq(t.attachments.vehicleId, id))
          .all())
          garbage.push(a.storageKey);
        tx.delete(t.attachments).where(eq(t.attachments.vehicleId, id)).run();
        tx.delete(t.vehicles).where(eq(t.vehicles.id, id)).run();
      } else if (action === "deleteExpense") {
        if(tx.select().from(t.recurringOccurrences).where(eq(t.recurringOccurrences.expenseId,id)).get())throw new Error("This payment is linked to a recurring occurrence and cannot be deleted. Edit it to correct its details.");
        if (
          tx
            .select()
            .from(t.reminders)
            .where(
              sql`${t.reminders.sourceServiceId}=${id} OR ${t.reminders.completedServiceId}=${id}`,
            )
            .get()
        )
          throw new Error("Remove linked maintenance reminders before deleting this service.");
        for (const a of tx
          .select()
          .from(t.attachments)
          .where(eq(t.attachments.expenseId, id))
          .all())
          garbage.push(a.storageKey);
        tx.delete(t.attachments).where(eq(t.attachments.expenseId, id)).run();
        tx.delete(t.expenses).where(eq(t.expenses.id, id)).run();
      } else if (action === "deleteReminder")
        tx.delete(t.reminders).where(eq(t.reminders.id, id)).run();
      else if (action === "deleteAttachment") {
        const a = tx.select().from(t.attachments).where(eq(t.attachments.id, id)).get();
        if (a) {
          garbage.push(a.storageKey);
          tx.delete(t.attachments).where(eq(t.attachments.id, id)).run();
        }
      } else if (action === "archiveCategory" || action === "restoreCategory")
        tx.update(t.categories)
          .set({ archivedAt: action === "archiveCategory" ? now : null, updatedAt: now })
          .where(eq(t.categories.id, id))
          .run();
      else throw new Error("Unknown operation.");
    });
    garbage.forEach(removeStored);
    refresh();
    return { ok: true, message: "Changes saved." };
  } catch (e) {
    return fail(e);
  }
}
export async function saveReminder(form: FormData): Promise<ActionResult> {
  try {
    await localRequest(true);
    const db = getDb();
    const s = db.select().from(t.settings).get()!;
    const vehicleId = string(form, "vehicleId");
    const v = db.select().from(t.vehicles).where(eq(t.vehicles.id, vehicleId)).get();
    if (!v || v.archivedAt) throw new Error("Choose an active vehicle.");
    const title = string(form, "title").trim();
    if (!title || title.length > 200)
      throw new Error("Enter a reminder title (up to 200 characters).");
    const dueDate = nullable(string(form, "dueDate"));
    if (dueDate && !validDate(dueDate)) throw new Error("Enter a valid due date.");
    const dueOdometerM = string(form, "dueOdometer")
      ? meters(string(form, "dueOdometer"), s.distanceUnit)
      : null;
    if (!dueDate && dueOdometerM === null) throw new Error("A date or mileage target is required.");
    const now = Date.now();
    const values = {
      vehicleId,
      categoryId: string(form, "categoryId"),
      title,
      dueDate,
      dueOdometerM,
      intervalDays: string(form, "intervalDays")
        ? requirePositive(decimal(string(form, "intervalDays"), 0))
        : null,
      intervalDistanceM: string(form, "intervalDistance")
        ? requirePositive(meters(string(form, "intervalDistance"), s.distanceUnit))
        : null,
      updatedAt: now,
    };
    const id = string(form, "id");
    if (id) {
      const old = db.select().from(t.reminders).where(eq(t.reminders.id, id)).get();
      if (!old || old.completedAt) throw new Error("Completed reminders cannot be edited.");
      db.update(t.reminders).set(values).where(eq(t.reminders.id, id)).run();
    } else
      db.insert(t.reminders)
        .values({ ...values, id: randomUUID(), createdAt: now })
        .run();
    refresh();
    return { ok: true, message: "Reminder saved." };
  } catch (e) {
    return fail(e);
  }
}
export async function saveCategory(form: FormData): Promise<ActionResult> {
  try {
    await localRequest(true);
    const name = string(form, "name").trim();
    const group = string(form, "group");
    if (!name || name.length > 100 || !["fuel", "maintenance", "other"].includes(group))
      throw new Error("Enter a category name and group.");
    const now = Date.now();
    getDb()
      .insert(t.categories)
      .values({
        id: randomUUID(),
        name,
        nameKey: name.toLowerCase(),
        group: group as "fuel" | "maintenance" | "other",
        createdAt: now,
        updatedAt: now,
      })
      .run();
    refresh();
    return { ok: true, message: "Category added." };
  } catch (e) {
    return fail(e);
  }
}
export async function saveTheme(theme: string): Promise<ActionResult> {
  try {
    await localRequest(true);
    if (!["light", "dark", "system"].includes(theme)) throw new Error("Invalid appearance.");
    getDb()
      .update(t.settings)
      .set({ theme, updatedAt: Date.now() })
      .where(eq(t.settings.id, 1))
      .run();
    return { ok: true, message: "Appearance saved." };
  } catch (e) {
    return fail(e);
  }
}
export async function saveSettings(form: FormData): Promise<ActionResult> {
  try {
    await localRequest(true);
    const currency = string(form, "currency");
    if (!["BDT", "USD", "EUR", "GBP", "INR", "JPY", "KWD"].includes(currency))
      throw new Error("Choose a supported currency.");
    const theme = string(form, "theme"),
      distanceUnit = string(form, "distanceUnit"),
      volumeUnit = string(form, "volumeUnit"),
      dateFormat = string(form, "dateFormat"),
      paymentMethod = string(form, "paymentMethod");
    if (
      !["light", "dark", "system"].includes(theme) ||
      !["km", "mi"].includes(distanceUnit) ||
      !["L", "us_gal", "imp_gal"].includes(volumeUnit) ||
      !["dd MMM yyyy", "dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd"].includes(dateFormat) ||
      !["Cash", "Card", "Bank transfer", "Mobile payment", "Other"].includes(paymentMethod)
    )
      throw new Error("Invalid preference.");
    const name = string(form, "applicationName").trim();
    if (!name || name.length > 80)
      throw new Error("Enter an application name up to 80 characters.");
    getDb()
      .update(t.settings)
      .set({
        applicationName: name,
        currency,
        exponent: currency === "JPY" ? 0 : currency === "KWD" ? 3 : 2,
        theme,
        distanceUnit,
        volumeUnit,
        dateFormat,
        paymentMethod,
        dueSoonDays: decimal(string(form, "dueSoonDays"), 0),
        dueSoonDistanceM: meters(string(form, "dueSoonDistance"), distanceUnit),
        updatedAt: Date.now(),
      })
      .where(eq(t.settings.id, 1))
      .run();
    refresh();
    return { ok: true, message: "Preferences saved." };
  } catch (e) {
    return fail(e);
  }
}
