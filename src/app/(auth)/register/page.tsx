import { redirect } from "next/navigation";
import { currentAccount, registrationInfo } from "@/lib/auth";
import { validateLocalRequest } from "@/lib/security";
import { AuthForm } from "@/components/auth-form";
export const dynamic="force-dynamic";
export default async function Register() {
  await validateLocalRequest();
  if(await currentAccount()) redirect("/dashboard");
  return <><span className="eyebrow">A SPACE OF YOUR OWN</span><h1>Start with a little clarity.</h1><p>Create a local account with its own vehicles, expenses and files. Your account works on this computer only.</p><AuthForm mode="register" {...registrationInfo()}/></>;
}
