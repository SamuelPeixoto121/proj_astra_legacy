// Arte das Terras Vulcânicas: chão do mapa inteiro (basalto com rachaduras que
// brilham, trilha de cinzas, rios e poças de lava, pontes, cratera do chefe) e
// os sprites do cenário (pedras, cristais, árvores queimadas, colunas, tocos,
// montes de cinza, ossos, cogumelos de brasa, obsidiana, respiradouros).
// Tudo desenhado por código, igual ao dos Picos. A geometria vem de
// src/world/volcanoLayout.ts, a mesma usada pelo jogo (lava e pontes batem).
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";
import { VOLCANO_CRATER, VOLCANO_HEIGHT, VOLCANO_WIDTH } from "../../src/config.ts";
import { inCrater, lavaAt, onBridge, trailAt } from "../../src/world/volcanoLayout.ts";

const S = 3; // PIXEL_SCALE
export const VOLCANO_GROUND_SIZE = { width: Math.ceil(VOLCANO_WIDTH / S), height: Math.ceil(VOLCANO_HEIGHT / S) } as const;

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const hash = (x: number, y: number, s = 0): number => { let h = (x * 374761393 + y * 668265263 + s * 2246822519 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x: number, y: number, s = 0): number => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return hash(xi, yi, s) * (1 - u) * (1 - v) + hash(xi + 1, yi, s) * u * (1 - v) + hash(xi, yi + 1, s) * (1 - u) * v + hash(xi + 1, yi + 1, s) * u * v; };
const fbm = (x: number, y: number, s = 0): number => vnoise(x / 30, y / 30, s) * 0.55 + vnoise(x / 9, y / 9, s + 1) * 0.3 + vnoise(x / 3, y / 3, s + 2) * 0.15;
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const pick = (pal: readonly string[], v: number): string => pal[Math.max(0, Math.min(pal.length - 1, Math.round(v)))];
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };

// ---------------------------------------------------------------- paleta
const OUT = "#120c16";
const BASALT = ["#211a28", "#281f30", "#302538", "#392c42"] as const;
const ROCK = ["#1c1522", "#2c2236", "#43344f", "#5e4a6a"] as const; // do escuro ao claro
const TRAIL = ["#463a38", "#52453f", "#5c4e46"] as const;
const ASHBROWN = { edge: "#1a1418", dark: "#2c2422", pebble: "#9a9088" };
const WOOD = { dark: "#2a1a12", mid: "#5a3c26", plank: "#97704a", light: "#b58a5a", deep: "#0e0a0c" };
const LAVA = { crust: "#24100f", dark: "#7a1a14", mid: "#d03a14", base: "#ff6a22", warm: "#ff7a26", bright: "#ff9a30", hot: "#ffd36b", white: "#fff0a0" };
const EMBER = { low: "#c9421a", mid: "#ff5a1f", high: "#ff8a2a", hot: "#ffb347" };
const CRY = { hi: "#ffb0b8", light: "#ff4a5a", mid: "#c01f3a", dark: "#7a1230" };

