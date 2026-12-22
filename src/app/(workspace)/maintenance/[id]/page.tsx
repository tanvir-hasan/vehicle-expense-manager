import { withWorkspacePage } from "@/lib/workspace-page";
import { notFound } from "next/navigation";
import { workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { ReminderForm } from "@/components/forms";
import { ReminderList } from "@/components/reminders";
async function ReminderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = workspace();
  const reminder = w.reminders.find((r) => r.id === id);
  if (!reminder) notFound();
  return (
    <>
      <PageHeader title={reminder.title} description="Maintenance schedule" />
      {reminder.completedAt ? (
        <ReminderList reminders={[reminder]} {...{ vehicles: w.vehicles, settings: w.settings }} />
      ) : (
        <ReminderForm {...w} reminder={reminder} />
      )}
    </>
  );
}

export default withWorkspacePage(ReminderDetail);
