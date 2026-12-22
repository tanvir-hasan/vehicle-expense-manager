import { withWorkspacePage } from "@/lib/workspace-page";
import { notFound } from "next/navigation";
import { ledger, workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { ExpenseForm } from "@/components/forms";
async function EditExpense({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = ledger().find((r) => r.expense.id === id);
  if (!row) notFound();
  return (
    <>
      <PageHeader title="Edit expense" description={row.expense.title} />
      <ExpenseForm {...workspace()} row={row} submissionKey={row.expense.submissionKey} />
    </>
  );
}

export default withWorkspacePage(EditExpense);
