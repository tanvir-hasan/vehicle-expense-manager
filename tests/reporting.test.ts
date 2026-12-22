import { test } from "node:test";
import assert from "node:assert/strict";
import { fuelStreams, operatingCost } from "../src/lib/reporting.ts";
import type { LedgerRow } from "../src/lib/services.ts";
function row(date:string,odometer:number|null,amount:number,vehicle="v1",fuel:LedgerRow["fuel"]=null):LedgerRow{
  return {expense:{occurredOn:date,odometerM:odometer,amountMinor:amount},vehicle:{id:vehicle,name:vehicle},fuel} as LedgerRow;
}
test("fuel reports weight purchase price and separate vehicle, fuel and quantity dimensions",()=>{
  const petrol={fuelType:"Petrol",unit:"L",quantityMilli:10000} as NonNullable<LedgerRow["fuel"]>;
  const electricity={fuelType:"Electricity",unit:"kWh",quantityMilli:5000} as NonNullable<LedgerRow["fuel"]>;
  const result=fuelStreams([row("2026-01-01",0,100000,"v1",petrol),row("2026-01-02",100000,240000,"v1",{...petrol,quantityMilli:20000}),row("2026-01-03",200000,10000,"v1",electricity),row("2026-01-03",200000,100000,"v2",petrol)]);
  assert.equal(result.length,3);assert.equal(result[0]?.quantityMilli,30000);assert.equal(result[0]?.amountMinor,340000);assert.equal(result[0]?.averagePriceMinor,340000/30);assert.equal(result[0]?.count,2);
});
test("operating cost includes only spending inside disclosed distance coverage",()=>{
  const result=operatingCost([row("2026-01-10",1400000,300000),row("2026-01-01",1000000,200000),row("2026-01-05",null,100000),row("2026-01-15",null,500000)]);
  assert.equal(result?.km,400);assert.equal(result?.amountMinor,400000);assert.equal(result?.costPerKmMinor,1000);assert.equal(result?.excluded,2);assert.equal(result?.from,"2026-01-01");assert.equal(result?.to,"2026-01-10");
});
test("operating costs reject missing, zero, same-day and mixed-vehicle distance coverage",()=>{
  assert.equal(operatingCost([]),null);assert.equal(operatingCost([row("2026-01-01",null,100)]),null);assert.equal(operatingCost([row("2026-01-01",1000,100),row("2026-01-02",1000,100)]),null);assert.equal(operatingCost([row("2026-01-01",1000,100),row("2026-01-01",2000,100)]),null);assert.equal(operatingCost([row("2026-01-01",1000,100),row("2026-01-02",2000,100,"v2")]),null);
});
