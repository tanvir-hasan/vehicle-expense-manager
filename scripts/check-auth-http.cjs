// Requires a production server with its own disposable APP_DATA_DIR on port 3107.
const assert=require("node:assert/strict");
const fs=require("node:fs");const path=require("node:path");
const Database=require("better-sqlite3");
const base=process.env.E2E_BASE_URL??"http://127.0.0.1:3107";
const client=require("./http-account.cjs");
const form=values=>{const f=new FormData();for(const[k,v]of Object.entries(values))f.set(k,String(v));return f;};
async function main(){
  const root=process.env.E2E_AUTH_DATA_DIR;
  assert.ok(root,"Set E2E_AUTH_DATA_DIR to the disposable server data directory.");
  const resolved=path.resolve(root);const allowed=path.resolve(".test-data")+path.sep;
  assert.ok(resolved.startsWith(allowed),"Only use a disposable directory under .test-data.");
  const anonymous=client(base),a=client(base),b=client(base);
  const landing=await anonymous.fetch("/");assert.equal(landing.status,200);const html=await landing.text();
  for(const section of ['id="services"','id="how-it-works"','id="get-started"',"<header","<footer","Illustrative data only"])assert.ok(html.includes(section),section);
  for(const route of ["/dashboard","/vehicles","/settings","/reports","/expenses/recurring"]){const res=await anonymous.fetch(route,{redirect:"manual"});assert.equal(res.status,307,route);assert.ok(res.headers.get("location").includes("/login"));}
  for(const route of ["/api/data?format=json","/api/import","/api/backups/automatic","/api/attachments/not-an-id"]){assert.equal((await anonymous.fetch(route)).status,401,route);}
  assert.equal((await anonymous.fetch("/api/preferences/theme",{method:"POST",headers:{Origin:base,"Content-Type":"application/json"},body:JSON.stringify({theme:"dark"})})).status,401);
  const denied=await anonymous.invoke("saveVehicle",[form({name:"Unauthorized"})],false);
  assert.equal(denied.body.includes('"ok":true'),false);
  assert.ok(denied.response.status>=400||denied.body.includes("session has expired")||denied.response.headers.get("x-action-redirect")?.includes("/login"));
  // Existing records require the local ownership code and explicit consent.
  await anonymous.fetch("/register");
  const infoPath=path.join(resolved,"security","first-account-code.txt");
  let ac;
  const registry=new Database(path.join(resolved,"security","accounts.sqlite"),{readonly:true});
  const firstAccount=!registry.prepare("SELECT id FROM local_accounts LIMIT 1").get();registry.close();
  if(firstAccount&&fs.existsSync(infoPath)) {
    ac={username:"test-owner-"+crypto.randomUUID().slice(0,8),password:"Disposable HTTP test passphrase!"};
    const input={...ac,displayName:"Test legacy owner",confirmPassword:ac.password};
    assert.equal((await a.auth("register",input)).status,400);
    const response=await a.auth("register",{...input,claimExisting:true,setupCode:fs.readFileSync(infoPath,"utf8")});assert.equal(response.status,200,await response.text());
    assert.ok((await a.data()).tables.vehicles.some(v=>v.name==="Legacy fixture"),"first owner must retain the existing workspace");
  } else ac=await a.create();
  const bc=await b.create();
  assert.equal((await b.data()).tables.vehicles.length,0,"new accounts must start empty");
  const vehicle=await a.invoke("saveVehicle",[form({name:"Account A vehicle",type:"Car",manufacturer:"",model:"",year:"",registration:"",registrationDate:"",purchaseDate:"",purchasePrice:"",fuelType:"Petrol",engineCc:"",notes:"",revision:0,odometer:"0",baselineDate:"2026-01-01",currentOdometerDate:"2026-01-01"})]);
  const data=await a.data();const categoryId=data.tables.expense_categories.find(c=>c.name==="Parking").id;
  const payment=form({vehicleId:vehicle.id,categoryId,title:"Account A receipt",amount:"100",occurredOn:"2026-01-02",odometer:"",paymentMethod:"Cash",submissionKey:crypto.randomUUID()});
  payment.set("attachment",new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6pWQAAAAASUVORK5CYII=","base64")],"receipt.png",{type:"image/png"}));
  const expense=await a.invoke("saveExpense",[payment]);
  const receipt=(await a.data()).tables.attachments.find(file=>file.expense_id===expense.id);
  assert.ok(receipt);assert.equal((await a.fetch("/api/attachments/"+receipt.id)).status,200);assert.equal((await b.fetch("/api/attachments/"+receipt.id)).status,404);
  assert.equal((await b.data()).tables.expenses.length,0);
  const unavailable=await(await b.fetch("/vehicles/"+vehicle.id)).text();
  // Next may have started streaming the shell before its not-found boundary runs.
  assert.equal(unavailable.includes("Account A vehicle"),false);
  assert.ok(unavailable.includes("That record isn"));
  const edit=await b.invoke("operate",["archive",vehicle.id],false);assert.ok(!edit.body.includes('"ok":true'));
  for(let i=0;i<5;i++){
    const [first,second]=await Promise.all([a.data(),b.data()]);assert.ok(first.tables.vehicles.some(v=>v.id===vehicle.id));assert.equal(second.tables.vehicles.length,0);
  }
  const exportB=await(await b.fetch("/api/data?preset=all")).text();assert.equal(exportB.includes("Account A receipt"),false);
  const emptyBackup=new FormData();emptyBackup.set("action","backup");
  const emptyResponse=await b.fetch("/api/data",{method:"POST",headers:{Origin:base},body:emptyBackup});assert.equal(emptyResponse.status,200);
  const emptyBytes=await emptyResponse.arrayBuffer();
  const inspect=new FormData();inspect.set("action","inspect");inspect.set("file",new File([emptyBytes],"b.vembak"));
  const inspected=await b.fetch("/api/data",{method:"POST",headers:{Origin:base},body:inspect});assert.equal(inspected.status,200);const emptyInfo=await inspected.json();assert.equal(emptyInfo.expenses,0);
  const restore=new FormData();restore.set("action","restore");restore.set("file",new File([emptyBytes],"b.vembak"));restore.set("checksum",emptyInfo.checksum);restore.set("confirmation","RESTORE");
  const restored=await b.fetch("/api/data",{method:"POST",headers:{Origin:base},body:restore});assert.equal(restored.status,200,await restored.text());
  assert.equal((await b.data()).tables.vehicles.length,0);
  assert.ok((await a.data()).tables.vehicles.some(v=>v.id===vehicle.id),"restoring B cannot replace A's dataset or account registry");
  const backup=new FormData();backup.set("action","backup");const snapshot=await a.fetch("/api/data",{method:"POST",headers:{Origin:base},body:backup});assert.equal(snapshot.status,200);
  const {gunzipSync}=require("node:zlib");const bundle=JSON.parse(gunzipSync(Buffer.from(await snapshot.arrayBuffer())));assert.equal(bundle.attachments.length,1);
  assert.equal(JSON.stringify((await a.data()).tables).includes("password_hash"),false);
  assert.equal((await b.auth("login",{username:bc.username,password:"wrong"})).status,400);
  assert.equal((await b.auth("logout")).status,200);assert.equal((await b.fetch("/api/data")).status,401);
  assert.equal((await b.auth("login",bc)).status,200);
  const noOrigin=await b.fetch("/api/auth/logout",{method:"POST"});assert.equal(noOrigin.status,400);
  const secondB=client(base);assert.equal((await secondB.auth("login",bc)).status,200);
  const change=await b.auth("password",{currentPassword:bc.password,password:"Replacement test passphrase!",confirmPassword:"Replacement test passphrase!"});assert.equal(change.status,200,await change.text());assert.equal((await b.fetch("/api/data")).status,401);
  assert.equal((await secondB.fetch("/api/data")).status,401,"changing a password revokes the account's other sessions too");
  assert.equal((await b.auth("login",bc)).status,400);assert.equal((await b.auth("login",{username:bc.username,password:"Replacement test passphrase!"})).status,200);
  assert.equal((await a.data()).tables.expenses.filter(e=>e.id===expense.id).length,1,"other account password changes must not affect account A");
  const db=new Database(path.join(resolved,"security","accounts.sqlite"));
  const stored=db.prepare("SELECT id,password_hash FROM local_accounts WHERE username=?").get(ac.username);assert.ok(stored.password_hash.startsWith("scrypt-v1$"));assert.equal(stored.password_hash.includes(ac.password),false);
  db.prepare("UPDATE local_sessions SET expires_at=0 WHERE account_id=?").run(stored.id);db.close();assert.equal((await a.fetch("/api/data")).status,401,"expired sessions must be rejected");
  for(let i=0;i<11;i++)await anonymous.auth("login",{username:"test-missing-account",password:"Wrong test password"});
  const limited=await anonymous.auth("login",{username:"test-missing-account",password:"Wrong test password"});assert.ok((await limited.json()).error.includes("Too many"));
  console.log("PASS: landing sections, anonymous page/API/action rejection, legacy ownership, two-account record/file/export isolation, concurrent requests, backup scope, sign-in/out, password/session revocation, expiration and rate limits.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
