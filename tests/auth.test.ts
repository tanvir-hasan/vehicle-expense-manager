import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/lib/passwords.ts";
test("password storage uses unique salts and verifies only the matching full password",async()=>{
  const password="A disposable test passphrase!";
  const first=await hashPassword(password),second=await hashPassword(password);
  assert.notEqual(first,second);assert.equal(first.includes(password),false);
  assert.equal(await verifyPassword(password,first),true);
  assert.equal(await verifyPassword(password+"!",first),false);
  assert.equal(await verifyPassword(password.toLowerCase(),first),false);
  assert.equal(await verifyPassword(password,"malformed"),false);
  await assert.rejects(()=>hashPassword("short"));
  await assert.rejects(()=>hashPassword("x".repeat(129)));
});
