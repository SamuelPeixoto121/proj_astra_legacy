// Arte do Pântano Sombrio (Ato 3): chão com lagos e trilha, árvores mortas
// (14 diferentes), mato, pedras, estátuas de bruxa, tochas e os inimigos
// (Espírito do Pântano e Feiticeira, com animações).
// Tudo desenhado por código; a mesma execução gera sempre as mesmas imagens.
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";
import type { Anim } from "./animations.ts";
import { SWAMP_HEIGHT, SWAMP_MUD_POOLS, SWAMP_PATH, SWAMP_WIDTH } from "../../src/config.ts";

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// Cores claras: o filtro escuro da cena (SWAMP_TINT) é que deixa tudo sombrio.
const G = ["#3a4a2a", "#3e5030", "#364426", "#42553a"], G_LIGHT = "#587238", G_DARK = "#27331b";
const WATER = { deep: "#143838", dark: "#1d5050", mid: "#2b6e64", light: "#468f76", spec: "#9ad6b0" };
const MUD = { base: "#5c4731", light: "#7c6144", dark: "#3c2d1f", deep: "#241a12" };
const LEAF = { deep: "#1f4a26", dark: "#2c6030", mid: "#3f7e36", light: "#6aa83e", hi: "#a6d04e" };
const WOOD = { base: "#5a4230", dark: "#35261b", deep: "#1e140e", light: "#7e6044" };
const STONE = { base: "#8a9684", light: "#b4c2ae", dark: "#5a6656", deep: "#1c241c" };
const MOSS = ["#3a7a34", "#58c22a", "#26502e"];
const EYE = "#d8ff6a";

