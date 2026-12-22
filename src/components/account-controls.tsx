"use client";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
export function AccountControls({name}:{name:string}) {
  const [pending,setPending]=useState(false);
  useEffect(()=>{
    const refresh=(event:PageTransitionEvent)=>{if(event.persisted) window.location.reload();};
    window.addEventListener("pageshow",refresh);
    return ()=>window.removeEventListener("pageshow",refresh);
  },[]);
  return <><span className="account-label" title={name}>{name}</span><button className="theme-toggle" title="Sign out" aria-label="Sign out" disabled={pending} onClick={async()=>{
    if(pending)return;setPending(true);
    try { const response=await fetch("/api/auth/logout",{method:"POST"});if(!response.ok)throw new Error();window.location.replace("/login"); }
    catch {toast.error("Could not sign out. Please retry.");setPending(false);}
  }}><LogOut size={17}/></button></>;
}
