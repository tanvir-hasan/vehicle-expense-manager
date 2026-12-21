import { test, expect } from "@playwright/test";
test("first vehicle, expense, history and backup use actual local records", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "A fresh start for your vehicles" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Add Your First Vehicle" }).click();
  await page.getByLabel("Vehicle name").fill("Daily Corolla");
  await page.getByLabel("Registration number").fill("DHA-1234");
  await page.getByLabel("Current odometer").fill("1000");
  await page.getByLabel("Tracking started on").fill("2026-01-01");
  await page.getByLabel("Reading observed on").fill("2026-01-01");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Daily Corolla", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Add expense", exact: true }).last().click();
  await page.getByLabel("Category", { exact: true }).selectOption({ label: "Other · Parking" });
  await page.getByLabel("Expense title").fill("Office parking");
  await page.getByLabel("Amount (BDT)").fill("150.50");
  await page.getByLabel("Date", { exact: true }).fill("2026-01-02");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Office parking", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Expense History", exact: true }).click();
  await expect(page.getByRole("link", { name: /Office parking/ })).toBeVisible();
  await page.getByLabel("Search", { exact: true }).fill("no matching expense");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("No expenses match this view.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.vembak$/);
});
test("navigation remains accessible at reference desktop and small widths", async ({ page }) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (viewport.width < 600) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.getByRole("link", { name: "Vehicles", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Vehicles", exact: true })).toBeVisible();
    }
  }
});
