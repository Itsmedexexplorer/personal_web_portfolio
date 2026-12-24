"use client";

import { useActionState } from "react";
import { login } from "@/app/studio/actions";

export default function Login({ configured, needsKey, needsCode }: { configured: boolean; needsKey: boolean; needsCode: boolean }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <main className="studio-login">
      <form action={action} className="login-card">
        <span className="s-mono">Studio</span>
        <h1>Restricted area</h1>
        {!configured && (
          <p className="s-warn">Studio isn&apos;t set up yet. In the project folder, run npm run setup-studio -- --vercel.</p>
        )}
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {needsKey && <label>Secret key<input name="secret" type="password" autoComplete="off" required /></label>}
        {needsCode && <label>Authenticator code<input name="code" inputMode="numeric" pattern="[0-9 ]{6,7}" autoComplete="one-time-code" required /></label>}
        <button type="submit" disabled={pending || !configured}>{pending ? "Checking…" : "Unlock"}</button>
        <p className="s-forgot">Locked out? In the project folder, run <code>npm run setup-studio -- --vercel</code> to set a new password.</p>
        {state?.error && <p className="s-error" role="alert">{state.error}</p>}
      </form>
    </main>
  );
}
