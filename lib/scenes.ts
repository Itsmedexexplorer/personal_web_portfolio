import type { Shape } from "./content/types";

// Which painted place a project stands in. The studio stores the short name on the left.
export interface SceneInfo {
  /** key in components/boat/places.js and actors.js */
  scene: string;
  /** shown in the studio */
  label: string;
  /** the button that plays the scene */
  action: string;
  /** paintings used behind the project page, front to back */
  art: [string, string];
}

const KITE: Omit<SceneInfo, "label"> = { scene: "kite", action: "Let it fly", art: ["field", "hero-sky"] };

export const SCENES: Record<Shape, SceneInfo> = {
  clover: { scene: "camart", label: "Camera on a tree stump", action: "Take a picture", art: ["clover", "hero-sky"] },
  drone: { scene: "nidar", label: "Drone in an old fort", action: "Send it searching", art: ["fort", "hero-sky"] },
  vase: { scene: "shilpsetu", label: "Potter at the wheel", action: "Spin the wheel", art: ["hut", "sky-warm"] },
  pet: { scene: "toka", label: "Creature in the forest", action: "Say hello", art: ["forest", "forest"] },
  wave: { scene: "tera", label: "Birds on a wire", action: "Let them sing", art: ["wires", "sky-rain"] },
  chat: { scene: "wacrm", label: "Letters across a village", action: "Send a letter", art: ["village", "sky-warm"] },
  leaf: { scene: "kisanmitra", label: "Seedling in a rice field", action: "Make it grow", art: ["paddy", "sky-rain"] },
  frames: { scene: "photoproof", label: "Photos in a bamboo grove", action: "Develop them again", art: ["bamboo", "bamboo"] },
  terminal: { scene: "anya", label: "Fireflies that spell", action: "Ask it something", art: ["dusk", "sky-set"] },
  network: { scene: "linkedin-autopilot", label: "Bird and postbox", action: "Approve and send", art: ["post", "sky-set"] },
  globe: { ...KITE, label: "Paper plane over a meadow" },
  knot: { ...KITE, label: "Paper plane over a meadow" },
  plane: { ...KITE, label: "Paper plane over a meadow" },
};
/** One choice per painting, for the studio's list. */
export const SCENE_CHOICES: Shape[] = (Object.keys(SCENES) as Shape[]).filter((s) => s !== "globe" && s !== "knot");

/** `code` marks from the studio are not shown on the painted page. */
export const plain = (s: string) => s.replace(/`/g, "");

/** A torn paper edge as a clip-path. Seeded, so server and browser draw the same one. */
export function torn(steps: number, depth: number, sides: "all" | "ends", seed = 1): string {
  let n = seed * 97.13;
  const j = () => { const s = Math.sin((n += 1.37) * 127.1) * 43758.5453; return (s - Math.floor(s)) * depth; };
  const out: string[] = [], side = Math.floor(steps * 0.6), all = sides === "all";
  const add = (x: number, y: number) => out.push(`${+x.toFixed(2)}% ${+y.toFixed(2)}%`);
  for (let i = 0; i <= steps; i++) add((i / steps) * 100, j());
  if (all) for (let i = 1; i < side; i++) add(100 - j() * 0.7, (i / side) * 100);
  for (let i = steps; i >= 0; i--) add((i / steps) * 100, 100 - j());
  if (all) for (let i = side - 1; i > 0; i--) add(j() * 0.7, (i / side) * 100);
  return `polygon(${out.join(",")})`;
}
