import { accountRoute } from "@/lib/account-route";
import { NextResponse } from "next/server";
import { localRequest } from "@/lib/security";
import { createBackup, inspectBackup, restoreBackup, clearData } from "@/lib/backup";
import { workspace, ledger, parseFilters } from "@/lib/services";
import { csvCell } from "@/lib/calculations";
import { connection } from "@/lib/db";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handlePOST(request: Request) {
  try {
    await localRequest(true);
    const form = await request.formData();
    const action = form.get("action");
    if (action === "backup") {
      const data = await createBackup();
      return new Response(new Uint8Array(data), {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="vehicle-expenses-${new Date().toISOString().slice(0, 10)}.vembak"`,
          "Cache-Control": "no-store",
        },
      });
    }
    if (action === "clear") {
      if (form.get("confirmation") !== "CLEAR") throw new Error("Type CLEAR to confirm.");
      await clearData();
      return NextResponse.json({
        message: "Records cleared. Preferences kept and a recovery backup saved.",
      });
    }
    const file = form.get("file");
    if (!(file instanceof File) || file.size > 100 * 1024 * 1024)
      throw new Error("Choose a valid backup under 100 MiB.");
    const data = Buffer.from(await file.arrayBuffer());
    if (action === "inspect") return NextResponse.json(inspectBackup(data));
    if (action === "restore") {
      if (form.get("confirmation") !== "RESTORE") throw new Error("Type RESTORE to confirm.");
      await restoreBackup(data, String(form.get("checksum") ?? ""));
      return NextResponse.json({
        message: "Backup restored. A pre-restore copy is saved locally.",
      });
    }
    throw new Error("Unknown data operation.");
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Data operation failed." },
      { status: 400 },
    );
  }
}
async function handleGET(request: Request) {
  try {
    await localRequest();
    const url = new URL(request.url);
    if (url.searchParams.get("format") === "json") {
      const { sqlite } = connection();
      const tables = [
        "vehicles",
        "expense_categories",
        "expenses",
        "fuel_logs",
        "maintenance_records",
        "maintenance_reminders",
        "app_settings",
        "attachments", "recurring_templates", "recurring_occurrences", "import_batches", "backup_policy",
      ];
      return new Response(
        JSON.stringify(
          {
            format: "vehicle-expenses-data",
            version: 1,
            exportedAt: new Date().toISOString(),
            tables: Object.fromEntries(
              tables.map((t) => [t, sqlite.prepare(`SELECT * FROM ${t}`).all()]),
            ),
          },
          null,
          2,
        ),
        {
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": "attachment; filename=vehicle-expenses.json",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    const f = parseFilters(Object.fromEntries(url.searchParams));
    const s = workspace().settings;
    const csv = [
      [
        "Date",
        "Vehicle",
        "Expense",
        "Category",
        "Group",
        `Amount (${s.currency})`,
        "Odometer (m)",
        "Payment", "Fuel / energy", "Quantity", "Quantity unit", `Unit price (${s.currency})`, "Full tank", "Station", "Workshop", "Parts replaced", "Description", "History complete",
      ],
      ...ledger(f).map((r) => [
        r.expense.occurredOn,
        r.vehicle.name,
        r.expense.title,
        r.category.name,
        r.category.group,
        (r.expense.amountMinor / 10 ** s.exponent).toFixed(s.exponent),
        r.expense.odometerM ?? "",
        r.expense.paymentMethod,
        r.fuel?.fuelType??"", r.fuel?(r.fuel.quantityMilli/1000).toFixed(3):"", r.fuel?.unit??"", r.fuel?(r.fuel.unitPriceMicro/1000000).toFixed(6):"", r.fuel?(r.fuel.full?"Yes":"No"):"", r.fuel?.station??"", r.service?.workshop??"", r.service?.parts??"",
        r.expense.description??"", r.fuel?(r.fuel.valid?"Yes":"No"):"",
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    return new Response("\ufeff" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=vehicle-expenses.csv",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Export unavailable." }, { status: 400 });
  }
}

export const POST = accountRoute(handlePOST);
export const GET = accountRoute(handleGET);
