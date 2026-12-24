import type { Project } from "./types";

// Bundled screenshots, by project id. An image uploaded in the studio always wins.
const BUNDLED = new Set(["camart", "nidar", "shilpsetu", "toka", "kisanmitra", "photoproof"]);

export function coverOf(p: Project): string | undefined {
  if (p.media?.type === "image") return p.media.src;
  if (BUNDLED.has(p.id)) return `/work/${p.id}.webp`;
  return p.media?.poster;
}
