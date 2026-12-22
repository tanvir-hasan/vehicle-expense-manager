import { withWorkspacePage } from "@/lib/workspace-page";
import { workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { VehicleForm } from "@/components/forms";
function NewVehicle() {
  return (
    <>
      <PageHeader
        title="Add a vehicle"
        description="Your next chapter starts with a few details."
      />
      <VehicleForm settings={workspace().settings} />
    </>
  );
}

export default withWorkspacePage(NewVehicle);
