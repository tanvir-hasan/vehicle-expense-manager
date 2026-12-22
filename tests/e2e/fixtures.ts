import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
export const test = base.extend<{ localAccount: { username:string; password:string } }>({
  localAccount: [async ({request},use) => {
    const username="browser-"+randomUUID().replaceAll("-","").slice(0,24);
    const password="Disposable browser test passphrase!";
    const response=await request.post("/api/auth/register",{headers:{Origin:"http://127.0.0.1:3107"},data:{username,password,confirmPassword:password,displayName:"Browser test account"}});
    expect(response.status()).toBe(200);
    await use({username,password});
  },{auto:true}],
});
export {expect};
