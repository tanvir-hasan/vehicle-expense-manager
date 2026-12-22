// Checks only appearance on an existing local workspace, restoring its original preference.
const assert = require("node:assert/strict");
const base = process.argv[2] ?? "http://127.0.0.1:3000";
async function settings() {
  const response = await fetch(`${base}/api/data?format=json`);
  assert.equal(response.status, 200);
  const data = (await response.json()).tables;
  return {
    theme: data.app_settings[0].theme,
    vehicles: data.vehicles.length,
    expenses: data.expenses.length,
  };
}
async function setTheme(theme) {
  const response = await fetch(`${base}/api/preferences/theme`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ theme }),
  });
  assert.equal(response.status, 200, `Theme endpoint returned HTTP ${response.status}`);
  assert.equal((await response.json()).ok, true);
}
async function main() {
  const original = await settings();
  try {
    for (const theme of ["dark", "light", "system"]) {
      await setTheme(theme);
      assert.deepEqual(await settings(), { ...original, theme });
    }
  } finally {
    await setTheme(original.theme);
    assert.deepEqual(await settings(), original);
  }
  console.log("PASS: live server accepts and persists dark, light and system (HTTP 200). Original appearance restored; vehicle and expense counts unchanged.");
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