// ---------------------------------------------------------------- árvores mortas (7 tipos x 2 sementes)
// ---------------------------------------------------------------- árvore morta retorcida
export function deadTree(seed: number, kind = 0): PixelCanvas {
  const rnd = seededRandom(seed * 7 + kind);
  // cada tipo muda altura, curva, galhos, tronco quebrado/duplo/oco
  const T = [
    { h: 60, trunk: 30, lean: 2, forks: 3, broken: false, twin: false, hollow: false, thick: 8 },   // alta e bifurcada
    { h: 56, trunk: 26, lean: 9, forks: 2, broken: false, twin: false, hollow: false, thick: 8 },   // inclinada
    { h: 46, trunk: 20, lean: -3, forks: 0, broken: true, twin: false, hollow: false, thick: 11 },  // tronco quebrado
    { h: 58, trunk: 28, lean: 0, forks: 2, broken: false, twin: true, hollow: false, thick: 6 },    // dois troncos
    { h: 52, trunk: 24, lean: -4, forks: 2, broken: false, twin: false, hollow: true, thick: 12 },  // oca, tronco grosso
    { h: 44, trunk: 14, lean: 0, forks: 4, broken: false, twin: false, hollow: false, thick: 10 },  // baixa e retorcida, galhos baixos
    { h: 62, trunk: 34, lean: -7, forks: 1, broken: false, twin: false, hollow: false, thick: 6 },  // fina e comprida
  ][kind % 7];
  const w = 48, h = T.h, c = new PixelCanvas(w, h), cx = w / 2, base = h - 4;
  const line = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, col: string) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = (w0 + (w1 - w0) * t) / 2; for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) if (j * j + k * k <= r * r + 0.3) c.set(Math.round(x + j), Math.round(y + k), col); } };
  for (const d of [-1, 1, -1, 1].slice(0, kind === 5 ? 4 : 3)) line(cx + d, base - 4, cx + d * (6 + rnd() * (kind === 5 ? 12 : 6)), base + 1, kind === 5 ? 6 : 5, 2, WOOD.base);
  const tips: [number, number][] = [];
  const br = (x: number, y: number, a: number, len: number, wd: number, dep: number): void => { let bx = x, by = y, an = a; for (let i = 1; i <= 7; i++) { an += (rnd() - 0.5) * 0.7; const nx = bx + Math.cos(an) * len / 7, ny = by + Math.sin(an) * len / 7; line(bx, by, nx, ny, wd * (1 - i / 7 * 0.5) + 0.6, wd * (1 - (i + 1) / 7 * 0.5) + 0.6, WOOD.base); bx = nx; by = ny; if (dep > 0 && i === 3 + Math.floor(rnd() * 2)) br(bx, by, an + (rnd() < 0.5 ? -0.9 : 0.9), len * 0.62, wd * 0.6, dep - 1); } tips.push([bx, by]); };
  const trunk = (ox: number, th: number, tr: number, lean: number, ph: number): [number, number] => { let px = cx + ox, py = base - 2; for (let i = 1; i <= 16; i++) { const t = i / 16, x = cx + ox + Math.sin(t * 4 + ph) * 3 * t + lean * t, y = base - 2 - t * tr; line(px, py, x, y, th - 4 * t * (kind === 2 ? 0.3 : 1), th - 4 * (t + 1 / 16) * (kind === 2 ? 0.3 : 1), WOOD.base); px = x; py = y; } return [px, py]; };
  const top = trunk(T.twin ? -6 : 0, T.thick, T.trunk, T.lean, rnd() * 5);
  if (T.broken) { // topo partido em lascas
    for (let i = 0; i < 5; i++) line(top[0] - 5 + i * 2.4, top[1], top[0] - 5 + i * 2.4 + (rnd() - 0.5) * 2, top[1] - 3 - Math.floor(rnd() * 8), 2.2, 1.2, WOOD.base);
    br(top[0] - 4, top[1] + 6, -Math.PI + 0.35, 10, 3, 1); // um galho que sobrou
  } else if (T.twin) {
    const t2 = trunk(8, T.thick - 1, T.trunk - 6, 4, rnd() * 5);
    br(top[0], top[1], -Math.PI / 2 - 0.3, 13, 3.5, 2); br(t2[0], t2[1], -Math.PI / 2 + 0.3, 12, 3.5, 2); br(top[0], top[1] + 6, -Math.PI + 0.3, 11, 3, 1);
  } else {
    br(top[0], top[1], -Math.PI / 2 + (rnd() - 0.5) * 0.4, 12 + rnd() * 5, 4, 2);
    for (let f = 0; f < T.forks; f++) { const dir = f % 2 ? 1 : -1, yy = top[1] + 4 + f * (kind === 5 ? 3 : 6); br(top[0], yy, dir < 0 ? -Math.PI + 0.3 + rnd() * 0.5 : -0.3 - rnd() * 0.5, 11 + rnd() * 8, 3.5, 2); }
  }
  const m = new PixelCanvas(w, h); for (let i = 0; i < c.data.length; i++) m.data[i] = c.data[i];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!m.get(x, y)) continue; if (!m.get(x - 1, y)) c.set(x, y, WOOD.light); else if (!m.get(x + 1, y)) c.set(x, y, WOOD.deep); else if (rnd() < 0.12) c.set(x, y, WOOD.dark); }
  if (T.hollow) { const hx = Math.round(cx + T.lean * 0.3), hy = base - 14; disc(c, hx, hy, 3, 5, WOOD.deep); disc(c, hx, hy + 1, 2, 3, "#050302"); for (let k = -3; k <= 3; k++) c.set(hx + k, hy - 5 + (Math.abs(k) % 2), WOOD.light); }
  const mossy = kind === 3 || kind === 6 ? 1 : kind === 4 ? 0.3 : 0.7;
  for (const [x, y] of tips) { if (rnd() > mossy) continue; const sx = Math.round(x + (rnd() - 0.5) * 4), len = 4 + Math.floor(rnd() * 12); for (let k = 0; k < len; k++) c.set(sx + (k % 4 === 2 ? 1 : 0), Math.round(y) + 1 + k, k % 3 === 0 ? "#5a7a52" : "#3a5a3a"); }
  if (kind === 1 || kind === 5) for (let n = 0; n < 6; n++) c.set(cx - 6 + Math.floor(rnd() * 12), base - 3 - Math.floor(rnd() * 6), MOSS[Math.floor(rnd() * 3)]);
  outline(c, WOOD.deep); return c;
}
/** 14 árvores mortas, todas diferentes entre si. */
export function deadTrees(): PixelCanvas[] {
  return Array.from({ length: 14 }, (_, i) => deadTree(100 + i * 13, i % 7));
}

// ---------------------------------------------------------------- arbusto escuro
export function bush(seed: number): PixelCanvas {
  const rnd = seededRandom(seed), c = new PixelCanvas(20, 14);
  disc(c, 10, 9, 9, 5, LEAF.dark); disc(c, 7, 7, 6, 4, LEAF.mid); disc(c, 13, 8, 5, 4, LEAF.mid);
  for (let n = 0; n < 14; n++) { const x = 3 + Math.floor(rnd() * 14), y = 3 + Math.floor(rnd() * 8); if (c.get(x, y)) c.set(x, y, rnd() < 0.5 ? LEAF.light : LEAF.deep); }
  if (rnd() < 0.5) { c.set(6, 5, "#c04a5a"); c.set(12, 6, "#c04a5a"); }
  outline(c, LEAF.deep); return c;
}


