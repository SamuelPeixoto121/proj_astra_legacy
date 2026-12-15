// Arte da Cidadela em Ruínas: o chão do mapa inteiro (ruas calçadas, praça,
// pátios, o pátio do castelo com o símbolo de Astra e o chão queimado em volta
// do fogo) e os sprites do cenário (casas queimadas, muros, escombros,
// chafariz quebrado, estátua sem cabeça, carroça, fachada do castelo e muralha
// lateral). Tudo desenhado por código. Ruas, praça e pátios vêm de src/config.ts
// (os mesmos do jogo).
import { PixelCanvas, seededRandom, outline, line } from "./canvas.ts";
import { iceKnightAnims } from "./knight.ts";
import { recolor, type Anim } from "./animations.ts";
import { P as PAL } from "./palette.ts";
import {
  CITADEL_ALLEY_EAST,
  CITADEL_ALLEY_RADIUS,
  CITADEL_ALLEY_WEST,
  CITADEL_COURTYARD,
  CITADEL_FIRES,
  CITADEL_HEIGHT,
  CITADEL_PATH,
  CITADEL_PLAZA,
  CITADEL_STREET_RADIUS,
  CITADEL_WIDTH,
  CITADEL_YARDS,
} from "../../src/config.ts";

const S = 3; // PIXEL_SCALE
export const CITADEL_GROUND_SIZE = { width: Math.ceil(CITADEL_WIDTH / S), height: Math.ceil(CITADEL_HEIGHT / S) } as const;
/** Altura (em pixels do jogo) da fachada do castelo e largura da muralha lateral. */
export const CITADEL_CASTLE_SIZE = { width: Math.ceil(CITADEL_WIDTH / S), height: 37 } as const;
export const CITADEL_WALL_SIZE = { width: 14, height: Math.ceil(CITADEL_HEIGHT / S) } as const;

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
export const hash = (x: number, y: number, s = 0): number => { let h = (x * 374761393 + y * 668265263 + s * 2246822519 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x: number, y: number, s = 0): number => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return hash(xi, yi, s) * (1 - u) * (1 - v) + hash(xi + 1, yi, s) * u * (1 - v) + hash(xi, yi + 1, s) * (1 - u) * v + hash(xi + 1, yi + 1, s) * u * v; };
export const fbm = (x: number, y: number, s = 0): number => vnoise(x / 30, y / 30, s) * 0.55 + vnoise(x / 9, y / 9, s + 1) * 0.3 + vnoise(x / 3, y / 3, s + 2) * 0.15;
export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
export const pick = (pal: readonly string[], v: number): string => pal[Math.max(0, Math.min(pal.length - 1, Math.round(v)))];
export const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
export const erase = (c: PixelCanvas, x: number, y: number): void => { if (c.inside(x, y)) c.data[y * c.width + x] = null; };
export const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };

// ---------------------------------------------------------------- paleta
export const OUT = "#120d0b";
const EARTH = ["#1a1512", "#211b17", "#2a221d", "#332a24"] as const; // terra queimada
const COBBLE = ["#2c2420", "#3d332d", "#51453d", "#6a5b50"] as const; // rua calçada
export const STONE = ["#2a2320", "#3d332e", "#554842", "#75665c"] as const; // paredes (escuro → claro)
export const WOOD = ["#150e0b", "#241711", "#3a2619", "#58392a"] as const; // vigas queimadas
const ROOF = ["#2a1713", "#43221b", "#5f3025", "#7d4331"] as const; // telhas
export const GOLD = { dim: "#6e5a32", mid: "#9a8048", light: "#c9a85c" };
export const EMBER = { dark: "#8a2a10", mid: "#e0561f", light: "#ff8a2a", hot: "#ffc15a" };
export const BANNER = ["#3a0e0e", "#6a1818", "#962626"] as const;
export const SOOT = "#0c0807";

// ---------------------------------------------------------------- geometria
type Pt = { readonly x: number; readonly y: number };
function distToLine(x: number, y: number, pts: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)));
  }
  return best;
}
const ellD = (x: number, y: number, e: { x: number; y: number; rx: number; ry: number }): number => Math.hypot((x - e.x) / e.rx, (y - e.y) / e.ry);

