"use server";
import * as mutations from "@/lib/mutations";
import { actionWork } from "@/lib/auth";
export type { ActionResult } from "@/lib/mutations";
export async function saveVehicle(form: FormData) {
  return actionWork(() => mutations.saveVehicle(form));
}
export async function saveExpense(form: FormData) {
  return actionWork(() => mutations.saveExpense(form));
}
export async function saveReminder(form: FormData) {
  return actionWork(() => mutations.saveReminder(form));
}
export async function saveSettings(form: FormData) {
  return actionWork(() => mutations.saveSettings(form));
}
export async function saveTheme(theme: string) {
  return actionWork(() => mutations.saveTheme(theme));
}
export async function saveCategory(form: FormData) {
  return actionWork(() => mutations.saveCategory(form));
}
export async function operate(action: string, id: string) {
  return actionWork(() => mutations.operate(action, id));
}
export async function saveTemplate(form:FormData){return actionWork(async () => (await import("@/lib/recurring")).saveTemplate(form));}
export async function toggleTemplate(id:string,revision:number){return actionWork(async () => (await import("@/lib/recurring")).toggleTemplate(id,revision));}
