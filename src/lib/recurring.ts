import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import * as t from "./db/schema";
import { localRequest } from "./security";
import { decimal, validDate } from "./calculations";
import { payments } from "./validation";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./mutations";
export function listTemplates() { return getDb().select().from(t.recurringTemplates).orderBy(t.recurringTemplates.nextDueDate).all(); }
export async function saveTemplate(form: FormData): Promise<ActionResult> {
    try {
        await localRequest(true);
        const db = getDb();
        const value = (name: string) => String(form.get(name) ?? "").trim();
        const id = value("id");
        const old = id ? db.select().from(t.recurringTemplates).where(eq(t.recurringTemplates.id, id)).get() : undefined;
        if (id && !old)
            throw new Error("Template not found.");
        const revision = Number(value("revision") || 0);
        if (!Number.isSafeInteger(revision) || old && revision !== old.revision)
            throw new Error("Template changed in another tab. Refresh before saving.");
        const vehicle = db.select().from(t.vehicles).where(eq(t.vehicles.id, value("vehicleId"))).get();
        const category = db.select().from(t.categories).where(eq(t.categories.id, value("categoryId"))).get();
        if (!vehicle || vehicle.archivedAt || !category || category.archivedAt || category.group !== "other")
            throw new Error("Choose an active vehicle and an Other expense category.");
        const title = value("title");
        if (!title || title.length > 200)
            throw new Error("Enter a title up to 200 characters.");
        const frequency = value("frequency");
        if (!["weekly", "monthly", "yearly"].includes(frequency))
            throw new Error("Choose a valid frequency.");
        const nextDueDate = value("nextDueDate");
        if (!validDate(nextDueDate) || nextDueDate < vehicle.baselineDate)
            throw new Error("Choose a valid due date on or after the tracking baseline.");
        const paymentMethod = value("paymentMethod");
        if (!(payments as readonly string[]).includes(paymentMethod))
            throw new Error("Choose a payment method.");
        const s = db.select().from(t.settings).get()!;
        const amountMinor = decimal(value("amount"), s.exponent);
        if (!amountMinor)
            throw new Error("Amount must be greater than zero.");
        const description = value("description");
        if (description.length > 10000)
            throw new Error("Description is too long.");
        if (old && db.select().from(t.recurringOccurrences).where(and(eq(t.recurringOccurrences.templateId, id), eq(t.recurringOccurrences.dueOn, nextDueDate))).get())
            throw new Error("That occurrence was already paid. Choose the next unpaid due date.");
        const now = Date.now();
        const payload = { vehicleId: vehicle.id, categoryId: category.id, title, amountMinor, paymentMethod, description: description || null, frequency: frequency as t.RecurringTemplate["frequency"], nextDueDate, anchorDate: !old || old.frequency !== frequency || old.nextDueDate !== nextDueDate ? nextDueDate : old.anchorDate, updatedAt: now };
        if (old) {
            const result = db.update(t.recurringTemplates).set({ ...payload, revision: old.revision + 1 }).where(and(eq(t.recurringTemplates.id, id), eq(t.recurringTemplates.revision, revision))).run();
            if (!result.changes)
                throw new Error("Template changed. Refresh before saving.");
        }
        else
            db.insert(t.recurringTemplates).values({ ...payload, id: randomUUID(), createdAt: now }).run();
        revalidatePath("/", "layout");
        return { ok: true, message: "Recurring template saved." };
    }
    catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : "Could not save template." };
    }
}
export async function toggleTemplate(id: string, revision: number): Promise<ActionResult> {
    try {
        await localRequest(true);
        const db = getDb();
        const row = db.select().from(t.recurringTemplates).where(eq(t.recurringTemplates.id, id)).get();
        if (!row || row.revision !== revision)
            throw new Error("Template changed. Refresh this page.");
        db.update(t.recurringTemplates).set({ paused: !row.paused, revision: sql `${t.recurringTemplates.revision}+1`, updatedAt: Date.now() }).where(and(eq(t.recurringTemplates.id, id), eq(t.recurringTemplates.revision, revision))).run();
        revalidatePath("/", "layout");
        return { ok: true, message: row.paused ? "Template resumed." : "Template paused." };
    }
    catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : "Could not update template." };
    }
}
