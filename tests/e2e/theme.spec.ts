import { test, expect } from "./fixtures";

test("theme control hydrates enabled without a server/client attribute mismatch",async({page,request})=>{
  const response=await request.get("/dashboard");
  const html=await response.text();
  const button=html.match(/<button[^>]*aria-label="Toggle theme"[^>]*>/)?.[0];
  expect(button).toBeTruthy();expect(button).not.toMatch(/\sdisabled(?:=|\s|>)/);
  const hydrationErrors:string[]=[];
  page.on("console",message=>{if(message.type()==="error"&&/hydrat|server rendered HTML/i.test(message.text()))hydrationErrors.push(message.text());});
  await page.goto("/dashboard");
  await expect(page.getByRole("button",{name:"Toggle theme"})).toBeEnabled();
  await page.getByRole("button",{name:"Toggle theme"}).click();
  await expect(page.getByRole("button",{name:"Toggle theme"})).toBeEnabled();
  expect(hydrationErrors).toEqual([]);
});

test("toolbar changes persist and saved system appearance follows the OS", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  const root = page.locator("html");
  const toggle = page.getByRole("button", { name: "Toggle theme" });
  const appearance = page.getByLabel("Appearance", { exact: true });
  await appearance.selectOption("light");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Preferences saved.", { exact: true })).toBeVisible();
  await expect(root).toHaveClass("light");

  // The old effect reverted this change as soon as setTheme's identity changed.
  await toggle.click();
  await expect(toggle).toBeEnabled();
  await expect(root).toHaveClass("dark");
  await expect(appearance).toHaveValue("dark");
  await page.reload();
  await expect(toggle).toBeEnabled();
  await expect(root).toHaveClass("dark");
  await expect(appearance).toHaveValue("dark");

  await toggle.click();
  await expect(toggle).toBeEnabled();
  await expect(root).toHaveClass("light");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(root).toHaveClass("light");
  await page.reload();
  await expect(toggle).toBeEnabled();
  await expect(root).toHaveClass("light");

  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await appearance.selectOption("system");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Preferences saved.", { exact: true })).toBeVisible();
  await expect(root).toHaveClass("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveClass("dark");
  await expect(appearance).toHaveValue("system");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveClass("light");
});
test("a failed preference save never rolls back the browser theme",async({page})=>{
  await page.emulateMedia({colorScheme:"light"});
  await page.goto("/dashboard");
  const root=page.locator("html");
  const toggle=page.getByRole("button",{name:"Toggle theme"});
  await expect(root).toHaveClass("light");
  await page.route("**/api/preferences/theme",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({ok:false})}));
  await toggle.click();await expect(toggle).toBeEnabled();await expect(root).toHaveClass("dark");
  await expect(page.getByText("Appearance changed in this browser, but could not be saved to the workspace.")).toBeVisible();
  await page.reload();await expect(root).toHaveClass("dark");
});
