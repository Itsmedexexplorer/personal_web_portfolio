// Every place in the story: its painted layers from far to near, and how the camera stands in it.

/** A painting. d = depth, g = how much the wind moves its greens, w = how much its water moves, c = drifting clouds, px = how far it slides sideways on a phone. */
const layer = (file, d, o = {}) => ({ kind: "painting", file, d, g: 0, w: 0, ...o });
/** A row of living grass in front. */
const grass = (colours, h = 210) => ({ kind: "grass", colours, h });
/** The hand-drawn figures. */
const ACTORS = { kind: "actors" };

const SPRING = ["#2f5a37", "#3d6f3e", "#5f8a41", "#93a94e"];
const STRAW = ["#7f8740", "#9a9b48", "#b9ad55", "#dccb72"];
const EVENING = ["#1f3a47", "#2e4652", "#48686f", "#7c9484"];
const NIGHT = ["#16283a", "#1b3049", "#243f54", "#3b5e6c"];
const WET = ["#48684c", "#5d7d55", "#8ea36a", "#b3bb7e"];

const day = [layer("hero-sky", 0.15, { c: 1 }), layer("hero-hills", 0.35)];
const warm = [layer("sky-warm", 0.15, { c: 1 }), layer("hills-warm", 0.35)];
const rain = [layer("sky-rain", 0.15, { c: 1 }), layer("hills-rain", 0.35)];
const night = [layer("sky-night", 0.12), layer("hills-night", 0.35)];

/**
 * fx: where the camera looks (0 to 1 across the painting) when the screen is narrow
 * clear: the highest thing on a phone that must stay below the words (art units)
 * dim: how calm the paint behind the words gets
 * sun: how strongly light moves over the land
 */
const DEFAULTS = { fx: 0.655, clear: 0, dim: 0.92, sun: 1, pan: false };
const place = (o) => ({ ...DEFAULTS, ...o });

export const places = {
  hero: place({ fx: 0.57, dim: 0.85, layers: [layer("hero-sky", 0.15, { c: 1, px: 470 }), layer("hero-hills", 0.35), layer("hero-mid", 0.7, { g: 1, w: 0.35 }), layer("hero-tree", 0.8, { g: 1, px: -40 }), ACTORS, grass(SPRING)] }),
  commits: place({ pan: true, dim: 0.7, layers: [...day, layer("field", 0.7, { g: 1 }), ACTORS, grass(SPRING, 130)] }),
  camart: place({ clear: 400, layers: [layer("hero-sky", 0.15, { c: 1, px: 520 }), layer("hero-hills", 0.35), layer("clover", 0.7, { g: 0.8 }), ACTORS, grass(SPRING, 170)] }),
  nidar: place({ fx: 0.72, clear: 400, layers: [...day, layer("fort", 0.7, { g: 1 }), ACTORS, layer("fore-dark", 1.25, { g: 1.6 })] }),
  shilpsetu: place({ fx: 0.615, clear: 470, layers: [...warm, layer("hut", 0.7, { g: 1 }), ACTORS, grass(STRAW, 150)] }),
  toka: place({ sun: 0.45, clear: 540, dim: 0.9, layers: [layer("forest", 0.6, { g: 0.9 }), ACTORS, layer("fore-dark", 1.25, { g: 1.6 })] }),
  tera: place({ sun: 0.6, fx: 0.6, clear: 190, layers: [...rain, layer("wires", 0.7, { g: 1.1 }), ACTORS, grass(WET, 260)] }),
  wacrm: place({ clear: 600, layers: [...warm, layer("village", 0.7, { g: 1 }), ACTORS, grass(STRAW, 170)] }),
  kisanmitra: place({ sun: 0.4, clear: 560, layers: [...rain, layer("paddy", 0.7, { g: 1 }), ACTORS, grass(WET, 170)] }),
  photoproof: place({ fx: 0.64, clear: 370, dim: 1, layers: [layer("bamboo", 0.6, { g: 0.6 }), ACTORS, grass(SPRING, 160)] }),
  anya: place({ sun: 0.35, fx: 0.58, clear: 170, layers: [layer("sky-set", 0.15, { c: 1 }), layer("hills-night", 0.35), layer("dusk", 0.7, { g: 0.4 }), ACTORS, grass(EVENING, 230)] }),
  "linkedin-autopilot": place({ fx: 0.62, clear: 460, layers: [layer("sky-set", 0.15, { c: 1 }), layer("hills-warm", 0.35), layer("post", 0.7, { g: 1 }), ACTORS, grass(STRAW, 190)] }),
  kite: place({ fx: 0.68, clear: 330, layers: [...day, layer("field", 0.7, { g: 1 }), ACTORS, grass(SPRING, 150)] }),
  stones: place({ sun: 0, fx: 0.5, clear: 300, dim: 0.75, pan: true, layers: [layer("stones", 0.6, { w: 1.6 }), ACTORS] }),
  wins: place({ sun: 0, fx: 0.7, clear: 540, dim: 0.35, layers: [...night, layer("ghat", 0.7, { w: 0.8, g: 0.5 }), ACTORS] }),
  garden: place({ fx: 0.5, pan: true, dim: 0.85, layers: [...warm, layer("garden", 0.7, { g: 0.9 }), ACTORS, grass(SPRING, 120)] }),
  contact: place({ sun: 0, fx: 0.74, clear: 760, dim: 0.4, layers: [...night, layer("shore", 0.7, { w: 1 }), ACTORS, grass(NIGHT, 380)] }),
};
