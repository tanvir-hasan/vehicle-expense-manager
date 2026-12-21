export function decimal(value: string, places: number): number {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match || (match[2]?.length ?? 0) > places)
    throw new Error(`Enter a positive number with at most ${places} decimal places.`);
  const result =
    BigInt(match[1]!) * 10n ** BigInt(places) + BigInt((match[2] ?? "").padEnd(places, "0") || "0");
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Value is too large.");
  return Number(result);
}
export function fuelAmount(quantity: number, price: number, exponent = 2) {
  const divisor = 10n ** BigInt(9 - exponent);
  const result = (BigInt(quantity) * BigInt(price) + divisor / 2n) / divisor;
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Fuel amount is too large.");
  return Number(result);
}
export function safeSum(values: number[]) {
  const sum = values.reduce((a, b) => a + BigInt(b), 0n);
  if (sum > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Aggregate exceeds supported range.");
  return Number(sum);
}
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function validDate(v: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(Date.parse(v)) &&
    new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v
  );
}
export function addDays(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function reminderStatus(
  r: { completedAt: number | null; dueDate: string | null; dueOdometerM: number | null },
  odometer: number,
  days = 30,
  distance = 500000,
  date = today(),
) {
  if (r.completedAt) return "Completed";
  if ((r.dueDate && r.dueDate < date) || (r.dueOdometerM !== null && r.dueOdometerM < odometer))
    return "Overdue";
  if (
    (r.dueDate && r.dueDate <= addDays(date, days)) ||
    (r.dueOdometerM !== null && r.dueOdometerM <= odometer + distance)
  )
    return "Due soon";
  return "Upcoming";
}
export type Fill = {
  occurredOn: string;
  odometerM: number | null;
  quantityMilli: number;
  unit: string;
  fuelType: string;
  full: boolean;
  valid: boolean;
  amountMinor: number;
};
export function efficiency(fills: Fill[]) {
  if (new Set(fills.map((f) => `${f.fuelType}:${f.unit}`)).size > 1)
    return { kmPerL: null, distanceKm: 0, fuelCostPerKmMinor: null };
  let start: Fill | undefined;
  let quantity = 0;
  let spend = 0;
  let distanceM = 0;
  let totalQuantity = 0;
  let totalSpend = 0;
  let previous: Fill | undefined;
  for (const fill of [...fills].sort(
    (a, b) => a.occurredOn.localeCompare(b.occurredOn) || (a.odometerM ?? 0) - (b.odometerM ?? 0),
  )) {
    const broken =
      !fill.valid ||
      fill.odometerM === null ||
      fill.unit !== "L" ||
      (previous &&
        (previous.fuelType !== fill.fuelType ||
          previous.unit !== fill.unit ||
          previous.occurredOn === fill.occurredOn ||
          (previous.odometerM !== null && fill.odometerM <= previous.odometerM)));
    if (broken) {
      start = undefined;
      quantity = 0;
      spend = 0;
    }
    if (start && !broken) {
      quantity = safeSum([quantity, fill.quantityMilli]);
      spend = safeSum([spend, fill.amountMinor]);
      if (fill.full) {
        distanceM += fill.odometerM! - start.odometerM!;
        totalQuantity = safeSum([totalQuantity, quantity]);
        totalSpend = safeSum([totalSpend, spend]);
      }
    }
    if (fill.full && fill.valid && fill.unit === "L" && fill.odometerM !== null) {
      start = fill;
      quantity = 0;
      spend = 0;
    }
    previous = fill;
  }
  return {
    kmPerL: totalQuantity && distanceM > 0 ? distanceM / totalQuantity : null,
    distanceKm: distanceM / 1000,
    fuelCostPerKmMinor: distanceM > 0 ? totalSpend / (distanceM / 1000) : null,
  };
}
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replaceAll('"', '""')}"`;
}
