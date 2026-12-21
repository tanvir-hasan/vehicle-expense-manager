import { defineConfig,devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const directory=mkdtempSync(path.join(tmpdir(),"vehicle-browser-"));
process.env.E2E_DATA_DIR=directory;
export default defineConfig({testDir:"./tests/e2e",fullyParallel:false,workers:1,use:{baseURL:"http://127.0.0.1:3107",trace:"retain-on-failure"},projects:[{name:"desktop",use:{...devices["Desktop Chrome"],viewport:{width:1440,height:900}}}],webServer:{command:"npm start -- --port 3107",url:"http://127.0.0.1:3107",reuseExistingServer:false,env:{APP_DATA_DIR:directory,NEXT_TELEMETRY_DISABLED:"1"}},globalTeardown:"./tests/e2e/teardown.ts"});