// ---------------------------------------------------------------- chão
export function citadelGround(): PixelCanvas {
  const { width: W, height: H } = CITADEL_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(404);
  // máscaras: 1 = rua/praça/pátio, 2 = borda
  const road = new Uint8Array(W * H), edge = new Uint8Array(W * H), court = new Uint8Array(W * H), courtRim = new Uint8Array(W * H), plaza = new Uint8Array(W * H), plazaRim = new Uint8Array(W * H), yard = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, wx = x * S + 1.5, wy = y * S + 1.5;
    const dm = distToLine(wx, wy, CITADEL_PATH) - CITADEL_STREET_RADIUS;
    const da = Math.min(distToLine(wx, wy, CITADEL_ALLEY_WEST), distToLine(wx, wy, CITADEL_ALLEY_EAST)) - CITADEL_ALLEY_RADIUS;
    const d = Math.min(dm, da);
    if (d <= 0) road[i] = 1; else if (d <= 9) edge[i] = 1;
    const cd = ellD(wx, wy, CITADEL_COURTYARD), pd = ellD(wx, wy, CITADEL_PLAZA);
    if (cd <= 1) court[i] = 1; else if (cd <= 1.07) courtRim[i] = 1;
    if (pd <= 1) plaza[i] = 1; else if (pd <= 1.07) plazaRim[i] = 1;
    if (CITADEL_YARDS.some((yd) => ellD(wx, wy, yd) <= 1)) yard[i] = 1;
  }
  const open = (i: number): boolean => !!(road[i] || court[i] || courtRim[i] || plaza[i] || plazaRim[i] || yard[i] || edge[i]);

  // terra queimada com manchas de cinza e pontos de fuligem
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 3);
    let col = pick(EARTH, n * 3.6 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.9);
    const ash = vnoise(x / 16, y / 12, 31);
    if (ash > 0.62) col = mix(col, "#4a413b", Math.min(0.45, (ash - 0.62) * 2) * (BAYER[y % 4][x % 4] / 16 + 0.4));
    const soot = vnoise(x / 22, y / 18, 57);
    if (soot > 0.6) col = mix(col, SOOT, Math.min(0.6, (soot - 0.6) * 2.4));
    c.set(x, y, col);
  }
  // restos de calçada antiga em volta das ruas: lajes soltas, tortas
  for (let n = 0; n < Math.round((W * H) / 260); n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x;
    if (open(i) && !edge[i]) continue;
    const w = 3 + Math.floor(rnd() * 3), h = 2 + Math.floor(rnd() * 2), base = pick(COBBLE, 0.6 + rnd() * 1.4);
    rect(c, x, y, w, h, base); rect(c, x, y, w, 1, mix(base, "#8a7a6c", 0.4)); rect(c, x, y + h - 1, w, 1, mix(base, SOOT, 0.5));
  }
  // pontinhos de brasa fria, cinza e carvão espalhados
  for (let n = 0; n < Math.round((W * H) / 180); n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); const r = rnd(); c.set(x, y, r < 0.45 ? "#5a4e46" : r < 0.8 ? SOOT : r < 0.93 ? "#7a6a5e" : EMBER.dark); }
  // tábuas e vigas queimadas caídas no chão
  for (let n = 0; n < Math.round((W * H) / 2600); n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x; if (road[i] || court[i] || plaza[i]) continue;
    const len = 6 + Math.floor(rnd() * 8), a = (rnd() - 0.5) * 1.1;
    for (let k = 0; k < len; k++) { const px = Math.round(x + Math.cos(a) * k), py = Math.round(y + Math.sin(a) * k * 0.6); c.set(px, py, WOOD[2]); c.set(px, py + 1, WOOD[0]); if (k === 0 || k === len - 1) c.set(px, py, WOOD[3]); }
  }
  // rachaduras no chão com brasa dentro (a cidade ainda arde por baixo)
  for (let n = 0; n < 70; n++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), a = rnd() * 6.28; const len = 8 + Math.floor(rnd() * 22), i0 = y * W + x;
    if (road[i0] || court[i0] || plaza[i0] || courtRim[i0]) continue;
    const glow = rnd() < 0.5;
    for (let k = 0; k < len; k++) {
      a += (rnd() - 0.5) * 0.9; x += Math.round(Math.cos(a)); y += Math.round(Math.sin(a) * 0.8); const i = y * W + x;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || road[i] || court[i] || plaza[i] || courtRim[i]) break;
      c.set(x, y, SOOT); if (glow && k % 3 === 1) c.set(x, y + 1, rnd() < 0.3 ? EMBER.light : EMBER.mid); else if (glow && k % 3 === 0) c.set(x, y + 1, EMBER.dark);
    }
  }

  // ruas, becos e pátios: pedras de calçada, algumas faltando, borda de cascalho
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (court[i] || courtRim[i] || plaza[i] || plazaRim[i]) continue;
    if (road[i] || yard[i]) {
      const big = yard[i] && !road[i];
      const bw = big ? 10 : 7, bh = big ? 7 : 5, row = Math.floor(y / bh), off = (row % 2) * Math.floor(bw / 2), cx = Math.floor((x + off) / bw);
      const seam = y % bh === bh - 1 || (x + off) % bw === bw - 1, missing = hash(cx, row, 12) < 0.11;
      let col: string;
      if (missing) col = pick(EARTH, hash(x, y, 2) * 2 + 1);
      else col = seam ? COBBLE[0] : pick(COBBLE, hash(cx, row, 5) * 2 + fbm(x, y, 6) * 1.1 + (y % bh === 0 ? 0.9 : 0));
      if (!missing && !seam && hash(x, y, 19) < 0.03) col = COBBLE[0];
      const sootT = vnoise(x / 8, y / 8, 91); if (!missing && sootT > 0.62) col = mix(col, SOOT, (sootT - 0.62) * 1.7);
      c.set(x, y, col);
    } else if (edge[i]) {
      c.set(x, y, hash(x, y, 8) < 0.4 ? "#4a3e36" : hash(x, y, 9) < 0.5 ? "#1c1613" : "#2f2722");
    }
  }

  // praça: pavimento radial com anéis e lajes grandes
  const P = { x: CITADEL_PLAZA.x / S, y: CITADEL_PLAZA.y / S, rx: CITADEL_PLAZA.rx / S, ry: CITADEL_PLAZA.ry / S };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = Math.hypot((x - P.x) / P.rx, (y - P.y) / P.ry);
    if (plaza[i]) {
      const ang = Math.atan2((y - P.y) / P.ry, (x - P.x) / P.rx), ringI = Math.floor(d * 5), seg = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * (14 + ringI * 5));
      const seamR = Math.abs(d * 5 - Math.round(d * 5)) < 0.08, seamA = Math.abs(((ang + Math.PI) / (Math.PI * 2)) * (14 + ringI * 5) - Math.round(((ang + Math.PI) / (Math.PI * 2)) * (14 + ringI * 5))) < 0.07;
      let col = seamR || seamA ? COBBLE[0] : pick(COBBLE, hash(ringI, seg, 17) * 1.9 + fbm(x, y, 22) * 1.1 + 0.3);
      if (d < 0.62 && !seamR && !seamA) col = mix(col, SOOT, 0.12);
      if (hash(x, y, 33) < 0.02) col = COBBLE[0];
      c.set(x, y, col);
    } else if (plazaRim[i]) c.set(x, y, hash(Math.floor(x / 3), Math.floor(y / 3), 41) < 0.55 ? (y > P.y ? "#6a5b50" : "#3d332d") : "#1a1512");
  }
  // base escura do chafariz no meio da praça (o sprite vem por cima)
  disc(c, 715 / S, 965 / S + 3, 26, 13, "#1a1512"); disc(c, 715 / S, 965 / S + 2, 24, 11, "#26201c");

  // pátio do castelo: lajes grandes, anel de pedras e o símbolo de Astra apagado
  const A = { x: CITADEL_COURTYARD.x / S, y: CITADEL_COURTYARD.y / S, rx: CITADEL_COURTYARD.rx / S, ry: CITADEL_COURTYARD.ry / S };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = Math.hypot((x - A.x) / A.rx, (y - A.y) / A.ry);
    if (court[i]) {
      const crow = Math.floor(y / 8), xo = x + (crow % 2) * 5, cx = Math.floor(xo / 10), cy = crow, seam = xo % 10 === 9 || y % 8 === 7;
      let col = seam ? "#1a1512" : pick(COBBLE, hash(cx, cy, 21) * 1.6 + fbm(x, y, 22) * 1.2 + (y % 8 === 0 ? 0.7 : 0) - 0.2);
      if (d > 0.9) col = mix(col, EMBER.mid, (d - 0.9) * 1.2 * (BAYER[y % 4][x % 4] / 16 + 0.2)); // calor na borda
      if (hash(x, y, 33) < 0.015) col = SOOT;
      const burn = vnoise(x / 10, y / 8, 61); if (burn > 0.66) col = mix(col, SOOT, (burn - 0.66) * 2);
      c.set(x, y, col);
    } else if (courtRim[i]) c.set(x, y, hash(Math.floor(x / 3), Math.floor(y / 3), 43) < 0.55 ? (y > A.y ? "#75665c" : "#3d332d") : "#1a1512");
  }
  const ring = (frac: number, col: string, dash: number): void => { for (let a = 0; a < 480; a++) { if (dash && Math.floor(a / dash) % 2) continue; const t = (a / 480) * Math.PI * 2; c.set(Math.round(A.x + Math.cos(t) * A.rx * frac), Math.round(A.y + Math.sin(t) * A.ry * frac), col); } };
  ring(0.93, GOLD.dim, 0); ring(0.58, GOLD.mid, 0); ring(0.58 * 0.93, GOLD.dim, 7); ring(0.32, GOLD.dim, 0);
  // estrela de oito pontas, dourada e apagada (quebrada em pedaços)
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * Math.PI * 2 + Math.PI / 8, tip = { x: A.x + Math.cos(t) * A.rx * 0.9, y: A.y + Math.sin(t) * A.ry * 0.9 };
    const l = { x: A.x + Math.cos(t - 0.22) * A.rx * 0.34, y: A.y + Math.sin(t - 0.22) * A.ry * 0.34 }, r = { x: A.x + Math.cos(t + 0.22) * A.rx * 0.34, y: A.y + Math.sin(t + 0.22) * A.ry * 0.34 };
    line(c, Math.round(l.x), Math.round(l.y), Math.round(tip.x), Math.round(tip.y), k % 3 === 0 ? GOLD.dim : GOLD.mid);
    line(c, Math.round(r.x), Math.round(r.y), Math.round(tip.x), Math.round(tip.y), k % 3 === 1 ? GOLD.dim : GOLD.mid);
  }
  for (let g = 0; g < 16; g++) { const t = (g / 16) * Math.PI * 2, gx = Math.round(A.x + Math.cos(t) * A.rx * 0.76), gy = Math.round(A.y + Math.sin(t) * A.ry * 0.76); rect(c, gx - 1, gy - 1, 3, 3, "#17110e"); c.set(gx, gy, g % 2 ? GOLD.light : GOLD.mid); c.set(gx, gy - 1, GOLD.dim); }
  // rachadura enorme, com brasa viva dentro (onde o fragmento foi destruído)
  const crack = (x0: number, y0: number, x1: number, y1: number): void => { let x = x0, y = y0; const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= steps; k++) { const t = k / steps; x = Math.round(x0 + (x1 - x0) * t + Math.sin(k * 1.3) * 1.4); y = Math.round(y0 + (y1 - y0) * t + Math.cos(k * 0.9)); c.set(x, y, SOOT); c.set(x, y + 1, k % 4 === 0 ? EMBER.light : EMBER.mid); c.set(x + 1, y, SOOT); } };
  crack(A.x - 70, A.y - 22, A.x - 6, A.y + 4); crack(A.x - 6, A.y + 4, A.x + 40, A.y - 14); crack(A.x + 16, A.y + 34, A.x + 80, A.y + 10); crack(A.x - 20, A.y + 6, A.x - 40, A.y + 40);
  disc(c, A.x, A.y, 11, 8, "#17110e"); disc(c, A.x, A.y - 1, 9, 6, COBBLE[1]); disc(c, A.x, A.y - 1, 5, 3.5, GOLD.dim); // pedestal quebrado do Fragmento Central

  // chão queimado em volta de cada fogo: carvão, cinzas e brasas
  for (const f of CITADEL_FIRES) {
    const F = { x: f.x / S, y: f.y / S, rx: (f.rx / S) * 1.25, ry: (f.ry / S) * 1.3 };
    for (let y = Math.floor(F.y - F.ry - 2); y <= F.y + F.ry + 2; y++) for (let x = Math.floor(F.x - F.rx - 2); x <= F.x + F.rx + 2; x++) {
      const d = Math.hypot((x - F.x) / F.rx, (y - F.y) / F.ry) + (hash(x, y, 71) - 0.5) * 0.18; if (d > 1.1) continue;
      const cur = c.get(x, y); if (!cur) continue;
      const t = Math.max(0, 1 - d);
      let col = mix(cur, SOOT, Math.min(0.92, 0.35 + t * 0.9));
      if (d < 0.7 && hash(x, y, 73) < 0.55 * (0.7 - d) + 0.1) col = d < 0.35 ? (hash(x, y, 74) < 0.3 ? EMBER.light : EMBER.mid) : EMBER.dark;
      c.set(x, y, col);
    }
  }
  return c;
}

