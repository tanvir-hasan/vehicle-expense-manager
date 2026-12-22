import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace, ledger, parseFilters, fuelStats, totals } from "@/lib/services";
import { PageHeader, AddButton } from "@/components/shared";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { FiltersBar } from "@/components/filters";
import { ExpenseTable } from "@/components/expense-table";
import { money } from "@/lib/utils";
async function Fuel({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const w = workspace();
  const f = parseFilters(await searchParams);
  const rows = ledger({ ...f, group: "fuel" });
  return (
    <>
      <PageHeader
        title="Fuel log"
        description="Understand what powers your journeys, and what it costs."
        action={<AddButton href="/fuel/new" label="Add fuel log" />}
      />
      <FiltersBar vehicles={w.vehicles} filters={f} />
      <Card className="padded">
        <CardTitle>Fuel & energy at a glance</CardTitle>
        <p>
          Quantities are grouped by compatible fuel and unit. Efficiency is calculated for complete
          full-tank intervals within this scope.
        </p>
        <div className="fuel-stat-grid">
          {w.vehicles
            .filter((v) => !f.vehicle || v.id === f.vehicle)
            .map((v) => {
              const vr = rows.filter((r) => r.vehicle.id === v.id);
              const stats = fuelStats(vr);
              const streams = new Map<string, { q: number; a: number; unit: string }>();
              for (const r of vr) {
                if (!r.fuel) continue;
                const key = `${r.fuel.fuelType} · ${r.fuel.unit}`;
                const stream = streams.get(key) ?? { q: 0, a: 0, unit: r.fuel.unit };
                stream.q += r.fuel.quantityMilli;
                stream.a += r.expense.amountMinor;
                streams.set(key, stream);
              }
              return (
                <div className="fuel-stat" key={v.id}>
                  <h3>{v.name}</h3>
                  <strong>
                    {money(totals(vr).fuel, w.settings.currency, w.settings.exponent)}
                  </strong>
                  {[...streams].map(([key, s]) => {
                    const factor =
                      s.unit === "L"
                        ? w.settings.volumeUnit === "us_gal"
                          ? 3.785411784
                          : w.settings.volumeUnit === "imp_gal"
                            ? 4.54609
                            : 1
                        : 1;
                    const unit = factor === 1 ? s.unit : w.settings.volumeUnit;
                    return (
                      <p key={key}>
                        {key.split(" · ")[0]}: {(s.q / 1000 / factor).toFixed(2)} {unit}
                        <br />
                        <small>
                          Average price:{" "}
                          {money(
                            (s.a / (s.q / 1000)) * factor,
                            w.settings.currency,
                            w.settings.exponent,
                          )}{" "}
                          / {unit}
                        </small>
                      </p>
                    );
                  })}
                  <p>
                    {stats.kmPerL === null
                      ? "Efficiency unavailable: add consecutive full fills, complete history, and dated readings."
                      : `${stats.kmPerL.toFixed(2)} km/L · ${stats.distanceKm.toFixed(1)} km of valid intervals`}
                  </p>
                  {stats.fuelCostPerKmMinor !== null && (
                    <p>
                      Fuel cost:{" "}
                      {money(stats.fuelCostPerKmMinor, w.settings.currency, w.settings.exponent)} /
                      km
                    </p>
                  )}
                  {v.fuelType === "Electric" && (
                    <small>
                      kWh/100 km requires comparable state-of-charge boundaries; it is unavailable
                      for these charging logs.
                    </small>
                  )}
                </div>
              );
            })}
        </div>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Fuel purchases & charging</CardTitle>
        </CardHeader>
        <ExpenseTable rows={rows} settings={w.settings} />
      </Card>
    </>
  );
}

export default withWorkspacePage(Fuel);
