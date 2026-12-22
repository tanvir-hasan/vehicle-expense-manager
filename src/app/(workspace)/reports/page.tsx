import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace, ledger, parseFilters, totals, buckets, fuelStats } from "@/lib/services";
import { PageHeader, SummaryCards } from "@/components/shared";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FiltersBar } from "@/components/filters";
import { ExpenseChart, DistributionChart } from "@/components/charts";
import { ExpenseTable } from "@/components/expense-table";
import { PrintButton } from "@/components/print-button";
import { money } from "@/lib/utils";
import { today } from "@/lib/calculations";
import { operatingCost } from "@/lib/reporting";
import { FuelReport, MaintenanceTimeline, PrintableLedger } from "@/components/report-details";
async function Reports({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const w = workspace();
  const f = parseFilters(await searchParams, true);
  const rows = ledger(f);
  const sums = totals(rows);
  const chart = buckets(
    rows,
    f.from ?? rows.at(-1)?.expense.occurredOn ?? today().slice(0, 4) + "-01-01",
    f.to ?? today(),
    f.grouping,
  );
  const query = new URLSearchParams(
    Object.entries(f).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  return (
    <>
      <PageHeader
        title="Reports & analytics"
        description="The bigger picture, grounded in your own records."
        action={
          <div className="inline-actions no-print">
            <Button asChild variant="outline">
              <a href={`/api/data?${query}`}>Export CSV</a>
            </Button>
            <PrintButton />
          </div>
        }
      />
      <div className="no-print">
        <FiltersBar {...w} filters={f} grouping groupFilter />
      </div>
      <p className="report-scope">
        Reporting period: {f.from ?? "Beginning of records"} — {f.to ?? today()} ·{" "}
        {f.vehicle ? w.vehicles.find((v) => v.id === f.vehicle)?.name : "All vehicles"} ·{" "}
        {w.settings.currency}
      </p>
      <SummaryCards totals={sums} settings={w.settings} />
      <div className="report-grid">
        <Card>
          <CardHeader>
            <CardTitle>Spending over time</CardTitle>
          </CardHeader>
          <ExpenseChart
            data={chart}
            currency={w.settings.currency}
            exponent={w.settings.exponent}
          />
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By expense group</CardTitle>
          </CardHeader>
          <DistributionChart
            values={sums}
            currency={w.settings.currency}
            exponent={w.settings.exponent}
          />
        </Card>
      </div>
      <FuelReport rows={rows} settings={w.settings} />
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Vehicle comparison</CardTitle>
            <p>
              Operating cost excludes purchase price. Fuel metrics use only complete intervals
              within this report.
            </p>
          </div>
        </CardHeader>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Fuel</th>
                <th>Maintenance</th>
                <th>Other</th>
                <th>Total</th>
                <th>Efficiency</th>
                <th>Fuel cost / km</th>
                <th>{f.group||f.category?"Selected spending / km":"Operating cost / km"}</th>
              </tr>
            </thead>
            <tbody>
              {w.vehicles
                .filter((v) => !f.vehicle || v.id === f.vehicle)
                .map((v) => {
                  const vr = rows.filter((r) => r.vehicle.id === v.id);
                  const t = totals(vr);
                  const fs = fuelStats(vr);
                  const cost = operatingCost(vr);
                  return (
                    <tr key={v.id}>
                      <td>
                        <strong>{v.name}</strong>
                        <small>{v.archivedAt ? "Archived" : "Active"}</small>
                      </td>
                      {[t.fuel, t.maintenance, t.other, t.total].map((n, i) => (
                        <td key={i}>{money(n, w.settings.currency, w.settings.exponent)}</td>
                      ))}
                      <td>
                        {fs.kmPerL === null ? "Insufficient data" : `${fs.kmPerL.toFixed(2)} km/L`}
                      </td>
                      <td>
                        {fs.fuelCostPerKmMinor===null?"Insufficient data":money(fs.fuelCostPerKmMinor,w.settings.currency,w.settings.exponent)}
                      </td>
                      <td>
                        {cost ? (
                          <>
                            {money(
                              cost.costPerKmMinor,
                              w.settings.currency,
                              w.settings.exponent,
                            )}
                            <small>
                              {cost.from} (exclusive) – {cost.to} ·{" "}
                              {cost.km.toFixed(1)} km · {cost.excluded} entries excluded
                            </small>
                          </>
                        ) : (
                          "Insufficient dated distance coverage"
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="report-grid">
        <Card>
          <CardHeader>
            <CardTitle>Period breakdown</CardTitle>
          </CardHeader>
          <div className="table-scroll">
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
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Category breakdown</CardTitle>
          </CardHeader>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Entries</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {w.categories
                  .map((c) => ({ c, rs: rows.filter((r) => r.category.id === c.id) }))
                  .filter((v) => v.rs.length)
                  .map(({ c, rs }) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{rs.length}</td>
                      <td>{money(totals(rs).total, w.settings.currency, w.settings.exponent)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <MaintenanceTimeline rows={rows} settings={w.settings} />
      <Card className="no-print">
        <CardHeader>
          <CardTitle>Report ledger</CardTitle>
        </CardHeader>
        <ExpenseTable rows={rows} settings={w.settings} />
      </Card>
      <PrintableLedger rows={rows} settings={w.settings} />
      <p className="hint">
        Missing fuel/charging observations are excluded from efficiency metrics. No consumption
        predictions are generated.
      </p>
    </>
  );
}

export default withWorkspacePage(Reports);