// ---------------------------------------------------------------- paredes e casas
/** Parede de tijolos/pedras com luz da esquerda, sombra da direita e fuligem no alto. */
export function bricks(c: PixelCanvas, x0: number, y0: number, w: number, h: number, seed: number, sootAmount = 0.4): void {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const row = Math.floor(y / 4), off = (row % 2) * 3, bx = Math.floor((x + off) / 6), seam = y % 4 === 3 || (x + off) % 6 === 5;
    let col: string;
    if (seam) col = STONE[0];
    else {
      let tone = 1 + hash(bx, row, seed) * 1.3 + (y % 4 === 0 ? 0.7 : 0) + (x < 2 ? 0.5 : 0) - (x > w - 3 ? 0.7 : 0);
      tone = Math.max(0.4, tone);
      col = pick(STONE, tone);
    }
    const sootT = (1 - y / h) * sootAmount + (vnoise(x / 5, y / 5, seed + 5) - 0.5) * 0.35;
    if (sootT > 0.12) col = mix(col, SOOT, Math.min(0.75, sootT));
    c.set(x0 + x, y0 + y, col);
  }
}
/** Buraco (janela ou porta) queimado: por dentro escuro com brasa no fundo. */
function opening(c: PixelCanvas, x: number, y: number, w: number, h: number, seed: number, burning: boolean): void {
  rect(c, x - 1, y - 1, w + 2, h + 2, WOOD[1]); // moldura queimada
  rect(c, x, y, w, h, SOOT);
  c.set(x - 1, y - 1, WOOD[0]); c.set(x + w, y - 1, WOOD[0]);
  if (burning) for (let j = Math.floor(h / 2); j < h; j++) for (let i = 0; i < w; i++) { const r = hash(x + i, y + j, seed); if (r < 0.5 * (j / h)) c.set(x + i, y + j, r < 0.1 ? EMBER.hot : r < 0.28 ? EMBER.light : EMBER.mid); }
  for (let i = 0; i < w; i++) c.set(x + i, y - 1, i % 2 ? WOOD[2] : WOOD[1]); // lintel
}
/** Plano do telhado: telhas escuras com buracos, vigas aparecendo e beirais. */
function roofPlane(c: PixelCanvas, x0: number, y0: number, w: number, h: number, seed: number, holes: { x: number; w: number; depth: number }[]): void {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const row = Math.floor(y / 3), tile = Math.floor((x + (row % 2) * 2) / 4), seam = y % 3 === 2 || (x + (row % 2) * 2) % 4 === 3;
    let col = seam ? ROOF[0] : pick(ROOF, 0.6 + hash(tile, row, seed) * 1.8 + (y % 3 === 0 ? 0.6 : 0));
    if (y < 1) col = ROOF[3];
    const sootT = vnoise(x / 4, y / 4, seed + 9); if (sootT > 0.6) col = mix(col, SOOT, (sootT - 0.6) * 1.8);
    c.set(x0 + x, y0 + y, col);
  }
  for (const hole of holes) for (let y = 0; y < h; y++) for (let x = hole.x; x < hole.x + hole.w; x++) {
    const jag = Math.floor(hash(x, 4, seed + 3) * hole.depth);
    if (y >= jag && y < h - Math.floor(hash(x, 8, seed + 4) * 2)) c.set(x0 + x, y0 + y, y === jag ? WOOD[1] : SOOT);
  }
}
/** Casa queimada. kind 0 = casinha, 1 = sobrado, 2 = parede em L (sem telhado), 3 = armazém. */
export function house(kind: number): PixelCanvas {
  const W = [30, 28, 40, 46][kind], wallH = [20, 30, 22, 22][kind], roofH = [12, 12, 0, 10][kind];
  const cw = W + 8, ch = wallH + roofH + 6, c = new PixelCanvas(cw, ch), x0 = 4, base = ch - 3, wallTop = base - wallH;
  if (kind !== 2) {
    // telhado (plano de cima), mais largo que a parede
    const holes = kind === 0 ? [{ x: Math.floor(W * 0.55), w: Math.floor(W * 0.5), depth: 6 }] : kind === 1 ? [{ x: 8, w: 9, depth: 5 }] : [{ x: 14, w: 16, depth: 5 }];
    roofPlane(c, x0 - 2, wallTop - roofH, W + 4, roofH, 11 + kind, holes);
    // vigas aparecendo nos buracos e uma viga solta
    for (const hole of holes) for (let k = 0; k < 3; k++) { const rx = x0 - 2 + hole.x + 1 + k * Math.max(2, Math.floor(hole.w / 3)); rect(c, rx, wallTop - roofH + 2, 1, roofH - 2, WOOD[2]); rect(c, rx + 1, wallTop - roofH + 2, 1, roofH - 2, WOOD[0]); }
    rect(c, x0 - 2, wallTop - 1, W + 4, 1, STONE[3]); // beiral
    rect(c, x0 - 2, wallTop, W + 4, 1, SOOT);
  }
  bricks(c, x0, wallTop + 1, W, wallH - 1, 3 + kind * 7, kind === 1 ? 0.5 : 0.42);
  // topo da parede quebrado (sem telhado) ou cunhal
  if (kind === 2) for (let x = 0; x < W; x++) { const jag = x < 12 ? 0 : x < 24 ? 2 + Math.floor(hash(x, 2, 5) * 6) : 8 + Math.floor(hash(x, 3, 5) * 4); for (let y = 0; y < jag; y++) erase(c, x0 + x, wallTop + 1 + y); }
  // aberturas
  if (kind === 0) { opening(c, x0 + 4, wallTop + 6, 5, 6, 21, true); opening(c, x0 + 18, wallTop + 4, 6, wallH - 5, 22, true); }
  if (kind === 1) { opening(c, x0 + 5, wallTop + 4, 5, 6, 31, true); opening(c, x0 + 17, wallTop + 4, 5, 6, 32, false); opening(c, x0 + 5, wallTop + 16, 5, 6, 33, false); opening(c, x0 + 17, wallTop + 14, 6, wallH - 14, 34, true); }
  if (kind === 2) { opening(c, x0 + 6, wallTop + 11, 6, 9, 41, true); for (let i = 0; i < 6; i++) c.set(x0 + 6 + i, wallTop + 10, i === 0 || i === 5 ? WOOD[1] : STONE[3]); opening(c, x0 + 28, wallTop + 14, 5, 7, 42, false); }
  if (kind === 3) { opening(c, x0 + 6, wallTop + 6, 14, wallH - 6, 51, true); opening(c, x0 + 28, wallTop + 5, 5, 5, 52, false); opening(c, x0 + 36, wallTop + 5, 5, 5, 53, true); rect(c, x0 + 12, wallTop + 6, 1, wallH - 6, WOOD[2]); }
  // soleira e entulho na base
  rect(c, x0 - 1, base, W + 2, 1, STONE[1]); rect(c, x0 - 1, base + 1, W + 2, 1, STONE[0]);
  const r = seededRandom(kind * 19 + 3);
  for (let k = 0; k < 9; k++) { const rx = x0 - 2 + Math.floor(r() * (W + 4)), ry = base - Math.floor(r() * 3); rect(c, rx, ry, 2 + Math.floor(r() * 2), 2, pick(STONE, 1 + r() * 2)); }
  for (let k = 0; k < 3; k++) { const rx = x0 + Math.floor(r() * (W - 6)); rect(c, rx, base - 1, 5, 1, WOOD[2]); } // vigas caídas
  if (kind === 1) { rect(c, x0 + W - 6, wallTop - roofH - 5, 5, 8, STONE[1]); rect(c, x0 + W - 6, wallTop - roofH - 5, 1, 8, STONE[3]); } // chaminé
  outline(c, OUT);
  return c;
}

