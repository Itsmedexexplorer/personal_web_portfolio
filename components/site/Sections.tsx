import type { CSSProperties, ReactNode } from "react";
import type { ArchiveItem, Faq as FaqItem, LogEntry, Principle, Profile, Project, SkillGroup, Win } from "@/lib/content/types";
import type { Activity } from "@/lib/github";
import { plain, SCENES, torn } from "@/lib/scenes";

// Every section is plain server-rendered HTML. components/boat paints the world behind it.

const css = (v: Record<string, string>) => v as CSSProperties;
const art = (front: string, back: string) => css({ "--art": `url(/art/1/${front}.webp), url(/art/1/${back}.webp)` });
export const EXT = { target: "_blank", rel: "noopener noreferrer" };

/** A painted place: `tall` screens of scrolling with the words held still in front. */
function Place({ id, scene, tall, className = "", front, back, children }: {
  id: string; scene: string; tall: number; className?: string; front: string; back: string; children: ReactNode;
}) {
  return (
    <section id={id} className={`sc ${className}`} data-sc={scene} style={{ ...art(front, back), height: `${tall}vh` }}>
      <div className="st">{children}</div>
    </section>
  );
}

/** A sheet of torn paper lying over the paintings. */
function Page({ id, seed, label, children }: { id?: string; seed: number; label?: string; children: ReactNode }) {
  return <section id={id} className="pg" aria-label={label} style={css({ "--torn": torn(60, 0.7, "ends", seed) })}>{children}</section>;
}

export function Nav({ name }: { name: string }) {
  return (
    <header className="top">
      <a href="#top">{name}</a>
      <nav aria-label="Main">
        <a href="#quick" className="mark" data-quick>Quick read</a>
        <a href="#work">Work</a>
        <a href="#thinking" className="wide">Thinking</a>
        <a href="#log" className="wide">Journey</a>
        <a href="#contact">Contact</a>
      </nav>
    </header>
  );
}

export function Hero({ profile, resumeUrl }: { profile: Profile; resumeUrl: string }) {
  const words = profile.name.split(/\s+/);
  const before = words.map((_, k) => words.slice(0, k).join("").length);
  return (
    <Place id="top" scene="hero" tall={260} className="hero" front="hero-mid" back="hero-sky">
      <h1 aria-label={profile.name} style={css({ "--len": String(Math.max(7, ...words.map((w) => w.length))) })}>
        {words.map((w, k) => (
          <span key={k} aria-hidden="true">{[...w].map((c, i) => <i key={i} style={css({ "--i": String(before[k] + i) })}>{c}</i>)}</span>
        ))}
      </h1>
      <p>{profile.intro}</p>
      {profile.openTo && <p className="res">{profile.openTo}</p>}
      <div className="go">
        <a className="b" href="#quick" data-quick>Quick read</a>
        <a className="b q" href={resumeUrl} target="_blank" rel="noopener">Resume</a>
      </div>
    </Place>
  );
}

export function Meadow({ data, profile, building }: { data: Activity | null; profile: Profile; building: string }) {
  return (
    <Place id="github" scene="commits" tall={230} className="sky" front="field" back="hero-sky">
      <div>
        <h2>{data ? `${data.total} small things planted this year` : "A meadow of small things"}</h2>
        <p>Every flower is a day I pushed code to GitHub. Taller means more.</p>
        {building && <p className="res">{building}</p>}
        <div className="go"><a className="b" href={profile.github} {...EXT}>Open my GitHub</a></div>
      </div>
    </Place>
  );
}

/** Phones show the first sentence; wider screens show all of it. */
function Summary({ text }: { text: string }) {
  const m = /^([^]*?[.:])\s+([^]+)$/.exec(text);
  if (!m) return <p className="sum">{text}</p>;
  return <p className="sum">{m[1].replace(/:$/, ".")}<span className="rest"> {m[2][0].toUpperCase() + m[2].slice(1)}</span></p>;
}

export function Work({ projects }: { projects: Project[] }) {
  return (
    <div id="work">
      {projects.map((p) => {
        const s = SCENES[p.shape];
        return (
          <Place key={p.id} id={p.id} scene={s.scene} tall={210} front={s.art[0]} back={s.art[1]}>
            <div className="card">
              <h2>{p.title}</h2>
              <Summary text={p.summary} />
              {p.outcome && <p className="res">{plain(p.outcome)}</p>}
              <p className="mk">{p.isNew && <b>New in {p.year}. </b>}{p.stack.length > 0 && `Made with ${p.stack.join(", ")}`}</p>
              <div className="go">
                <button type="button" className="b" data-play={p.id}>{s.action}</button>
                <a className="b q" href={`/work/${p.id}`} data-open={p.id} aria-label={`See the project ${p.title}`}>See the project</a>
              </div>
            </div>
          </Place>
        );
      })}
    </div>
  );
}

const TILT = [-1.6, 1.1, -0.6, 1.4, -1, 0.8];

