import {test,expect} from "@playwright/test";
import {randomUUID} from "node:crypto";
test("landing sections, sticky header and mobile layout are usable",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{level:1})).toContainText("One clear picture.");
  await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"How it works"}).click();
  await expect(page.locator("#how-it-works")).toBeInViewport();
  expect(await page.locator("header").evaluate(element=>getComputedStyle(element).position)).toBe("sticky");
  await expect(page.locator("header")).toBeInViewport();
  for(const width of [1366,1440,1920,390]){
    await page.setViewportSize({width,height:900});
    await page.goto("/");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page.getByRole("link",{name:"Create your workspace"}).first()).toBeVisible();
  }
});
test("local account can register, sign out and sign in through the UI",async({page})=>{
  const username="ui-"+randomUUID().replaceAll("-","").slice(0,24),password="Disposable UI account passphrase!";
  await page.goto("/");
  await page.getByRole("link",{name:"Create your workspace"}).first().click();
  await page.getByLabel("Display name").fill("UI account");
  await page.getByLabel("Username",{exact:true}).fill(username);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByLabel("Confirm password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Create local account"}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Username",{exact:true}).fill(username);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
