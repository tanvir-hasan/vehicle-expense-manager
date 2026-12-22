import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace } from "@/lib/services";
import { PageHeader, Empty } from "@/components/shared";
import { TemplateForm } from "@/components/forms";
function NewTemplate() {
    const w = workspace();
    return <><PageHeader title="New recurring expense" description="Prepare insurance, parking and other fixed costs for review."/>
    {w.vehicles.some(v => !v.archivedAt) ? <TemplateForm {...w}/> : <Empty />}</>;
}

export default withWorkspacePage(NewTemplate);
