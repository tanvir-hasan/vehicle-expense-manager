"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Upload, DatabaseBackup } from "lucide-react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
type Inspection = { vehicles: number; expenses: number; attachments: number; checksum: string };
export function DataManagement() {
  const [pending, setPending] = useState(false);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [clear, setClear] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();
  async function run(action: string) {
    setPending(true);
    try {
      const body = new FormData();
      body.set("action", action);
      if (action === "clear") body.set("confirmation", clear);
      if (action === "inspect" || action === "restore") {
        const f = file.current?.files?.[0];
        if (!f) throw new Error("Select a backup file first.");
        body.set("file", f);
        body.set("confirmation", confirmation);
        body.set("checksum", inspection?.checksum ?? "");
      }
      const response = await fetch("/api/data", { method: "POST", body });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error ?? "Operation failed.");
      }
      if (action === "backup") {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `vehicle-expenses-${new Date().toISOString().slice(0, 10)}.vembak`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Complete backup downloaded.");
      } else {
        const result = await response.json();
        if (action === "inspect") {
          setInspection(result);
          toast.success("Backup validated. Review the record counts before restoring.");
        } else {
          toast.success(result.message);
          setInspection(null);
          setConfirmation("");
          setClear("");
          router.refresh();
        }
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="data-management">
      <Card className="padded">
        <DatabaseBackup size={24} />
        <h2>Back up your workspace</h2>
        <p>
          A complete backup includes the database, preferences, vehicle images, and receipts. Keep a
          copy outside this computer.
        </p>
        <div className="inline-actions">
          <Button disabled={pending} onClick={() => run("backup")}>
            <Download size={16} />
            Download backup
          </Button>
          <Button variant="outline" asChild>
            <a href="/api/data?format=json">Export JSON</a>
          </Button>
        </div>
        <small>
          JSON exports contain records and attachment metadata. Use a complete backup to include
          files.
        </small>
      </Card>
      <Card className="padded">
        <Upload size={24} />
        <h2>Restore a backup</h2>
        <p>
          Inspect the file first. Restoring replaces the active dataset. A recovery backup is saved
          automatically before replacement.
        </p>
        <label className="field">
          Backup file (.vembak)
          <input
            ref={file}
            type="file"
            accept=".vembak"
            className="input"
            onChange={() => {
              setInspection(null);
              setConfirmation("");
            }}
          />
        </label>
        <Button variant="outline" disabled={pending} onClick={() => run("inspect")}>
          Inspect backup
        </Button>
        {inspection && (
          <div className="restore-review">
            <strong>Validated backup</strong>
            <p>
              {inspection.vehicles} vehicles · {inspection.expenses} expenses ·{" "}
              {inspection.attachments} attachments
            </p>
            <label className="field">
              Type RESTORE to replace this workspace
              <input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                className="input"
              />
            </label>
            <Button
              variant="destructive"
              disabled={pending || confirmation !== "RESTORE"}
              onClick={() => run("restore")}
            >
              Replace with this backup
            </Button>
          </div>
        )}
      </Card>
      <Card className="padded danger-zone">
        <h2>Clear application records</h2>
        <p>
          Removes vehicles, expenses, reminders, files and custom categories. General preferences
          are kept; standard categories are restored. A complete recovery backup is saved first.
        </p>
        <label className="field">
          Type CLEAR to confirm
          <input className="input" value={clear} onChange={(e) => setClear(e.target.value)} />
        </label>
        <Button
          variant="destructive"
          disabled={pending || clear !== "CLEAR"}
          onClick={() => run("clear")}
        >
          Clear records
        </Button>
      </Card>
    </div>
  );
}
