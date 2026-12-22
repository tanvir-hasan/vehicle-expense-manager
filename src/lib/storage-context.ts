import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";

// Shared across module reloads, but every request/job carries its own immutable root.
const runtime = globalThis as unknown as { vehicleWorkspaceContext?: AsyncLocalStorage<string> };
const context = runtime.vehicleWorkspaceContext ??= new AsyncLocalStorage<string>();
export const baseDataRoot = path.resolve(/* turbopackIgnore: true */ process.env.APP_DATA_DIR ?? "./data");
export function validateStorageRoot(root: string) {
  for (const name of ["public", ".next", "node_modules", ".git"]) {
    const forbidden = path.resolve(/* turbopackIgnore: true */ name).toLowerCase();
    const target = root.toLowerCase();
    if (target === forbidden || target.startsWith(forbidden + path.sep)) throw new Error("Data must be outside public assets, build output and dependencies.");
  }
}
export function dataRoot() {
  const root = context.getStore();
  if (!root) throw new Error("An authenticated workspace is required.");
  return root;
}
export const activeRoot = () => path.join(dataRoot(), "active");
export const dbFile = () => path.join(activeRoot(), "vehicle-expenses.sqlite");
export function usingWorkspace<T>(root: string, work: () => T): T {
  validateStorageRoot(root);
  return context.run(root, work);
}
export function accountRoot(key: string) {
  if (key === "legacy") return baseDataRoot;
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key)) throw new Error("Invalid account workspace.");
  return path.join(baseDataRoot, "accounts", key);
}
