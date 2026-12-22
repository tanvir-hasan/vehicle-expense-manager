import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const prefix = "scrypt-v1";
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => error ? reject(error) : resolve(key));
  });
}
export async function hashPassword(password: string) {
  if (password.length < 12 || password.length > 128) throw new Error("Use a password between 12 and 128 characters.");
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${prefix}$${salt.toString("hex")}$${key.toString("hex")}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const parts = encoded.split("$");
  if (password.length > 128 || parts.length !== 3 || parts[0] !== prefix || !/^[a-f0-9]{32}$/.test(parts[1]!) || !/^[a-f0-9]{128}$/.test(parts[2]!)) return false;
  const actual = await derive(password, Buffer.from(parts[1]!, "hex"));
  return timingSafeEqual(actual, Buffer.from(parts[2]!, "hex"));
}
