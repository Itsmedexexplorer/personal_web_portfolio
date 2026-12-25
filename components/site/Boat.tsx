"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Content } from "@/lib/content/types";
import type { Day } from "@/lib/github";
import { plain, torn } from "@/lib/scenes";
import { certName, EXT, Reach } from "./Sections";

type Sheet = { kind: "quick" } | { kind: "project"; id: string };
type Props = { days: Day[]; content: Pick<Content, "profile" | "projects" | "wins" | "skills" | "certs" | "resumeUrl">; children: ReactNode };

/** The world around the server-rendered words: paintings, the loading page and the paper sheets. */
export default function Boat({ days, content, children }: Props) {
  const root = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);

  useEffect(() => {
    let stop: (() => void) | undefined, gone = false;
    const el = root.current!;
    // if the scenery itself can't be fetched, the words must still be readable
    import("@/components/boat/engine.js")
      .then(({ mountBoat }) => { if (!gone) stop = mountBoat(el, { days }); })
      .catch(() => { el.classList.remove("loading"); el.classList.add("open", "nogl"); });
    return () => { gone = true; stop?.(); };
  }, [days]);

  useEffect(() => {
    const d = dialog.current!;
    if (!sheet) return;
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }, [sheet]);

  // links work without JavaScript; with it they open a sheet here
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const el = (e.target as Element).closest<HTMLElement>("[data-open],[data-quick]");
    if (!el) return;
    e.preventDefault();
    setSheet(el.dataset.open ? { kind: "project", id: el.dataset.open } : { kind: "quick" });
  };
  const close = () => dialog.current?.close();
  const project = sheet?.kind === "project" ? content.projects.find((p) => p.id === sheet.id) : undefined;

  return (
    <div className="boat loading" ref={root} onClick={onClick}>
      <div id="load" role="status" aria-label="Loading"><canvas width="640" height="420" aria-hidden="true" /></div>
      <canvas id="gl" aria-hidden="true" />
      {children}
      <canvas id="way" aria-hidden="true" />
      <dialog ref={dialog} aria-label={project?.title ?? "Quick read"} onClose={() => setSheet(null)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        {sheet && (
          <div className={`sheet ${project ? "" : "quick"}`} style={{ "--torn": torn(40, project ? 1 : 0.18, "all", project ? 7 : 8) } as React.CSSProperties}>
            <button type="button" className="b q x" onClick={close}>Close</button>
            {project ? (
              <>
                <h2>{project.title}</h2>
                <p className="lead">{project.summary}</p>
                <dl>
                  {project.problem && <div><dt>The problem</dt><dd>{project.problem}</dd></div>}
                  {project.built && <div><dt>What I built</dt><dd>{project.built}</dd></div>}
                  {project.outcome && <div><dt>Where it is now</dt><dd>{plain(project.outcome)}</dd></div>}
                  {project.stack.length > 0 && <div><dt>Made with</dt><dd>{project.stack.join(", ")}</dd></div>}
                </dl>
                <div className="go">
                  {project.links.map((l) => <a className="b" key={l.href} href={l.href} {...EXT}>{l.label}</a>)}
                  <a className="b q" href={`/work/${project.id}`}>Open its page</a>
                </div>
              </>
            ) : <QuickRead {...content} />}
          </div>
        )}
      </dialog>
    </div>
  );
}

function QuickRead({ profile, projects, wins, skills, certs, resumeUrl }: Props["content"]) {
  return (
    <>
      <h2>{profile.name}</h2>
      <p>{profile.intro}</p>
      <p><b>{profile.openTo}</b> {profile.location && `Based in ${profile.location}.`}</p>
      <Reach profile={profile} resumeUrl={resumeUrl} />
      <h3>Projects</h3>
      <ul>{projects.map((p) => (
        <li key={p.id}>
          <a href={`/work/${p.id}`} data-open={p.id}>{p.title}</a>
          <p>{p.summary}</p>
          {p.outcome && <p className="r">{plain(p.outcome)}</p>}
        </li>
      ))}</ul>
      {wins.length > 0 && <><h3>Wins and roles</h3><ul>{wins.map((w) => <li key={w.title}><b>{w.label}</b>, {w.title}</li>)}</ul></>}
      {skills.length > 0 && <><h3>What I work with</h3><ul>{skills.map((g) => <li key={g.group}><b>{g.group}</b>: {g.items.join(", ")}</li>)}</ul></>}
      {certs.length > 0 && <><h3>Certificates</h3><ul>{certs.map((c) => <li key={c}>{certName(c)}</li>)}</ul></>}
    </>
  );
}
