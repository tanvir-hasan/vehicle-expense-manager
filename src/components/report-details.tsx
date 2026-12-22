import Link from "next/link";
import type { LedgerRow } from "@/lib/services";
import type { Settings } from "@/lib/db/schema";
import { fuelStreams } from "@/lib/reporting";
import { dateText, distance, money } from "@/lib/utils";
import { Card, CardHeader, CardTitle } from "./ui/card";

export function FuelReport({ rows, settings: s }: { rows: LedgerRow[]; settings: Settings }) {
  const streams = fuelStreams(rows);
  return <Card id="fuel-report"><CardHeader><div><CardTitle>Fuel & energy report</CardTitle><p>Weighted prices and quantities are kept separate for each vehicle, fuel and unit.</p></div></CardHeader><div className="table-scroll"><table><thead><tr><th>Vehicle</th><th>Fuel / energy</th><th>Purchases</th><th>Quantity</th><th>Average price / unit</th><th>Total cost</th></tr></thead><tbody>{streams.map((r,i)=>{
    const factor=r.unit==="L"?(s.volumeUnit==="us_gal"?3.785411784:s.volumeUnit==="imp_gal"?4.54609:1):1;
    const unit=factor===1?r.unit:s.volumeUnit;
    return <tr key={i}><td>{r.vehicle}</td><td>{r.fuel}</td><td>{r.count}</td><td>{(r.quantityMilli/1000/factor).toFixed(3)} {unit}</td><td>{money(r.averagePriceMinor*factor,s.currency,s.exponent)} / {unit}</td><td>{money(r.amountMinor,s.currency,s.exponent)}</td></tr>;
  })}{!streams.length&&<tr><td colSpan={6} className="table-empty">No fuel or charging records in this period.</td></tr>}</tbody></table></div></Card>;
}

export function MaintenanceTimeline({ rows, settings: s }: { rows: LedgerRow[]; settings: Settings }) {
  const services=rows.filter(r=>r.service);
  return <Card id="maintenance-timeline"><CardHeader><div><CardTitle>Maintenance timeline</CardTitle><p>Service visits, repairs and replaced parts, most recent first.</p></div></CardHeader><div className="table-scroll"><table><thead><tr><th>Date</th><th>Vehicle / service</th><th>Workshop</th><th>Parts replaced</th><th>Odometer</th><th>Cost</th></tr></thead><tbody>{services.map(r=><tr key={r.expense.id}><td>{dateText(r.expense.occurredOn,s.dateFormat)}</td><td><Link className="table-title" href={`/expenses/${r.expense.id}`}>{r.expense.title}<small>{r.vehicle.name}</small></Link></td><td>{r.service?.workshop??"—"}</td><td style={{whiteSpace:"normal",maxWidth:260}}>{r.service?.parts??"—"}</td><td>{r.expense.odometerM===null?"—":distance(r.expense.odometerM,s.distanceUnit)}</td><td>{money(r.expense.amountMinor,s.currency,s.exponent)}</td></tr>)}{!services.length&&<tr><td colSpan={6} className="table-empty">No service history in this period.</td></tr>}</tbody></table></div></Card>;
}

export function PrintableLedger({ rows, settings: s }: { rows: LedgerRow[]; settings: Settings }) {
  return <div className="print-only"><h2>Complete report ledger ({rows.length} entries)</h2><table><thead><tr><th>Date</th><th>Vehicle</th><th>Expense / category</th><th>Amount</th></tr></thead><tbody>{rows.map(r=><tr key={r.expense.id}><td>{dateText(r.expense.occurredOn,s.dateFormat)}</td><td>{r.vehicle.name}</td><td>{r.expense.title}<small>{r.category.name}</small></td><td>{money(r.expense.amountMinor,s.currency,s.exponent)}</td></tr>)}</tbody></table></div>;
}