/** Trechos de muro baixo: 0 = reto, 1 = curto, 2 = com arco, 3 = canto. */
export function wallPiece(kind: number): PixelCanvas {
  const W = [34, 20, 36, 26][kind], H = [16, 16, 22, 18][kind], c = new PixelCanvas(W + 2, H + 4), r = seededRandom(kind * 7 + 1);
  bricks(c, 1, 3, W, H - 1, 90 + kind, 0.35);
  for (let x = 0; x < W; x++) { const jag = kind === 2 && x > 8 && x < 26 ? 0 : Math.floor(hash(x, kind, 7) * 5); for (let y = 0; y < jag; y++) erase(c, 1 + x, 3 + y); }
  if (kind === 2) { for (let y = 0; y < 14; y++) for (let x = 11; x < 25; x++) { const dx = (x - 18) / 7, dy = (y - 3) / 9; if (y > 5 || dx * dx + dy * dy < 1) c.set(1 + x, 6 + y, y > 13 ? STONE[1] : SOOT); } }
  rect(c, 0, H + 1, W + 2, 1, STONE[1]); rect(c, 0, H + 2, W + 2, 1, STONE[0]);
  if (kind === 3) { bricks(c, W - 7, 1, 8, H + 1, 95, 0.3); }
  for (let k = 0; k < 5; k++) rect(c, Math.floor(r() * (W - 2)), H, 2 + Math.floor(r() * 2), 2, pick(STONE, 1 + r() * 2));
  outline(c, OUT); return c;
}

/** Pilhas de escombros: 0 = pedras, 1 = com viga queimada, 2 = tijolos, 3 = telhas e brasa. */
export function rubble(kind: number): PixelCanvas {
  const r = seededRandom(kind * 11 + 4), c = new PixelCanvas(26, 14);
  const blocks = 10 + kind * 2;
  for (let k = 0; k < blocks; k++) {
    const cx = 4 + r() * 18, cy = 6 + r() * 6 - Math.abs(cx - 13) * 0.25, w = 3 + Math.floor(r() * 4), h = 2 + Math.floor(r() * 3);
    const col = kind === 3 && r() < 0.5 ? pick(ROOF, 0.5 + r() * 2) : pick(STONE, 0.8 + r() * 2.2);
    rect(c, cx, cy, w, h, col); rect(c, cx, cy, w, 1, mix(col, "#9a8a7c", 0.3)); rect(c, cx, cy + h - 1, w, 1, mix(col, SOOT, 0.55));
  }
  if (kind === 1) { line(c, 2, 10, 21, 4, WOOD[2]); line(c, 2, 11, 21, 5, WOOD[0]); line(c, 6, 11, 24, 8, WOOD[2]); line(c, 6, 12, 24, 9, WOOD[0]); }
  if (kind === 3 || kind === 1) for (let k = 0; k < 5; k++) c.set(7 + Math.floor(r() * 12), 8 + Math.floor(r() * 4), k % 2 ? EMBER.light : EMBER.mid);
  for (let x = 2; x < 24; x++) c.set(x, 12, r() < 0.6 ? SOOT : "#2a221d");
  outline(c, OUT); return c;
}

/** Colunas e arcos quebrados da cidade. */
export function pillar(kind: number): PixelCanvas {
  const r = seededRandom(kind * 21 + 9), h = kind === 0 ? 32 : 20, c = new PixelCanvas(20, h + 6);
  for (let y = 0; y < h; y++) for (let x = 4; x < 16; x++) { const wy = h + 4 - y, edgeL = x < 6, edgeR = x > 13, flute = (x - 4) % 3 === 0; c.set(x, wy, edgeL ? STONE[3] : edgeR ? STONE[0] : flute ? STONE[1] : STONE[2]); }
  for (let x = 3; x < 17; x++) { c.set(x, 4, STONE[3]); c.set(x, 5, STONE[2]); } // capitel
  for (let x = 3; x < 17; x++) if (r() < 0.5 || (kind === 1 && x > 8)) erase(c, x, 4);
  if (kind === 1) for (let x = 3; x < 17; x++) for (let y = 4; y < 9; y++) if (hash(x, y, 4) < 0.5 + (x - 10) * 0.08) erase(c, x, y);
  rect(c, 2, h + 3, 16, 2, STONE[2]); rect(c, 2, h + 4, 16, 1, STONE[0]);
  for (let y = 7; y < h + 2; y++) for (let x = 5; x < 15; x++) { const s = vnoise(x / 3, y / 4, 8); if (s > 0.62 && c.get(x, y)) c.set(x, y, mix(c.get(x, y)!, SOOT, 0.6)); }
  for (let k = 0; k < 6; k++) c.set(2 + Math.floor(r() * 16), h + 3 + Math.floor(r() * 3), STONE[1 + (k % 2)]);
  outline(c, OUT); return c;
}

/** Chafariz quebrado da praça: bacia seca, cheia de cinza, com a coluna central partida. */
export function fountain(): PixelCanvas {
  const c = new PixelCanvas(60, 44), cx = 30;
  // parede da frente da bacia (altura 9) e borda de cima (elipse)
  for (let y = 0; y < 44; y++) for (let x = 0; x < 60; x++) {
    const dx = (x - cx) / 27, dTop = (y - 21) / 13, dBot = (y - 28) / 13;
    const inTop = dx * dx + dTop * dTop <= 1, inBot = dx * dx + dBot * dBot <= 1;
    if (inBot && !inTop) { const bx = Math.floor(x / 5), row = Math.floor(y / 4); c.set(x, y, (y % 4 === 3 || x % 5 === 4) ? STONE[0] : pick(STONE, 0.7 + hash(bx, row, 3) * 1.5 + (x < 22 ? 0.5 : 0) - (x > 40 ? 0.6 : 0))); }
  }
  disc(c, cx, 21, 27, 13, STONE[3]); disc(c, cx, 21.5, 24.5, 11, STONE[2]); // borda
  disc(c, cx, 22.5, 22, 9, "#1a1512"); disc(c, cx, 23, 20.5, 8, "#2a221d"); // bacia
  for (let n = 0; n < 60; n++) { const px = cx + (hash(n, 1, 9) - 0.5) * 38, py = 22 + (hash(n, 2, 9) - 0.5) * 14; if (((px - cx) / 21) ** 2 + ((py - 23) / 8) ** 2 < 1) c.set(Math.round(px), Math.round(py), hash(n, 3, 9) < 0.55 ? "#4a413b" : hash(n, 3, 9) < 0.85 ? SOOT : EMBER.dark); } // cinza e carvão
  for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; if (hash(a, 6, 2) < 0.35) continue; c.set(Math.round(cx + Math.cos(t) * 26), Math.round(21.5 + Math.sin(t) * 12), a % 2 ? STONE[3] : STONE[2]); } // pedras da borda
  // coluna central partida e pedaço caído
  for (let y = 4; y < 24; y++) for (let x = 0; x < 8; x++) { const px = cx - 4 + x, jag = y < 9 + Math.floor(hash(x, 3, 3) * 5); if (jag) continue; c.set(px, y, x < 2 ? STONE[3] : x > 5 ? STONE[0] : (y % 5 === 0 ? STONE[1] : STONE[2])); }
  disc(c, cx, 24, 6, 2.5, STONE[1]);
  rect(c, cx + 8, 20, 7, 4, STONE[2]); rect(c, cx + 8, 20, 7, 1, STONE[3]); rect(c, cx + 9, 24, 6, 1, STONE[0]); // pedaço caído
  for (let k = 0; k < 4; k++) c.set(cx - 2 + k, 6 + (k % 2), STONE[3]);
  outline(c, OUT); return c;
}

/** Estátua de um guardião de Astra, sem cabeça, sobre o pedestal rachado. */
export function statue(): PixelCanvas {
  const c = new PixelCanvas(20, 42);
  rect(c, 3, 33, 14, 7, STONE[2]); rect(c, 3, 33, 14, 1, STONE[3]); rect(c, 3, 39, 14, 1, STONE[0]); rect(c, 5, 31, 10, 2, STONE[1]); // pedestal
  for (let x = 3; x < 17; x++) if (x % 4 === 1) c.set(x, 36, STONE[0]);
  // corpo de armadura
  rect(c, 6, 16, 8, 15, STONE[2]); rect(c, 6, 16, 2, 15, STONE[3]); rect(c, 12, 16, 2, 15, STONE[1]);
  rect(c, 4, 15, 12, 4, STONE[3]); rect(c, 4, 18, 12, 1, STONE[0]); // ombros
  rect(c, 7, 22, 6, 1, STONE[0]); rect(c, 6, 29, 8, 1, STONE[0]); // cinto
  rect(c, 7, 31, 2, 1, STONE[1]);
  rect(c, 2, 20, 3, 10, STONE[2]); rect(c, 15, 21, 3, 9, STONE[1]); // braços
  rect(c, 1, 26, 5, 9, STONE[1]); rect(c, 1, 26, 5, 1, STONE[3]); // escudo
  c.set(3, 29, GOLD.dim); c.set(3, 30, GOLD.dim); c.set(2, 29, GOLD.dim); c.set(4, 29, GOLD.dim);
  // pescoço quebrado
  rect(c, 8, 13, 4, 3, STONE[2]); c.set(8, 12, STONE[3]); erase(c, 11, 13);
  for (let k = 0; k < 6; k++) c.set(5 + Math.floor(hash(k, 1, 6) * 10), 17 + Math.floor(hash(k, 2, 6) * 14), SOOT); // fuligem
  rect(c, 17, 37, 3, 3, STONE[1]); rect(c, 0, 38, 3, 2, STONE[2]); // lascas
  outline(c, OUT); return c;
}

