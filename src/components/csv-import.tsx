"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { parseCsv, autoMapping, csvFields, type CsvMapping, type CsvMode } from "@/lib/csv";
import type { ImportInput, ImportRow } from "@/lib/csv-import";
import type { Vehicle, Settings } from "@/lib/db/schema";
import { money } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card, CardHeader, CardTitle } from "./ui/card";
type Preview = {
    rows: ImportRow[];
    ready: number;
    duplicates: number;
    errors: number;
    fingerprint: string;
};
export function CsvImport({ vehicles, settings }: {
    vehicles: Vehicle[];
    settings: Settings;
}) {
    const [mode, setMode] = useState<CsvMode>("expenses");
    const [source, setSource] = useState("");
    const [headers, setHeaders] = useState<string[]>([]);
    const [mapping, setMapping] = useState<CsvMapping>({});
    const [delimiter, setDelimiter] = useState(",");
    const [unit, setUnit] = useState<ImportInput["odometerUnit"]>(settings.distanceUnit === "mi" ? "mi" : "km");
    const [vehicleId, setVehicleId] = useState("");
    const [preview, setPreview] = useState<Preview | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState<{
        imported: number;
        skipped: number;
    } | null>(null);
    const [page, setPage] = useState(0);
    const router = useRouter();
    function reset() { setPreview(null); setPage(0); setError(""); setResult(null); }
    async function load(file: File | undefined) { reset(); if (!file)
        return; setPending(true); try {
        if (file.size > 1048576)
            throw new Error("Choose a UTF-8 CSV file under 1 MiB.");
        const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        const parsed = parseCsv(text, delimiter);
        setSource(text);
        setHeaders(parsed.headers);
        const next = autoMapping(parsed.headers, mode);
        setMapping(next);
        if (next.odometer && /\(m\)/i.test(next.odometer))
            setUnit("m");
    }
    catch (e) {
        setSource("");
        setHeaders([]);
        setError(e instanceof Error ? e.message : "Could not read the CSV file.");
    }
    finally {
        setPending(false);
    } }
    async function run(action: "preview" | "commit") {
        setPending(true);
        setError("");
        try {
            const input: ImportInput = { mode, source, mapping, delimiter, odometerUnit: unit, vehicleId: vehicleId || undefined };
            const response = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, input, fingerprint: preview?.fingerprint }) });
            const data = await response.json();
            if (!response.ok)
                throw new Error(data.error ?? "Import failed.");
            if (action === "preview") {
                setPreview(data);
                setPage(0);
            }
            else {
                setResult(data);
                setPreview(null);
                toast.success(`${data.imported} rows imported; ${data.skipped} duplicates skipped.`);
                router.refresh();
            }
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "The request failed. Please retry.");
        }
        finally {
            setPending(false);
        }
    }
    return <div className="stack"><Card className="padded"><h2>1. Choose your file</h2><p>Import vehicles first, then their expenses. Nothing is written until you review and confirm. Receipts and vehicle images can be added afterwards.</p><div className="form-grid"><label className="field">Import type<select className="input" disabled={pending} value={mode} onChange={e => { const next = e.target.value as CsvMode; setMode(next); setMapping(autoMapping(headers, next)); reset(); }}><option value="expenses">Expenses, fuel and maintenance</option><option value="vehicles">Vehicles</option></select></label><label className="field">Delimiter<select className="input" disabled={pending} value={delimiter} onChange={e => { setDelimiter(e.target.value); setSource(""); setHeaders([]); setMapping({}); reset(); }}><option value=",">Comma</option><option value=";">Semicolon</option><option value={"\t"}>Tab</option></select></label><label className="field">CSV file<input className="input" type="file" accept=".csv,text/csv" disabled={pending} onChange={e => void load(e.currentTarget.files?.[0])}/><small>UTF-8, maximum 1 MiB and 1,000 rows. Dates must use YYYY-MM-DD.</small></label><label className="field">Odometer unit in this file<select className="input" disabled={pending} value={unit} onChange={e => { setUnit(e.target.value as ImportInput["odometerUnit"]); reset(); }}><option value="km">Kilometers</option><option value="mi">Miles</option><option value="m">Meters (application CSV exports)</option></select></label>{mode === "expenses" && <label className="field">Use one vehicle for the entire file (optional)<select className="input" disabled={pending} value={vehicleId} onChange={e => { setVehicleId(e.target.value); reset(); }}><option value="">Read the vehicle column</option>{vehicles.filter(v => !v.archivedAt).map(v => <option value={v.id} key={v.id}>{v.name} · {v.registration ?? v.id}</option>)}</select></label>}</div><p className="hint">Amounts are in {settings.currency}; no currency conversion is performed. Existing records are never overwritten. Exact matches are skipped; add an intentional matching payment manually.</p><a className="text-link" href={`/api/import?mode=${mode}`}>Download blank CSV headers →</a></Card>
    {!!headers.length && <Card className="padded"><h2>2. Map your columns</h2><p>Choose which column provides each field. Unmapped optional fields use safe defaults. Fuel rows require quantity and unit price; missing fill-history information is treated as incomplete.</p><div className="form-grid">{Object.entries(csvFields[mode]).map(([field, label]) => <label className="field" key={field}>{label}<select className="input" value={mapping[field] ?? ""} disabled={pending} onChange={e => { setMapping({ ...mapping, [field]: e.target.value }); reset(); }}><option value="">Not mapped</option>{headers.map(h => <option key={h} value={h}>{h}</option>)}</select></label>)}</div><div className="form-actions"><Button disabled={pending || !source} onClick={() => run("preview")}>{pending ? "Validating…" : "Validate & preview"}</Button></div></Card>}
    {error && <div role="alert" className="error-banner">{error}</div>}
    {preview && <Card><CardHeader><div><CardTitle>3. Review before importing</CardTitle><p>{preview.ready} ready · {preview.duplicates} duplicates skipped · {preview.errors} invalid</p></div></CardHeader><div className="table-scroll"><table><thead><tr><th>CSV row</th><th>Vehicle</th><th>{mode === "vehicles" ? "Vehicle name" : "Expense"}</th><th>Date</th><th>{mode === "vehicles" ? "Purchase price" : "Amount"}</th><th>Validation</th></tr></thead><tbody>{preview.rows.slice(page * 50, (page + 1) * 50).map(r => <tr key={r.line}><td>{r.line}</td><td>{r.vehicle}</td><td>{r.label}</td><td>{r.date}</td><td>{r.amountMinor === null ? "—" : money(r.amountMinor, settings.currency, settings.exponent)}</td><td style={{ whiteSpace: "normal", minWidth: 240 }}><span className={`badge ${r.status === "error" ? "status-overdue" : r.status === "duplicate" ? "neutral" : "status-completed"}`}>{r.status}</span><small>{r.message}</small></td></tr>)}</tbody></table></div><div className="pagination"><span>Page {page + 1} of {Math.ceil(preview.rows.length / 50)}</span><div><Button variant="outline" size="sm" disabled={pending || page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={pending || (page + 1) * 50 >= preview.rows.length} onClick={() => setPage(page + 1)}>Next</Button></div></div><div className="padded"><p>A complete recovery backup is saved first. All ready rows are imported together; any validation failure cancels the entire import.</p><Button disabled={pending || preview.errors > 0 || preview.ready === 0} onClick={() => run("commit")}>{pending ? "Importing safely…" : `Confirm import of ${preview.ready} rows`}</Button></div></Card>}
    {result && <Card className="padded"><h2>Import complete</h2><p>{result.imported} rows imported. {result.skipped} duplicates skipped.</p><Link className="text-link" href={mode === "vehicles" ? "/vehicles" : "/history"}>View {mode === "vehicles" ? "vehicles" : "expense history"} →</Link></Card>}
  </div>;
}
