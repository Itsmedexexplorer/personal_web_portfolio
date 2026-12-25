// The second painter. It shows the same places on an ordinary 2D canvas, so when a device has no WebGL,
// or loses it halfway, the camera, the clouds, the grass and the figures all keep moving.
import { clamp, hs, mix } from "./draw.js";

const ART_W = 2000, ART_H = 1250, PAPER = "#f4ead3";

/** @param {HTMLCanvasElement} after the WebGL canvas this one stands in for */
export function flatPainter(after) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  canvas.id = "flat";
  canvas.setAttribute("aria-hidden", "true");
  after.after(canvas);
  let vw = 1, vh = 1;

  const painting = (l, img, [k, x, y], t) => {
    if (l.c) x -= 38 * Math.sin(t * 0.035) * k;
    const w = ART_W * k, h = ART_H * k;
    // past the edges the paint carries on: stretched sideways, mirrored above the sky
    const strip = () => {
      if (x > 0) g.drawImage(img, 0, 0, 2, img.naturalHeight, 0, 0, x + 1, h);
      if (x + w < vw) g.drawImage(img, img.naturalWidth - 2, 0, 2, img.naturalHeight, x + w - 1, 0, vw - x - w + 1, h);
      g.drawImage(img, x, 0, w, h);
    };
    g.save();
    g.translate(0, y);
    strip();
    if (y > 0) { g.scale(1, -1); g.translate(0, -1); strip(); }
    g.restore();
  };

  /** the calm area behind the words */
  const calm = (s, dim, tall) => {
    const top = tall || s.scene === "garden", flip = dim < 0, a = Math.abs(dim);
    const shade = top ? g.createLinearGradient(0, vh * 0.26, 0, vh * 0.66) : g.createLinearGradient(vw * (flip ? 0.76 : 0.24), 0, vw * (flip ? 0.36 : 0.64), 0);
    const tint = (m) => `rgb(${[92, 115, 143].map((c) => Math.round(mix(255, c, m * a))).join(" ")})`;
    shade.addColorStop(0, tint(1));
    shade.addColorStop(0.5, tint(0.5));
    shade.addColorStop(1, tint(0));
    g.globalCompositeOperation = "multiply";
    g.fillStyle = shade;
    g.fillRect(0, 0, vw, vh);
    g.globalCompositeOperation = "source-over";
  };

  const grass = (l, [k, x, y], t) => {
    const beat = Math.floor(t * 12) / 12;
    l.colours.forEach((colour, c) => {
      g.fillStyle = colour;
      g.beginPath();
      for (let i = c; i < 420; i += l.colours.length) {
        const X = hs(i * 1.7) * 2160 - 80, edge = Math.abs(X / 1000 - 1), h = l.h * (0.45 + 0.75 * hs(i * 3.1 + 8)) * (0.34 + 1.05 * edge ** 1.5), w = 5 + 6 * hs(i * 4.7);
        const wind = 0.42 + 0.34 * Math.sin(X * 0.0042 - beat * 1.25) + 0.24 * Math.sin(X * 0.0021 - beat * 0.53 + 1.7);
        const bend = h * (0.1 + 0.42 * wind) + (hs(i + 5) - 0.5) * h * 0.5, base = ART_H + 24 - hs(i * 2.3) * 26;
        const p = (a, b) => [x + a * k, y + b * k];
        g.moveTo(...p(X - w, base));
        g.quadraticCurveTo(...p(X - w * 0.6, base - h * 0.6), ...p(X + bend, base - h));
        g.quadraticCurveTo(...p(X + w * 0.6, base - h * 0.5), ...p(X + w, base));
      }
      g.fill();
    });
  };

  const place = ({ s, view, cel, dim, tall, image, t }) => {
    let shaded = false;
    for (const l of s.layers) {
      if (l.kind === "actors") {
        calm(s, dim, tall);
        shaded = true;
        g.drawImage(cel, 0, 0, vw, vh);
      } else {
        const v = view(l.kind === "grass" ? 1.3 : l.d);
        if (l.kind === "grass") grass(l, v, t);
        else {
          const img = image(l.file);
          if (img) painting(l, img, [v[0], v[1] + (l.px && tall ? l.px * v[0] : 0), v[2]], t);
        }
      }
    }
    if (!shaded) calm(s, dim, tall);
  };

  return {
    canvas,
    size(w, h, ratio) {
      vw = w;
      vh = h;
      const k = Math.min(ratio, 1.5, Math.sqrt(2.2e6 / (w * h)));
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
    },
    /** draws the place before (if it is still leaving) and the place arriving, which rises like torn paper */
    draw(before, here, reveal) {
      g.setTransform(canvas.width / vw, 0, 0, canvas.height / vh, 0, 0);
      if (before) place(before);
      else if (reveal < 1) { g.fillStyle = PAPER; g.fillRect(0, 0, vw, vh); }
      if (reveal <= 0) return;
      if (reveal >= 1) return place(here);
      const n = 26, edge = Array.from({ length: n + 1 }, (_, i) => [(i / n) * vw, vh * (1.04 - clamp(reveal) * 1.12) + (hs(i * 3.3) - 0.5) * 26 + Math.sin(i * 0.7) * 14]);
      const torn = (dy) => {
        g.beginPath();
        g.moveTo(0, vh);
        for (const [x, y] of edge) g.lineTo(x, y + dy);
        g.lineTo(vw, vh);
        g.closePath();
      };
      torn(-7);
      g.fillStyle = PAPER;
      g.fill();
      g.save();
      torn(0);
      g.clip();
      place(here);
      g.restore();
    },
  };
}