/** Objetos soltos: 0 = carroça queimada, 1 = barris, 2 = caixotes, 3 = lanterna caída. */
export function prop(kind: number): PixelCanvas {
  const r = seededRandom(kind * 5 + 8);
  if (kind === 0) {
    const c = new PixelCanvas(36, 22);
    rect(c, 3, 8, 28, 7, WOOD[2]); rect(c, 3, 8, 28, 1, WOOD[3]); rect(c, 3, 14, 28, 1, WOOD[0]);
    for (let x = 3; x < 31; x += 4) rect(c, x, 8, 1, 7, WOOD[0]);
    for (let x = 6; x < 28; x += 3) if (r() < 0.6) rect(c, x, 5 + Math.floor(r() * 3), 2, 4, WOOD[1]); // tábuas queimadas
    for (let k = 0; k < 8; k++) c.set(5 + Math.floor(r() * 24), 7 + Math.floor(r() * 3), r() < 0.5 ? EMBER.mid : "#4a413b");
    line(c, 31, 12, 36, 18, WOOD[2]); line(c, 31, 13, 36, 19, WOOD[0]); // timão quebrado
    disc(c, 9, 16, 5, 5, WOOD[3]); disc(c, 9, 16, 3.6, 3.6, WOOD[1]); disc(c, 9, 16, 1, 1, WOOD[3]); // roda
    for (let a = 0; a < 6; a++) { const t = a * 1.05; line(c, 9, 16, Math.round(9 + Math.cos(t) * 4), Math.round(16 + Math.sin(t) * 4), WOOD[3]); }
    rect(c, 22, 15, 8, 5, WOOD[1]); rect(c, 21, 19, 10, 1, WOOD[0]); // eixo no chão (roda caída)
    outline(c, OUT); return c;
  }
  if (kind === 1) {
    const c = new PixelCanvas(28, 16);
    const barrel = (x: number, y: number, h: number, tipped: boolean): void => {
      if (tipped) { rect(c, x, y + 2, h, 8, WOOD[2]); rect(c, x, y + 2, h, 1, WOOD[3]); rect(c, x, y + 9, h, 1, WOOD[0]); rect(c, x + 2, y + 2, 1, 8, "#3a3028"); rect(c, x + h - 3, y + 2, 1, 8, "#3a3028"); disc(c, x + h, y + 6, 1.5, 4, WOOD[1]); return; }
      rect(c, x, y, 9, h, WOOD[2]); rect(c, x, y, 2, h, WOOD[3]); rect(c, x + 7, y, 2, h, WOOD[0]); rect(c, x, y + 2, 9, 1, "#3a3028"); rect(c, x, y + h - 3, 9, 1, "#3a3028"); rect(c, x, y, 9, 1, WOOD[3]); rect(c, x + 1, y, 7, 1, WOOD[1]);
    };
    barrel(2, 3, 12, false); barrel(12, 5, 10, false); barrel(8, 11, 15, true);
    for (let k = 0; k < 4; k++) c.set(3 + Math.floor(r() * 8), 4 + Math.floor(r() * 3), "#4a413b");
    outline(c, OUT); return c;
  }
  if (kind === 2) {
    const c = new PixelCanvas(24, 16);
    const crate = (x: number, y: number, s: number): void => { rect(c, x, y, s, s, WOOD[2]); rect(c, x, y, s, 1, WOOD[3]); rect(c, x, y + s - 1, s, 1, WOOD[0]); rect(c, x, y, 1, s, WOOD[3]); rect(c, x + s - 1, y, 1, s, WOOD[0]); line(c, x + 1, y + 1, x + s - 2, y + s - 2, WOOD[1]); line(c, x + s - 2, y + 1, x + 1, y + s - 2, WOOD[1]); };
    crate(2, 6, 10); crate(12, 8, 9); crate(6, 0, 9);
    for (let k = 0; k < 6; k++) c.set(3 + Math.floor(r() * 18), 1 + Math.floor(r() * 14), r() < 0.5 ? SOOT : EMBER.dark);
    outline(c, OUT); return c;
  }
  const c = new PixelCanvas(20, 16); // lanterna de rua caída
  line(c, 1, 12, 17, 10, "#3a3340"); line(c, 1, 13, 17, 11, "#1c1a22");
  rect(c, 14, 5, 6, 8, "#2a2630"); rect(c, 15, 6, 4, 6, SOOT); rect(c, 14, 5, 6, 1, "#4a4455");
  c.set(16, 10, EMBER.dark); c.set(17, 9, EMBER.mid);
  outline(c, OUT); return c;
}

// ---------------------------------------------------------------- castelo e muralha
/** Fachada do castelo no alto do mapa: muralha com ameias quebradas, torres, bandeiras e o portão. */
export function castleFacade(): PixelCanvas {
  const { width: W, height: H } = CITADEL_CASTLE_SIZE, c = new PixelCanvas(W, H), gx = Math.round(800 / S);
  bricks(c, 0, 8, W, H - 8, 61, 0.55);
  // ameias, algumas quebradas
  for (let x = 1; x < W - 6; x += 9) { if (hash(x, 1, 8) < 0.22) continue; const h = hash(x, 2, 8) < 0.2 ? 3 : 6; for (let y = 0; y < h; y++) for (let w = 0; w < 6; w++) c.set(x + w, 8 - 1 - y, y === h - 1 ? STONE[3] : w === 0 ? STONE[3] : w === 5 ? STONE[0] : STONE[2]); }
  // faixa clara de base
  rect(c, 0, H - 4, W, 4, STONE[1]); rect(c, 0, H - 4, W, 1, STONE[3]); for (let x = 0; x < W; x += 12) rect(c, x, H - 4, 1, 4, STONE[0]);
  // torres dos lados do portão
  for (const tx of [gx - 87, gx + 87]) {
    for (let y = 0; y < H; y++) for (let x = -17; x <= 17; x++) {
      const px = tx + x; const row = Math.floor(y / 4), off = (row % 2) * 3, seam = y % 4 === 3 || (x + off + 40) % 6 === 5;
      let col = seam ? STONE[0] : pick(STONE, 1.1 + hash(Math.floor((x + off + 40) / 6), row, 66) * 1.4 + (x < -13 ? 0.7 : 0) - (x > 12 ? 0.8 : 0));
      const sootT = (1 - y / H) * 0.5 + (vnoise(px / 5, y / 5, 71) - 0.5) * 0.3; if (sootT > 0.15) col = mix(col, SOOT, Math.min(0.7, sootT));
      c.set(px, y, col);
    }
    for (let x = -17; x <= 17; x += 7) { const h = hash(tx + x, 0, 9) < 0.3 ? 2 : 5; for (let y = 0; y < h; y++) for (let w = 0; w < 5; w++) c.set(tx + x - 2 + w, 1 - y + 2, y === h - 1 ? STONE[3] : STONE[2]); }
    opening(c, tx - 3, 10, 6, 9, tx, true);
    // bandeira rasgada
    for (let y = 0; y < 16; y++) for (let x = -5; x <= 5; x++) { const tear = y > 11 && (x + 5 + y) % 4 < 2 && hash(x, y, tx) < 0.7; if (tear) continue; c.set(tx + x, 20 + y, x === -5 ? BANNER[0] : x === 5 ? BANNER[0] : y < 2 ? BANNER[2] : BANNER[1]); }
    c.set(tx, 24, GOLD.mid); c.set(tx - 1, 25, GOLD.dim); c.set(tx + 1, 25, GOLD.dim); c.set(tx, 26, GOLD.mid);
  }
  // portão: arco de pedra clara com porta escura (e brasas lá dentro)
  for (let y = 0; y < 29; y++) for (let x = -23; x <= 23; x++) { const dx = x / 23, dy = (y - 12) / 12; if (y > 12 || dx * dx + dy * dy <= 1) c.set(gx + x, 8 + y, (Math.abs(x) > 20 || (y < 3 && y >= 0) ) ? STONE[3] : STONE[2]); }
  for (let y = 0; y < 29; y++) for (let x = -19; x <= 19; x++) { const dx = x / 19, dy = (y - 12) / 10; if (y > 12 || dx * dx + dy * dy <= 1) c.set(gx + x, 10 + y, SOOT); }
  for (let y = 18; y < 27; y++) for (let x = -19; x <= 19; x++) { const r = hash(x, y, 81); if (r < 0.22 * ((y - 18) / 9) && c.get(gx + x, 10 + y) === SOOT) c.set(gx + x, 10 + y, r < 0.04 ? EMBER.hot : r < 0.1 ? EMBER.light : EMBER.mid); }
  for (let x = -19; x <= 19; x += 4) rect(c, gx + x, 22, 1, 15, "#1c1511"); // grade
  rect(c, gx - 2, 8, 4, 3, GOLD.mid); rect(c, gx - 1, 8, 2, 1, GOLD.light); // fecho do arco
  outline(c, OUT);
  return c;
}

