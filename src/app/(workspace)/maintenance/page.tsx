import { withWorkspacePage } from "@/lib/workspace-page";
import Link from "next/link";
import { workspace, ledger, parseFilters, totals } from "@/lib/services";
import { PageHeader, AddButton } from "@/components/shared";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FiltersBar } from "@/components/filters";
import { ExpenseTable } from "@/components/expense-table";
import { ReminderList } from "@/components/reminders";
import { money } from "@/lib/utils";
async function Maintenance({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const w = workspace();
  const f = parseFilters(await searchParams);
  const rows = ledger({ ...f, group: "maintenance" });
  const reminders = w.reminders.filter((r) => !f.vehicle || r.vehicleId === f.vehicle);
  return (
    <>
      <PageHeader
        title="Maintenance"
        description="A well-kept vehicle. A little more peace of mind."
        action={
          <div className="inline-actions">
            <Button asChild variant="outline">
              <Link href="/maintenance/new">Schedule maintenance</Link>
            </Button>
            <AddButton href="/maintenance/log" label="Log service" />
          </div>
        }
      />
      <FiltersBar vehicles={w.vehicles} filters={f} />
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Maintenance schedule</CardTitle>
            <p>Date and mileage targets use the latest recorded odometer, not a forecast.</p>
          </div>
        </CardHeader>
        <ReminderList
          reminders={reminders.filter((r) => !r.completedAt)}
          vehicles={w.vehicles}
          settings={w.settings}
        />
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Service history</CardTitle>
          <strong>{money(totals(rows).total, w.settings.currency, w.settings.exponent)}</strong>
        </CardHeader>
        <ExpenseTable rows={rows} settings={w.settings} />
      </Card>
      {reminders.some((r) => r.completedAt) && (
        <Card>
          <CardHeader>
            <CardTitle>Completed reminders</CardTitle>
          </CardHeader>
          <ReminderList
            reminders={reminders.filter((r) => r.completedAt)}
            vehicles={w.vehicles}
            settings={w.settings}
          />
        </Card>
      )}
    </>
  );
}

export default withWorkspacePage(Maintenance);
