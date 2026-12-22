import "server-only";
import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "./db";
import * as t from "./db/schema";
import { efficiency, safeSum, today, validDate } from "./calculations";

export type Filters = {
  vehicle?: string;
  category?: string;
  from?: string;
  to?: string;
  q?: string;
  group?: string;
};
export function workspace() {
  const db = getDb();
  return {
    settings: db.select().from(t.settings).get()!,
    vehicles: db.select().from(t.vehicles).orderBy(asc(t.vehicles.name)).all(),
    categories: db.select().from(t.categories).orderBy(asc(t.categories.name)).all(),
    reminders: db.select().from(t.reminders).orderBy(asc(t.reminders.dueDate)).all(),
  };
}
function ledgerConditions(filters: Filters) {
  const conditions = [];
  if (filters.vehicle) conditions.push(eq(t.expenses.vehicleId, filters.vehicle));
  if (filters.category) conditions.push(eq(t.expenses.categoryId, filters.category));
  if (filters.group && ["fuel", "maintenance", "other"].includes(filters.group))
    conditions.push(eq(t.categories.group, filters.group as "fuel" | "maintenance" | "other"));
  if (filters.from) conditions.push(gte(t.expenses.occurredOn, filters.from));
  if (filters.to) conditions.push(lte(t.expenses.occurredOn, filters.to));
  if (filters.q) {
    const search = `%${filters.q.replaceAll("!", "!!").replaceAll("%", "!%").replaceAll("_", "!_")}%`;
    conditions.push(
      or(
        sql`${t.expenses.title} LIKE ${search} ESCAPE '!'`,
        sql`${t.vehicles.name} LIKE ${search} ESCAPE '!'`,
      )!,
    );
  }
  return and(...conditions);
}
export type LedgerPaging = { page: number; sort: string; direction: string; size: number };
export function ledger(filters: Filters = {}, paging?: LedgerPaging) {
  const db = getDb();
  const columns = {
    date: t.expenses.occurredOn,
    title: t.expenses.title,
    vehicle: t.vehicles.name,
    category: t.categories.group,
    amount: t.expenses.amountMinor,
    odometer: t.expenses.odometerM,
  };
  const column = columns[paging?.sort as keyof typeof columns] ?? t.expenses.occurredOn;
  const query = db
    .select({
      expense: t.expenses,
      vehicle: t.vehicles,
      category: t.categories,
      fuel: t.fuelLogs,
      service: t.maintenance,
    })
    .from(t.expenses)
    .innerJoin(t.vehicles, eq(t.expenses.vehicleId, t.vehicles.id))
    .innerJoin(t.categories, eq(t.expenses.categoryId, t.categories.id))
    .leftJoin(t.fuelLogs, eq(t.expenses.id, t.fuelLogs.expenseId))
    .leftJoin(t.maintenance, eq(t.expenses.id, t.maintenance.expenseId))
    .where(ledgerConditions(filters))
    .orderBy(paging?.direction === "asc" ? asc(column) : desc(column), desc(t.expenses.id))
    .$dynamic();
  return paging
    ? query
        .limit(paging.size)
        .offset(paging.page * paging.size)
        .all()
    : query.all();
}
export function ledgerSummary(filters: Filters) {
  const result = getDb()
    .select({
      count: sql<number>`count(*)`,
      amount: sql<number>`coalesce(sum(${t.expenses.amountMinor}),0)`,
    })
    .from(t.expenses)
    .innerJoin(t.vehicles, eq(t.expenses.vehicleId, t.vehicles.id))
    .innerJoin(t.categories, eq(t.expenses.categoryId, t.categories.id))
    .where(ledgerConditions(filters))
    .get()!;
  return { ...result, amount: safeSum([result.amount]) };
}
export type LedgerRow = ReturnType<typeof ledger>[number];
export function totals(rows: LedgerRow[]) {
  return {
    total: safeSum(rows.map((r) => r.expense.amountMinor)),
    fuel: safeSum(
      rows.filter((r) => r.category.group === "fuel").map((r) => r.expense.amountMinor),
    ),
    maintenance: safeSum(
      rows.filter((r) => r.category.group === "maintenance").map((r) => r.expense.amountMinor),
    ),
    other: safeSum(
      rows.filter((r) => r.category.group === "other").map((r) => r.expense.amountMinor),
    ),
  };
}
export function fuelStats(rows: LedgerRow[]) {
  return efficiency(
    rows
      .filter((r) => r.fuel)
      .map((r) => ({
        ...r.fuel!,
        occurredOn: r.expense.occurredOn,
        odometerM: r.expense.odometerM,
        amountMinor: r.expense.amountMinor,
      })),
  );
}
export function buckets(rows: LedgerRow[], from: string, to: string, group = "monthly") {
  const map = new Map<
    string,
    { period: string; fuel: number; maintenance: number; other: number; total: number }
  >();
  const key = (s: string) =>
    group === "yearly"
      ? s.slice(0, 4)
      : group === "quarterly"
        ? `${s.slice(0, 4)} Q${Math.floor((Number(s.slice(5, 7)) - 1) / 3) + 1}`
        : s.slice(0, 7);
  const start = new Date(from.slice(0, 7) + "-01T12:00:00Z");
  const end = new Date(to + "T12:00:00Z");
  for (let i = 0; start <= end && i < 1200; i++) {
    const p = key(start.toISOString().slice(0, 10));
    if (!map.has(p)) map.set(p, { period: p, fuel: 0, maintenance: 0, other: 0, total: 0 });
    start.setUTCMonth(start.getUTCMonth() + 1);
  }
  for (const r of rows) {
    const p = key(r.expense.occurredOn);
    const b = map.get(p) ?? { period: p, fuel: 0, maintenance: 0, other: 0, total: 0 };
    b[r.category.group] = safeSum([b[r.category.group], r.expense.amountMinor]);
    b.total = safeSum([b.total, r.expense.amountMinor]);
    map.set(p, b);
  }
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period));
}
export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  defaultYear = false,
): Filters & { grouping: string; preset: string } {
  const val = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const now = today();
  const preset = val("preset") ?? (defaultYear ? "year" : "all");
  let from = val("from");
  let to = val("to");
  const d = new Date(now + "T12:00:00Z");
  if (preset !== "custom") {
    to = now;
    if (preset === "month") from = now.slice(0, 7) + "-01";
    else if (preset === "year") from = now.slice(0, 4) + "-01-01";
    else if (preset === "previousYear") {
      from = String(d.getUTCFullYear() - 1) + "-01-01";
      to = String(d.getUTCFullYear() - 1) + "-12-31";
    } else if (preset === "lastMonth") {
      d.setUTCDate(1);
      d.setUTCDate(0);
      to = d.toISOString().slice(0, 10);
      from = to.slice(0, 7) + "-01";
    } else if (preset === "3months" || preset === "6months") {
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() - (preset === "3months" ? 2 : 5));
      from = d.toISOString().slice(0, 10);
    } else {
      from = undefined;
      to = undefined;
    }
  }
  if (from && !validDate(from)) from = undefined;
  if (to && !validDate(to)) to = undefined;
  return {
    vehicle: val("vehicle"),
    category: val("category"),
    group: ["fuel","maintenance","other"].includes(val("group")??"") ? val("group") : undefined,
    q: val("q")?.slice(0, 200),
    from,
    to,
    preset,
    grouping: val("grouping") ?? "monthly",
  };
}
export function activeVehicles() {
  return getDb().select().from(t.vehicles).where(isNull(t.vehicles.archivedAt)).all();
}
