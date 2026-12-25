// Runs the paper boat journey on top of the server-rendered page: paintings on WebGL,
// hand-drawn figures on canvas at 12 drawings a second, everything driven by scroll.
import {
  Camera, CanvasTexture, ColorManagement, CustomBlending, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, MirroredRepeatWrapping, NoColorSpace,
  OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer,
} from "three";
import { scenes } from "./actors.js";
import { D, boat, clamp, hs, ink, mix, ripples, ss } from "./draw.js";
import { flatPainter } from "./flat.js";
import { startLoader } from "./loader.js";
import { places } from "./places.js";
import { bladeFragment, bladeVertex, celFragment, celVertex, paintingFragment, paintingVertex } from "./shaders.js";

const ART_W = 2000, ART_H = 1250;
/** drawing resolution steps for slower graphics */
const QUALITY = [1, 0.8, 0.64, 0.52, 0.42];
const smooth = (a, b, x) => ss(a, b, x);

/**
 * @param {HTMLElement} root the server-rendered .boat element
 * @param {{ days: { level: number }[] }} data
 * @returns {() => void} stops everything and frees the graphics memory
 */
export function mountBoat(root, { days }) {
  const life = new AbortController(), { signal } = life;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const on = (target, type, fn, o) => target.addEventListener(type, fn, { signal, ...o });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const art = (f) => `/art/1/${small ? "s/" : ""}${f}.webp`;
  const fonts = getComputedStyle(root), hand = fonts.getPropertyValue("--font-hand") || "cursive", brush = fonts.getPropertyValue("--font-brush") || "serif";

  const glCanvas = $("#gl"), wayCanvas = $("#way"), overlay = $("#load");
  const load = startLoader(overlay, { still, signal });

  /* what the figures know about the page */
  const thoughts = $$(".think .card"), wins = $$(".wins li"), plots = $$(".gdn li");
  const M = {
    days, tall: false, vw: 1, cam: null, v: 0, dir: 1, px: 0, py: 0, tx: 0, ty: 0, mx: null, my: null, word: 0, word3: null,
    think: -1, lit: 0, grown: 0, principles: Math.max(0, thoughts.length - 1), wins: wins.length, plots: clamp(plots.length, 1, 6),
  };
  const list = $$(".sc").map((el, i) => ({ el, key: el.id || `s${i}`, scene: el.dataset.sc, card: el.querySelector(".card"), top: 0, h: 1, cardH: 0, meshes: [], ...places[el.dataset.sc] }));
  const pages = $$(".pg"), pressed = {};
  let cur = 0, now = 0;

  /* ---------- playing with a scene ---------- */
  let audio;
  const birdsong = () => {
    audio ||= new AudioContext();
    const t = audio.currentTime + 0.05;
    [659, 784, 880, 1047, 880, 784, 988, 1175].forEach((f, i) => {
      const s = t + i * 0.27, voice = audio.createOscillator(), trill = audio.createOscillator(), depth = audio.createGain(), gain = audio.createGain();
      voice.frequency.setValueAtTime(f * 2.05, s);
      voice.frequency.exponentialRampToValueAtTime(f * 1.9, s + 0.22);
      trill.frequency.value = 26;
      depth.gain.value = 42;
      trill.connect(depth).connect(voice.frequency);
      gain.gain.setValueAtTime(0, s);
      gain.gain.linearRampToValueAtTime(0.06, s + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0004, s + 0.25);
      voice.connect(gain).connect(audio.destination);
      for (const o of [voice, trill]) { o.start(s); o.stop(s + 0.3); }
    });
  };
  const play = (key) => {
    const s = list.find((x) => x.key === key);
    if (!s) return;
    pressed[key] = now;
    if (s.scene === "anya") M.word++;
    if (s.scene === "tera") birdsong();
  };
  on(root, "click", (e) => {
    const b = e.target.closest("[data-play]");
    if (b) return play(b.dataset.play);
    // tapping the painting itself plays it too
    if (e.target.closest(".st") && !e.target.closest("a,button,.card") && list[cur]?.el.querySelector("[data-play]")) play(list[cur].key);
  });
  on(window, "pointermove", (e) => {
    M.tx = (e.clientX / innerWidth) * 2 - 1;
    M.ty = (e.clientY / innerHeight) * 2 - 1;
    M.mx = e.clientX;
    M.my = e.clientY;
  });
  on(window, "pointerdown", (e) => { M.mx = e.clientX; M.my = e.clientY; });

  /* fireflies need to know how to spell: points spread over the letters of a word */
  const words = {};
  M.word3 = (w) => (words[w] ||= (() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 220;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.font = `600 160px ${hand}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(w, 320, 112);
    const ink = x.getImageData(0, 0, 640, 220).data, pts = [];
    for (let i = 0; i < 9000 && pts.length < 125; i++) {
      const X = (Math.random() * 640) | 0, Y = (Math.random() * 220) | 0;
      if (ink[(Y * 640 + X) * 4 + 3] > 150 && !pts.some((q) => Math.hypot(q[0] - X, q[1] - Y) < 9)) pts.push([X, Y]);
    }
    if (!pts.length) return [[0, 0]];
    const X = pts.map((q) => q[0]), Y = pts.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const k = Math.min(1 / (x1 - x0 || 1), 0.36 / (y1 - y0 || 1));
    return pts.map(([a, b]) => [(a - (x0 + x1) / 2) * k, (b - (y0 + y1) / 2) * k]);
  })());

  /* ---------- the camera stand ---------- */
  // WebGL paints wind, water and light. Without it, or after a crash earlier in this visit, flat.js paints instead.
  let r = null, flat = null, awake = performance.now();
  const crashed = (() => { try { return sessionStorage.getItem("boat-flat") === "1"; } catch { return false; } })();
  try { if (!crashed) r = new WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: "high-performance" }); } catch { /* no WebGL here */ }
  ColorManagement.enabled = false;
  const loader = new TextureLoader(), world = new Scene(), camera = new Camera(), quad = new PlaneGeometry(1, 1);
  const raw = (t) => { t.colorSpace = NoColorSpace; return t; };
  const paper = raw(loader.load(art("paper")));
  paper.wrapS = paper.wrapT = RepeatWrapping;
  const shared = { uT: { value: 0 }, uV: { value: new Vector2() }, uPr: { value: 1 }, uPaper: { value: paper }, uM: { value: new Vector3(-9999, 0, 0) } };
  const over = { side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };

  const bladeGeometry = (n) => {
    const g = new InstancedBufferGeometry(), v = [], ix = [], blades = [];
    for (let i = 0; i < 7; i++) {
      v.push(-0.5, i / 6, 0, 0.5, i / 6, 0);
      if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    }
    for (let i = 0; i < n; i++) blades.push([hs(i * 1.7) * 2160 - 80, hs(i * 2.3 + 4), hs(i * 3.1 + 8), hs(i * 4.7 + 2)]);
    blades.sort((p, q) => p[1] - q[1]);
    g.setAttribute("position", new Float32BufferAttribute(v, 3));
    g.setIndex(ix);
    g.setAttribute("i", new InstancedBufferAttribute(new Float32Array(blades.flat()), 4));
    g.instanceCount = n;
    return g;
  };
  const blades = bladeGeometry(small ? 750 : 1700);
  const rgb = (c) => { const q = parseInt(c.slice(1), 16); return new Vector3((q >> 16) / 255, ((q >> 8) & 255) / 255, (q & 255) / 255); };

  const material = (l, s) => {
    const uX = { value: new Vector4() }, uR = { value: 1 }, tx = { value: null };
    if (l.kind === "actors") return new ShaderMaterial({ ...over, uniforms: { ...shared, uR, tx }, vertexShader: celVertex, fragmentShader: celFragment });
    if (l.kind === "grass") return new ShaderMaterial({ ...over, uniforms: { ...shared, uX, uR, uH: { value: l.h }, uE: { value: 1 }, uCs: { value: l.colours.map(rgb) } }, vertexShader: bladeVertex, fragmentShader: bladeFragment });
    // far layers stop where nearer ground always covers them
    const cut = l.d < 0.2 && s.layers.length > 3 ? 965 : l.d < 0.5 ? 1085 : 9999;
    return new ShaderMaterial({
      ...over, vertexShader: paintingVertex, fragmentShader: paintingFragment,
      uniforms: {
        ...shared, uX, uR, tx, uG: { value: l.g }, uW: { value: l.w }, uC: { value: l.c || 0 }, uD: { value: l.d > 0.3 ? 1 : 0 },
        uSun: { value: s.sun }, uCut: { value: cut }, uTop: { value: s.scene === "garden" ? 1 : 0 }, uSd: { value: s.dim },
      },
    });
  };
  if (r) {
    r.outputColorSpace = LinearSRGBColorSpace;
    r.setClearColor("#f4ead3");
    let order = 0;
    for (const s of list) {
      s.meshes = s.layers.map((l) => {
        const mesh = new Mesh(l.kind === "grass" ? blades : quad, material(l, s));
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.renderOrder = order++;
        mesh.userData.layer = l;
        world.add(mesh);
        return mesh;
      });
    }
  }

  /* paintings load once and are let go again when far away */
  const tex = {};
  const want = (f) => (tex[f] ||= (() => {
    const o = { ok: false, use: now, t: null };
    o.t = raw(loader.load(art(f), () => { if (!signal.aborted) { if (!flat) r.initTexture(o.t); o.ok = true; } }));
    o.t.minFilter = LinearMipmapLinearFilter;
    o.t.wrapT = MirroredRepeatWrapping;
    o.t.anisotropy = 2;
    return o;
  })());
  const drop = (f) => { if (r) tex[f].t.dispose(); delete tex[f]; };
  const paintingsOf = (s) => s.layers.filter((l) => l.file);

  /* two animation tables, so one place can dissolve into the next */
  const cels = [0, 1].map(() => {
    const c = document.createElement("canvas"), t = raw(new CanvasTexture(c));
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    t.premultiplyAlpha = true;
    return { c, g: c.getContext("2d"), t, key: null, q: 1 };
  });

  /* a device can drop its graphics at any moment; the journey must not stop for that */
  const goFlat = () => {
    if (flat) return;
    flat = flatPainter(glCanvas);
    glCanvas.style.visibility = "hidden";
    if (vw) flat.size(vw, vh, devicePixelRatio || 1);
    dirty = true;
  };
  on(document, "visibilitychange", () => { awake = performance.now(); });
  on(glCanvas, "webglcontextlost", () => {
    // phones take graphics away from sleeping pages and give them back. A loss while someone is
    // looking means the graphics could not cope, so this visit stays with the lighter painter.
    if (!document.hidden && performance.now() - awake > 4000) {
      r = null;
      try { sessionStorage.setItem("boat-flat", "1"); } catch { /* private window */ }
    }
    goFlat();
  });
  on(glCanvas, "webglcontextrestored", () => {
    if (!r) return;
    flat?.canvas.remove();
    flat = null;
    paper.needsUpdate = dirty = true;
    glCanvas.style.visibility = "";
  });

  /* ---------- measuring ---------- */
  let vw = 0, vh = 0, ratio = 0, quality = 0, floor = 0, dirty = true, redo = false;
  let sy = scrollY;
  const measure = () => {
    // the canvas is as tall as the largest viewport, so a phone's address bar sliding away changes nothing
    const w = innerWidth, h = glCanvas.clientHeight || innerHeight, dpr = devicePixelRatio || 1;
    const pr = Math.min(dpr, 2, Math.sqrt((small ? 2.2e6 : 3.2e6) / (w * h))) * QUALITY[quality];
    for (const s of list) {
      const b = s.el.getBoundingClientRect();
      s.top = b.top + scrollY;
      s.h = b.height;
      s.cardH = s.card?.offsetHeight || 0;
    }
    dirty = true;
    if (w === vw && h === vh && pr === ratio) return;
    vw = w; vh = h; ratio = pr;
    M.vw = vw;
    M.tall = vw / vh < 0.95;
    r?.setPixelRatio(pr);
    r?.setSize(vw, vh, false);
    flat?.size(vw, vh, dpr);
    shared.uV.value.set(vw, vh);
    shared.uPr.value = pr;
    for (const c of cels) {
      c.q = Math.min(pr, 1.8);
      c.c.width = Math.round(vw * c.q);
      c.c.height = Math.round(vh * c.q);
      c.t.dispose();
      c.key = null;
    }
    const k = Math.min(2, dpr);
    wayCanvas.width = vw * k;
    wayCanvas.height = wayCanvas.clientHeight * k;
  };
  /* the gold stroke stops where the words stop, even on two-line names */
  const strokes = () => {
    const range = document.createRange();
    for (const h of $$(".st .card h2")) {
      h.style.width = "";
      range.selectNodeContents(h);
      const b = [...range.getClientRects()];
      if (b.length) h.style.width = `${Math.ceil(Math.max(...b.map((q) => q.right)) - Math.min(...b.map((q) => q.left)) + 8)}px`;
    }
  };

  /** Where the camera stands: [scale, x, y] from art space to the screen, for a layer at depth d. */
  const view = (s, p, d) => {
    const narrow = M.tall, stones = s.scene === "stones", garden = s.scene === "garden";
    // on a phone the last two stones need the camera closer, so the figure stays below the words
    const hop = p < 0.1 ? p : 0.1 + 0.84 * (Math.min(4, clamp((p - 0.1) / 0.84) * M.principles) / 4), far = narrow && stones;
    const near1 = far ? smooth(0.4, 0.52, hop) : 0, near2 = far ? smooth(0.62, 0.74, hop) : 0;
    const under = narrow && s.card; // the words are on top, the art starts below them
    const H = under ? clamp(((vh - s.cardH - 78) / (ART_H - s.clear)) * ART_H, vh * 0.66, vh) : vh;
    const zoom = 1.05 + (still ? 0.03 : 0.085 * clamp(p) * d);
    const k = Math.max(vw / ART_W, mix(H, vh, near1) / ART_H) * zoom * (1 + 0.32 * near1 + 0.32 * near2), half = vw / 2 / k;
    let fx = narrow || half < 760 ? s.fx * ART_W : ART_W / 2;
    if (half < 760) {
      if (garden) fx = 288 + 285 * (M.plots - 1) * clamp((p + 0.02) / ((0.81 / M.plots) * Math.max(1, M.plots - 1)));
      else if (s.pan) fx = mix(half + 40, ART_W - 40 - half, stones ? clamp(0.02 + p * 1.05) * 0.97 : clamp(p * 1.1));
    }
    if (far) fx = 600 + 440 * smooth(0.18, 0.32, hop) + 360 * near1 + 270 * near2;
    fx = clamp(fx, half + 14, ART_W - 14 - half);
    const dx = still ? 0 : -M.px * 13 * d * (vw / 1440), dy = still ? 0 : -M.py * 6 * d, bottom = vh - ART_H * k + 1;
    const y = under ? (vh - ART_H * k) * (1 - near1) + 1 - near1 * 2 : clamp(H / 2 - (ART_H / 2) * k + dy, bottom, -1);
    return [k, vw / 2 - fx * k + dx, y];
  };

  /* ---------- drawing ---------- */
  let born = Infinity, last = performance.now(), fr = -1, booted = false, lastDrew = false, acc = 0, count = 0, seen = null;
  const drawCel = (c, s, p, t) => {
    const { g, q } = c, v = view(s, p, 0.75);
    M.cam = v;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.c.width, c.c.height);
    g.setTransform(v[0] * q, 0, 0, v[0] * q, v[1] * q, v[2] * q);
    g.lineJoin = "round";
    D.begin(g, fr);
    scenes[s.scene](p, t, pressed[s.key] != null ? now - pressed[s.key] : 99, M);
    c.t.needsUpdate = true;
  };

  /** paintings not needed for a while leave the graphics memory; the browser still has them */
  const tidy = (tick) => {
    if (tick && Object.keys(tex).length > (small ? 14 : 20)) for (const [f, o] of Object.entries(tex)) if (now - o.use > 12) drop(f);
  };

  let calm = -0.75; // which side of the stones scene goes quiet: the words change sides
  const paint = (s, p, t, tick, time) => {
    const atStart = cur === 0 && sy < s.top + vh * 0.3 && !still, boot = clamp((time - born) / 2800 - 0.1);
    let reveal = clamp((sy - s.top + vh) / vh);
    if (cur === 0) reveal = atStart && !booted ? boot : 1;
    if (boot >= 1) booted = true;
    if (still) reveal = reveal > 0.5 ? 1 : 0;
    const before = reveal < 1 && cur > 0 ? list[cur - 1] : null;
    for (const q of [list[cur + 1], list[cur - 1], s]) if (q) for (const l of paintingsOf(q)) want(l.file).use = now;

    if (flat) {
      const drew = tick || dirty || Math.abs(scrollY - sy) > 0.4 || (reveal < 1 && reveal > 0);
      if (!drew) return false;
      const scene = (q) => {
        const c = cels[list.indexOf(q) % 2], pp = q === s ? p : (sy - q.top) / Math.max(1, q.h - vh);
        if (tick || c.key !== q.key) { c.key = q.key; drawCel(c, q, still ? 0.72 : pp, t); }
        return { s: q, t, cel: c.c, dim: q.scene === "stones" ? calm : q.dim, tall: M.tall, view: (d) => view(q, pp, d), image: (f) => want(f).ok && tex[f].t.image };
      };
      flat.draw(before && scene(before), scene(s), reveal);
      dirty = false;
      tidy(tick);
      return true;
    }
    list.forEach((q, qi) => {
      const seenNow = q === s || q === before;
      for (const mesh of q.meshes) {
        if (!seenNow) { mesh.visible = false; continue; }
        const l = mesh.userData.layer, u = mesh.material.uniforms, pp = q === s ? p : (sy - q.top) / Math.max(1, q.h - vh);
        u.uR.value = q === s ? reveal : 1;
        if (l.kind === "actors") {
          const c = cels[qi % 2];
          if (tick || c.key !== q.key) { c.key = q.key; drawCel(c, q, still ? 0.72 : pp, t); }
          u.tx.value = c.t;
          mesh.visible = true;
          continue;
        }
        const v = view(q, pp, l.kind === "grass" ? 1.3 : l.d);
        u.uX.value.set(v[0], v[1] + (l.px && M.tall ? l.px * v[0] : 0), v[2], 0);
        if (q.scene === "stones") u.uSd.value = calm;
        if (l.file) { const x = want(l.file); u.tx.value = x.t; mesh.visible = x.ok; } else mesh.visible = true;
      }
    });
    const drew = tick || dirty || Math.abs(scrollY - sy) > 0.4 || (reveal < 1 && reveal > 0) || Math.abs(M.tx - M.px) + Math.abs(M.ty - M.py) > 0.02;
    if (drew) { r.render(world, camera); dirty = false; }
    tidy(tick);
    return drew;
  };

  /** Slow graphics get a slightly softer picture instead of a stuttering one. */
  const pace = (drew, took) => {
    // a frame held for most of a second is a throttled window, not slow painting
    if (took > 0.7 || !drew || !lastDrew) acc = count = 0;
    else {
      acc += took;
      if (++count === 26 || acc > 1.6) {
        const avg = acc / count;
        if (avg > 0.028 && quality < QUALITY.length - 1) { quality++; floor = Math.max(floor, quality); redo = true; }
        else if (avg < 0.0185 && quality > floor) { quality--; redo = true; }
        acc = count = 0;
      }
    }
    lastDrew = drew;
  };

  /* words that answer to the picture */
  let shownThought = null, shownWins = null, shownPlots = null;
  const light = (s, p) => {
    calm += ((M.think < 2 ? -0.75 : 0.75) - calm) * 0.12;
    if (s.scene === "stones" && shownThought !== M.think) {
      shownThought = M.think;
      thoughts.forEach((c) => c.classList.toggle("on", +c.dataset.k === M.think));
    }
    if (s.scene === "wins" && shownWins !== M.lit) {
      shownWins = M.lit;
      // six lanterns; the last one stands for everything after it
      wins.forEach((w, i) => w.classList.toggle("on", i < M.lit || M.lit >= Math.min(6, wins.length)));
    }
    if (s.scene === "garden") {
      const n = plots.length, all = M.grown >= M.plots, at = n > 6 ? Math.min(n - 1, Math.floor(clamp(p / 0.88) * n)) : Math.max(0, M.grown - 1), state = M.grown * 100 + at;
      if (state !== shownPlots) {
        shownPlots = state;
        plots.forEach((l, i) => { l.classList.toggle("on", all || i < M.grown); l.classList.toggle("now", i === at); });
      }
    }
    if (s !== seen) { seen = s; s.el.classList.add("in"); }
  };

  const map = $(".map"), mapCanvas = $(".map canvas"), stops = $$(".map li"), way = wayCanvas.getContext("2d");
  const drawMap = (t) => {
    const b = map?.getBoundingClientRect();
    if (!b || b.top > vh || b.bottom < 0) return;
    const q = clamp((vh * 0.62 - b.top) / b.height), g = mapCanvas.getContext("2d");
    map.style.setProperty("--p", q);
    stops.forEach((l) => l.classList.toggle("on", still || q > +l.dataset.y - 0.035));
    mapCanvas.style.left = `${50 + (330 / 14) * Math.sin(q * 15.5) * (1 - 0.15 * q)}%`;
    mapCanvas.style.top = `${q * 100}%`;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 300, 240);
    D.begin(g, fr);
    ripples(150, 176, 1.6, t);
    boat(150, 168 + Math.sin(t * 2) * 3, 1.9, Math.cos(q * 15.5) * 0.14 + Math.sin(t * 1.7) * 0.05);
  };
  /* the thread of water along the bottom: how far the boat has come */
  const drawWay = (t) => {
    const g = way, k = wayCanvas.width / vw, H = wayCanvas.clientHeight, q = clamp(sy / Math.max(1, document.documentElement.scrollHeight - innerHeight)), X = 34 + q * (vw - 68);
    const wave = (x) => H - 15 + Math.sin(x * 0.028 + t * 1.6) * 2.4 + Math.sin(x * 0.071 - t) * 1.2;
    const line = (b, w, a) => {
      if (b <= 12) return;
      ink(Array.from({ length: Math.ceil(b / 34) + 1 }, (_, i) => { const x = Math.min(b, i * 34); return [x, wave(x)]; }), w, "#fffaf0", { a, taper: 0 });
    };
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, vw, H);
    D.begin(g, fr);
    line(vw, 2.4, 0.5);
    line(X, 5, 0.95);
    boat(X, wave(X) - 2, 0.62, Math.sin(t * 1.8) * 0.08 + clamp((scrollY - sy) / 900, -0.3, 0.3));
  };

  const frame = (time) => {
    if (signal.aborted) return;
    requestAnimationFrame(frame);
    // 60 pictures a second is plenty: faster screens would only make the graphics work twice as hard
    if (document.hidden || time - last < 11) return;
    if (redo) { redo = false; measure(); }
    const took = (time - last) / 1000, dt = Math.min(0.1, took), before = sy;
    last = time;
    now += dt;
    const t = still ? 5 : now;
    sy += (scrollY - sy) * (still ? 1 : 1 - Math.exp(-dt * 6.5));
    const v = (sy - before) / Math.max(dt, 0.004) / vh;
    M.v += (Math.min(1.2, Math.abs(v)) - M.v) * (1 - Math.exp(-dt * (Math.abs(v) > M.v ? 12 : 3.2)));
    if (Math.abs(v) > 0.05) M.dir = v > 0 ? 1 : -1;
    if (Math.abs(scrollY - sy) < 0.3) sy = scrollY;
    M.px += (M.tx - M.px) * Math.min(1, dt * 5);
    M.py += (M.ty - M.py) * Math.min(1, dt * 5);
    shared.uT.value = t;
    if (M.mx != null) { const u = shared.uM.value; u.x += (M.mx - u.x) * 0.25; u.y += (M.my - u.y) * 0.25; u.z = small ? 0.6 : 1; }

    const f = Math.floor(now * 12), tick = f !== fr;
    fr = f;
    cur = 0;
    list.forEach((s, i) => { if (sy > s.top - vh) cur = i; });
    const s = list[cur], p = (sy - s.top) / Math.max(1, s.h - vh);
    const covered = pages.some((e) => { const b = e.getBoundingClientRect(); return b.top < -40 && b.bottom > vh + 40; });
    if (!covered) pace(paint(s, p, t, tick, time), took);
    light(s, p);
    if (!tick) return;
    root.classList.toggle("onpage", pages.some((e) => { const b = e.getBoundingClientRect(); return b.top < 20 && b.bottom > 50; }));
    drawMap(t);
    drawWay(t);
  };

  /* ---------- start: nothing is shown until every painting, font and picture is here ---------- */
  if (!r) goFlat();
  on(window, "resize", () => { measure(); strokes(); });
  const watch = new ResizeObserver(measure);
  watch.observe($("main"));
  measure();
  const files = [...new Set(list.flatMap((s) => paintingsOf(s).map((l) => l.file)))];
  const picture = (f) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = art(f); });
  const texture = (f) => new Promise((ok) => {
    const o = want(f);
    (function wait() { if (o.ok || signal.aborted) ok(); else setTimeout(wait, 30); })();
  });
  load([
    () => document.fonts.load(`400 40px ${brush}`),
    () => document.fonts.load(`600 20px ${hand}`),
    // phones keep only the first places in graphics memory; the rest waits in the browser's cache
    ...files.map((f, i) => () => (!small || i < 9 ? texture(f) : picture(f))),
    ...(map ? [() => picture("map"), () => picture("river")] : []),
  ]).then(() => {
    if (signal.aborted) return;
    measure();
    strokes();
    root.classList.remove("loading");
    root.classList.add("open");
    born = last = performance.now();
    setTimeout(() => { overlay.hidden = true; }, 900);
    requestAnimationFrame(frame);
  });

  return () => {
    life.abort();
    watch.disconnect();
    audio?.close();
    Object.keys(tex).forEach(drop);
    for (const c of cels) c.t.dispose();
    for (const s of list) for (const m of s.meshes) m.material.dispose();
    paper.dispose();
    blades.dispose();
    quad.dispose();
    r?.dispose();
    flat?.canvas.remove();
  };
}
