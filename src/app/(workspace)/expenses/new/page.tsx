import { workspace } from "@/lib/services";
import { PageHeader, Empty } from "@/components/shared";
import { ExpenseForm } from "@/components/forms";
import { randomUUID } from "node:crypto";
export default async function NewExpense({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; vehicle?: string; reminder?: string }>;
}) {
  const p = await searchParams;
  const w = workspace();
  const reminder = w.reminders.find((r) => r.id === p.reminder && !r.completedAt);
  return (
    <>
      <PageHeader
        title={
          p.kind === "fuel"
            ? "Add fuel log"
            : p.kind === "maintenance"
              ? "Log maintenance"
              : "Add expense"
        }
        description="Keep the details now. See the bigger picture later."
      />
      {w.vehicles.some((v) => !v.archivedAt) ? (
        <ExpenseForm
          {...w}
          submissionKey={randomUUID()}
          kind={p.kind}
          vehicleId={p.vehicle}
          reminder={reminder}
        />
      ) : (
        <Empty
          title="Start with an active vehicle"
          description="Add your first vehicle, or restore an archived one, before recording an expense."
        />
      )}
    </>
  );
}
