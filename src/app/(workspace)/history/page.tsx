import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace, ledger, parseFilters, ledgerSummary } from "@/lib/services";
import { PageHeader, AddButton } from "@/components/shared";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { FiltersBar } from "@/components/filters";
import { ExpenseTable } from "@/components/expense-table";
import { money } from "@/lib/utils";
import Link from "next/link";
import { Button } from "@/components/ui/button";
async function History({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const w = workspace();
  const params = await searchParams;
  const f = parseFilters(params);
  const summary = ledgerSummary(f);
  const size = 25;
  const requested = Number(params.page ?? 0);
  const page = Math.min(
    Math.max(0, Number.isSafeInteger(requested) ? requested : 0),
    Math.max(0, Math.ceil(summary.count / size) - 1),
  );
  const sort =
    typeof params.sort === "string" &&
    ["date", "title", "vehicle", "category", "amount", "odometer"].includes(params.sort)
      ? params.sort
      : "date";
  const direction = params.direction === "asc" ? "asc" : "desc";
  const rows = ledger(f, { page, size, sort, direction });
  const query = new URLSearchParams(
    Object.entries(f).filter((e): e is [string, string] => typeof e[1] === "string"),
  ).toString();
  return (
    <>
      <PageHeader
        title="Expense history"
        description="Every entry, organized. Every expense, accounted for."
        action={<div className="inline-actions"><Button asChild variant="outline"><Link href="/expenses/import">Import CSV</Link></Button><Button asChild variant="outline"><Link href="/expenses/recurring">Recurring expenses</Link></Button><AddButton /></div>}
      />
      <FiltersBar {...w} filters={f} search />
      <Card>
        <CardHeader>
          <CardTitle>
            All expenses <span className="count">{summary.count}</span>
          </CardTitle>
          <strong>{money(summary.amount, w.settings.currency, w.settings.exponent)}</strong>
        </CardHeader>
        <ExpenseTable
          rows={rows}
          settings={w.settings}
          server={{ page, size, total: summary.count, sort, direction, query }}
        />
      </Card>
    </>
  );
}

export default withWorkspacePage(History);