/** Faixa da muralha lateral (a da direita é a mesma, espelhada). */
export function cityWall(): PixelCanvas {
  const { width: W, height: H } = CITADEL_WALL_SIZE, c = new PixelCanvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / 4), off = (row % 2) * 3, seam = y % 4 === 3 || (x + off) % 7 === 6;
    let col = seam ? STONE[0] : pick(STONE, 1.1 + hash(Math.floor((x + off) / 7), row, 33) * 1.2 + (x > W - 4 ? 0.8 : 0) - (x < 2 ? 0.6 : 0));
    const sootT = vnoise(x / 4, y / 12, 17); if (sootT > 0.55) col = mix(col, SOOT, (sootT - 0.55) * 1.6);
    c.set(x, y, col);
  }
  for (let y = 0; y < H; y += 40) { rect(c, W - 5, y, 5, 12, STONE[2]); rect(c, W - 5, y, 5, 1, STONE[3]); rect(c, W - 5, y + 11, 5, 1, STONE[0]); } // contrafortes
  for (let n = 0; n < 40; n++) { const y = Math.floor(hash(n, 1, 5) * H), l = 3 + Math.floor(hash(n, 2, 5) * 5); for (let k = 0; k < l; k++) c.set(2 + (k % 2) + Math.floor(hash(n, 3, 5) * 6), y + k, SOOT); } // rachaduras
  return c;
}

// ---------------------------------------------------------------- fogo e lanternas
/** Tamanho do desenho de uma fogueira de escombros (a base fica na última linha). */
export const CITADEL_FIRE_SIZE = { width: 36, height: 40 } as const;

/** Um quadro da fogueira: brasas no chão e várias línguas de fogo balançando. */
export function fireFrame(frame: number, frames: number): PixelCanvas {
  const { width: W, height: H } = CITADEL_FIRE_SIZE, c = new PixelCanvas(W, H), base = H - 5, ph = (frame / frames) * Math.PI * 2;
  // brasas e carvão no chão
  disc(c, W / 2, base, 16, 4.5, "#1c1210"); disc(c, W / 2, base - 0.5, 14, 3.6, EMBER.dark);
  for (let k = 0; k < 22; k++) { const x = 5 + Math.floor(hash(k, 1, 7) * 26), y = base - 3 + Math.floor(hash(k, 2, 7) * 6); const r = hash(k, 3, 7 + frame % 3); c.set(x, y, r < 0.15 ? EMBER.hot : r < 0.5 ? EMBER.light : r < 0.8 ? EMBER.mid : SOOT); }
  // vigas e pedras queimadas no meio do fogo
  line(c, 9, base + 1, 24, base - 3, WOOD[2]); line(c, 9, base + 2, 24, base - 2, WOOD[0]); line(c, 13, base - 2, 27, base + 1, WOOD[1]);
  rect(c, 6, base - 1, 4, 3, STONE[1]); rect(c, 26, base - 1, 4, 3, STONE[2]); rect(c, 26, base - 1, 4, 1, STONE[3]);
  // línguas de fogo: cada uma é uma gota que sobe e sacode de lado
  const tongues = [{ x: 18, h: 29, w: 11, s: 0 }, { x: 11, h: 20, w: 8, s: 1.7 }, { x: 25, h: 22, w: 8, s: 3.1 }, { x: 15, h: 14, w: 6, s: 4.4 }, { x: 22, h: 13, w: 6, s: 2.3 }];
  for (const t of tongues) {
    const h = Math.round(t.h * (0.82 + 0.18 * Math.sin(ph + t.s)));
    for (let r = 0; r < h; r++) {
      const p = r / h, half = (t.w / 2) * (1 - Math.pow(p, 1.25)), sway = Math.sin(ph + t.s + r * 0.28) * 2.1 * p, y = base - 1 - r;
      const layers: [number, number, string][] = [[1, 1, "#b8310f"], [0.78, 0.86, EMBER.mid], [0.55, 0.7, EMBER.light], [0.3, 0.5, EMBER.hot]];
      for (const [wf, hf, col] of layers) { if (p > hf) continue; const hw = half * wf; for (let x = Math.round(t.x + sway - hw); x <= Math.round(t.x + sway + hw); x++) { if (c.get(x, y) && wf === 1 && c.get(x, y) !== "#b8310f" && hash(x, y, 4) < 0.5) continue; c.set(x, y, col); } }
    }
  }
  // fagulhas subindo
  for (let k = 0; k < 4; k++) { const t = ((frame / frames) + k * 0.25) % 1, x = 10 + Math.floor(hash(k, 5, 9) * 16) + Math.round(Math.sin(t * 6 + k) * 2), y = Math.round(base - 14 - t * 20); if (y > 0) c.set(x, y, t < 0.5 ? EMBER.hot : EMBER.light); }
  return c;
}

/** Lanterna de rua: poste de ferro com a chama balançando dentro da lanterna. */
export const CITADEL_LAMP_SIZE = { width: 16, height: 44 } as const;
export function lampFrame(frame: number, frames: number): PixelCanvas {
  const { width: W, height: H } = CITADEL_LAMP_SIZE, c = new PixelCanvas(W, H), cx = 8, ph = (frame / frames) * Math.PI * 2;
  const IRON = ["#16131a", "#26222d", "#3c3748", "#5a5468"];
  // base de pedra e poste
  rect(c, 4, H - 5, 8, 4, STONE[1]); rect(c, 4, H - 5, 8, 1, STONE[3]); rect(c, 3, H - 2, 10, 2, STONE[0]);
  for (let y = 14; y < H - 5; y++) { c.set(cx - 1, y, IRON[3]); c.set(cx, y, IRON[2]); c.set(cx + 1, y, IRON[0]); }
  rect(c, cx - 2, H - 9, 5, 2, IRON[2]); rect(c, cx - 2, 18, 5, 1, IRON[2]);
  // lanterna: armação, vidro com a chama e telhadinho
  rect(c, 3, 3, 10, 12, IRON[1]); rect(c, 4, 4, 8, 10, "#2a1208"); rect(c, 3, 3, 10, 1, IRON[3]); rect(c, 3, 14, 10, 1, IRON[0]);
  rect(c, 7, 4, 1, 10, IRON[2]); rect(c, 3, 3, 1, 12, IRON[2]);
  const fh = 6 + Math.round(Math.sin(ph) * 1), sway = Math.round(Math.sin(ph * 2) * 1);
  for (let r = 0; r < fh; r++) { const half = Math.max(0, 2 - Math.floor(r / 2)); for (let x = -half; x <= half; x++) c.set(cx + sway + x - (r > 3 ? 0 : 0), 13 - r, r < 2 ? EMBER.mid : r < 4 ? EMBER.light : EMBER.hot); }
  rect(c, 6, 13, 5, 1, EMBER.mid); c.set(cx + sway, 13 - fh + 1, "#fff0b0");
  for (let x = 2; x < 14; x++) { c.set(x, 2, IRON[2]); if (x > 3 && x < 12) c.set(x, 1, IRON[1]); }
  c.set(cx, 0, IRON[3]); c.set(cx - 1, 1, IRON[3]);
  outline(c, OUT);
  return c;
}

// ---------------------------------------------------------------- história no cenário
const PAPER = ["#6a5a40", "#9a8660", "#cdbb8a", "#e8dcae"] as const;
const INK = "#3a2a1c";

/** Linhas de texto rabiscado (só tracinhos) dentro de um papel. */
function scribbles(c: PixelCanvas, x: number, y: number, w: number, lines: number, seed: number, step = 2): void {
  for (let l = 0; l < lines; l++) { let cx = x; const lw = w - Math.floor(hash(l, seed, 3) * 4); while (cx < x + lw) { const run = 1 + Math.floor(hash(cx, l + seed, 4) * 3); for (let k = 0; k < run && cx < x + lw; k++, cx++) c.set(cx, y + l * step, INK); cx++; } }
}

