import { withWorkspacePage } from "@/lib/workspace-page";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { workspace, ledger } from "@/lib/services";
import { getDb } from "@/lib/db";
import { attachments } from "@/lib/db/schema";
import { PageHeader } from "@/components/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { dateText, distance, money } from "@/lib/utils";
async function ExpenseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = workspace();
  const r = ledger().find((r) => r.expense.id === id);
  if (!r) notFound();
  const e = r.expense;
  const files = getDb().select().from(attachments).where(eq(attachments.expenseId, id)).all();
  return (
    <>
      <PageHeader
        title={e.title}
        description={`${r.vehicle.name} · ${dateText(e.occurredOn, w.settings.dateFormat)}`}
        action={
          <Button asChild variant="outline">
            <Link href={`/expenses/${id}/edit`}>Edit expense</Link>
          </Button>
        }
      />
      <Card className="padded detail-card">
        <span className={`badge ${r.category.group}`}>{r.category.name}</span>
        <h2 className="expense-amount">
          {money(e.amountMinor, w.settings.currency, w.settings.exponent)}
        </h2>
        <dl className="details-list">
          {[
            ["Vehicle", r.vehicle.name],
            ["Date", dateText(e.occurredOn, w.settings.dateFormat)],
            ["Payment", e.paymentMethod],
            [
              "Odometer",
              e.odometerM === null
                ? "Not recorded"
                : distance(e.odometerM, w.settings.distanceUnit),
            ],
            ...(r.fuel
              ? [
                  ["Fuel", r.fuel.fuelType],
                  ["Quantity", `${r.fuel.quantityMilli / 1000} ${r.fuel.unit}`],
                  [
                    "Unit price",
                    `${r.fuel.unitPriceMicro / 1000000} ${w.settings.currency} / ${r.fuel.unit}`,
                  ],
                  ["Station", r.fuel.station ?? "Not recorded"],
                  ["Full tank", r.fuel.full ? "Yes" : "No"],
                  ["History complete", r.fuel.valid ? "Yes" : "No"],
                ]
              : []),
            ...(r.service
              ? [
                  ["Workshop", r.service.workshop ?? "Not recorded"],
                  ["Parts replaced", r.service.parts ?? "None recorded"],
                ]
              : []),
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {e.description && <p className="preserve-space">{e.description}</p>}
        <h3>Receipts</h3>
        {files.length ? (
          files.map((a) => (
            <div className="attachment-row" key={a.id}>
              <a className="text-link" href={`/api/attachments/${a.id}?download=1`}>
                {a.originalName} ↗
              </a>
              <ConfirmAction
                action="deleteAttachment"
                id={a.id}
                label="Remove receipt"
                description="Permanently remove this receipt attachment? The expense will remain."
              />
            </div>
          ))
        ) : (
          <p>No receipts attached.</p>
        )}
        <hr />
        <ConfirmAction
          action="deleteExpense"
          id={id}
          label="Delete expense"
          description={`Permanently delete ${e.title} and its receipts? Linked maintenance reminders must be removed first.`}
          redirectTo="/history"
        />
      </Card>
    </>
  );
}

export default withWorkspacePage(ExpenseDetail);
