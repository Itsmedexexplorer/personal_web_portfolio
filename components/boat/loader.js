// The loading page. Lines of a paper boat appear as things arrive; when everything is here the boat sails off.
import { D, INK, clamp, ink, mix, ss } from "./draw.js";

/* the folds, in the order a hand would draw them */
const FOLDS = [
  [[-74, -6], [-52, 34], [50, 34], [74, -8]],
  [[-74, -6], [-30, 6], [0, -58]],
  [[74, -8], [30, 5], [0, -58]],
  [[-30, 6], [0, 34], [30, 5]],
  [[0, -58], [0, 34]],
];
const HULL = [[-74, -6], [-30, 6], [0, -58], [30, 5], [74, -8], [50, 34], [-52, 34]];
const SHADE = [[0, -58], [30, 5], [0, 34]];
/** never keep a visitor waiting longer than this, whatever is still missing */
const LIMIT = 30000;

/**
 * Draws the boat in `box` while `run(jobs)` works through the downloads, five at a time.
 * `run` resolves once the boat has sailed off and the page may open.
 */
export function startLoader(box, { still, signal }) {
  const g = box.querySelector("canvas").getContext("2d"), t0 = performance.now();
  let total = Infinity, done = 0, finish = () => {}, over = false;
  let shown = 0, last = t0, frame = -1, leave = 0;

  const open = () => {
    if (over) return;
    over = true;
    finish();
  };
  const fill = (pts, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.closePath();
    g.fill();
  };
  const draw = (f, t) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 640, 420);
    g.lineJoin = g.lineCap = "round";
    D.begin(g, still ? 1 : f >> 1);
    const go = still ? 0 : ss(0.35, 1.35, leave);
    const wave = (x) => 268 + Math.sin(x * 0.024 + t * 1.8) * 5 + Math.sin(x * 0.061 - t * 1.1) * 2;
    const x = mix(320, 760, go ** 1.6), paint = ss(0.86, 1, shown);
    g.save();
    g.translate(x, wave(x) - 26);
    g.rotate(Math.sin(t * 1.7) * 0.05 - go * 0.06);
    if (paint > 0) {
      g.globalAlpha = paint;
      fill(HULL, "#fffdf6");
      fill(SHADE, "#d8cbb0");
      g.globalAlpha = 1;
    }
    FOLDS.forEach((l, i) => {
      const k = clamp(shown * 1.12 * FOLDS.length - i);
      if (k > 0) ink(l, 3.4, INK, { raw: true, upto: k, taper: 0.6 });
    });
    g.restore();
    const line = (y, a, b, w, al) => {
      const pts = [];
      for (let q = a; q <= b; q += 16) pts.push([q, wave(q + y * 3) + y]);
      if (pts.length > 1) ink(pts, w, "#4f8fa6", { a: al });
    };
    line(12, 60, 60 + 520 * shown, 3.6, 0.95);
    line(28, 150, 150 + 330 * ss(0.25, 1, shown), 2.6, 0.55);
    line(42, 240, 240 + 160 * ss(0.5, 1, shown), 2.2, 0.35);
  };
  const step = (now) => {
    if (over || signal.aborted) return;
    const dt = Math.min(0.05, (now - last) / 1000), all = done >= total || now - t0 > LIMIT;
    last = now;
    shown += clamp(0.12 + 0.88 * (done / total) - shown, 0, dt * (still ? 9 : 0.85));
    if (all) shown = Math.min(1, shown + dt * 0.6);
    if (all && shown > 0.999) leave += dt;
    const f = Math.floor(now / 83);
    if (f !== frame) {
      frame = f;
      box.setAttribute("aria-label", `Loading, ${Math.round(shown * 100)} percent`);
      draw(f, still ? 0 : now / 1000);
    }
    if (leave > (still ? 0.1 : 1.15)) return open();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);

  return (jobs) => new Promise((resolve) => {
    finish = resolve;
    total = jobs.length;
    const queue = [...jobs];
    const worker = async () => {
      while (queue.length && !signal.aborted) {
        try { await queue.shift()(); } catch { /* a missing picture must not stop the page */ }
        done++;
      }
    };
    for (let i = 0; i < 5; i++) worker();
    // a tab opened in the background gets no animation frames
    const timer = setTimeout(open, LIMIT + 1000);
    signal.addEventListener("abort", () => clearTimeout(timer));
  });
}
