import { redirect } from "next/navigation";
export default function LogMaintenance() {
  redirect("/expenses/new?kind=maintenance");
}
