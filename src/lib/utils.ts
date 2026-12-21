import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format } from "date-fns";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export function money(amount: number, currency = "BDT", exponent = 2) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: exponent,
  }).format(amount / 10 ** exponent);
}
export function dateText(date: string, pattern = "dd MMM yyyy") {
  return format(new Date(date + "T12:00:00"), pattern);
}
export function distance(meters: number, unit = "km") {
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(meters / (unit === "mi" ? 1609.344 : 1000))} ${unit}`;
}
