import { redirect } from "next/navigation";
export default function FuelNew() {
  redirect("/expenses/new?kind=fuel");
}
