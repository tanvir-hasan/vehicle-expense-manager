import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { validateLocalRequest } from "@/lib/security";
import { AuthForm } from "@/components/auth-form";
export const dynamic="force-dynamic";
export default async function Login({searchParams}:{searchParams:Promise<{changed?:string}>}) {
  await validateLocalRequest();
  if(await currentAccount()) redirect("/dashboard");
  const changed=(await searchParams).changed==="1";
  return <><span className="eyebrow">WELCOME BACK</span><h1>Open your workspace.</h1><p>{changed ? "Your password was changed. Sign in with your new password." : "Your vehicles, records and reminders are right where you left them."}</p><AuthForm mode="login"/></>;
}
