import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace } from "@/lib/services";
import { PageHeader, Empty } from "@/components/shared";
import { ExpenseForm } from "@/components/forms";
import { randomUUID } from "node:crypto";
import { listTemplates } from "@/lib/recurring";
import { notFound } from "next/navigation";
async function NewExpense({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; vehicle?: string; reminder?: string; template?: string }>;
}) {
  const p = await searchParams;
  const w = workspace();
  const template = p.template ? listTemplates().find(t => t.id === p.template && !t.paused) : undefined;
  if (p.template && (!template || !w.vehicles.some(v => v.id === template.vehicleId && !v.archivedAt) || !w.categories.some(c => c.id === template.categoryId && !c.archivedAt))) notFound();
  const reminder = w.reminders.find((r) => r.id === p.reminder && !r.completedAt);
  return (
    <>
      <PageHeader
        title={
          template ? "Review recurring payment" : p.kind === "fuel"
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
          template={template}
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

export default withWorkspacePage(NewExpense);
