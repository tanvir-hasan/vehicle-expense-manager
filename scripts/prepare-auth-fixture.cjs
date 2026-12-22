// Creates a NEW disposable legacy dataset; never accepts an existing target directory.
const fs=require("node:fs");const path=require("node:path");
const Database=require("better-sqlite3");
fs.mkdirSync(".test-data",{recursive:true});
const root=fs.mkdtempSync(path.resolve(".test-data/auth-http-"));
fs.mkdirSync(path.join(root,"active","attachments"),{recursive:true});
const db=new Database(path.join(root,"active","vehicle-expenses.sqlite"));
db.exec(fs.readFileSync("drizzle/migrations/0000_initial.sql","utf8"));
db.exec("INSERT INTO app_settings VALUES(1,'Vehicle Expense Manager','BDT',2,'dd MMM yyyy','km','L','system','Cash',30,500000,1,1)");
db.exec("INSERT INTO vehicles(id,name,type,fuel_type,baseline_odometer_m,baseline_date,current_odometer_m,current_odometer_date,created_at,updated_at) VALUES('legacy-fixture','Legacy fixture','Car','Petrol',0,'2026-01-01',0,'2026-01-01',1,1)");
db.close();
fs.writeFileSync(".test-data/auth-http-root.txt",root);
console.log("Created disposable legacy fixture: "+root);