// ---------------------------------------------------------------- estátua de bruxa
export function witchStatue(): PixelCanvas {
  const c = new PixelCanvas(20, 34);
  // base
  rect(c, 3, 29, 14, 4, STONE.base); rect(c, 3, 29, 14, 1, STONE.light); rect(c, 3, 32, 14, 1, STONE.dark);
  // manto
  for (let y = 14; y < 29; y++) { const half = 4 + Math.floor((y - 14) * 0.38); for (let x = 10 - half; x <= 10 + half; x++) c.set(x, y, x < 8 ? STONE.light : x > 12 ? STONE.dark : STONE.base); }
  rect(c, 7, 17, 6, 1, STONE.dark); rect(c, 9, 18, 2, 10, STONE.dark);
  // cabeça e chapéu pontudo
  rect(c, 8, 10, 4, 5, STONE.light); rect(c, 7, 9, 6, 2, STONE.base);
  rect(c, 3, 8, 14, 2, STONE.base); rect(c, 3, 8, 14, 1, STONE.light);
  for (let y = 0; y < 8; y++) { const half = Math.floor(y * 0.45) + 1; for (let x = 10 - half; x <= 10 + half; x++) c.set(x + (y < 3 ? 1 : 0), y, x < 10 ? STONE.light : STONE.base); }
  // cajado
  rect(c, 16, 6, 1, 23, "#4a3828"); disc(c, 16, 5, 2, 2, "#6fe08a"); c.set(15, 4, "#d0ffd8");
  // musgo
  for (const [x, y] of [[5, 29], [8, 29], [13, 31], [4, 22], [14, 25]] as const) { c.set(x, y, LEAF.mid); c.set(x + 1, y, LEAF.light); }
  outline(c, STONE.deep);
  return c;
}
export function torchFrame(frame = 0): PixelCanvas {
  const c = new PixelCanvas(10, 26);
  rect(c, 4, 10, 2, 15, "#4a3828"); rect(c, 3, 8, 4, 3, "#2a2a2a"); rect(c, 3, 8, 4, 1, "#5a5a5a");
  const h = [5, 6, 5, 4][frame % 4], shift = [0, 1, 0, -1][frame % 4];
  rect(c, 3, 8 - h, 4, h, "#f77622"); rect(c, 4 + (shift > 0 ? 1 : 0), 6 - h, 2, h - 1, "#feae34"); rect(c, 4, 5 - Math.min(h, 4) + 4, 2, 3, "#fee761");
  c.set(4 + shift, 8 - h - 1, "#f77622"); if (frame % 2) c.set(3, 8 - h - 1, "#feae34");
  outline(c, "#1e140e"); return c;
}


// ---------------------------------------------------------------- objetos pequenos (20x16)
export function reeds(seed: number): PixelCanvas {
  const rnd = seededRandom(seed), c = new PixelCanvas(20, 20);
  for (let b = 0; b < 11; b++) {
    const bx = 2 + rnd() * 16, bh = 8 + rnd() * 11, lean = (rnd() - 0.5) * 6, cat = rnd() < 0.35;
    for (let k = 0; k < bh; k++) { const t = k / bh; c.set(Math.round(bx + lean * t * t), 19 - k, t < 0.3 ? LEAF.deep : t > 0.8 ? LEAF.light : LEAF.mid); }
    if (cat) { const tx = Math.round(bx + lean), ty = 19 - Math.floor(bh); rect(c, tx, ty - 1, 2, 4, "#6a3f22"); c.set(tx, ty - 1, "#a86a38"); }
  }
  return c;
}
export function mushroom(): PixelCanvas {
  const c = new PixelCanvas(9, 10);
  rect(c, 4, 6, 1, 3, "#dfffd0"); rect(c, 2, 3, 5, 3, "#6fe08a"); rect(c, 3, 2, 3, 1, "#6fe08a"); c.set(3, 3, "#e8ffe0"); c.set(2, 5, "#3da05a"); c.set(6, 5, "#3da05a");
  return c;
}
export function rock(seed: number): PixelCanvas {
  const rnd = seededRandom(seed), c = new PixelCanvas(16, 11);
  for (let x = 0; x < 16; x++) { const t = (x - 7.5) / 8, top = Math.floor(10 - 9 * Math.sqrt(Math.max(0, 1 - t * t))); for (let y = top; y < 10; y++) c.set(x, y, x < 5 && y < top + 3 ? STONE.light : x > 10 ? STONE.dark : STONE.base); }
  for (let n = 0; n < 8; n++) { const x = Math.floor(rnd() * 16), y = 3 + Math.floor(rnd() * 7); if (c.get(x, y)) c.set(x, y, rnd() < 0.5 ? STONE.dark : STONE.light); }
  for (let x = 0; x < 16; x++) for (let y = 0; y < 11; y++) if (c.get(x, y) && !c.get(x, y - 1) && rnd() < 0.55) c.set(x, y, rnd() < 0.5 ? LEAF.light : LEAF.mid);
  outline(c, STONE.deep); return c;
}
export function stump(): PixelCanvas {
  const c = new PixelCanvas(14, 12);
  rect(c, 2, 4, 10, 7, WOOD.base); rect(c, 3, 3, 8, 2, WOOD.light); rect(c, 4, 3, 6, 1, "#9a7a58"); rect(c, 11, 4, 1, 7, WOOD.dark); rect(c, 3, 10, 8, 1, WOOD.dark);
  for (let i = 0; i < 4; i++) c.set(4 + i * 2, 5 + (i % 2), WOOD.dark); for (const x of [3, 7, 10]) c.set(x, 3, LEAF.mid);
  outline(c, WOOD.deep); return c;
}
export function skull(): PixelCanvas {
  const c = new PixelCanvas(10, 22);
  rect(c, 4, 8, 2, 13, "#4a3828"); rect(c, 2, 2, 6, 5, "#e8e4d0"); rect(c, 3, 7, 4, 2, "#e8e4d0"); rect(c, 3, 4, 1, 2, "#2a2a2a"); rect(c, 6, 4, 1, 2, "#2a2a2a"); c.set(4, 6, "#2a2a2a");
  outline(c, "#1e140e"); return c;
}
export function lurker(): PixelCanvas { // só os olhos, saindo da água
  const c = new PixelCanvas(14, 8);
  disc(c, 7, 5, 6, 3, "#173a2a"); rect(c, 3, 3, 2, 2, EYE); rect(c, 9, 3, 2, 2, EYE); c.set(3, 3, "#fff"); c.set(9, 3, "#fff");
  outline(c, "#0c1e16"); return c;
}
function lily(c: PixelCanvas, x: number, y: number, flower: boolean): void {
  rect(c, x - 3, y, 7, 2, LEAF.mid); rect(c, x - 2, y - 1, 5, 1, LEAF.light); rect(c, x - 2, y + 2, 5, 1, LEAF.dark); c.set(x + 1, y, WATER.dark);
  if (flower) { rect(c, x - 1, y - 2, 3, 2, "#ffd0e8"); c.set(x, y - 3, "#ff9ad0"); c.set(x, y - 1, "#ffe070"); }
}

