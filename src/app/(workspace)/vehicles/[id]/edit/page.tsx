import { withWorkspacePage } from "@/lib/workspace-page";
import { notFound } from "next/navigation";
import { workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { VehicleForm } from "@/components/forms";
async function EditVehicle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = workspace();
  const v = w.vehicles.find((v) => v.id === id);
  if (!v) notFound();
  return (
    <>
      <PageHeader title="Edit vehicle" description={v.name} />
      <VehicleForm vehicle={v} settings={w.settings} />
    </>
  );
}

export default withWorkspacePage(EditVehicle);
