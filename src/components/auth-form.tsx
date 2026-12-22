"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import styles from "./auth-form.module.css";
export function AuthForm({ mode, existing = false, setupFile }: { mode: "login" | "register" | "password"; existing?: boolean; setupFile?: string | null }) {
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [show, setShow] = useState(false);
  const register = mode === "register", change = mode === "password";
  return <form className={styles.form} onSubmit={async event => {
    event.preventDefault(); if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(data), claimExisting: data.get("claimExisting") === "on" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Please try again.");
      // Full navigation discards the previous account's client router cache.
      window.location.assign(change ? "/login?changed=1" : "/dashboard");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not connect. Your input is preserved; please retry."); setPending(false); }
  }}>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <fieldset disabled={pending} className={styles.fields}>
      {register && <label>Display name<input className="input" name="displayName" autoComplete="name" maxLength={80} required placeholder="What should we call you?" /></label>}
      {!change && <label>Username<input className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,39}" required placeholder="Your local username" /><small>{register ? "3–40 letters, numbers, dots, underscores or hyphens." : "Use the username you created on this computer."}</small></label>}
      {change && <label>Current password<input className="input" type="password" name="currentPassword" autoComplete="current-password" maxLength={128} required /></label>}
      <label htmlFor={`${mode}-password`}>{change ? "New password" : "Password"}</label><div className={styles.password}><input className="input" id={`${mode}-password`} type={show ? "text" : "password"} name="password" autoComplete={register || change ? "new-password" : "current-password"} minLength={register || change ? 12 : 1} maxLength={128} required /><button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
      {(register || change) && <><small>Use 12–128 characters. A memorable passphrase works well.</small><label>Confirm {change ? "new " : ""}password<input className="input" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label></>}
      {existing && <div className={styles.claim}><strong>An existing workspace is on this computer</strong><p>The first account will own its existing records, attachments and backups. Other accounts start empty.</p><p>Open this local file to get the one-time ownership code:</p><code>{setupFile}</code><label>Local setup code<input className="input" name="setupCode" autoComplete="off" required /></label><label className={styles.checkbox}><input name="claimExisting" type="checkbox" required />I own this existing workspace and want to associate it with this account.</label></div>}
      <button type="submit" className="button button-primary" disabled={pending}>{pending ? "Please wait…" : register ? "Create local account" : change ? "Change password & sign out" : "Sign in"}<ArrowRight size={16} /></button>
    </fieldset>
    {change ? <p className={styles.note}>Changing your password signs out every session for this account. Vehicle records stay in place.</p> : <><p className={styles.alternate}>{register ? "Already have an account?" : "New to this computer?"} <Link href={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link></p><p className={styles.note}><LockKeyhole size={13} /> Local accounts only. No email or cloud service required.</p></>}
  </form>;
}
