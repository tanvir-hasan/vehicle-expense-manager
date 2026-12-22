import { withWorkspacePage } from "@/lib/workspace-page";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { workspace } from "@/lib/services";
import { listTemplates } from "@/lib/recurring";
import { getDb } from "@/lib/db";
import { recurringOccurrences } from "@/lib/db/schema";
import { today } from "@/lib/calculations";
import { money } from "@/lib/utils";
import { PageHeader, AddButton, Empty } from "@/components/shared";
import { TemplateToggle } from "@/components/template-toggle";
import { Button } from "@/components/ui/button";
function RecurringExpenses() {
    const w = workspace();
    const templates = listTemplates();
    const history = getDb().select().from(recurringOccurrences).orderBy(desc(recurringOccurrences.completedAt)).limit(20).all();
    return <><PageHeader title="Recurring expenses" description="Fixed-cost templates. Every payment requires your review and confirmation." action={<AddButton href="/expenses/recurring/new" label="New template"/>}/>
    {!templates.length ? <Empty title="Organize your fixed costs" description="Prepare recurring insurance, parking or registration payments. Templates never create transactions automatically." href="/expenses/recurring/new" label="Create a template"/> : <section className="card padded"><div className="table-scroll"><table><thead><tr><th>Expense</th><th>Vehicle</th><th>Expected amount</th><th>Next unpaid date</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {templates.map(t => { const vehicle = w.vehicles.find(v => v.id === t.vehicleId); const category = w.categories.find(c => c.id === t.categoryId); const unavailable = !!vehicle?.archivedAt || !!category?.archivedAt; return <tr key={t.id}><td><strong>{t.title}</strong><div className="hint">{t.frequency} · {category?.name}</div></td><td>{vehicle?.name}{unavailable && <div className="hint">Vehicle or category archived</div>}</td><td>{money(t.amountMinor, w.settings.currency, w.settings.exponent)}</td><td>{t.nextDueDate}</td><td>{t.paused ? "Paused" : unavailable ? "Unavailable" : t.nextDueDate <= today() ? "Due" : "Upcoming"}</td><td><div className="inline-actions">{!t.paused && !unavailable && <Button asChild><Link href={`/expenses/new?template=${t.id}`}>Review payment</Link></Button>}<Button asChild variant="outline"><Link href={`/expenses/recurring/${t.id}/edit`}>Edit</Link></Button><TemplateToggle id={t.id} revision={t.revision} paused={t.paused}/></div></td></tr>; })}
    </tbody></table></div><p className="hint">Confirm each missed occurrence separately. Pause a template to stop reminders. Templates and their recorded payments remain linked for an audit trail; correct a recorded payment by editing it.</p></section>}
    {!!history.length && <section className="card padded"><h2>Recently confirmed payments</h2><div className="table-scroll"><table><thead><tr><th>Template</th><th>Occurrence due</th><th>Payment</th></tr></thead><tbody>{history.map(h => <tr key={`${h.templateId}:${h.dueOn}`}><td>{templates.find(t => t.id === h.templateId)?.title}</td><td>{h.dueOn}</td><td><Link href={`/expenses/${h.expenseId}`}>View recorded payment</Link></td></tr>)}</tbody></table></div></section>}
  </>;
}

export default withWorkspacePage(RecurringExpenses);