export function lurkerBlink(): PixelCanvas {
  const c = lurker();
  for (const x of [3, 9]) { rect(c, x, 3, 2, 2, "#173a2a"); rect(c, x, 4, 2, 1, EYE); }
  return c;
}

// ---------------------------------------------------------------- chão (mapa inteiro numa imagem só)
const S = 3; // PIXEL_SCALE
export const SWAMP_GROUND_SIZE = { width: Math.ceil(SWAMP_WIDTH / S), height: Math.ceil(SWAMP_HEIGHT / S) } as const;

/** Centro da trilha (em pixels da arte) numa linha y da arte. */
function trailX(y: number): number {
  const pts = SWAMP_PATH.map((p) => ({ x: p.x / S, y: p.y / S }));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (y <= a.y && y >= b.y) return lerp(a.x, b.x, (a.y - y) / (a.y - b.y));
  }
  return pts[pts.length - 1].x;
}

function pond(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, seed: number, lilies = 4): void {
  const rnd = seededRandom(seed);
  const inside = (x: number, y: number, k: number) => { const wob = 1 + Math.sin((x - cx) / 7 + seed) * 0.07 + Math.sin((y - cy) / 5 + seed * 2) * 0.06; return ((x - cx) / (rx * k * wob)) ** 2 + ((y - cy) / (ry * k * wob)) ** 2 <= 1; };
  for (let y = cy - ry - 6; y <= cy + ry + 6; y++) for (let x = cx - rx - 8; x <= cx + rx + 8; x++) {
    if (inside(x, y, 1.2)) c.set(x, y, MUD.dark);
    if (inside(x, y, 1.12)) c.set(x, y, MUD.base);
    if (inside(x, y, 1.04)) c.set(x, y, MUD.deep);
    if (!inside(x, y, 1)) continue;
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    c.set(x, y, d > 0.78 ? WATER.dark : d > 0.4 ? WATER.mid : WATER.light);
    if (y < cy - ry * 0.25 && d > 0.7 && d < 0.8) c.set(x, y, WATER.deep); // sombra da margem de cima
  }
  for (let n = 0; n < rx * 0.7; n++) { const x = cx + Math.round((rnd() - 0.5) * rx * 1.5), y = cy + Math.round((rnd() - 0.5) * ry * 1.5), len = 3 + Math.floor(rnd() * 4); if (!inside(x, y, 0.8) || !inside(x + len, y, 0.8)) continue; for (let k = 0; k < len; k++) c.set(x + k, y, WATER.spec); c.set(x - 1, y, WATER.light); }
  for (let n = 0; n < lilies; n++) { const x = cx + Math.round((rnd() - 0.5) * rx * 1.4), y = cy + Math.round((rnd() - 0.5) * ry * 1.2); if (inside(x - 4, y - 2, 0.85) && inside(x + 4, y + 3, 0.85)) lily(c, x, y, rnd() < 0.4); }
}

