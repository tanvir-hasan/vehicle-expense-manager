"use server";
import * as mutations from "@/lib/mutations";
export type { ActionResult } from "@/lib/mutations";
export async function saveVehicle(form: FormData) {
  return mutations.saveVehicle(form);
}
export async function saveExpense(form: FormData) {
  return mutations.saveExpense(form);
}
export async function saveReminder(form: FormData) {
  return mutations.saveReminder(form);
}
export async function saveSettings(form: FormData) {
  return mutations.saveSettings(form);
}
export async function saveCategory(form: FormData) {
  return mutations.saveCategory(form);
}
export async function operate(action: string, id: string) {
  return mutations.operate(action, id);
}
