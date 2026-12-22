import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { activeRoot, assertWritable } from "./db";
export function digest(data: Buffer) {
  return createHash("sha256").update(data).digest("hex");
}
export async function prepareAttachment(file: File | null, image = false) {
  if (!file || !file.size) return null;
  assertWritable();
  if (file.size > (image ? 5 : 10) * 1024 * 1024)
    throw new Error(`Attachment must be smaller than ${image ? 5 : 10} MiB.`);
  const data = Buffer.from(await file.arrayBuffer());
  assertWritable();
  const mime = data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "image/png"
    : data[0] === 255 && data[1] === 216 && data[2] === 255
      ? "image/jpeg"
      : data.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : null;
  if (!mime || (image && mime === "application/pdf"))
    throw new Error(image ? "Choose a PNG or JPEG image." : "Choose a PNG, JPEG or PDF receipt.");
  const id = randomUUID();
  const storageKey = id;
  const dir = path.join(activeRoot(), "attachments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, storageKey), data, { flag: "wx" });
  return {
    id,
    storageKey,
    originalName: path.basename(file.name).slice(0, 200),
    mime,
    byteSize: data.length,
    checksum: digest(data),
    createdAt: Date.now(),
  };
}
export function removeStored(key: string) {
  if (!/^[a-f0-9-]{36}$/.test(key)) return;
  try {
    fs.unlinkSync(path.join(activeRoot(), "attachments", key));
  } catch {
    /* orphan cleanup is safe to retry */
  }
}