// ---------------------------------------------------------------- chão
export function volcanoGround(): PixelCanvas {
  const { width: W, height: H } = VOLCANO_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(41);
  const lava = new Uint8Array(W * H), bridge = new Uint8Array(W * H), trail = new Uint8Array(W * H), edge = new Uint8Array(W * H), crater = new Uint8Array(W * H), rim = new Uint8Array(W * H);
  const along = new Float32Array(W * H), dist = new Float32Array(W * H), side = new Float32Array(W * H);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, wx = x * S + 1.5, wy = y * S + 1.5, t = trailAt(wx, wy);
    trail[i] = t.onTrail ? 1 : 0; edge[i] = t.onEdge ? 1 : 0; along[i] = t.along / S; dist[i] = t.distance / S;
    side[i] = t.dirX * 0 + t.dirY * 0; // (lado calculado abaixo, só para pontes)
    if (inCrater(wx, wy, 1)) crater[i] = 1; else if (inCrater(wx, wy, 1.07)) rim[i] = 1;
    if (lavaAt(wx, wy)) lava[i] = 1;
    if (onBridge(wx, wy) && !crater[i] && !rim[i]) bridge[i] = 1;
  }
  const chamfer = (mask: Uint8Array, inside: boolean): Float32Array => {
    const INF = 1e6, d = new Float32Array(W * H), want = inside ? 1 : 0;
    for (let i = 0; i < d.length; i++) d[i] = mask[i] === want ? INF : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x > 0) v = Math.min(v, d[i - 1] + 1); if (y > 0) { v = Math.min(v, d[i - W] + 1); if (x > 0) v = Math.min(v, d[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 1.41); } d[i] = v; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x < W - 1) v = Math.min(v, d[i + 1] + 1); if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 1.41); if (x > 0) v = Math.min(v, d[i + W - 1] + 1.41); } d[i] = v; }
    return d;
  };
  const inLava = chamfer(lava, true), outLava = chamfer(lava, false);

  // basalto: manchas largas e pequenas em 4 tons, com pontilhado
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, pick(BASALT, fbm(x, y, 1) * 3.4 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.9));
  for (let n = 0; n < Math.round((W * H) / 700); n++) { // cinza clara espalhada (manchas de cinza) e pedrinhas
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), rx = 3 + Math.floor(rnd() * 8), ry = 1 + Math.floor(rnd() * 3);
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1 && rnd() < 0.55) { const cur = c.get(x + i, y + j); if (cur) c.set(x + i, y + j, mix(cur, "#6a5a74", 0.16)); }
  }
  for (let n = 0; n < Math.round((W * H) / 260); n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); c.set(x, y, rnd() < 0.5 ? "#4a3a58" : "#18121e"); if (rnd() < 0.4) c.set(x + 1, y, "#56456a"); } // pedrinhas e grãos
  for (let n = 0; n < Math.round((W * H) / 3200); n++) { // marcas de queimado: mancha escura com brasa na borda
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), r = 3 + Math.floor(rnd() * 5);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * 1.5) / r; if (d <= 1) { const cur = c.get(x + i, y + j); if (cur) c.set(x + i, y + j, mix(cur, "#0c070f", 0.55 - d * 0.3)); } else if (d <= 1.15 && rnd() < 0.18) c.set(x + i, y + j, EMBER.low); }
  }

  // luz da lava no chão em volta (laranja que some com a distância)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (lava[i]) continue; const d = outLava[i], reach = 18; if (d < reach) { const t = Math.pow(1 - d / reach, 1.8) * 0.34 * (BAYER[y % 4][x % 4] / 16 * 0.5 + 0.75); const cur = c.get(x, y); if (cur) c.set(x, y, mix(cur, "#ff5a1f", t)); } }

  // trilha de cinzas
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (lava[i] || bridge[i]) continue;
    if (trail[i]) { let col = pick(TRAIL, hash(x, y, 4) * 2.4 + fbm(x, y, 5) * 0.8); if (!trail[i - W] && y > 0) col = ASHBROWN.dark; c.set(x, y, col); }
    else if (edge[i]) c.set(x, y, ASHBROWN.edge);
  }
  for (let n = 0; n < 900; n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x; if (trail[i] && !lava[i]) { c.set(x, y, rnd() < 0.5 ? ASHBROWN.dark : ASHBROWN.pebble); if (rnd() < 0.3) c.set(x + 1, y, ASHBROWN.dark); } } // pedrinhas e pegadas
  for (let n = 0; n < 160; n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x; if ((trail[i] || edge[i]) && !lava[i]) { c.set(x, y, EMBER.mid); c.set(x, y + 1, "#12090f"); } } // brasinhas caídas na trilha

  // cratera do chefe
  const cr = { x: VOLCANO_CRATER.x / S, y: VOLCANO_CRATER.y / S, rx: VOLCANO_CRATER.rx / S, ry: VOLCANO_CRATER.ry / S };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = Math.hypot((x - cr.x) / cr.rx, (y - cr.y) / cr.ry);
    if (crater[i]) {
      const base = pick(["#1a1420", "#221a2a", "#2b2133"], fbm(x, y, 20) * 2.6 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.6), ring = Math.abs(((d * 3) % 1) - 0.5) < 0.025;
      c.set(x, y, ring ? "#5a2e24" : base);
      if (d > 0.88) c.set(x, y, mix(c.get(x, y) as string, "#ff5a1f", (d - 0.88) * 2.4 * (BAYER[y % 4][x % 4] / 16 + 0.3)));
    } else if (rim[i]) c.set(x, y, y > cr.y ? (hash(x, y, 5) < 0.3 ? "#6a5470" : "#3a2c44") : (hash(x, y, 5) < 0.4 ? "#4a3a52" : "#2a1f33"));
  }
  for (let a = 0; a < 90; a++) { const t = (a / 90) * Math.PI * 2; c.set(Math.round(cr.x + Math.cos(t) * cr.rx * 0.97), Math.round(cr.y + Math.sin(t) * cr.ry * 0.97), a % 2 ? EMBER.high : EMBER.low); }
  for (let n = 0; n < 22; n++) { // rachaduras brilhando dentro da cratera
    let x = cr.x + (rnd() - 0.5) * cr.rx * 1.5, y = cr.y + (rnd() - 0.5) * cr.ry * 1.4, a = rnd() * 6.28;
    for (let k = 0; k < 10 + Math.floor(rnd() * 12); k++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a) * 0.8; if (!crater[Math.round(y) * W + Math.round(x)]) break; c.set(Math.round(x), Math.round(y) + 1, "#0e080c"); c.set(Math.round(x), Math.round(y), k % 4 === 0 ? EMBER.hot : "#a8301a"); }
  }
  for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; // runas gravadas no anel de dentro
    const rx2 = cr.x + Math.cos(t) * cr.rx * 0.5, ry2 = cr.y + Math.sin(t) * cr.ry * 0.5; rect(c, rx2 - 1, ry2 - 1, 3, 3, "#3a2a30"); c.set(Math.round(rx2), Math.round(ry2), EMBER.low); }

  // rachaduras brilhantes pelo chão (a rocha racha e a lava aparece por baixo)
  for (let n = 0; n < 130; n++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), a = rnd() * 6.28; const len = 14 + Math.floor(rnd() * 30);
    const i0 = y * W + x; if (lava[i0] || trail[i0] || crater[i0] || rim[i0] || edge[i0]) continue;
    for (let k = 0; k < len; k++) {
      a += (rnd() - 0.5) * 0.8; x += Math.round(Math.cos(a)); y += Math.round(Math.sin(a) * 0.8); const i = y * W + x;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || lava[i] || trail[i] || crater[i] || rim[i] || edge[i]) break;
      c.set(x, y + 1, "#12090f"); c.set(x, y, k % 5 === 0 ? EMBER.hot : EMBER.mid);
      if (k % 9 === 4 && rnd() < 0.5) { const bx = x + (rnd() < 0.5 ? -1 : 1) * 2, by = y + Math.floor(rnd() * 2); const bi = by * W + bx; if (!lava[bi] && !trail[bi]) { c.set(bx, by, EMBER.low); c.set(bx + 1, by + 1, EMBER.low); } } // ramificação curta
    }
  }
  for (let n = 0; n < 260; n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x; if (!lava[i] && !trail[i] && outLava[i] < 22 && outLava[i] > 1) c.set(x, y, rnd() < 0.6 ? EMBER.high : LAVA.hot); } // brasas

  // lava: margem de crosta, miolo vivo, correntes, placas escuras e faíscas
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!lava[i]) continue;
    const d = inLava[i];
    const flow = vnoise(x / 9, y / 2.2, 9) * 0.6 + vnoise(x / 4, y / 1.6, 13) * 0.4;
    let col: string;
    if (d <= 1) col = LAVA.crust;
    else if (d <= 2.6) col = LAVA.dark;
    else if (d <= 4.5) col = LAVA.mid;
    else if (flow > 0.72) col = LAVA.hot;
    else if (d <= 8) col = flow > 0.58 ? LAVA.warm : LAVA.base;
    else col = flow > 0.6 ? LAVA.bright : flow > 0.4 ? LAVA.warm : LAVA.base;
    if (d > 3 && vnoise(x / 10, y / 7, 77) > 0.8) col = flow > 0.5 ? "#7a2414" : "#4a1812"; // placas de crosta flutuando
    if (d > 3 && hash(x, y, 55) < 0.01) col = LAVA.white;
    c.set(x, y, col);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (lava[i] && !lava[i + W] && y < H - 1 && !bridge[i + W]) c.set(x, y, LAVA.crust); } // sombra da margem de baixo

  // pontes de madeira com a largura da estrada (entram 4 px na terra dos dois lados)
  const awayFromBridge = chamfer(bridge, false);
  const deck = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (bridge[i] || (trail[i] && !lava[i] && awayFromBridge[i] <= 4 && !crater[i])) deck[i] = 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!deck[i]) continue;
    const t = trailAt(x * S + 1.5, y * S + 1.5), v = t.along / S, half = t.half / S, off = t.distance / S;
    const plank = Math.floor(v / 3), seam = Math.floor(v) % 3 === 2;
    let col = seam ? "#4a301e" : hash(plank, Math.floor(off / 5), 8) < 0.28 ? "#c0925a" : "#a87a4c";
    const post = Math.floor(v) % 8 < 2;
    if (off > half - 1) col = "#120a06"; // contorno do corrimão
    else if (off > half - 2.2) col = post ? "#e8c08a" : "#d0a46c"; // trilho de cima (claro)
    else if (off > half - 3.6) col = post ? "#1c120c" : "#3a2416"; // sombra do corrimão e postes
    c.set(x, y, col);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // sombra da ponte na lava
    const i = y * W + x;
    if (!deck[i] && lava[i] && (deck[i - W] || deck[i - 2 * W])) c.set(x, y, "#3a1410");
  }
  return c;
}