/** Coisas para ler: 0 = pergaminho espetado numa estaca, 1 = livro aberto no chão, 2 = placa de pedra, 3 = desenho de giz num muro. */
export function note(kind: number): PixelCanvas {
  if (kind === 0) {
    const c = new PixelCanvas(16, 30);
    rect(c, 7, 6, 3, 23, WOOD[2]); rect(c, 7, 6, 1, 23, WOOD[3]); rect(c, 9, 6, 1, 23, WOOD[0]); rect(c, 5, 26, 7, 3, STONE[1]); rect(c, 5, 26, 7, 1, STONE[3]);
    rect(c, 2, 1, 12, 14, PAPER[2]); rect(c, 2, 1, 12, 1, PAPER[3]); rect(c, 2, 14, 12, 1, PAPER[0]); rect(c, 13, 1, 1, 14, PAPER[1]);
    for (const [x, y] of [[2, 1], [3, 1], [13, 14], [12, 14], [2, 14]] as const) erase(c, x, y); // pontas queimadas
    scribbles(c, 4, 4, 8, 4, 1, 2); rect(c, 7, 0, 2, 2, "#8a2a2a"); // lacre
    c.set(11, 13, EMBER.mid); c.set(12, 12, EMBER.dark);
    outline(c, OUT); return c;
  }
  if (kind === 1) {
    const c = new PixelCanvas(22, 14);
    rect(c, 1, 3, 20, 9, WOOD[1]); rect(c, 1, 3, 20, 1, WOOD[2]); // capa
    for (let x = 0; x < 10; x++) { const y = 2 + Math.round(Math.sin(x / 9 * Math.PI) * -1.2); rect(c, 2 + x, y, 1, 9, x < 9 ? PAPER[2] : PAPER[1]); rect(c, 19 - x, y, 1, 9, x < 9 ? PAPER[3] : PAPER[1]); }
    rect(c, 10, 2, 2, 9, PAPER[0]); scribbles(c, 3, 4, 6, 4, 6, 2); scribbles(c, 13, 4, 6, 4, 9, 2);
    rect(c, 17, 10, 4, 2, "#2a1c14"); c.set(18, 10, EMBER.mid); c.set(20, 9, EMBER.dark); // canto queimado
    rect(c, 6, 11, 1, 3, "#8a2a2a"); // fita
    outline(c, OUT); return c;
  }
  if (kind === 2) {
    const c = new PixelCanvas(20, 32);
    rect(c, 3, 26, 14, 5, STONE[2]); rect(c, 3, 26, 14, 1, STONE[3]); rect(c, 3, 30, 14, 1, STONE[0]); rect(c, 5, 24, 10, 2, STONE[1]);
    for (let y = 2; y < 25; y++) for (let x = 4; x < 16; x++) c.set(x, y, x < 6 ? STONE[3] : x > 13 ? STONE[0] : y % 8 === 0 ? STONE[1] : STONE[2]);
    for (let x = 4; x < 16; x++) c.set(x, 2, STONE[3]);
    for (let x = 6; x < 14; x++) if (hash(x, 5, 2) < 0.45) erase(c, x, 2);
    for (let l = 0; l < 5; l++) rect(c, 7, 7 + l * 3, 6 - (l % 2) * 2, 1, GOLD.mid);
    c.set(10, 5, GOLD.light); c.set(9, 4, GOLD.mid); c.set(11, 4, GOLD.mid);
    for (let k = 0; k < 8; k++) c.set(5 + Math.floor(hash(k, 1, 5) * 10), 5 + Math.floor(hash(k, 2, 5) * 19), SOOT);
    outline(c, OUT); return c;
  }
  const c = new PixelCanvas(30, 26); // desenho de giz num pedaço de muro
  bricks(c, 1, 4, 28, 20, 77, 0.3);
  for (let x = 1; x < 29; x++) if (hash(x, 8, 2) < 0.5) erase(c, x, 4 + Math.floor(hash(x, 3, 2) * 3));
  rect(c, 0, 23, 30, 2, STONE[1]);
  const chalk = "#e8e2d0", warm = "#e8c070";
  rect(c, 5, 12, 8, 6, chalk); rect(c, 6, 13, 6, 4, "#3d332e"); line(c, 4, 12, 9, 8, chalk); line(c, 14, 12, 9, 8, chalk); rect(c, 8, 15, 2, 3, chalk); // casinha
  c.set(19, 9, warm); c.set(18, 10, warm); c.set(19, 10, warm); c.set(20, 10, warm); c.set(19, 11, warm); // estrela
  rect(c, 17, 16, 7, 3, "#d86a4a"); c.set(24, 15, "#d86a4a"); c.set(25, 14, "#d86a4a"); line(c, 17, 16, 15, 14, "#d86a4a"); c.set(22, 17, chalk); line(c, 20, 19, 21, 20, "#d86a4a"); // dragãozinho
  line(c, 23, 15, 22, 13, "#d86a4a"); c.set(25, 17, chalk);
  outline(c, OUT); return c;
}

/** Restos de quem defendeu a cidade: 0 = soldado caído, 1 = espada e escudo cravados, 2 = elmo e escudo rachado. */
export function remains(kind: number): PixelCanvas {
  const BONE = ["#6e6454", "#a2967f", "#cdc1aa", "#e6dcc8"], IRON = ["#16131a", "#2e2a36", "#4a4556", "#6a6478"];
  if (kind === 0) {
    const c = new PixelCanvas(36, 16);
    rect(c, 6, 5, 16, 8, IRON[1]); rect(c, 6, 5, 16, 1, IRON[3]); rect(c, 6, 12, 16, 1, IRON[0]); rect(c, 12, 5, 1, 8, IRON[0]); rect(c, 17, 5, 1, 8, IRON[0]); // peitoral
    disc(c, 4, 8, 3.4, 3, IRON[2]); disc(c, 4, 8, 2.2, 2, IRON[1]); rect(c, 3, 7, 2, 1, SOOT); // elmo
    for (let k = 0; k < 4; k++) { rect(c, 22 + k * 3, 6 + (k % 2) * 2, 3, 1, BONE[2 - (k % 2)]); } // ossos
    rect(c, 22, 10, 10, 1, BONE[1]); rect(c, 30, 9, 2, 3, BONE[3]);
    disc(c, 27, 5, 4, 3, IRON[2]); disc(c, 27, 5, 2.8, 2, IRON[1]); c.set(27, 5, GOLD.mid); // escudo
    line(c, 3, 13, 20, 14, "#8a8a98"); line(c, 3, 14, 20, 15, IRON[1]); // espada
    for (let k = 0; k < 5; k++) c.set(7 + Math.floor(hash(k, 1, 8) * 14), 6 + Math.floor(hash(k, 2, 8) * 6), SOOT);
    outline(c, OUT); return c;
  }
  if (kind === 1) {
    const c = new PixelCanvas(18, 30);
    rect(c, 8, 4, 2, 24, "#8a8a98"); rect(c, 8, 4, 1, 24, "#b0b0c0"); rect(c, 4, 10, 10, 2, IRON[2]); rect(c, 4, 10, 10, 1, IRON[3]); rect(c, 7, 2, 4, 3, WOOD[2]); // espada e guarda
    disc(c, 9, 3, 4, 3.4, IRON[2]); disc(c, 9, 4, 3, 2.4, IRON[1]); rect(c, 6, 4, 6, 1, SOOT); // elmo no cabo
    for (let y = 16; y < 28; y++) for (let x = 2; x < 8; x++) { const half = 3 - Math.floor((y - 16) / 4); if (Math.abs(x - 5) <= half + 1) c.set(x, y, x < 4 ? IRON[3] : IRON[1]); } // escudo encostado
    c.set(4, 20, GOLD.mid); c.set(5, 21, GOLD.dim);
    rect(c, 5, 27, 9, 2, STONE[1]); rect(c, 6, 26, 3, 1, STONE[2]); rect(c, 12, 26, 2, 1, STONE[2]);
    outline(c, OUT); return c;
  }
  const c = new PixelCanvas(26, 14);
  disc(c, 8, 8, 6.5, 4.5, IRON[1]); disc(c, 8, 7, 5.6, 3.6, IRON[2]); rect(c, 4, 7, 9, 2, SOOT); rect(c, 6, 4, 5, 1, IRON[3]); // elmo caído
  disc(c, 19, 8, 6, 4.4, IRON[1]); disc(c, 19, 8, 4.6, 3.4, IRON[2]); line(c, 15, 4, 24, 12, SOOT); line(c, 16, 4, 25, 12, IRON[0]); c.set(19, 8, GOLD.mid); // escudo rachado
  for (let k = 0; k < 6; k++) c.set(3 + Math.floor(hash(k, 3, 8) * 20), 10 + Math.floor(hash(k, 4, 8) * 3), BONE[1 + (k % 3)]);
  outline(c, OUT); return c;
}

