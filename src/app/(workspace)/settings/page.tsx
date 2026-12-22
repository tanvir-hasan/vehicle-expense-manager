import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { SettingsForm, CategoryForm } from "@/components/forms";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DataManagement } from "@/components/data-management";
import { connection, dbFile, dataRoot } from "@/lib/db";
import { AutomaticBackups } from "@/components/automatic-backups";
import { automaticStatus } from "@/lib/automatic-backups";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
function Settings() {
  const w = workspace();
  const sqlite = connection().sqlite;
  return (
    <>
      <PageHeader
        title="Settings"
        description="Make this workspace feel a little more like yours."
      />
      <SettingsForm settings={w.settings} />
      <Card className="padded"><h2>Account password</h2><p>Update your local account password. All sessions for this account will be signed out.</p><div style={{maxWidth:440}}><AuthForm mode="password"/></div></Card>
      <Card className="padded"><CardTitle>Bring your records with you</CardTitle><p>Import vehicles and expenses from CSV with column mapping, validation and duplicate checks.</p><Link className="text-link" href="/expenses/import">Import CSV →</Link></Card>
      <Card className="padded">
        <CardTitle>Custom categories</CardTitle>
        <p>Group membership stays fixed once a category is used. Archiving preserves history.</p>
        <CategoryForm />
        <div className="category-list">
          {w.categories.map((c) => (
            <div key={c.id}>
              <span>
                <strong>{c.name}</strong>
                <small>
                  {c.group}
                  {c.archivedAt ? " · Archived" : ""}
                </small>
              </span>
              <ConfirmAction
                action={c.archivedAt ? "restoreCategory" : "archiveCategory"}
                id={c.id}
                label={c.archivedAt ? "Restore" : "Archive"}
              />
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Local database</CardTitle>
          <span className="badge status-completed">SQLite · schema 2</span>
        </CardHeader>
        <dl className="details-list padded">
          <div>
            <dt>Database file</dt>
            <dd className="file-path">{dbFile()}</dd>
          </div>
          <div>
            <dt>Recovery backups</dt>
            <dd className="file-path">{dataRoot()}/backups</dd>
          </div>
          <div>
            <dt>Foreign keys</dt>
            <dd>{sqlite.pragma("foreign_keys", { simple: true }) ? "Enabled" : "Disabled"}</dd>
          </div>
          <div>
            <dt>Storage mode</dt>
            <dd>{String(sqlite.pragma("journal_mode", { simple: true })).toUpperCase()}</dd>
          </div>
        </dl>
      </Card>
      <AutomaticBackups initial={automaticStatus()}/>
      <DataManagement />
    </>
  );
}

export default withWorkspacePage(Settings);
