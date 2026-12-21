"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDownUp, ChevronLeft, ChevronRight } from "lucide-react";
import type { LedgerRow } from "@/lib/services";
import type { Settings } from "@/lib/db/schema";
import { dateText, distance, money } from "@/lib/utils";
import { Button } from "./ui/button";
export function ExpenseTable({
  rows,
  settings: s,
  compact = false,
  server,
}: {
  rows: LedgerRow[];
  settings: Settings;
  compact?: boolean;
  server?: {
    page: number;
    size: number;
    total: number;
    sort: string;
    direction: string;
    query: string;
  };
}) {
  "use no memo";
  // TanStack Table v8 exposes mutable callbacks. Revisit when it supports React Compiler.
  // Keep this component uncompiled so sorting and pagination cannot become stale.
  const router = useRouter();
  function navigate(
    page: number,
    sort = server?.sort ?? "date",
    direction = server?.direction ?? "desc",
  ) {
    const params = new URLSearchParams(server?.query);
    params.set("page", String(page));
    params.set("sort", sort);
    params.set("direction", direction);
    router.push(`/history?${params}`);
  }
  const [sorting, setSorting] = useState<SortingState>([]);
  const columns: ColumnDef<LedgerRow>[] = [
    {
      id: "date",
      accessorFn: (r) => r.expense.occurredOn,
      header: "Date",
      cell: ({ row }) => dateText(row.original.expense.occurredOn, s.dateFormat),
    },
    {
      id: "title",
      accessorFn: (r) => r.expense.title,
      header: "Expense",
      cell: ({ row }) => (
        <Link className="table-title" href={`/expenses/${row.original.expense.id}`}>
          {row.original.expense.title}
          <small>{row.original.category.name}</small>
        </Link>
      ),
    },
    {
      id: "vehicle",
      accessorFn: (r) => r.vehicle.name,
      header: "Vehicle",
      cell: ({ row }) => (
        <Link href={`/vehicles/${row.original.vehicle.id}`}>{row.original.vehicle.name}</Link>
      ),
    },
    {
      id: "category",
      accessorFn: (r) => r.category.group,
      header: "Category",
      cell: ({ getValue }) => <span className={`badge ${getValue()}`}>{String(getValue())}</span>,
    },
    {
      id: "amount",
      accessorFn: (r) => r.expense.amountMinor,
      header: "Amount",
      cell: ({ getValue }) => (
        <strong className="amount">{money(Number(getValue()), s.currency, s.exponent)}</strong>
      ),
    },
    ...(!compact
      ? [
          {
            id: "odometer",
            header: "Odometer",
            accessorFn: (r: LedgerRow) => r.expense.odometerM,
            cell: ({ row }: { row: { original: LedgerRow } }) =>
              row.original.expense.odometerM === null
                ? "—"
                : distance(row.original.expense.odometerM, s.distanceUnit),
          } as ColumnDef<LedgerRow>,
        ]
      : []),
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Link
          className="text-link"
          aria-label={`View ${row.original.expense.title}`}
          href={`/expenses/${row.original.expense.id}`}
        >
          View →
        </Link>
      ),
    },
  ];
  // eslint-disable-next-line react-hooks/incompatible-library -- Explicitly uncompiled above for TanStack v8's mutable API; remove when compiler support lands.
  const table = useReactTable({
    data: rows,
    columns,
    state: {
      sorting: server ? [{ id: server.sort, desc: server.direction !== "asc" }] : sorting,
      ...(server ? { pagination: { pageIndex: server.page, pageSize: server.size } } : {}),
    },
    onSortingChange: (updater) => {
      if (!server) {
        setSorting(updater);
        return;
      }
      const next =
        typeof updater === "function"
          ? updater([{ id: server.sort, desc: server.direction !== "asc" }])
          : updater;
      navigate(0, next[0]?.id ?? "date", next[0]?.desc ? "desc" : "asc");
    },
    manualPagination: !!server,
    manualSorting: !!server,
    pageCount: server ? Math.max(1, Math.ceil(server.total / server.size)) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    initialState: { pagination: { pageSize: compact ? 5 : 25 } },
  });
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => (
                  <th key={h.id}>
                    {h.isPlaceholder ? null : h.column.getCanSort() ? (
                      <button onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <ArrowDownUp size={12} />
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id}>
                {r.getVisibleCells().map((c) => (
                  <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={columns.length} className="table-empty">
                  No expenses match this view. Add an expense or adjust your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!compact && (
        <div className="pagination">
          <span>
            {server?.total ?? rows.length} expense{(server?.total ?? rows.length) !== 1 ? "s" : ""}{" "}
            · Page {table.getState().pagination.pageIndex + 1} of{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <div>
            <Button
              variant="outline"
              size="icon"
              disabled={!table.getCanPreviousPage()}
              onClick={() => (server ? navigate(server.page - 1) : table.previousPage())}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={!table.getCanNextPage()}
              onClick={() => (server ? navigate(server.page + 1) : table.nextPage())}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
