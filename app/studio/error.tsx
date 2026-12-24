"use client";

import { useEffect } from "react";
import { unstable_isUnrecognizedActionError as isOldPage } from "next/navigation";
import "./studio.css";

// A studio tab left open while the site updates can't talk to the new version. Load it fresh.
export default function StudioError({ error }: { error: Error }) {
  const old = isOldPage(error);
  useEffect(() => {
    if (old) location.replace("/studio?updated");
  }, [old]);
  return (
    <main className="studio-login">
      <div className="login-card">
        <span className="s-mono">Studio</span>
        <h1>{old ? "Loading the new version" : "Something went wrong"}</h1>
        <p className="s-forgot">{old ? "The site was updated while this page was open." : "Load the studio again. Changes you didn't publish may be lost."}</p>
        <button type="button" onClick={() => location.reload()}>Load the studio again</button>
      </div>
    </main>
  );
}
