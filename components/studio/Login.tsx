"use client";

import { useActionState, type FormEvent } from "react";
import { login } from "@/app/studio/actions";

/** Shows the code the way Google Authenticator does: 123 456. */
function groupCode(e: FormEvent<HTMLInputElement>) {
  const el = e.currentTarget, digits = el.value.replace(/\D/g, "").slice(0, 6);
  const next = digits.length > 3 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits;
  if (next === el.value) return;
  // keep the cursor after the same digit
  const before = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, "").length;
  el.value = next;
  const at = Math.min(next.length, before > 3 ? before + 1 : before);
  el.setSelectionRange(at, at);
}

export default function Login({ configured, needsKey, needsCode, updated }: { configured: boolean; needsKey: boolean; needsCode: boolean; updated: boolean }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <main className="studio-login">
      <form action={action} className="login-card">
        <span className="s-mono">Studio</span>
        <h1>Restricted area</h1>
        {!configured && (
          <p className="s-warn">Studio isn&apos;t set up yet. In the project folder, run npm run setup-studio, then paste the value it gives you into Vercel again.</p>
        )}
        {updated && !state?.error && <p className="s-warn" role="status">The site was just updated, so this page was refreshed. Please sign in again.</p>}
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {needsKey && <label>Secret key<input name="secret" type="password" autoComplete="off" required /></label>}
        {needsCode && <label>Authenticator code<input name="code" className="s-code" inputMode="numeric" pattern="[0-9]{3} ?[0-9]{3}" title="The 6 digits from your authenticator app" placeholder="123 456" autoComplete="one-time-code" onInput={groupCode} required /></label>}
        <button type="submit" disabled={pending || !configured}>{pending ? "Checking…" : "Unlock"}</button>
        <p className="s-forgot">Locked out? In the project folder, run <code>npm run setup-studio</code> to make a new login.</p>
        {state?.error && <p className="s-error" role="alert">{state.error}</p>}
      </form>
    </main>
  );
}
