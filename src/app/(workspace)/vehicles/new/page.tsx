import { workspace } from "@/lib/services";
import { PageHeader } from "@/components/shared";
import { VehicleForm } from "@/components/forms";
export default function NewVehicle() {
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
