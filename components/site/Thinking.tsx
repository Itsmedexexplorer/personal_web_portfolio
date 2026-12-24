"use client";

import { useEffect, useRef } from "react";
import type { Principle, Project } from "@/lib/content/types";
import { onScrollFrame } from "@/lib/scroll-bus";
import { scene } from "@/lib/scene-state";
import { Arrow } from "./icons";

// One sentence that lights up word by word, then the principles behind the projects.
// The particle form turns into the project behind whichever principle is being read.
export default function Thinking({ statement, items, projects }: { statement: string; items: Principle[]; projects: Project[] }) {
  const sayRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const words = statement.split(/\s+/).filter(Boolean);

  useEffect(() => {
    const shapes = items.map((t) => projects.find((p) => p.id === t.project)?.shape ?? "globe");
    const spans = [...(sayRef.current?.querySelectorAll<HTMLElement>("p span") ?? [])];
    return onScrollFrame(() => {
      const say = sayRef.current?.getBoundingClientRect();
      if (say && say.top < innerHeight && say.bottom > 0) {
        // starts as the sentence arrives and is fully lit before it lets go
        const t = (innerHeight * 0.45 - say.top) / Math.max(1, say.height - innerHeight * 0.75);
        const lit = t * (spans.length + 2);
        spans.forEach((el, i) => { el.style.opacity = String(Math.min(1, Math.max(0.16, lit - i))); });
      }
      const list = listRef.current;
      if (!list) return;
      const r = list.getBoundingClientRect();
      if (r.top > innerHeight * 0.32 || r.bottom < innerHeight * 0.45) return;
      let cur = 0;
      list.querySelectorAll("li").forEach((li, i) => { if (li.getBoundingClientRect().top < innerHeight * 0.55) cur = i; });
      scene.mode = "think";
      scene.focus = shapes[cur] ?? "globe";
    });
  }, [items, projects]);

  if (!items.length && !words.length) return null;
  return (
    <section id="thinking" className="thinking" data-sec="03 · Thinking">
      {words.length > 0 && (
        <div className="say" ref={sayRef}>
          <div className="say-pin wrap"><p>{words.map((w, i) => <span key={i}>{w} </span>)}</p></div>
        </div>
      )}
      {items.length > 0 && (
        <div className="wrap think" ref={listRef}>
          <div className="think-head">
            <div className="mono">03 — Thinking</div>
            <h2 className="roll"><span className="ln"><span>How I</span></span><span className="ln"><span className="serif">decide.</span></span></h2>
          </div>
          <ul>
            {items.map((t) => {
              const p = projects.find((x) => x.id === t.project);
              return (
                <li key={t.title} className="fade">
                  <h3>{t.title}</h3>
                  <p>{t.note}</p>
                  {p && <a href={`/work/${p.id}`}>See {p.title} <Arrow /></a>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
