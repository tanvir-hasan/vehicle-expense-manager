import { workspace } from "@/lib/services";
import { PageHeader, Empty } from "@/components/shared";
import { ReminderForm } from "@/components/forms";
export default function ReminderNew() {
  const w = workspace();
  return (
    <>
      <PageHeader
        title="Schedule maintenance"
        description="Give your next service a place in the calendar."
      />
      {w.vehicles.some((v) => !v.archivedAt) ? <ReminderForm {...w} /> : <Empty />}
    </>
  );
}
