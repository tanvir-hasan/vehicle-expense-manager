import { addDays, validDate } from "./calculations.ts";
export type Frequency = "weekly" | "monthly" | "yearly";
export function nextOccurrence(due: string, frequency: Frequency, anchor: string) {
    if (!validDate(due) || !validDate(anchor))
        throw new Error("Invalid recurrence date.");
    const checked = (value: string) => { if (!validDate(value))
        throw new Error("The next occurrence is outside the supported date range."); return value; };
    if (frequency === "weekly")
        return checked(addDays(due, 7));
    const date = new Date(due + "T12:00:00Z");
    const original = new Date(anchor + "T12:00:00Z");
    const year = date.getUTCFullYear() + (frequency === "yearly" ? 1 : 0);
    const month = frequency === "yearly" ? original.getUTCMonth() : date.getUTCMonth() + 1;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return checked(new Date(Date.UTC(year, month, Math.min(original.getUTCDate(), last), 12)).toISOString().slice(0, 10));
}
