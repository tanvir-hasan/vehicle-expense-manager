import { withWorkspacePage } from "@/lib/workspace-page";
import { redirect } from "next/navigation";
function FuelNew() {
  redirect("/expenses/new?kind=fuel");
  return null;
}

export default withWorkspacePage(FuelNew);
