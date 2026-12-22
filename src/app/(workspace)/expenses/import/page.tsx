import { withWorkspacePage } from "@/lib/workspace-page";
import { PageHeader } from "@/components/shared";
import { CsvImport } from "@/components/csv-import";
import { workspace } from "@/lib/services";
function ImportPage() { const w = workspace(); return <><PageHeader title="Import CSV" description="Bring your history into one place, with a preview before every import."/><CsvImport vehicles={w.vehicles} settings={w.settings}/></>; }

export default withWorkspacePage(ImportPage);
