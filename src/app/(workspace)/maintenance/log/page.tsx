import { withWorkspacePage } from "@/lib/workspace-page";
import { redirect } from "next/navigation";
function LogMaintenance() {
  redirect("/expenses/new?kind=maintenance");
  return null;
}

export default withWorkspacePage(LogMaintenance);