export function swampGround(): PixelCanvas {
  const { width: W, height: H } = SWAMP_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(5);
  for (let ty = 0; ty < H; ty += 16) for (let tx = 0; tx < W; tx += 16) {
    const base = G[((tx / 16) * 3 + (ty / 16) * 7) % 4];
    rect(c, tx, ty, 16, 16, base);
    for (let n = 0; n < 7; n++) c.set(tx + Math.floor(rnd() * 16), ty + Math.floor(rnd() * 16), rnd() < 0.5 ? G_DARK : G_LIGHT);
  }
  for (let n = 0; n < Math.round(W * H / 1100); n++) { // tufos de grama
    const x = Math.floor(rnd() * W), y = 4 + Math.floor(rnd() * (H - 4));
    c.set(x, y, LEAF.mid); c.set(x - 1, y - 1, LEAF.light); c.set(x + 1, y - 2, LEAF.light); c.set(x, y - 1, LEAF.mid);
  }
  for (let n = 0; n < Math.round(W * H / 4000); n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); disc(c, x, y, 3, 2, "#4a6234"); c.set(x - 1, y - 1, "#6e8a40"); }

  // trilha de lama
  const drawTrail = (y0: number, y1: number): void => { for (let y = y0; y < y1; y++) {
    const cx = trailX(y), half = 12 + Math.sin(y / 8) * 1.2;
    for (let x = Math.floor(cx - half - 3); x <= cx + half + 3; x++) {
      const d = Math.abs(x - cx); if (d > half + 2) continue;
      let col = d > half ? MUD.deep : d > half - 2 ? MUD.dark : MUD.base;
      if (d <= half - 2 && rnd() < 0.12) col = MUD.light;
      c.set(x, y, col);
    }
    if (y % 16 === 8) { const px = Math.round(cx + (rnd() - 0.5) * 14); rect(c, px, y, 2, 1, STONE.base); }
  } };
  drawTrail(0, H);
  // clareira da Feiticeira: terra batida com um círculo ritual de pedras
  const cx0 = 800 / S, cy0 = 200 / S, rx0 = 72, ry0 = 40;
  for (let y = Math.floor(cy0 - ry0 - 3); y <= cy0 + ry0 + 3; y++) for (let x = Math.floor(cx0 - rx0 - 4); x <= cx0 + rx0 + 4; x++) {
    const d = Math.hypot((x - cx0) / rx0, (y - cy0) / ry0);
    if (d > 1.06) continue;
    let col = d > 1 ? MUD.deep : d > 0.93 ? MUD.dark : MUD.base;
    if (d < 0.93 && rnd() < 0.14) col = MUD.light; if (d < 0.93 && rnd() < 0.05) col = MUD.dark;
    c.set(x, y, col);
  }
  for (let i = 0; i < 26; i++) { // anel de pedrinhas e runas
    const a = (i / 26) * Math.PI * 2, x = Math.round(cx0 + Math.cos(a) * 36), y = Math.round(cy0 + 4 + Math.sin(a) * 20);
    rect(c, x - 1, y, 3, 2, i % 3 ? STONE.dark : STONE.base); c.set(x - 1, y, STONE.light);
    if (i % 4 === 0) { c.set(Math.round(cx0 + Math.cos(a) * 28), Math.round(cy0 + 4 + Math.sin(a) * 15), "#6fe08a"); }
  }
  for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = 0.2 + rnd() * 0.6; c.set(Math.round(cx0 + Math.cos(a) * rx0 * r), Math.round(cy0 + Math.sin(a) * ry0 * r), rnd() < 0.5 ? "#6e8a40" : STONE.dark); }

  drawTrail(0, Math.round(cy0 - ry0 + 2)); // a trilha segue acima da clareira, até o portal

  // lagos (são as poças que deixam o herói lento); onde cruzam a trilha, pedras de apoio
  SWAMP_MUD_POOLS.forEach((p, i) => {
    const px = Math.round(p.x / S), py = Math.round(p.y / S), rx = Math.round(p.rx / S), ry = Math.round(p.ry / S);
    pond(c, px, py, rx, ry, 40 + i, 2 + Math.floor(rx / 14));
    for (let y = py - ry + 3; y <= py + ry - 3; y += 6) {
      const x = Math.round(trailX(y)); if (Math.abs(x - px) > rx * 0.8) continue;
      rect(c, x - 2, y, 5, 3, STONE.base); rect(c, x - 2, y, 5, 1, STONE.light); rect(c, x - 1, y + 3, 4, 1, WATER.deep); c.set(x + 2, y + 1, STONE.dark);
    }
  });
  return c;
}

