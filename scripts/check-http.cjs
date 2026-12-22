// Run against a production server with a disposable APP_DATA_DIR, never your daily dataset.
const assert = require("node:assert/strict");
const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3107";
const client = require("./http-account.cjs")(base);
const fetch = (...args) => client.fetch(...args);
function form(values) {const data=new FormData();for(const [key,value] of Object.entries(values))data.set(key,String(value));return data;}
async function invoke(name,args) {
  return client.invoke(name,args);
}
async function readSettings() {
  const response = await fetch(`${base}/api/data?format=json`);
  assert.equal(response.status, 200);
  return (await response.json()).tables.app_settings[0];
}
async function main() {
  await client.create();
  const before=await (await fetch(`${base}/api/data?format=json`)).json();
  assert.equal(before.tables.vehicles.length,0,"Use a disposable, initially empty dataset.");
  assert.equal(before.tables.expenses.length,0,"Use a disposable, initially empty dataset.");
  const initial = await readSettings();
  const expenseIds=[];let vehicleId;
  try {
    for (const theme of ["dark", "light", "system"]) {
      const response = await fetch(`${base}/api/preferences/theme`, {
        method: "POST", headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ theme }),
      });
      assert.equal(response.status, 200, await response.text());
      const saved = await readSettings();
      assert.equal(saved.theme, theme);
      assert.equal(saved.currency, initial.currency);
      assert.equal(saved.application_name, initial.application_name);
    }
    for (const test of [{ theme: "invalid", origin: base }, { theme: "dark", origin: "https://example.com" }, { theme: "dark", origin: "" }]) {
      const response = await fetch(`${base}/api/preferences/theme`, { method: "POST", headers: { "Content-Type": "application/json", ...(test.origin ? { Origin: test.origin } : {}) }, body: JSON.stringify({ theme: test.theme }) });
      assert.equal(response.status, 400);
      assert.equal((await readSettings()).theme, "system");
    }
    for (const route of ["/dashboard", "/vehicles", "/expenses/new", "/fuel", "/maintenance", "/history", "/reports", "/settings", "/about"]) {
      const response = await fetch(base + route); assert.equal(response.status, 200, route);
      assert.equal((await response.text()).includes("We couldn’t open this view"), false, route);
    }
    const v=await invoke("saveVehicle",[form({name:"HTTP audit car",type:"Car",manufacturer:"Toyota",model:"Corolla",year:"2020",registration:"HTTP-AUDIT",registrationDate:"",purchaseDate:"",purchasePrice:"",fuelType:"Petrol",engineCc:"1500",odometer:"1000",baselineDate:"2026-01-01",currentOdometerDate:"2026-01-01",notes:"Disposable HTTP fixture",revision:0})]);vehicleId=v.id;
    const category=name=>before.tables.expense_categories.find(c=>c.name===name).id;
    const parking=form({submissionKey:crypto.randomUUID(),vehicleId,categoryId:category("Parking"),title:"HTTP parking",occurredOn:"2026-01-02",amount:"150.50",odometer:"1010",paymentMethod:"Cash",description:"",revision:0});
    parking.set("attachment",new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6pWQAAAAASUVORK5CYII=","base64")],"receipt.png",{type:"image/png"}));
    expenseIds.push((await invoke("saveExpense",[parking])).id);
    for(const [date,odometer,quantity] of [["2026-01-03","1100","50"],["2026-01-20","1500","40"]])expenseIds.push((await invoke("saveExpense",[form({submissionKey:crypto.randomUUID(),vehicleId,categoryId:category("Petrol"),title:"HTTP fuel",occurredOn:date,amount:"",odometer,paymentMethod:"Cash",quantity,unitPrice:"100",fuelType:"Petrol",unit:"L",full:"on",valid:"on"})])).id);
    expenseIds.push((await invoke("saveExpense",[form({submissionKey:crypto.randomUUID(),vehicleId,categoryId:category("Engine oil change"),title:"HTTP oil service",occurredOn:"2026-01-25",amount:"2500",odometer:"1600",paymentMethod:"Cash",workshop:"Audit workshop",parts:"Oil filter"})])).id);
    const data=await (await fetch(`${base}/api/data?format=json`)).json();assert.equal(data.tables.expenses.length,4);assert.equal(data.tables.fuel_logs.length,2);
    const receipt=data.tables.attachments.find(a=>a.expense_id===expenseIds[0]);assert.ok(receipt);assert.equal((await fetch(`${base}/api/attachments/${receipt.id}?download=1`)).status,200);
    const csv=await (await fetch(`${base}/api/data?preset=all&group=fuel`)).text();assert.ok(csv.includes("Quantity unit"));assert.ok(csv.includes("HTTP fuel"));assert.equal(csv.includes("HTTP parking"),false);
    const report=await (await fetch(`${base}/reports?preset=all`)).text();assert.ok(report.includes("Fuel &amp; energy report"));assert.ok(report.includes("Maintenance timeline"));assert.ok(report.includes("Complete report ledger"));
    const body=new FormData();body.set("action","backup");const backup=await fetch(`${base}/api/data`,{method:"POST",headers:{Origin:base},body});assert.equal(backup.status,200);assert.ok((await backup.arrayBuffer()).byteLength>100);
    await invoke("operate",["archive",vehicleId]);await invoke("operate",["restore",vehicleId]);
    console.log("PASS: production HTTP theme persistence, origin checks, nine routes, actual Server Actions for vehicles/fuel/service/receipt, filtered CSV, report rendering, backup and archive/restore.");
  } finally {
    for(const id of expenseIds)await invoke("operate",["deleteExpense",id]);
    if(vehicleId)await invoke("operate",["deleteVehicle",vehicleId]);
    await fetch(`${base}/api/preferences/theme`, { method: "POST", headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify({ theme: initial.theme }) });
  }
}
main().then(()=>require("./check-http-productivity.cjs")({base,invoke,form,fetch})).catch(error => { console.error(error); process.exitCode = 1; });
