import { withWorkspacePage } from "@/lib/workspace-page";
import { notFound } from "next/navigation";
import { workspace } from "@/lib/services";
import { listTemplates } from "@/lib/recurring";
import { PageHeader } from "@/components/shared";
import { TemplateForm } from "@/components/forms";
async function EditTemplate({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const template = listTemplates().find(t => t.id === id);
    if (!template)
        notFound();
    return <><PageHeader title="Edit recurring expense" description="Changes apply to future entries. Recorded payments keep their original details."/><TemplateForm {...workspace()} template={template}/></>;
}

export default withWorkspacePage(EditTemplate);
