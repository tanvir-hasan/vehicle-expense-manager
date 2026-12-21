import { z } from "zod";
import { validDate } from "./calculations";
export const vehicleTypes = ["Car", "Sedan", "SUV", "Motorcycle", "Scooter", "Other"] as const;
export const powertrains = [
  "Petrol",
  "Diesel",
  "Octane",
  "CNG",
  "LPG",
  "Electric",
  "Hybrid",
  "Other",
] as const;
export const payments = ["Cash", "Card", "Bank transfer", "Mobile payment", "Other"] as const;
const date = z.string().refine(validDate, "Enter a valid date.");
const optionalDate = z.union([date, z.literal("")]);
const short = z.string().trim().max(200);
export const vehicleInput = z.object({
  id: z.string().optional(),
  revision: z.coerce.number().int().nonnegative().default(0),
  name: short.min(1, "Vehicle name is required."),
  type: z.enum(vehicleTypes),
  manufacturer: short,
  model: short,
  year: z.string().regex(/^$|^\d{4}$/, "Enter a four-digit year."),
  registration: short,
  registrationDate: optionalDate,
  purchaseDate: optionalDate,
  purchasePrice: z.string(),
  fuelType: z.enum(powertrains),
  engineCc: z.string(),
  odometer: z.string().min(1),
  baselineDate: date,
  currentOdometerDate: date,
  notes: z.string().max(10000),
});
export const expenseInput = z.object({
  id: z.string().optional(),
  revision: z.coerce.number().int().nonnegative().default(0),
  submissionKey: z.string().uuid(),
  vehicleId: z.string().uuid(),
  categoryId: z.string().uuid(),
  title: short.min(1, "Title is required."),
  occurredOn: date,
  amount: z.string(),
  odometer: z.string(),
  paymentMethod: z.enum(payments),
  description: z.string().max(10000),
  quantity: z.string(),
  unitPrice: z.string(),
  fuelType: z.enum(["Petrol", "Diesel", "Octane", "CNG", "LPG", "Electricity", "Other"]),
  unit: z.enum(["L", "kWh", "kg", "m3"]),
  station: short,
  full: z.boolean(),
  valid: z.boolean(),
  workshop: short,
  parts: z.string().max(5000),
  dueDate: optionalDate,
  dueOdometer: z.string(),
  reminderId: z.string().optional(),
});
