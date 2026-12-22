import { withWorkspacePage } from "@/lib/workspace-page";
import Link from "next/link";
import { ArrowRight, CarFront, CalendarDays, Plus, Fuel, Wrench } from "lucide-react";
import { workspace, ledger, totals, buckets, parseFilters } from "@/lib/services";
import { today } from "@/lib/calculations";
import { money, distance } from "@/lib/utils";
import { PageHeader, AddButton, Empty, SummaryCards } from "@/components/shared";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { FiltersBar } from "@/components/filters";
import { ExpenseChart, DistributionChart } from "@/components/charts";
import { ExpenseTable } from "@/components/expense-table";
import { ReminderList } from "@/components/reminders";
async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const w = workspace();
  const filters = parseFilters(await searchParams, true);
  const rows = ledger(filters);
  const sums = totals(rows);
  const active = w.vehicles.filter((v) => !v.archivedAt);
  const chart = buckets(
    rows,
    filters.from ?? rows.at(-1)?.expense.occurredOn ?? today().slice(0, 4) + "-01-01",
    filters.to ?? today(),
    filters.grouping,
  );
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="A little clarity for every kilometer ahead."
        action={<AddButton />}
      />
      {!w.vehicles.length ? (
        <>
          <SummaryCards totals={sums} settings={w.settings} />
          <Empty />
          <div className="onboarding-benefits">
            {[
              [Fuel, "Know where it goes", "See your spending and fuel habits in one place."],
              [Wrench, "Stay a step ahead", "Keep service dates and mileage targets in view."],
              [
                CarFront,
                "Every vehicle, together",
                "A separate history and a clearer picture for each vehicle.",
              ],
            ].map(([Icon, title, desc]) => {
              const Symbol = Icon as typeof Fuel;
              return (
                <div key={String(title)}>
                  <Symbol size={21} />
                  <h3>{String(title)}</h3>
                  <p>{String(desc)}</p>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <FiltersBar vehicles={w.vehicles} filters={filters} grouping />
          <SummaryCards totals={sums} settings={w.settings} />
          <div className="dashboard-grid">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Expense overview</CardTitle>
                  <p>Your spending over time</p>
                </div>
                <span className="badge neutral">
                  <CalendarDays size={13} />
                  {filters.preset === "year" ? "This year" : "Selected period"}
                </span>
              </CardHeader>
              <div className="chart-legend">
                {["Fuel", "Maintenance", "Other", "Total"].map((s, i) => (
                  <span key={s}>
                    <i style={{ background: ["#477fce", "#4caf91", "#a18ac8", "#223e65"][i] }} />
                    {s}
                  </span>
                ))}
              </div>
              <ExpenseChart
                data={chart}
                currency={w.settings.currency}
                exponent={w.settings.exponent}
              />
              <details className="chart-data">
                <summary>View chart data</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Fuel</th>
                      <th>Maintenance</th>
                      <th>Other</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chart.map((b) => (
                      <tr key={b.period}>
                        <td>{b.period}</td>
                        {[b.fuel, b.maintenance, b.other, b.total].map((n, i) => (
                          <td key={i}>{money(n, w.settings.currency, w.settings.exponent)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Upcoming maintenance</CardTitle>
                  <p>A little care goes a long way</p>
                </div>
                <Link href="/maintenance" aria-label="All maintenance">
                  <ArrowRight size={18} />
                </Link>
              </CardHeader>
              <ReminderList
                reminders={w.reminders
                  .filter(
                    (r) => !r.completedAt && (!filters.vehicle || r.vehicleId === filters.vehicle),
                  )
                  .slice(0, 3)}
                vehicles={w.vehicles}
                settings={w.settings}
                compact
              />
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Recent expenses</CardTitle>
                  <p>The latest entries in your ledger</p>
                </div>
                <Link className="text-link" href="/history">
                  View all <ArrowRight size={14} />
                </Link>
              </CardHeader>
              <ExpenseTable rows={rows.slice(0, 5)} settings={w.settings} compact />
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>My vehicles</CardTitle>
                <Link href="/vehicles" aria-label="All vehicles">
                  <ArrowRight size={18} />
                </Link>
              </CardHeader>
              <div className="vehicle-summary-list">
                {active
                  .filter((v) => !filters.vehicle || v.id === filters.vehicle)
                  .slice(0, 3)
                  .map((v) => (
                    <Link className="vehicle-summary" href={`/vehicles/${v.id}`} key={v.id}>
                      <span className="vehicle-symbol">
                        <CarFront size={24} />
                      </span>
                      <div>
                        <strong>{v.name}</strong>
                        <small>{v.registration ?? v.type}</small>
                        <small>
                          {distance(v.currentOdometerM, w.settings.distanceUnit)} ·{" "}
                          {money(
                            totals(rows.filter((r) => r.vehicle.id === v.id)).total,
                            w.settings.currency,
                            w.settings.exponent,
                          )}
                        </small>
                      </div>
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                <Link className="text-link" href="/vehicles/new">
                  <Plus size={15} /> Add another vehicle
                </Link>
              </div>
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Expense distribution</CardTitle>
                  <p>Every category in perspective</p>
                </div>
              </CardHeader>
              <DistributionChart
                values={sums}
                currency={w.settings.currency}
                exponent={w.settings.exponent}
              />
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Make your next entry</CardTitle>
              </CardHeader>
              <div className="quick-actions">
                <Link href="/fuel/new">
                  <Fuel size={21} />
                  <span>Add fuel log</span>
                  <ArrowRight size={16} />
                </Link>
                <Link href="/maintenance/log">
                  <Wrench size={21} />
                  <span>Log maintenance</span>
                  <ArrowRight size={16} />
                </Link>
                <Link href="/reports">
                  <CalendarDays size={21} />
                  <span>Explore reports</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

export default withWorkspacePage(Dashboard);
