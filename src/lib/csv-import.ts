import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, assertWritable } from "./db";
import * as t from "./db/schema";
import { parseCsv, type CsvMode, type CsvMapping } from "./csv";
import { decimal, fuelAmount, today, validDate } from "./calculations";
import { vehicleInput, payments } from "./validation";
import { ledger } from "./services";
import { saveRecoveryBackup } from "./backup";
export type ImportInput = {
    mode: CsvMode;
    source: string;
    mapping: CsvMapping;
    delimiter: string;
    odometerUnit: "m" | "km" | "mi";
    vehicleId?: string;
};
type VehicleValues = Omit<t.Vehicle, "id" | "createdAt" | "updatedAt" | "revision" | "archivedAt">;
type ExpenseValues = Omit<t.Expense, "id" | "createdAt" | "updatedAt" | "revision" | "submissionKey">;
type FuelValues = Omit<typeof t.fuelLogs.$inferInsert, "expenseId">;
type ServiceValues = Omit<typeof t.maintenance.$inferInsert, "expenseId">;
export type ImportRow = {
    line: number;
    label: string;
    vehicle: string;
    date: string;
    amountMinor: number | null;
    status: "ready" | "duplicate" | "error";
    message: string;
};
type Prepared = {
    view: ImportRow;
    vehicle?: VehicleValues;
    expense?: {
        values: ExpenseValues;
        fuel?: FuelValues;
        service?: ServiceValues;
    };
};
function hash(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function reading(value: string, unit: ImportInput["odometerUnit"]) { const n = unit === "m" ? decimal(value, 0) : Math.round(decimal(value, 3) * (unit === "mi" ? 1.609344 : 1)); if (!Number.isSafeInteger(n))
    throw new Error("Odometer is outside the supported range."); return n; }
function boolean(value: string) { if (["", "no", "false", "0", "off"].includes(value.toLowerCase()))
    return false; if (["yes", "true", "1", "on", "full"].includes(value.toLowerCase()))
    return true; throw new Error("Use yes/no for full-tank and complete-history fields."); }
function positive(value: number) { if (value <= 0)
    throw new Error("Amounts, quantities and unit prices must be positive."); return value; }
function payment(value: string, fallback: string) { const match = payments.find(p => p.toLowerCase() === (value || fallback).toLowerCase()); if (!match)
    throw new Error("Unknown payment method."); return match; }
function expenseKey(values: ExpenseValues, fuel?: FuelValues, service?: ServiceValues) {
    // Fill-history flags affect analytics, not the identity of a financial transaction.
    return hash([values.vehicleId, values.categoryId, values.title, values.amountMinor, values.occurredOn, values.odometerM, values.paymentMethod, values.description,
        fuel ? [fuel.fuelType, fuel.quantityMilli, fuel.unit, fuel.unitPriceMicro, fuel.station] : null,
        service ? [service.workshop, service.parts] : null]);
}
export function prepareImport(input: ImportInput) {
    if (!input || !["vehicles", "expenses"].includes(input.mode) || typeof input.source !== "string" || Buffer.byteLength(input.source, "utf8") > 1048576 || !input.mapping || !["m", "km", "mi"].includes(input.odometerUnit))
        throw new Error("Invalid import request.");
    const parsed = parseCsv(input.source, input.delimiter);
    const db = getDb();
    const s = db.select().from(t.settings).get()!;
    const vehicles = db.select().from(t.vehicles).all();
    const categories = db.select().from(t.categories).all();
    for (const name of Object.values(input.mapping))
        if (name && !parsed.headers.includes(name))
            throw new Error("A mapped column is missing from the CSV.");
    for (const field of input.mode === "vehicles" ? ["name", "odometer", "baselineDate"] : ["title", "category", "date"]) {
        if (!input.mapping[field])
            throw new Error(`Map the required ${field} column.`);
    }
    if (input.mode === "expenses" && !input.vehicleId && !input.mapping.vehicle)
        throw new Error("Map the vehicle column or choose a vehicle override.");
    for (const field of ["amount", "purchasePrice", "unitPrice"]) {
        const header = input.mapping[field];
        const currency = header?.match(/\(([A-Z]{3})\)/)?.[1];
        if (currency && currency !== s.currency)
            throw new Error(`The file is in ${currency}; this workspace uses ${s.currency}. No currency conversion is performed.`);
    }
    const history = input.mode === "expenses" ? ledger() : [];
    const seen = new Set<string>();
    for (const row of history) {
        const f = row.fuel;
        const m = row.service;
        seen.add(expenseKey(row.expense, f ? { fuelType: f.fuelType, quantityMilli: f.quantityMilli, unit: f.unit, unitPriceMicro: f.unitPriceMicro, station: f.station, full: f.full, valid: f.valid, notes: f.notes } : undefined, m ? { workshop: m.workshop, parts: m.parts, notes: m.notes } : undefined));
    }
    const registrations = new Set(vehicles.map(v => v.registrationKey).filter(Boolean));
    const prepared: Prepared[] = [];
    for (const [index, row] of parsed.rows.entries()) {
        const get = (field: string) => { const column = input.mapping[field]; return column ? (row[parsed.headers.indexOf(column)] ?? "").trim() : ""; };
        const view: ImportRow = { line: index + 2, label: get(input.mode === "vehicles" ? "name" : "title"), vehicle: get("vehicle"), date: get(input.mode === "vehicles" ? "baselineDate" : "date"), amountMinor: null, status: "ready", message: "Ready to import" };
        try {
            if (input.mode === "vehicles") {
                const raw = { name: get("name"), type: get("type") || "Car", manufacturer: get("manufacturer"), model: get("model"), year: get("year"), registration: get("registration"), registrationDate: get("registrationDate"), purchaseDate: get("purchaseDate"), purchasePrice: get("purchasePrice"), fuelType: get("fuelType") || "Petrol", engineCc: get("engineCc"), odometer: get("odometer"), baselineDate: get("baselineDate"), currentOdometerDate: get("baselineDate"), notes: get("notes") };
                const result = vehicleInput.safeParse(raw);
                if (!result.success)
                    throw new Error(result.error.issues[0]?.message ?? "Invalid vehicle.");
                const v = result.data;
                if (v.baselineDate > today())
                    throw new Error("Tracking date cannot be in the future.");
                const year = v.year ? Number(v.year) : null;
                if (year && (year < 1886 || year > new Date().getFullYear() + 1))
                    throw new Error("Manufacturing year is outside the supported range.");
                const odo = reading(v.odometer, input.odometerUnit);
                const vehicle: VehicleValues = { name: v.name, type: v.type, manufacturer: v.manufacturer || null, model: v.model || null, year, registration: v.registration || null, registrationKey: v.registration.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "") || null, registrationDate: v.registrationDate || null, purchaseDate: v.purchaseDate || null, purchasePriceMinor: v.purchasePrice ? decimal(v.purchasePrice, s.exponent) : null, fuelType: v.fuelType, engineCc: v.engineCc ? positive(decimal(v.engineCc, 0)) : null, baselineOdometerM: odo, baselineDate: v.baselineDate, currentOdometerM: odo, currentOdometerDate: v.baselineDate, notes: v.notes || null };
                const key = hash(vehicle);
                const same = vehicles.some(v => Object.entries(vehicle).every(([k, value]) => v[k as keyof t.Vehicle] === value));
                if (vehicle.registrationKey && registrations.has(vehicle.registrationKey) || same || seen.has(key)) {
                    view.status = "duplicate";
                    view.message = "Vehicle or registration already exists; skipped without updating it.";
                }
                else {
                    seen.add(key);
                    if (vehicle.registrationKey)
                        registrations.add(vehicle.registrationKey);
                }
                view.vehicle = vehicle.name;
                view.amountMinor = vehicle.purchasePriceMinor;
                prepared.push({ view, vehicle });
                continue;
            }
            const reference = input.vehicleId || get("vehicle");
            const matches = vehicles.filter(v => input.vehicleId ? v.id === input.vehicleId : [v.id, v.name.toLowerCase(), v.registration?.toLowerCase()].includes(reference.toLowerCase()));
            if (matches.length !== 1)
                throw new Error("Vehicle is missing or ambiguous. Use a registration/ID or a vehicle override.");
            const v = matches[0]!;
            if (v.archivedAt)
                throw new Error("Restore the archived vehicle before importing expenses.");
            view.vehicle = v.name;
            const cats = categories.filter(c => (c.id === get("category") || c.name.toLowerCase() === get("category").toLowerCase()) && (!get("group") || c.group === get("group").toLowerCase()));
            if (cats.length !== 1 || cats[0]!.archivedAt)
                throw new Error("Category is missing, archived or ambiguous. Add the category first or map its group.");
            const cat = cats[0]!;
            if (!view.label || view.label.length > 200)
                throw new Error("Enter an expense title up to 200 characters.");
            if (!validDate(view.date) || view.date > today())
                throw new Error("Use an ISO date (YYYY-MM-DD) that is not in the future.");
            const odo = get("odometer") ? reading(get("odometer"), input.odometerUnit) : null;
            if (odo !== null) {
                if (view.date < v.baselineDate || odo < v.baselineOdometerM)
                    throw new Error("Odometer precedes the vehicle tracking baseline.");
                if (view.date < v.currentOdometerDate && odo > v.currentOdometerM || view.date >= v.currentOdometerDate && odo < v.currentOdometerM)
                    throw new Error("Odometer conflicts with the current dated reading.");
                const dated = [...history.filter(r => r.expense.vehicleId === v.id).map(r => r.expense), ...prepared.filter(r => r.view.status === "ready" && r.expense?.values.vehicleId === v.id).map(r => r.expense!.values)];
                if (dated.some(e => e.odometerM !== null && (e.occurredOn < view.date && e.odometerM > odo || e.occurredOn > view.date && e.odometerM < odo)))
                    throw new Error("Odometer conflicts with another dated expense.");
            }
            const kind = cat.group === "other" ? "general" : cat.group;
            let fuel: FuelValues | undefined;
            let service: ServiceValues | undefined;
            let amount: number;
            if (kind === "fuel") {
                const type = get("fuelType") || cat.name;
                const fuelType = ["Petrol", "Diesel", "Octane", "CNG", "LPG", "Electricity", "Other"].find(f => f.toLowerCase() === type.toLowerCase());
                if (!fuelType || cat.systemKey && fuelType !== cat.name)
                    throw new Error("Fuel type must match the selected category.");
                const unitRaw = get("unit") || (fuelType === "Electricity" ? "kWh" : fuelType === "CNG" ? "kg" : "L");
                const unit = unitRaw.toLowerCase() === "l" ? "L" : unitRaw.toLowerCase() === "kwh" ? "kWh" : unitRaw;
                if (!["L", "kWh", "kg", "m3"].includes(unit) || fuelType === "Electricity" && unit !== "kWh" || fuelType === "CNG" && !["kg", "m3"].includes(unit) || ["Petrol", "Diesel", "Octane", "LPG"].includes(fuelType) && unit !== "L")
                    throw new Error("Fuel and quantity unit are incompatible.");
                const quantityMilli = positive(decimal(get("quantity"), 3));
                const unitPriceMicro = positive(decimal(get("unitPrice"), 6));
                amount = positive(fuelAmount(quantityMilli, unitPriceMicro, s.exponent));
                if (get("amount") && decimal(get("amount"), s.exponent) !== amount)
                    throw new Error("Fuel amount does not equal the rounded quantity × unit price.");
                fuel = { fuelType, quantityMilli, unit, unitPriceMicro, station: get("station") || null, full: fuelType !== "Electricity" && boolean(get("full")), valid: boolean(get("valid")), notes: null };
            }
            else {
                amount = positive(decimal(get("amount"), s.exponent));
                if (kind === "maintenance")
                    service = { workshop: get("workshop") || null, parts: get("parts") || null, notes: null };
            }
            if (get("description").length > 10000 || get("parts").length > 5000 || get("workshop").length > 200 || get("station").length > 200)
                throw new Error("Description or provider text exceeds the supported length.");
            const values: ExpenseValues = { vehicleId: v.id, categoryId: cat.id, kind, title: view.label, amountMinor: amount, currency: s.currency, occurredOn: view.date, odometerM: odo, paymentMethod: payment(get("paymentMethod"), s.paymentMethod), description: get("description") || null };
            const key = expenseKey(values, fuel, service);
            if (seen.has(key)) {
                view.status = "duplicate";
                view.message = "Matching expense already exists or repeats in this file; skipped.";
            }
            else
                seen.add(key);
            view.amountMinor = amount;
            prepared.push({ view, expense: { values, fuel, service } });
        }
        catch (error) {
            view.status = "error";
            view.message = error instanceof Error ? error.message : "Invalid row.";
            prepared.push({ view });
        }
    }
    const fingerprint = hash([input, prepared]);
    return { prepared, fingerprint, currency: s.currency, exponent: s.exponent, ready: prepared.filter(r => r.view.status === "ready").length, duplicates: prepared.filter(r => r.view.status === "duplicate").length, errors: prepared.filter(r => r.view.status === "error").length };
}
export function importPreview(input: ImportInput) { const { prepared, ...summary } = prepareImport(input); return { ...summary, rows: prepared.map(r => r.view) }; }
export async function commitImport(input: ImportInput, fingerprint: string) {
    const db = getDb();
    const prior = db.select().from(t.importBatches).where(eq(t.importBatches.fingerprint, fingerprint)).get();
    if (prior)
        return { imported: prior.imported, skipped: prior.skipped, alreadyImported: true };
    let plan = prepareImport(input);
    if (plan.fingerprint !== fingerprint)
        throw new Error("The file, mapping or workspace changed. Preview again before importing.");
    if (plan.errors)
        throw new Error("Correct every invalid row before importing.");
    if (!plan.ready)
        throw new Error("No new rows are ready to import.");
    await saveRecoveryBackup("before-import");
    assertWritable();
    plan = prepareImport(input);
    if (plan.fingerprint !== fingerprint)
        throw new Error("The workspace changed while backing up. Preview again.");
    const now = Date.now();
    db.transaction(tx => {
        for (const [index, item] of plan.prepared.entries()) {
            if (item.view.status !== "ready")
                continue;
            const id = randomUUID();
            if (item.vehicle)
                tx.insert(t.vehicles).values({ ...item.vehicle, id, createdAt: now, updatedAt: now }).run();
            if (item.expense) {
                const { values, fuel, service } = item.expense;
                tx.insert(t.expenses).values({ ...values, id, submissionKey: `csv:${fingerprint}:${index}`, createdAt: now, updatedAt: now }).run();
                if (fuel)
                    tx.insert(t.fuelLogs).values({ ...fuel, expenseId: id }).run();
                if (service)
                    tx.insert(t.maintenance).values({ ...service, expenseId: id }).run();
                if (values.odometerM !== null) {
                    const v = tx.select().from(t.vehicles).where(eq(t.vehicles.id, values.vehicleId)).get()!;
                    if (values.occurredOn >= v.currentOdometerDate && values.odometerM >= v.currentOdometerM)
                        tx.update(t.vehicles).set({ currentOdometerM: values.odometerM, currentOdometerDate: values.occurredOn, revision: v.revision + 1, updatedAt: now }).where(eq(t.vehicles.id, v.id)).run();
                }
            }
        }
        tx.insert(t.importBatches).values({ fingerprint, mode: input.mode, imported: plan.ready, skipped: plan.duplicates, createdAt: now }).run();
    });
    return { imported: plan.ready, skipped: plan.duplicates, alreadyImported: false };
}
