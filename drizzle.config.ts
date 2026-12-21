import "dotenv/config";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    url: path.resolve(process.env.APP_DATA_DIR ?? "./data", "active", "vehicle-expenses.sqlite"),
  },
  strict: true,
  verbose: true,
});
