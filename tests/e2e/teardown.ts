import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
export default function teardown() {
  const dir = process.env.E2E_DATA_DIR;
  if (
    dir &&
    path.dirname(path.resolve(dir)) === path.resolve(tmpdir()) &&
    path.basename(dir).startsWith("vehicle-browser-")
  )
    rmSync(dir, { recursive: true, force: true });
}