function halo(c: PixelCanvas, gx: number, gy: number, r: number, col: string, a: number): void {
  for (let y = Math.floor(gy - r); y <= gy + r; y++) for (let x = Math.floor(gx - r); x <= gx + r; x++) {
    const d = Math.hypot(x - gx, y - gy) / r; if (d >= 1) continue;
    const cur = c.get(x, y);
    if (cur) c.set(x, y, mix(cur, col, a * (1 - d)));
    else if (((x + y) & 1) === 0 && d < 0.75) c.set(x, y, mix("#0b2a24", col, a * (1 - d) * 0.9));
  }
}
/** Apaga uma fração dos pixels (dissolver). */
function dissolve(c: PixelCanvas, frac: number, seed: number, spark: string): void {
  const rnd = seededRandom(seed);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (c.get(x, y) && rnd() < frac) { { if (rnd() < 0.18) c.set(x, y, spark); else c.data[y * c.width + x] = null; } }
}
function flash(c: PixelCanvas, t: number, col = "#ffffff"): void {
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const cur = c.get(x, y); if (cur) c.set(x, y, mix(cur, col, t)); }
}
function copy(c: PixelCanvas): PixelCanvas { const n = new PixelCanvas(c.width, c.height); n.draw(c, 0, 0); return n; }

// ============================================================== ESPÍRITO DO PÂNTANO
const WISP = { body: "#9ef0d0", mid: "#6fd6b4", dark: "#3a9a86", glow: "#7fffd4", eye: "#0e2a26", out: "#10302a" };
interface WP { bob?: number; sway?: number; glow?: number; eyes?: number; squash?: number; lunge?: number; fade?: number; mouth?: number }
function wisp(p: WP = {}): PixelCanvas {
  const c = new PixelCanvas(30, 36);
  const bob = Math.round(p.bob ?? 0), sway = p.sway ?? 0, sq = p.squash ?? 0, eyes = p.eyes ?? 1, cx = 15, headY = 12 + bob;
  const rx = 8 + sq, ry = 9 - sq;
  // cauda: afina e balança como fumaça
  for (let y = headY + 4; y < 33; y++) {
    const t = (y - headY - 4) / (33 - headY - 4), half = Math.max(0, (rx - 3) * Math.pow(1 - t, 1.3)), off = Math.sin(t * 4 + sway * 1.3) * 3.5 * t * t;
    for (let x = Math.round(cx + off - half); x <= cx + off + half; x++) c.set(x, y, t > 0.55 ? WISP.mid : x < cx + off - half * 0.3 ? WISP.body : WISP.mid);
  }
  disc(c, cx, headY, rx, ry, WISP.mid); disc(c, cx - 1, headY - 1, rx - 2, ry - 2, WISP.body);
  disc(c, cx - 2, headY - 3, 3, 2, "#e6fff6"); // reflexo
  disc(c, cx, headY + 3, 3, 3, "#ffffff"); // núcleo (peito)
  // olhos ocos e boquinha
  const ew = eyes > 0.5 ? 3 : 2, eh = Math.max(1, Math.round(4 * eyes));
  rect(c, cx - 5, headY - 3, ew, eh, WISP.eye); rect(c, cx + 5 - ew + 1, headY - 3, ew, eh, WISP.eye);
  if ((p.mouth ?? 0) > 0) rect(c, cx - 1, headY + 1, 3, p.mouth!, WISP.eye);
  outline(c, WISP.out);
  halo(c, cx, headY + 2, 15 + (p.glow ?? 0) * 6, WISP.glow, 0.28 + (p.glow ?? 0) * 0.45);
  if (p.fade) dissolve(c, p.fade, 7, WISP.glow);
  return c;
}
export function wispAnims(): Anim[] {
  const idle = [0, 1, 2, 1, 0, -1, -2, -1].map((b, i) => wisp({ bob: b * 0.5, sway: i * 0.8, glow: 0.2 }));
  const windup = [0, 1, 2, 3, 4].map((i) => wisp({ bob: -i * 0.4, sway: i, glow: 0.3 + i * 0.18, squash: -i * 0.4, eyes: 1 + i * 0.1, mouth: i > 2 ? 2 : 0 }));
  const shoot = [wisp({ glow: 1, squash: 1.5, bob: 1, mouth: 3, sway: 0 }), wisp({ glow: 0.8, squash: 0.6, bob: 0, mouth: 2, sway: 1 }), wisp({ glow: 0.4, bob: -1, sway: 2 })];
  const hurt = [wisp({ squash: 2, bob: 2, eyes: 0.3, sway: 3 }), wisp({ squash: 1, bob: 1, eyes: 0.3, sway: 4 }), wisp({ bob: 0, eyes: 0.6, sway: 5 })].map((f, i) => { flash(f, i === 0 ? 0.85 : i === 1 ? 0.45 : 0.15); return f; });
  const die = [0, 1, 2, 3, 4, 5].map((i) => { const f = wisp({ squash: -i * 0.5, bob: -i * 0.8, glow: 0.8 + i * 0.1, eyes: 1 - i * 0.12, fade: i * 0.17, sway: i }); return f; });
  return [
    { name: "idle", fps: 6, frames: idle },
    { name: "walk", fps: 6, frames: idle },
    { name: "windup", fps: 8, frames: windup },
    { name: "attack", fps: 10, frames: shoot },
    { name: "hurt", fps: 8, frames: hurt },
    { name: "die", fps: 6, frames: die },
  ];
}