/** Estandarte de Astra rasgado num mastro: 3 quadros para ele balançar com o calor. */
export function bannerFrame(frame: number): PixelCanvas {
  const c = new PixelCanvas(18, 52), sway = [0, 1, 2, 1][frame % 4];
  rect(c, 3, 2, 2, 48, WOOD[2]); rect(c, 3, 2, 1, 48, WOOD[3]); rect(c, 4, 2, 1, 48, WOOD[0]); rect(c, 1, 48, 6, 3, STONE[1]); rect(c, 1, 48, 6, 1, STONE[3]); rect(c, 2, 1, 4, 2, GOLD.mid); // mastro
  rect(c, 3, 3, 12, 2, WOOD[2]); // barra
  for (let y = 0; y < 24; y++) {
    const w = 10 - (y > 16 ? Math.floor((y - 16) / 2) : 0), off = Math.round(Math.sin(y / 5 + frame * 1.6) * 0.8 * (y / 24)) + (y > 14 ? sway : 0);
    for (let x = 0; x < w; x++) { const tear = y > 15 && (x + y) % 4 === 0 && hash(x, y, 9) < 0.7; if (tear) continue; c.set(5 + x + off, 5 + y, x === 0 ? BANNER[2] : x === w - 1 ? BANNER[0] : y < 2 ? BANNER[2] : BANNER[1]); }
  }
  const cx = 10 + sway, cy = 13; c.set(cx, cy - 3, GOLD.mid); c.set(cx - 1, cy - 2, GOLD.dim); c.set(cx + 1, cy - 2, GOLD.dim); for (let i = -3; i <= 3; i++) c.set(cx + i, cy, i === 0 ? GOLD.light : GOLD.mid); c.set(cx, cy + 1, GOLD.mid); c.set(cx, cy + 2, GOLD.dim); // estrela dourada
  for (let k = 0; k < 6; k++) c.set(5 + Math.floor(hash(k, 1, 6) * 9), 6 + Math.floor(hash(k, 2, 6) * 12), SOOT); // fuligem
  outline(c, OUT); return c;
}

/** Estátua de um guardião caída no chão, com a cabeça rolando para longe. */
export function fallenStatue(): PixelCanvas {
  const c = new PixelCanvas(56, 24);
  // corpo deitado na diagonal
  for (let i = 0; i < 28; i++) { const x = 6 + i, y = 8 + Math.floor(i * 0.18); rect(c, x, y, 1, 8, i < 3 ? STONE[3] : i % 7 === 0 ? STONE[0] : STONE[2]); c.set(x, y, STONE[3]); c.set(x, y + 7, STONE[0]); }
  rect(c, 4, 6, 5, 11, STONE[3]); rect(c, 4, 6, 5, 1, STONE[3]); rect(c, 8, 6, 1, 11, STONE[1]); // ombro
  rect(c, 14, 7, 1, 8, STONE[0]); rect(c, 21, 8, 1, 8, STONE[0]); // costuras
  disc(c, 22, 17, 6, 3.4, STONE[1]); disc(c, 22, 16, 5, 2.8, STONE[2]); c.set(22, 16, GOLD.dim); // escudo
  rect(c, 32, 11, 4, 5, STONE[2]); rect(c, 32, 11, 4, 1, STONE[3]); // pescoço quebrado... pedaço
  // pedestal quebrado
  rect(c, 36, 8, 14, 9, STONE[2]); rect(c, 36, 8, 14, 1, STONE[3]); rect(c, 36, 16, 14, 1, STONE[0]); rect(c, 42, 8, 1, 9, STONE[0]);
  for (let k = 0; k < 5; k++) rect(c, 38 + Math.floor(hash(k, 1, 4) * 12), 3 + Math.floor(hash(k, 2, 4) * 4), 3, 2, STONE[1 + (k % 2)]); // lascas
  // cabeça longe
  disc(c, 50, 19, 3.6, 3, STONE[2]); rect(c, 47, 17, 5, 1, STONE[3]); rect(c, 48, 19, 4, 1, SOOT); c.set(48, 20, STONE[0]); c.set(51, 20, STONE[0]);
  for (let k = 0; k < 6; k++) c.set(6 + Math.floor(hash(k, 3, 4) * 26), 9 + Math.floor(hash(k, 4, 4) * 6), SOOT);
  outline(c, OUT); return c;
}

/** Barricada queimada: estacas, tábuas e uma roda de carroça. */
export function barricade(): PixelCanvas {
  const c = new PixelCanvas(40, 28), r = seededRandom(31);
  for (let i = 0; i < 6; i++) { const x = 3 + i * 6, h = 14 + Math.floor(r() * 8), lean = (i % 2 ? 1 : -1) * 2; for (let y = 0; y < h; y++) { const px = x + Math.round((lean * y) / h); c.set(px, 24 - y, WOOD[2]); c.set(px + 1, 24 - y, y > h - 4 ? WOOD[3] : WOOD[0]); } c.set(x + Math.round(lean), 24 - h, WOOD[3]); c.set(x + Math.round(lean) + 1, 24 - h - 1, SOOT); } // estacas
  for (let k = 0; k < 2; k++) { const y = 14 + k * 5; for (let x = 2; x < 38; x++) { c.set(x, y + Math.round(Math.sin(x / 6 + k) * 1), WOOD[2]); c.set(x, y + 1 + Math.round(Math.sin(x / 6 + k)), WOOD[0]); } } // tábuas
  disc(c, 31, 19, 6, 6, WOOD[3]); disc(c, 31, 19, 4.4, 4.4, "#1a1210"); for (let a = 0; a < 6; a++) { const t = a * 1.05; line(c, 31, 19, Math.round(31 + Math.cos(t) * 5), Math.round(19 + Math.sin(t) * 5), WOOD[3]); } // roda
  rect(c, 1, 24, 38, 2, SOOT); for (let k = 0; k < 7; k++) c.set(3 + Math.floor(r() * 34), 17 + Math.floor(r() * 8), r() < 0.5 ? EMBER.mid : EMBER.dark);
  outline(c, OUT); return c;
}


// ---------------------------------------------------------------------------
// Guarda Calcinado: o cavaleiro da guarda real, com a armadura queimada pelo
// fogo do dragão. Usa os mesmos movimentos do cavaleiro de gelo, só que
// recolorido: aço chamuscado, plumas em brasa e visor incandescente.
// ---------------------------------------------------------------------------

export function emberGuardAnims(): Anim[] {
  const map: Record<string, string> = {
    [PAL.cinzaClaro]: "#9a7b68",
    [PAL.cinza]: "#6b524a",
    [PAL.cinzaAzulado]: "#4c3a36",
    [PAL.ardosia]: "#33262a",
    [PAL.noite]: "#231a1c",
    [PAL.azul]: "#f77622",
    [PAL.azulEscuro]: "#a22633",
    [PAL.ciano]: "#fee761",
    [PAL.branco]: "#ffc766",
  };

  return iceKnightAnims().map((anim) => ({ ...anim, frames: anim.frames.map((frame) => recolor(frame, map)) }));
}


// ---------------------------------------------------------------------------
// Espírito de Cinzas: o mesmo espírito do pântano, mas com a cor do fogo da
// cidade em vez do verde (combina com as chamas e as brasas).
// ---------------------------------------------------------------------------

const CINDER_RAMP = ["#4a1208", "#a3300f", "#e0561d", "#ff8a2a", "#ffc156", "#fff0a0"];

function hueToCinder(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);

  if (max - min < 0.08 && max < 0.35) return color; // contorno e sombras ficam como estão

  // A claridade da cor original escolhe a cor da brasa (escuro = vermelho, claro = amarelo).
  const t = Math.max(0, Math.min(1, ((max + min) / 2 - 0.2) / 0.7)) * (CINDER_RAMP.length - 1);
  const i = Math.min(CINDER_RAMP.length - 2, Math.floor(t)), f = t - i;
  const from = [1, 3, 5].map((k) => parseInt(CINDER_RAMP[i].slice(k, k + 2), 16));
  const to = [1, 3, 5].map((k) => parseInt(CINDER_RAMP[i + 1].slice(k, k + 2), 16));

  return `#${from.map((v, k) => Math.round(v + (to[k] - v) * f).toString(16).padStart(2, "0")).join("")}`;
}

export function cinderWispAnims(wisp: Anim[]): Anim[] {
  return wisp.map((anim) => ({
    ...anim,
    frames: anim.frames.map((frame) => {
      const c = new PixelCanvas(frame.width, frame.height);

      frame.data.forEach((col, i) => { c.data[i] = col ? hueToCinder(col) : null; });

      return c;
    }),
  }));
}