// ---------------------------------------------------------------- sprites de cenário
export function rock(seed: number, size: number): PixelCanvas { // size: 0 pequena, 1 média, 2 grande
  const r = seededRandom(seed * 13 + size), w = [10, 16, 25][size] + Math.floor(r() * 4), h = [7, 11, 17][size] + Math.floor(r() * 3), c = new PixelCanvas(w + 2, h + 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - (w - 1) / 2) / (w / 2), dy = (y - (h - 1) / 2) / (h / 2);
    if (dx * dx + dy * dy * 1.1 > 1 - r() * 0.12) continue;
    const lit = dx * -0.6 + dy * -0.8 + (r() - 0.5) * 0.35;
    c.set(x + 1, y + 1, lit > 0.45 ? ROCK[3] : lit > 0.0 ? ROCK[2] : lit > -0.45 ? ROCK[1] : ROCK[0]);
  }
  if (size > 0) for (let k = 0; k < size + 1; k++) { let x = 2 + Math.floor(r() * (w - 4)), y = 2 + Math.floor(r() * (h - 4)); for (let s = 0; s < 3 + size * 2; s++) { if (c.get(x + 1, y + 1)) c.set(x + 1, y + 1, s % 3 === 0 ? EMBER.high : EMBER.low); x += r() < 0.5 ? 1 : 0; y += r() < 0.6 ? 1 : 0; } } // veios de brasa
  outline(c, OUT); return c;
}
export function crystal(kind: number): PixelCanvas {
  const r = seededRandom(kind * 7 + 3), n = 2 + (kind % 3), c = new PixelCanvas(18, 20);
  for (let k = 0; k < n; k++) {
    const bx = 4 + Math.floor(r() * 10), h = 7 + Math.floor(r() * 10), lean = Math.round((r() - 0.5) * 3);
    for (let y = 0; y < h; y++) { const t = y / h, half = Math.max(0, Math.round((1 - t) * 2.3)); for (let x = -half; x <= half; x++) c.set(bx + x + Math.round(lean * t), 18 - y, x < 0 ? CRY.hi : x === 0 ? CRY.light : CRY.mid); }
    c.set(bx, 18, CRY.dark); c.set(bx + 1, 18, CRY.dark);
  }
  rect(c, 2, 18, 14, 1, "#2c2236"); outline(c, OUT); return c;
}
export function burnedTree(seed: number): PixelCanvas {
  const r = seededRandom(seed * 19 + 5), h = 26 + Math.floor(r() * 12), c = new PixelCanvas(30, h + 4), cx = 15;
  for (let y = 0; y < h; y++) { const w = y > h - 7 ? 5 : y > h * 0.5 ? 4 : 3; for (let x = 0; x < w; x++) c.set(cx - 2 + x + Math.round(Math.sin(y / 6 + seed) * 0.9), h + 2 - y, x === 0 ? "#4a3430" : x === w - 1 ? "#1c1216" : "#2e201f"); }
  for (let b = 0; b < 5; b++) { const by = h - 7 - b * 4 - Math.floor(r() * 2), dir = b % 2 ? 1 : -1, len = 4 + Math.floor(r() * 6); for (let k = 1; k <= len; k++) { const px = cx + dir * k, py = by - Math.floor(k * 0.75); c.set(px, py, "#2e201f"); c.set(px, py + 1, "#1c1216"); if (k === len && r() < 0.7) { c.set(px + dir, py - 1, "#2e201f"); c.set(px + dir, py - 2, EMBER.high); } } }
  for (let e = 0; e < 5; e++) c.set(cx - 1 + Math.floor(r() * 3), 5 + Math.floor(r() * (h - 8)), r() < 0.5 ? EMBER.high : LAVA.hot); // brasas no tronco
  for (let i = -4; i <= 4; i++) c.set(cx + i, h + 2, "#1c1216"); // raízes
  outline(c, OUT); return c;
}
export function column(seed: number): PixelCanvas { // coluna de basalto
  const r = seededRandom(seed * 23 + 1), h = 15 + Math.floor(r() * 10), c = new PixelCanvas(17, h + 4);
  for (let k = 0; k < 3; k++) { const bx = 1 + k * 5, hh = h - Math.floor(r() * 8); for (let y = 0; y < hh; y++) for (let x = 0; x < 5; x++) c.set(bx + x, h + 2 - y, y > hh - 3 ? ROCK[3] : x === 0 ? ROCK[2] : x === 4 ? ROCK[0] : ROCK[1]); }
  outline(c, OUT); return c;
}
export function stump(seed: number): PixelCanvas {
  const r = seededRandom(seed * 5 + 2), c = new PixelCanvas(16, 14);
  disc(c, 8, 8, 6, 4, "#2e201f"); disc(c, 8, 6, 5.5, 3, "#4a3430"); disc(c, 8, 6, 3, 1.6, "#1c1216");
  for (let i = 0; i < 4; i++) c.set(3 + Math.floor(r() * 10), 7 + Math.floor(r() * 4), r() < 0.5 ? EMBER.high : EMBER.low);
  outline(c, OUT); return c;
}
export function mound(seed: number): PixelCanvas { // monte de cinza com brasas
  const r = seededRandom(seed * 11 + 9), w = 14 + Math.floor(r() * 8), c = new PixelCanvas(w, 8);
  for (let x = 0; x < w; x++) { const hh = Math.round(Math.sin((x / (w - 1)) * Math.PI) * (3 + r() * 1.6)); for (let y = 0; y < hh; y++) c.set(x, 7 - y, y === hh - 1 ? "#8a7e84" : y > 1 ? "#4a4046" : "#5e5258"); }
  for (let i = 0; i < 3; i++) c.set(2 + Math.floor(r() * (w - 4)), 5 + Math.floor(r() * 2), r() < 0.5 ? EMBER.mid : EMBER.high);
  outline(c, OUT); return c;
}
export function bones(kind: number): PixelCanvas {
  const c = new PixelCanvas(22, 12), B = ["#e8dccc", "#c8b8a4", "#8a7a6c"];
  if (kind === 0) { // costelas
    rect(c, 3, 8, 16, 1, B[1]);
    for (let i = 0; i < 4; i++) { const x = 5 + i * 4; for (let k = 0; k < 5; k++) c.set(x + (k > 2 ? 1 : 0), 8 - k, B[0]); c.set(x + 1, 3, B[1]); c.set(x - 1, 8, B[2]); }
  } else { // caveira de lado com um osso
    disc(c, 7, 6, 4, 3.4, B[0]); disc(c, 7, 7, 3.4, 2.4, B[1]); rect(c, 10, 7, 3, 2, B[1]); c.set(6, 5, OUT); c.set(8, 5, OUT); c.set(9, 7, OUT); rect(c, 13, 9, 7, 1, B[0]); c.set(20, 8, B[0]); c.set(20, 10, B[0]); c.set(13, 8, B[0]); c.set(13, 10, B[0]);
  }
  outline(c, OUT); return c;
}
export function fungus(kind: number): PixelCanvas { // cogumelos de brasa: brilham
  const r = seededRandom(kind * 17 + 4), n = 2 + kind, c = new PixelCanvas(16, 12);
  for (let k = 0; k < n; k++) {
    const bx = 3 + Math.floor((k / n) * 9) + Math.floor(r() * 2), h = 3 + Math.floor(r() * 3), w = 2 + Math.floor(r() * 2);
    rect(c, bx, 11 - h, 1, h, "#5a3a30"); disc(c, bx, 10 - h, w, 1.6, EMBER.mid); disc(c, bx, 9 - h, w - 0.5, 1, EMBER.hot); c.set(bx - 1, 9 - h, LAVA.white);
  }
  outline(c, OUT); return c;
}
export function obsidian(kind: number): PixelCanvas { // cacos de obsidiana: pontudos e brilhantes
  const r = seededRandom(kind * 29 + 6), n = 2 + (kind % 2), c = new PixelCanvas(16, 16), O = ["#0e0a18", "#241a38", "#3e2e5e", "#8a6ec0"];
  for (let k = 0; k < n; k++) { const bx = 3 + Math.floor(r() * 9), h = 6 + Math.floor(r() * 7); for (let y = 0; y < h; y++) { const half = Math.round((1 - y / h) * 2); for (let x = -half; x <= half; x++) c.set(bx + x, 14 - y, x < 0 ? O[2] : x === 0 ? O[1] : O[0]); } c.set(bx - 1, 14 - Math.floor(h * 0.6), O[3]); }
  outline(c, "#07040c"); return c;
}
export function vent(): PixelCanvas { // respiradouro: buraco fumegando no chão
  const c = new PixelCanvas(22, 12);
  disc(c, 11, 7, 9, 3.6, "#1c1522"); disc(c, 11, 7, 7, 2.6, "#0e0810"); disc(c, 11, 7, 5, 1.8, LAVA.dark); disc(c, 11, 7, 3, 1, LAVA.bright); c.set(11, 7, LAVA.white);
  for (let i = 0; i < 10; i++) c.set(2 + Math.floor(i * 1.9), 5 + (i % 2), i % 3 === 0 ? ROCK[3] : ROCK[2]);
  outline(c, OUT); return c;
}
