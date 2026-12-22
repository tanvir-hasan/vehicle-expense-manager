"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
type Status = {
    policy: {
        enabled: boolean;
        intervalHours: number;
        retention: number;
        lastSuccessAt: number | null;
        lastError: string | null;
    };
    files: {
        name: string;
        size: number;
    }[];
};
export function AutomaticBackups({ initial }: {
    initial: Status;
}) {
    const [status, setStatus] = useState(initial);
    const [enabled, setEnabled] = useState(initial.policy.enabled);
    const [interval, setIntervalHours] = useState(initial.policy.intervalHours);
    const [retention, setRetention] = useState(String(initial.policy.retention));
    const [pending, setPending] = useState(false);
    async function run(action: "save" | "run") { setPending(true); try {
        const response = await fetch("/api/backups/automatic", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, enabled, intervalHours: interval, retention: Number(retention) }) });
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error);
        setStatus(data);
        toast.success(action === "run" ? "Automatic backup created and verified." : "Backup preferences saved.");
    }
    catch (e) {
        toast.error(e instanceof Error ? e.message : "Backup operation failed.");
    }
    finally {
        setPending(false);
    } }
    return <Card className="padded"><h2>Automatic local backups</h2><p>Checks begin when you open the application and continue while its local server runs. A missed backup is created the next time you open it. No background Windows service or cloud account is required.</p><div className="form-grid"><label className="checkbox"><input type="checkbox" checked={enabled} disabled={pending} onChange={e => setEnabled(e.target.checked)}/>Enable automatic backups</label><label className="field">Frequency<select className="input" value={interval} disabled={pending} onChange={e => setIntervalHours(Number(e.target.value))}><option value={24}>Daily</option><option value={168}>Weekly</option></select></label><label className="field">Automatic backups to keep (1–90)<input className="input" type="number" min={1} max={90} value={retention} disabled={pending} onChange={e => setRetention(e.target.value)}/></label></div><div className="inline-actions"><Button disabled={pending} onClick={() => run("save")}>Save backup preferences</Button><Button variant="outline" disabled={pending || !status.policy.enabled} onClick={() => run("run")}>Create automatic backup now</Button></div><p className="hint">Last success: {status.policy.lastSuccessAt ? new Date(status.policy.lastSuccessAt).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "Not yet backed up"}. Automatic archives are stored under your data folder’s backups directory. Recovery and manual backups are never removed by retention.</p>{status.policy.lastError && <div className="error-banner" role="alert">Last backup error: {status.policy.lastError}</div>}<details><summary>Saved automatic backups ({status.files.length})</summary><div className="table-scroll"><table><thead><tr><th>Archive</th><th>Size</th><th>Download</th></tr></thead><tbody>{status.files.map(f => <tr key={f.name}><td>{f.name}</td><td>{(f.size / 1024).toFixed(1)} KiB</td><td><a className="text-link" href={`/api/backups/automatic?file=${encodeURIComponent(f.name)}`}>Download</a></td></tr>)}</tbody></table></div></details><p className="hint">Download an archive to inspect and restore it using Restore a backup below. Keep an additional copy outside this computer.</p></Card>;
}
