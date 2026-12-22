import { safeSum } from "./calculations.ts";
import type { LedgerRow } from "./services";

export function fuelStreams(rows: LedgerRow[]) {
  const streams = new Map<string, {
    vehicle: string;
    fuel: string;
    unit: string;
    quantityMilli: number;
    amountMinor: number;
    count: number;
  }>();
  for (const row of rows) {
    if (!row.fuel) continue;
    const key = `${row.vehicle.id}:${row.fuel.fuelType}:${row.fuel.unit}`;
    const stream = streams.get(key) ?? {
      vehicle: row.vehicle.name,
      fuel: row.fuel.fuelType,
      unit: row.fuel.unit,
      quantityMilli: 0,
      amountMinor: 0,
      count: 0,
    };
    stream.quantityMilli = safeSum([stream.quantityMilli, row.fuel.quantityMilli]);
    stream.amountMinor = safeSum([stream.amountMinor, row.expense.amountMinor]);
    stream.count++;
    streams.set(key, stream);
  }
  return [...streams.values()].map(stream => ({
    ...stream,
    averagePriceMinor: stream.amountMinor / (stream.quantityMilli / 1000),
  }));
}

export function operatingCost(rows: LedgerRow[]) {
  const readings = rows
    .filter(row => row.expense.odometerM !== null)
    .sort((a, b) => a.expense.occurredOn.localeCompare(b.expense.occurredOn));
  const start = readings[0];
  const end = readings.at(-1);
  if (!start || !end || new Set(rows.map(r => r.vehicle.id)).size !== 1) return null;
  const km = (end.expense.odometerM! - start.expense.odometerM!) / 1000;
  if (km <= 0 || start.expense.occurredOn === end.expense.occurredOn) return null;
  const covered = rows.filter(r =>
    r.expense.occurredOn > start.expense.occurredOn &&
    r.expense.occurredOn <= end.expense.occurredOn,
  );
  const amountMinor = safeSum(covered.map(r => r.expense.amountMinor));
  return {
    from: start.expense.occurredOn,
    to: end.expense.occurredOn,
    km,
    amountMinor,
    excluded: rows.length - covered.length,
    costPerKmMinor: amountMinor / km,
  };
}