const R = { base: "#3a2d58", light: "#54428a", dark: "#241a3a", deep: "#150f24", trim: "#4fa88a", trimL: "#8fe8c4", skin: "#0c0a12", staff: "#5a4632", staffL: "#85684a", off: "#34404a", on: "#7fffd4", hat: "#2a2040" };
interface Pose { by?: number; sway?: number; eyes?: number; orb?: number; armL?: number; armR?: number; tilt?: number; fade?: number; flash?: number; rise?: number }
function witchBoss(p: Pose = {}): PixelCanvas {
  const W = 52, H = 68, c = new PixelCanvas(W, H), cx = 24 + (p.tilt ?? 0), by = p.by ?? 0, sway = p.sway ?? 0;
  const eyes = p.eyes ?? 0, orb = p.orb ?? 0, armL = p.armL ?? 0, armR = p.armR ?? 0;
  const eyeCol = mix(R.off, R.on, eyes), orbCol = mix(R.off, R.on, orb);
  // cajado (atrás do manto)
  const sx = Math.round(cx + 15 - armR * 2), orbY = Math.round(10 + by - armR * 6);
  rect(c, sx, orbY + 4, 2, 52 - Math.round(armR * 6), R.staff); rect(c, sx, orbY + 4, 1, 52 - Math.round(armR * 6), R.staffL);
  rect(c, sx - 2, orbY + 5, 6, 1, R.dark); // aro do orbe
  // manto: trapézio que alarga para baixo, com barra rasgada e balanço
  for (let y = 24 + by; y <= 56 + by; y++) {
    const t = (y - 24 - by) / 32, half = 6 + t * 13 + (y > 50 + by ? 1 : 0), off = Math.sin(t * 3 + sway) * 1.6 * t;
    for (let x = Math.round(cx + off - half); x <= cx + off + half; x++) {
      const u = (x - (cx + off)) / half;
      c.set(x, y, u < -0.45 ? R.light : u > 0.4 ? R.dark : R.base);
      if (Math.abs(u) < 0.07 && t > 0.2) c.set(x, y, R.dark);
    }
  }
  // barra e pontas rasgadas
  for (let x = Math.round(cx - 20); x <= cx + 20; x++) {
    const t = Math.sin(sway + x * 0.6), hemY = 56 + by + (Math.abs(x - cx) % 5 < 2 ? 2 : 0) + (t > 0.3 ? 1 : 0);
    if (c.get(x, 55 + by)) { c.set(x, hemY, R.dark); c.set(x, hemY - 1, R.base); }
    if (c.get(x, 52 + by)) c.set(x, 52 + by, x % 2 ? R.trim : R.trimL);
  }
  // mangas e mãos
  const armPts = (side: -1 | 1, up: number): [number, number][] => {
    const sxh = cx + side * 9, hx = cx + side * (12 + up * 3), hy = 40 + by - up * 22;
    const pts: [number, number][] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([Math.round(lerp(sxh, hx, t) + side * Math.sin(t * Math.PI) * 2), Math.round(lerp(30 + by, hy, t))]); } return pts;
  };
  for (const [side, up] of [[-1, armL], [1, armR]] as const) { for (const [x, y] of armPts(side, up)) { rect(c, x - 2, y, 5, 3, R.dark); rect(c, x - 1, y, 2, 2, R.base); } const [hx, hy] = armPts(side, up)[8]; rect(c, hx - 1, hy - 1, 3, 3, "#8a9a8e"); }
  // chapéu pontudo torto + aba
  const hatY = 20 + by;
  for (let i = 0; i < 18; i++) { const half = Math.max(0, Math.round((i / 18) * 8)), off = i < 8 ? Math.round((8 - i) * 0.4) : 0; for (let x = -half; x <= half; x++) c.set(Math.round(cx + x + off + (i < 5 ? 3 : 0)), hatY - 17 + i, x < -half / 2 ? R.hat : mix(R.hat, "#000", 0.25)); }
  rect(c, Math.round(cx - 12), hatY, 25, 2, R.hat); rect(c, Math.round(cx - 11), hatY + 1, 23, 1, R.deep); rect(c, Math.round(cx - 7), hatY - 2, 15, 2, R.trim);
  rect(c, Math.round(cx - 12), hatY, 25, 1, R.light);
  // rosto na sombra e olhos
  rect(c, Math.round(cx - 6), hatY + 2, 13, 7, R.skin);
  rect(c, Math.round(cx - 4), hatY + 4, 3, 2, eyeCol); rect(c, Math.round(cx + 2), hatY + 4, 3, 2, eyeCol);
  if (eyes > 0.5) { c.set(Math.round(cx - 3), hatY + 4, "#fff"); c.set(Math.round(cx + 3), hatY + 4, "#fff"); }
  // orbe
  disc(c, sx + 1, orbY, 3, 3, orbCol); c.set(sx, orbY - 1, mix(orbCol, "#fff", 0.7)); c.set(sx + 1, orbY - 1, mix(orbCol, "#fff", 0.5));
  outline(c, R.deep);
  if (orb > 0.05) halo(c, sx + 1, orbY, 9 + orb * 9, R.on, 0.2 + orb * 0.5);
  if (eyes > 0.5) halo(c, cx, hatY + 5, 6, R.on, 0.18);
  if (p.flash) flash(c, p.flash);
  if (p.fade) dissolve(c, p.fade, 11 + Math.round((p.rise ?? 0) * 10), R.on);
  return c;
}
export function witchAnims(): Anim[] {
  const dormant = [witchBoss({ by: 2, eyes: 0, orb: 0, tilt: 0, sway: 0 })];
  const wake = [0, 0.15, 0.4, 0.7, 1, 1, 1].map((e, i) => witchBoss({ by: Math.round(lerp(2, -2, Math.min(1, i / 5))), eyes: e > 0.4 ? e : 0, orb: e, armR: i > 4 ? 0.4 : 0, sway: i * 0.7, tilt: i % 2 && i < 4 ? 1 : 0 }));
  const idle = [0, 1, 2, 3, 2, 1, 0, -1, -2, -3, -2, -1].map((b, i) => witchBoss({ by: Math.round(b * 0.5) - 2, eyes: 1, orb: 0.4 + Math.sin(i / 12 * Math.PI * 2) * 0.15, sway: i * 0.55 }));
  const cast = [0, 1, 2, 3, 4, 5].map((i) => witchBoss({ by: -2 - Math.round(i * 0.3), eyes: 1, orb: 0.5 + i * 0.1, armR: i / 5, armL: i > 2 ? 0.6 : 0, sway: i }));
  const fire = [witchBoss({ by: -3, eyes: 1, orb: 1, armR: 1, armL: 0.8, sway: 1 }), witchBoss({ by: -1, eyes: 1, orb: 0.8, armR: 0.5, armL: 0.3, sway: 2, tilt: 1 }), witchBoss({ by: -2, eyes: 1, orb: 0.5, armR: 0.2, sway: 3 })];
  const mark = [0, 1, 2, 3, 4].map((i) => witchBoss({ by: -3, eyes: 1, orb: 0.6 + (i % 2) * 0.35, armL: 1, armR: 1, sway: i * 1.2 }));
  const tpOut = [0, 1, 2, 3, 4].map((i) => witchBoss({ by: -2 - i, eyes: 1, orb: 0.6, sway: i, fade: i * 0.22, rise: i }));
  const tpIn = [4, 3, 2, 1, 0].map((i, k) => witchBoss({ by: -2 - i, eyes: 1, orb: 0.6, sway: k, fade: i * 0.22, rise: k + 5 }));
  const hurt = [witchBoss({ by: -2, eyes: 1, orb: 0.6, tilt: -3, sway: 2, flash: 0.85 }), witchBoss({ by: -1, eyes: 1, orb: 0.6, tilt: 3, sway: 3, flash: 0.45 }), witchBoss({ by: -2, eyes: 1, orb: 0.6, tilt: -1, sway: 4, flash: 0.15 })];
  const die = [0, 1, 2, 3, 4, 5, 6].map((i) => witchBoss({ by: -2 + i, eyes: Math.max(0, 1 - i * 0.2), orb: Math.max(0, 1 - i * 0.15), sway: i, tilt: i % 2 ? 1 : -1, fade: i * 0.15, rise: i }));
  return [
    { name: "dormant", fps: 1, frames: dormant },
    { name: "wake", fps: 6, frames: wake },
    { name: "idle", fps: 6, frames: idle },
    { name: "cast", fps: 8, frames: cast },
    { name: "fire", fps: 9, frames: fire },
    { name: "mark", fps: 6, frames: mark },
    { name: "tpOut", fps: 9, frames: tpOut },
    { name: "tpIn", fps: 9, frames: tpIn },
    { name: "hurt", fps: 8, frames: hurt },
    { name: "die", fps: 5, frames: die },
  ];
}

