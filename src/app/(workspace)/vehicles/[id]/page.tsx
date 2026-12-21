import Link from "next/link";
import { notFound } from "next/navigation";
import { workspace, ledger, totals, fuelStats, buckets } from "@/lib/services";
import { money, distance, dateText } from "@/lib/utils";
import { today } from "@/lib/calculations";
import { PageHeader, AddButton, SummaryCards } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ExpenseTable } from "@/components/expense-table";
import { ExpenseChart } from "@/components/charts";
import { ReminderList } from "@/components/reminders";
import { ConfirmAction } from "@/components/confirm-action";
import { getDb } from "@/lib/db";
import { attachments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
export default async function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = workspace();
  const v = w.vehicles.find((v) => v.id === id);
  if (!v) notFound();
  const rows = ledger({ vehicle: id });
  const sums = totals(rows);
  const fuel = fuelStats(rows);
  const images = getDb().select().from(attachments).where(eq(attachments.vehicleId, id)).all();
  return (
    <>
      <PageHeader
        title={v.name}
        description={[v.type, v.registration, v.fuelType, v.archivedAt ? "Archived" : "Active"]
          .filter(Boolean)
          .join(" · ")}
        action={
          <div className="inline-actions">
            <Button asChild variant="outline">
              <Link href={`/vehicles/${id}/edit`}>Edit vehicle</Link>
            </Button>
            {!v.archivedAt && <AddButton href={`/expenses/new?vehicle=${id}`} />}
          </div>
        }
      />
      <SummaryCards totals={sums} settings={w.settings} />
      <div className="detail-grid">
        <Card className="padded">
          <CardTitle>Vehicle information</CardTitle>
          {images.map((a) => (
            <div key={a.id}>
              {/* Private no-store uploads have unknown dimensions; preserve natural image sizing. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="vehicle-detail-image" src={`/api/attachments/${a.id}`} alt={v.name} />
              <ConfirmAction action="deleteAttachment" id={a.id} label="Remove image" />
            </div>
          ))}
          <dl className="details-list">
            {[
              [
                "Manufacturer / model",
                [v.manufacturer, v.model, v.year].filter(Boolean).join(" ") || "—",
              ],
              ["Registration", v.registration ?? "—"],
              [
                "Registration date",
                v.registrationDate ? dateText(v.registrationDate, w.settings.dateFormat) : "—",
              ],
              [
                "Purchase date",
                v.purchaseDate ? dateText(v.purchaseDate, w.settings.dateFormat) : "—",
              ],
              [
                "Purchase price",
                v.purchasePriceMinor === null
                  ? "Not recorded"
                  : money(v.purchasePriceMinor, w.settings.currency, w.settings.exponent),
              ],
              ["Engine capacity", v.engineCc ? `${v.engineCc} cc` : "—"],
              ["Current odometer", distance(v.currentOdometerM, w.settings.distanceUnit)],
              ["Reading date", dateText(v.currentOdometerDate, w.settings.dateFormat)],
              [
                "Tracking baseline",
                `${distance(v.baselineOdometerM, w.settings.distanceUnit)} · ${v.baselineDate}`,
              ],
              [
                "Lifetime ownership cost",
                `${money(sums.total + (v.purchasePriceMinor ?? 0), w.settings.currency, w.settings.exponent)}${v.purchasePriceMinor === null ? " (purchase price missing)" : ""}`,
              ],
              [
                "Fuel efficiency",
                fuel.kmPerL === null
                  ? "Insufficient complete full-tank intervals"
                  : `${fuel.kmPerL.toFixed(2)} km/L`,
              ],
              [
                "Fuel cost / km",
                fuel.fuelCostPerKmMinor === null
                  ? "Insufficient data"
                  : money(fuel.fuelCostPerKmMinor, w.settings.currency, w.settings.exponent),
              ],
            ].map(([k, value]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {v.notes && <p className="preserve-space">{v.notes}</p>}
          <div className="inline-actions">
            <ConfirmAction
              action={v.archivedAt ? "restore" : "archive"}
              id={id}
              label={v.archivedAt ? "Restore vehicle" : "Archive vehicle"}
            />
            <ConfirmAction
              action="deleteVehicle"
              id={id}
              label="Delete vehicle"
              description="Permanent deletion is allowed only for vehicles without expenses or reminders. Archiving preserves history."
              redirectTo="/vehicles"
            />
          </div>
        </Card>
        <div className="stack">
          <Card>
            <CardHeader>
              <CardTitle>Expense trend</CardTitle>
            </CardHeader>
            <ExpenseChart
              data={buckets(
                rows,
                rows.at(-1)?.expense.occurredOn ?? today().slice(0, 4) + "-01-01",
                today(),
              )}
              currency={w.settings.currency}
              exponent={w.settings.exponent}
            />
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Maintenance ahead</CardTitle>
              <Link className="text-link" href="/maintenance/new">
                Schedule →
              </Link>
            </CardHeader>
            <ReminderList
              reminders={w.reminders.filter((r) => r.vehicleId === id && !r.completedAt)}
              vehicles={w.vehicles}
              settings={w.settings}
            />
          </Card>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Expense & maintenance history</CardTitle>
          <Link className="text-link" href={`/fuel?vehicle=${id}`}>
            Fuel analytics →
          </Link>
        </CardHeader>
        <ExpenseTable rows={rows} settings={w.settings} />
      </Card>
    </>
  );
}