export function Archive({ items }: { items: ArchiveItem[] }) {
  if (!items.length) return null;
  return (
    <Page seed={2}>
      <h2>Also made along the way</h2>
      <ul className="notes">
        {items.map((a, i) => (
          <li key={a.title} style={css({ "--r": `${TILT[i % TILT.length]}deg` })}>
            <h3>{a.href ? <a href={a.href} {...EXT}>{a.title}</a> : a.title}</h3>
            <p>{a.note}</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function Thinking({ statement, items, projects }: { statement: string; items: Principle[]; projects: Project[] }) {
  if (!items.length && !statement) return null;
  return (
    <Place id="thinking" scene="stones" tall={100 + 90 * items.length} className="think" front="stones" back="stones">
      <div className="card rt on" data-k="-1"><h2>How I decide</h2>{statement && <p>{statement}</p>}</div>
      {items.map((x, i) => {
        const p = projects.find((q) => q.id === x.project);
        return (
          <div className={`card ${i < 2 ? "rt" : ""}`} data-k={i} key={x.title}>
            <h2>{x.title}</h2>
            <p>{x.note}</p>
            {p && <div className="go"><a className="b q" href={`/work/${p.id}`} data-open={p.id}>See {p.title}</a></div>}
          </div>
        );
      })}
    </Place>
  );
}

export function Journey({ entries }: { entries: LogEntry[] }) {
  if (!entries.length) return null;
  const stops = [...entries].reverse();
  return (
    <Page id="log" seed={3}>
      <h2>The way here</h2>
      <div className="map" style={css({ "--stops": String(stops.length) })}>
        <div className="in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/1/map.webp" srcSet="/art/1/s/map.webp 700w, /art/1/map.webp 1400w" sizes="(max-width: 700px) 350px, 1180px" alt="" loading="lazy" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="riv" src="/art/1/river.webp" alt="" loading="lazy" />
          <canvas width="300" height="240" aria-hidden="true" />
        </div>
        <ol>
          {stops.map((l, i) => {
            const y = (i + 0.5) / stops.length;
            return (
              <li key={i} data-y={y} style={{ top: `${y * 100}%`, [Math.sin(y * 15.5) > 0 ? "left" : "right"]: "2%" }}>
                <time>{l.date}</time><h3>{l.title}</h3><p>{l.note}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </Page>
  );
}

export function Lanterns({ wins }: { wins: Win[] }) {
  if (!wins.length) return null;
  return (
    <Place id="wins" scene="wins" tall={240} className="wins" front="ghat" back="sky-night">
      <div className={`card ${wins.length > 7 ? "many" : ""}`}>
        <h2>Lanterns I sent up</h2>
        <ul>{wins.map((w) => <li key={w.title}><b>{w.label}</b>{w.title}</li>)}</ul>
      </div>
    </Place>
  );
}

export function Garden({ groups }: { groups: SkillGroup[] }) {
  if (!groups.length) return null;
  return (
    <Place id="stack" scene="garden" tall={330} className="garden" front="garden" back="sky-warm">
      <div className="gdn" style={css({ "--n": String(Math.min(6, groups.length)) })}>
        <h2>What grows in my garden</h2>
        <ul>{groups.map((g) => <li key={g.group}><h3>{g.group}</h3><p>{g.items.join(", ")}</p></li>)}</ul>
      </div>
    </Place>
  );
}

export const certName = (c: string) => c.replace(/\s*[·•]\s*/g, ", ");

export function Questions({ items, certs }: { items: FaqItem[]; certs: string[] }) {
  if (!items.length && !certs.length) return null;
  return (
    <Page id="faq" seed={4} label={items.length ? undefined : "Certificates"}>
      {items.length > 0 && (
        <>
          <h2>Things people ask</h2>
          <div className="faq">
            {items.map((f) => <details key={f.q}><summary><h3>{f.q}</h3></summary><p>{f.a}</p></details>)}
          </div>
        </>
      )}
      {certs.length > 0 && <p className="certs">Certificates: {certs.map(certName).join("; ")}.</p>}
    </Page>
  );
}

export function Contact({ profile, resumeUrl }: { profile: Profile; resumeUrl: string }) {
  return (
    <Place id="contact" scene="contact" tall={270} front="shore" back="sky-night">
      <div className="card">
        <h2>Someone always finds the boat.</h2>
        <p>Tell me who you are building for. {profile.openTo}</p>
        <Reach profile={profile} resumeUrl={resumeUrl} />
      </div>
    </Place>
  );
}

export function Reach({ profile, resumeUrl }: { profile: Profile; resumeUrl: string }) {
  return (
    <div className="go">
      <a className="b" href={`mailto:${profile.email}`}>Email me</a>
      <a className="b q" href={resumeUrl} target="_blank" rel="noopener">Resume</a>
      <a className="b q" href={profile.linkedin} {...EXT}>LinkedIn</a>
      <a className="b q" href={profile.github} {...EXT}>GitHub</a>
    </div>
  );
}
