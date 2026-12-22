// Vila abandonada dos Picos Congelados, em pixel art: 8 casas por fora (7 da
// vila + a cabana secreta), as 8 salas por dentro (cada uma diferente) e os
// objetos da praça (poço, barril, caixote, lanterna, cerca, estandarte).
// Tudo desenhado por código; a mesma execução gera sempre as mesmas imagens.
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";
import { FURNITURE } from "./peaksFurniture.ts";
import { FURN_SCALE, FURN_SOLID, furnSolid, ROOMS, ROOM_EXIT, ROOM_SIZE, ROOM_WALL_HEIGHT, type Furn, type RoomDef } from "../../src/world/peaksRoomData.ts";

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };
const poly = (c: PixelCanvas, pts: [number, number][], col: string): void => {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) c.set(x, y, col);
  }
};
const hash = (x: number, y: number): number => { let h = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const SN = { sh: "#a9bdd6", mid: "#d3e0ef", hi: "#f2f7fc", wht: "#ffffff" };
const ST = { deep: "#2c3548", dark: "#4a566e", mid: "#6b7a96", light: "#8e9db8", hi: "#b4c2d8" };
const WD = { deep: "#2a1f18", dark: "#4a3626", base: "#6a4e38", light: "#8a6a4c", hi: "#a88860" };
const WARM = "#ffc875";
const OUT = "#1c1424";

function snowClumps(c: PixelCanvas, x0: number, y0: number, w: number, h: number, seed: number, dens = 1): void {
  const rnd = seededRandom(seed);
  for (let n = 0; n < (w * h) / 22 * dens; n++) { const x = x0 + rnd() * w, y = y0 + rnd() * h, r = 2 + rnd() * 3; if (!c.get(Math.round(x), Math.round(y))) continue; disc(c, x, y + 1, r, r * 0.7, SN.sh); disc(c, x, y, r, r * 0.7, SN.mid); disc(c, x - r * 0.25, y - r * 0.25, r * 0.55, r * 0.35, SN.hi); }
}

// ---------------------------------------------------------------- casas (por fora)
export type HouseKind = "smith" | "tavern" | "healer" | "store" | "captain" | "hunter" | "guardian" | "secret";
export const HOUSE_KINDS: HouseKind[] = ["smith", "tavern", "healer", "store", "captain", "hunter", "guardian", "secret"];
export const HOUSE_SIZE = { width: 80, height: 74 } as const;
/** Centro da porta na arte da casa (x) e altura da porta. */
export const HOUSE_DOOR_X = 37;

const ROOFS: Record<HouseKind, [string, string, string]> = {
  smith: ["#5a4a6e", "#7a68a0", "#3c3052"], tavern: ["#2f5a86", "#4a7cb0", "#223e60"], healer: ["#3a6a58", "#58927c", "#284a3e"],
  store: ["#7a5a3a", "#a07a50", "#54391f"], captain: ["#7a3a4a", "#a05468", "#552838"], hunter: ["#4a5a3a", "#6c8052", "#33402a"],
  guardian: ["#3a5a9a", "#5a80c8", "#263e72"], secret: ["#5a4636", "#7a6048", "#3a2c20"],
};

/** `spring`: a mesma casa sem neve, com floreiras e telhado limpo (Vila da Alvorada). */
export function house(kind: HouseKind, spring = false): PixelCanvas {
  const rnd = seededRandom(HOUSE_KINDS.indexOf(kind) * 53 + 7);
  const ruined = kind === "tavern", secret = kind === "secret";
  const w = HOUSE_SIZE.width, h = HOUSE_SIZE.height, c = new PixelCanvas(w, h), roof = ROOFS[kind];
  const wy = 38, wh = 32, x0 = 8, ww = 64;
  for (let y = wy; y < wy + wh; y++) for (let x = x0; x < x0 + ww; x++) {
    const stoneBase = y > wy + wh - 9;
    if (secret) { const log = Math.floor((y - wy) / 4); c.set(x, y, (y - wy) % 4 === 3 ? WD.deep : mix(WD.base, WD.light, (hash(x >> 2, log) * 0.5 + ((y - wy) % 4) / 8))); continue; }
    if (stoneBase) { const course = Math.floor((y - (wy + wh - 9)) / 4.5), u = x + course * 4; c.set(x, y, ((y - wy) % 5 === 0 || u % 9 === 0) ? ST.dark : mix(ST.mid, ST.hi, hash(u / 9, course) * 0.6)); }
    else c.set(x, y, mix("#cbb99a", "#9c8a6e", Math.max(0, Math.min(1, (y - wy) / wh + (hash(x >> 1, y >> 1) - 0.5) * 0.25))));
  }
  if (!secret) {
    for (const bx of [x0, x0 + 20, x0 + 44, x0 + ww - 2]) rect(c, bx, wy, 3, wh - 9, WD.dark);
    rect(c, x0, wy, ww, 3, WD.dark); rect(c, x0, wy + wh - 11, ww, 2, WD.dark); rect(c, x0, wy, ww, 1, WD.light);
    for (let k = 0; k < 6; k++) { c.set(x0 + 3 + k * 2, wy + 3 + k * 2, WD.dark); c.set(x0 + 3 + k * 2, wy + 4 + k * 2, WD.dark); }
  } else { for (let y = wy; y < wy + wh; y += 4) { for (let x = x0 - 2; x < x0 + 2; x++) c.set(x, y + 1, WD.light); for (let x = x0 + ww - 2; x < x0 + ww + 2; x++) c.set(x, y + 1, WD.light); } }
  // telhado
  const lowRoof = secret ? 14 : 8;
  poly(c, [[2, wy + 3], [14, lowRoof], [66, lowRoof], [78, wy + 3]], roof[0]); poly(c, [[2, wy + 3], [14, lowRoof], [40, lowRoof], [40, wy + 3]], roof[1]);
  for (let y = lowRoof + 4; y < wy; y += 4) for (let x = 5 + ((y / 4) % 2) * 3; x < 76; x += 6) { if (c.get(x, y)) { rect(c, x, y, 5, 1, roof[2]); } }
  rect(c, 2, wy + 2, 76, 2, roof[2]);
  if (spring) {
    // Telhas de tons variados e um pouco de musgo, no lugar da neve.
    for (let y = lowRoof + 1; y < wy + 2; y++) for (let x = 5; x < 76; x++) { const p = c.get(x, y); if (!p || p === roof[2]) continue; const n = hash((x + (y >> 2) * 3) / 6, y >> 2); c.set(x, y, n > 0.75 ? mix(p, "#ffe9b0", 0.16) : n < 0.2 ? mix(p, roof[2], 0.45) : p); }
    rect(c, 14, lowRoof, 52, 1, mix(roof[1], "#ffe9b0", 0.45));
  } else snowClumps(c, 6, lowRoof - 2, 66, 26, HOUSE_KINDS.indexOf(kind) + 3, secret ? 1.3 : 0.7);
  if (!spring) for (let x = 4; x < 78; x += 2) { c.set(x, wy + 4, SN.hi); if (rnd() < 0.5) c.set(x, wy + 5, SN.mid); if (rnd() < 0.3) for (let k = 0; k < 3 + Math.floor(rnd() * 4); k++) c.set(x, wy + 6 + k, k > 3 ? "#eafcff" : "#a8ecff"); }
  if (!secret) { rect(c, 54, 0, 8, 16, ST.mid); rect(c, 54, 0, 3, 16, ST.light); rect(c, 61, 0, 1, 16, ST.dark); if (spring) rect(c, 53, 0, 10, 2, ST.dark); else disc(c, 58, 1, 6, 2, SN.hi); }
  else { rect(c, 56, 2, 7, 16, ST.mid); rect(c, 56, 2, 2, 16, ST.light); disc(c, 59.5, 2, 5.5, 2, SN.hi); }
  // porta em arco
  const dx = HOUSE_DOOR_X - 6, dw = 12, dh = 22;
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { const arch = j < 5 ? Math.abs(i - dw / 2 + 0.5) <= Math.sqrt(36 - (5 - j) ** 2) : true; if (!arch) continue; c.set(dx + i, wy + wh - dh + j, ruined ? "#10161c" : (i < 2 || i > dw - 3 ? WD.dark : (i % 4 === 0 ? WD.dark : WD.base))); }
  for (let j = 0; j < dh + 2; j++) { c.set(dx - 1, wy + wh - dh - 1 + j, ST.light); c.set(dx + dw, wy + wh - dh - 1 + j, ST.dark); }
  for (let i = -1; i <= dw; i++) c.set(dx + i, wy + wh - dh - 2, ST.hi);
  if (!ruined) rect(c, dx + dw - 4, wy + wh - 11, 2, 2, "#e8c060");
  rect(c, dx - 4, wy + wh - 2, dw + 8, 2, spring ? ST.light : SN.mid); rect(c, dx - 4, wy + wh - 2, dw + 8, 1, spring ? ST.hi : SN.hi);
  // janelas
  for (const wxx of [14, 56]) {
    rect(c, wxx - 2, wy + 7, 14, 13, WD.dark);
    const dark = secret || (ruined && wxx > 40);
    rect(c, wxx, wy + 9, 10, 9, dark ? "#10161c" : mix(WARM, "#fff0b8", 0.4)); rect(c, wxx + 4, wy + 9, 2, 9, WD.dark); rect(c, wxx, wy + 13, 10, 1, WD.dark);
    rect(c, wxx - 4, wy + 7, 2, 13, roof[2]); rect(c, wxx + 12, wy + 7, 2, 13, roof[2]); if (!spring) rect(c, wxx - 3, wy + 20, 16, 2, SN.hi);
    else { rect(c, wxx - 3, wy + 20, 16, 3, WD.base); rect(c, wxx - 3, wy + 22, 16, 1, WD.dark); for (let k = 0; k < 16; k++) { const f = hash(k + wxx, 5); c.set(wxx - 3 + k, wy + 19, f < 0.35 ? "#63c74d" : f < 0.6 ? "#f6757a" : f < 0.8 ? "#fee761" : "#3e8948"); if (f > 0.5) c.set(wxx - 3 + k, wy + 18, "#63c74d"); } }
  }
  if (spring) { rect(c, dx + dw + 3, wy + 10, 1, 6, OUT); rect(c, dx + dw + 2, wy + 16, 4, 5, OUT); rect(c, dx + dw + 3, wy + 17, 2, 3, WARM); outline(c, OUT); return c; }
  // emblema de cada casa
  const ex = kind === "tavern" ? 4 : 66, ey = wy + 4;
  if (kind === "smith") { rect(c, ex + 2, ey + 12, 10, 3, ST.light); rect(c, ex, ey + 9, 14, 4, ST.mid); rect(c, ex + 4, ey + 15, 5, 3, ST.dark); rect(c, ex + 11, ey + 2, 2, 8, WD.dark); rect(c, ex + 9, ey, 6, 3, ST.mid); }
  if (kind === "tavern") { rect(c, ex + 2, ey + 6, 11, 13, WD.dark); rect(c, ex + 3, ey + 7, 9, 11, "#e8b050"); rect(c, ex + 12, ey + 9, 3, 6, "#e8b050"); rect(c, ex + 3, ey + 7, 7, 2, SN.hi); rect(c, ex, ey + 2, 14, 2, WD.deep); }
  if (kind === "healer") { rect(c, ex, ey + 4, 14, 14, "#e8eef0"); rect(c, ex + 6, ey + 5, 3, 12, "#c84a4a"); rect(c, ex + 1, ey + 10, 12, 3, "#c84a4a"); for (let k = 0; k < 3; k++) { rect(c, ex - 5 + k * 5, ey - 3, 1, 8, "#58927c"); c.set(ex - 5 + k * 5, ey - 4, "#9ad08a"); } }
  if (kind === "store") { rect(c, ex, ey + 6, 14, 12, WD.base); rect(c, ex, ey + 6, 14, 1, WD.hi); rect(c, ex, ey + 11, 14, 1, WD.dark); rect(c, ex + 6, ey + 6, 2, 12, WD.dark); rect(c, ex + 2, ey + 2, 10, 4, "#e8d9b0"); }
  if (kind === "captain") { poly(c, [[ex, ey + 4], [ex + 15, ey + 4], [ex + 15, ey + 13], [ex + 7, ey + 21], [ex, ey + 13]], "#5a7ab0"); poly(c, [[ex, ey + 4], [ex + 7, ey + 4], [ex + 7, ey + 21], [ex, ey + 13]], "#7e9ed0"); rect(c, ex + 6, ey + 5, 3, 12, "#e8f0ff"); rect(c, ex + 2, ey + 9, 11, 3, "#e8f0ff"); rect(c, ex, ey + 3, 15, 2, SN.hi); }
  if (kind === "hunter") { poly(c, [[ex + 2, ey + 4], [ex + 14, ey + 4], [ex + 12, ey + 16], [ex + 4, ey + 16]], "#9a7a5a"); rect(c, ex + 4, ey + 6, 8, 1, "#6a4e38"); rect(c, ex, ey + 2, 3, 14, WD.dark); for (let k = 0; k < 3; k++) rect(c, ex + 14, ey + 3 + k * 4, 3, 1, "#d8d0c0"); }
  if (kind === "guardian") { poly(c, [[ex + 7, ey], [ex + 12, ey + 9], [ex + 7, ey + 18], [ex + 2, ey + 9]], "#7fe6ff"); poly(c, [[ex + 7, ey], [ex + 12, ey + 9], [ex + 7, ey + 18]], "#3fa8e0"); rect(c, ex + 6, ey + 4, 2, 6, "#ffffff"); }
  // lanterna ao lado da porta
  if (!secret) { rect(c, dx + dw + 3, wy + 10, 1, 6, OUT); rect(c, dx + dw + 2, wy + 16, 4, 5, OUT); rect(c, dx + dw + 3, wy + 17, 2, 3, ruined ? "#2a3a4a" : WARM); }
  if (ruined) { poly(c, [[20, 14], [30, 9], [46, 12], [50, 28], [38, 35], [24, 30]], "#2a2018"); poly(c, [[26, 17], [42, 15], [45, 27], [36, 31], [28, 26]], "#12100c"); poly(c, [[20, 14], [30, 9], [35, 12], [30, 19], [22, 20]], SN.hi); for (let k = 0; k < 6; k++) rect(c, 26 + k * 3, 15, 1, 16, WD.dark); for (let n = 0; n < 14; n++) c.set(24 + Math.floor(rnd() * 24), 36 + Math.floor(rnd() * 6), SN.hi); }
  outline(c, OUT);
  return c;
}

// ---------------------------------------------------------------- objetos da praça
function pad(c: PixelCanvas, w: number, h: number): PixelCanvas { const o = new PixelCanvas(w, h); o.draw(c, Math.floor((w - c.width) / 2), h - c.height); return o; }
export function well(): PixelCanvas { const c = new PixelCanvas(20, 22); disc(c, 10, 17, 8, 4, ST.dark); disc(c, 10, 15, 8, 4, ST.mid); disc(c, 10, 14, 6, 3, "#10202e"); disc(c, 10, 14, 4, 2, "#5cc0ee"); rect(c, 3, 4, 2, 12, WD.base); rect(c, 15, 4, 2, 12, WD.base); rect(c, 2, 3, 16, 2, WD.dark); poly(c, [[1, 4], [10, 0], [19, 4]], "#6a4a4e"); rect(c, 3, 2, 14, 2, SN.hi); outline(c, OUT); return c; }
export function barrelOut(): PixelCanvas { const c = new PixelCanvas(10, 12); rect(c, 1, 3, 8, 8, WD.base); rect(c, 1, 3, 2, 8, WD.light); rect(c, 1, 5, 8, 1, WD.dark); rect(c, 1, 9, 8, 1, WD.dark); disc(c, 5, 3, 4, 2, WD.light); disc(c, 5, 3, 3, 1.5, SN.hi); outline(c, OUT); return c; }
export function crateOut(): PixelCanvas { const c = new PixelCanvas(12, 11); rect(c, 0, 2, 12, 9, WD.base); rect(c, 0, 2, 12, 1, WD.light); rect(c, 0, 5, 12, 1, WD.dark); rect(c, 0, 2, 1, 9, WD.dark); rect(c, 11, 2, 1, 9, WD.dark); disc(c, 6, 2, 6, 2, SN.hi); outline(c, OUT); return c; }
export function lanternPost(): PixelCanvas { const c = new PixelCanvas(10, 26); rect(c, 4, 8, 2, 18, WD.dark); rect(c, 2, 3, 6, 6, OUT); rect(c, 3, 4, 4, 4, WARM); rect(c, 2, 2, 6, 2, SN.hi); return c; }
export function fence(): PixelCanvas { const c = new PixelCanvas(40, 14); for (let x = 0; x < 40; x += 8) { rect(c, x, 2, 2, 11, WD.base); rect(c, x, 2, 2, 1, SN.hi); } for (let x = 0; x < 38; x++) { c.set(x, 5, WD.light); c.set(x, 9, WD.dark); } outline(c, OUT); return c; }
export function banner(): PixelCanvas { const c = new PixelCanvas(14, 30); rect(c, 6, 0, 2, 30, WD.base); poly(c, [[8, 2], [14, 5], [8, 14], [10, 10]], "#5a7a9e"); poly(c, [[8, 2], [13, 4], [8, 9]], "#7e9ec2"); rect(c, 8, 1, 3, 1, SN.hi); outline(c, OUT); return c; }
export function signFallen(): PixelCanvas { const c = new PixelCanvas(16, 9); rect(c, 1, 3, 14, 5, WD.base); rect(c, 1, 3, 14, 1, WD.light); rect(c, 3, 5, 9, 1, WD.dark); disc(c, 8, 3, 7, 2, SN.hi); outline(c, OUT); return c; }
export function cart(): PixelCanvas { const c = new PixelCanvas(28, 18); rect(c, 3, 6, 22, 7, WD.base); rect(c, 3, 6, 22, 1, WD.light); rect(c, 3, 10, 22, 1, WD.dark); disc(c, 7, 14, 3.5, 3.5, WD.dark); disc(c, 7, 14, 1.5, 1.5, WD.light); disc(c, 21, 14, 3.5, 3.5, WD.dark); disc(c, 21, 14, 1.5, 1.5, WD.light); rect(c, 23, 4, 5, 1, WD.dark); disc(c, 13, 5, 10, 2.4, SN.hi); outline(c, OUT); return c; }
/** Quadro com todos os objetos da praça, na ordem de PROP_FRAMES. */
export function propFrames(): PixelCanvas[] { return [well(), barrelOut(), crateOut(), lanternPost(), fence(), banner(), signFallen(), cart()].map((p) => pad(p, 40, 30)); }
export const PROP_FRAMES = ["well", "barrel", "crate", "lantern", "fence", "banner", "sign", "cart"] as const;
export const PROP_HEIGHTS = [22, 12, 11, 26, 14, 30, 9, 18] as const;

// ---------------------------------------------------------------- móveis (por dentro)
const FUR_OUT = "#1a1220";
function sprite(w: number, h: number, draw: (c: PixelCanvas) => void): PixelCanvas { const c = new PixelCanvas(w, h); draw(c); outline(c, FUR_OUT); return c; }
function woodTop(c: PixelCanvas, x: number, y: number, w: number, h: number): void { rect(c, x, y, w, h, WD.light); rect(c, x, y, w, 1, WD.hi); for (let i = 2; i < w; i += 5) rect(c, x + i, y + 1, 1, h - 1, WD.base); rect(c, x, y + h - 1, w, 1, WD.dark); }

const DRAW: Record<string, (d: Furn) => PixelCanvas> = {
  table: () => sprite(34, 22, (c) => { woodTop(c, 0, 2, 34, 10); rect(c, 2, 12, 3, 9, WD.dark); rect(c, 29, 12, 3, 9, WD.dark); rect(c, 4, 13, 26, 1, WD.deep); rect(c, 8, 0, 6, 3, "#e8d9b0"); rect(c, 22, 1, 4, 2, "#c84a4a"); }),
  maptable: () => sprite(40, 24, (c) => { woodTop(c, 0, 2, 40, 12); rect(c, 4, 4, 32, 8, "#e8d9b0"); for (let i = 0; i < 6; i++) rect(c, 7 + i * 5, 6 + (i % 2) * 2, 3, 1, "#a05a3a"); rect(c, 6, 5, 28, 1, "#c8b890"); rect(c, 3, 14, 3, 9, WD.dark); rect(c, 34, 14, 3, 9, WD.dark); rect(c, 28, 4, 3, 3, "#5a7ab0"); }),
  bed: () => sprite(26, 30, (c) => { rect(c, 0, 4, 26, 22, WD.dark); rect(c, 2, 6, 22, 18, "#d9d0c0"); rect(c, 2, 14, 22, 10, "#5a7ab0"); rect(c, 2, 14, 22, 1, "#7e9ed0"); rect(c, 3, 7, 10, 6, "#f2eee4"); rect(c, 0, 0, 3, 28, WD.base); rect(c, 23, 0, 3, 28, WD.base); rect(c, 0, 26, 26, 3, WD.deep); }),
  counter: () => sprite(64, 26, (c) => { woodTop(c, 0, 2, 64, 8); rect(c, 0, 10, 64, 14, WD.base); for (let i = 0; i < 64; i += 8) rect(c, i, 10, 1, 14, WD.dark); rect(c, 0, 22, 64, 2, WD.deep); rect(c, 6, 0, 5, 3, "#e8b050"); rect(c, 20, 0, 4, 3, "#c8c8d0"); rect(c, 44, 0, 6, 3, "#7a9a5a"); }),
  stool: () => sprite(8, 10, (c) => { rect(c, 0, 0, 8, 3, WD.light); rect(c, 1, 3, 2, 6, WD.dark); rect(c, 5, 3, 2, 6, WD.dark); }),
  barrel: () => sprite(12, 16, (c) => { rect(c, 1, 3, 10, 11, WD.base); rect(c, 1, 3, 3, 11, WD.light); rect(c, 1, 6, 10, 1, WD.deep); rect(c, 1, 11, 10, 1, WD.deep); disc(c, 6, 3, 5, 2, WD.hi); }),
  crate: () => sprite(14, 14, (c) => { rect(c, 0, 2, 14, 12, WD.base); rect(c, 0, 2, 14, 2, WD.light); rect(c, 0, 7, 14, 1, WD.dark); rect(c, 0, 2, 1, 12, WD.dark); rect(c, 13, 2, 1, 12, WD.dark); }),
  stack: () => sprite(28, 22, (c) => { rect(c, 0, 10, 14, 12, WD.base); rect(c, 0, 10, 14, 2, WD.light); rect(c, 14, 12, 14, 10, WD.light); rect(c, 14, 12, 14, 2, WD.hi); rect(c, 14, 17, 14, 1, WD.dark); rect(c, 4, 0, 12, 11, WD.dark); rect(c, 4, 0, 12, 2, WD.base); rect(c, 0, 16, 14, 1, WD.dark); }),
  chest: () => sprite(18, 16, (c) => { rect(c, 0, 5, 18, 10, WD.base); rect(c, 0, 5, 18, 2, WD.light); rect(c, 2, 0, 14, 6, WD.light); rect(c, 2, 0, 14, 1, WD.hi); rect(c, 0, 9, 18, 2, ST.mid); rect(c, 8, 7, 3, 5, "#e8c060"); rect(c, 0, 14, 18, 1, WD.deep); }),
  anvil: () => sprite(18, 16, (c) => { rect(c, 3, 11, 12, 4, ST.dark); rect(c, 5, 6, 8, 6, ST.mid); rect(c, 0, 2, 18, 5, ST.light); rect(c, 0, 2, 18, 1, ST.hi); poly(c, [[0, 3], [-3, 4], [0, 6]], ST.light); }),
  cauldron: () => sprite(20, 20, (c) => { disc(c, 10, 12, 8.5, 6.5, "#2a2a34"); disc(c, 10, 8, 8, 3, "#3a3a46"); disc(c, 10, 8, 6.4, 2.2, "#4ad06a"); rect(c, 2, 17, 3, 3, "#2a2a34"); rect(c, 15, 17, 3, 3, "#2a2a34"); c.set(8, 7, "#b8ffc4"); c.set(12, 8, "#b8ffc4"); }),
  altar: () => sprite(34, 34, (c) => { rect(c, 3, 16, 28, 14, ST.mid); rect(c, 3, 16, 28, 2, ST.hi); rect(c, 0, 12, 34, 5, ST.light); rect(c, 0, 12, 34, 1, ST.hi); rect(c, 3, 28, 28, 3, ST.dark);
    for (const [x, h, col] of [[8, 11, "#7fe6ff"], [17, 17, "#bff4ff"], [26, 10, "#a58cff"]] as const) { poly(c, [[x - 3, 12], [x, 12 - h], [x + 3, 12]], col); poly(c, [[x, 12 - h], [x + 3, 12], [x, 12]], "#3fa8e0"); } }),
  hearth: () => sprite(44, 44, (c) => { rect(c, 0, 6, 44, 38, ST.mid); for (let y = 6; y < 44; y += 5) rect(c, 0, y, 44, 1, ST.dark); rect(c, 0, 0, 44, 8, ST.light); rect(c, 0, 0, 44, 1, ST.hi); rect(c, 8, 16, 28, 28, "#120c10");
    poly(c, [[14, 44], [22, 22], [30, 44]], "#ff7a30"); poly(c, [[18, 44], [22, 28], [27, 44]], "#ffc040"); poly(c, [[20, 44], [22, 34], [24, 44]], "#fff0a0"); rect(c, 10, 40, 24, 3, WD.dark); }),
  forge: () => sprite(44, 44, (c) => { rect(c, 0, 6, 44, 38, ST.dark); for (let y = 6; y < 44; y += 5) rect(c, 0, y, 44, 1, ST.deep); rect(c, 4, 0, 36, 8, ST.mid); rect(c, 4, 0, 36, 1, ST.light); rect(c, 8, 20, 28, 24, "#120c10"); disc(c, 22, 40, 12, 4, "#ff5a1f"); disc(c, 22, 39, 8, 3, "#ffc040"); rect(c, 38, 24, 5, 16, WD.dark); rect(c, 36, 22, 9, 3, WD.base); }),
  rug: () => { const c = new PixelCanvas(60, 26); disc(c, 30, 13, 29, 12, "#7a3a4a"); disc(c, 30, 13, 25, 9.5, "#a05468"); disc(c, 30, 13, 19, 6.5, "#7a3a4a"); for (let i = 0; i < 9; i++) c.set(8 + i * 5, 13, "#e8d0a0"); return c; },
  rack: () => sprite(20, 20, (c) => { rect(c, 0, 4, 20, 2, WD.base); rect(c, 3, 6, 2, 12, ST.light); rect(c, 9, 6, 2, 14, ST.hi); rect(c, 15, 6, 2, 11, ST.light); }),
  weaponwall: () => sprite(56, 30, (c) => { rect(c, 0, 0, 56, 3, WD.dark); for (let i = 0; i < 4; i++) { const x = 6 + i * 13; rect(c, x, 4, 2, 18, i % 2 ? ST.hi : ST.light); rect(c, x - 2, 14, 6, 2, WD.base); } poly(c, [[44, 6], [54, 6], [54, 18], [49, 24], [44, 18]], "#5a7ab0"); rect(c, 48, 8, 2, 10, "#e8f0ff"); }),
  pelts: () => sprite(30, 24, (c) => { for (let i = 0; i < 2; i++) { const x = 3 + i * 13; poly(c, [[x, 0], [x + 11, 0], [x + 12, 8], [x + 8, 16], [x + 4, 22], [x + 1, 14]], i ? "#c8b8a0" : "#8a6a4c"); rect(c, x + 3, 4, 3, 1, "#5a4636"); } rect(c, 0, 0, 30, 2, WD.dark); }),
  banner: () => sprite(24, 40, (c) => { rect(c, 0, 0, 24, 3, WD.dark); poly(c, [[2, 3], [22, 3], [22, 30], [12, 38], [2, 30]], "#5a7ab0"); poly(c, [[2, 3], [12, 3], [12, 38], [2, 30]], "#7e9ed0"); rect(c, 10, 8, 4, 18, "#e8f0ff"); rect(c, 5, 15, 14, 4, "#e8f0ff"); }),
  window: () => sprite(30, 26, (c) => { rect(c, 0, 0, 30, 26, WD.dark); rect(c, 3, 3, 24, 20, "#26366a"); rect(c, 3, 3, 24, 8, "#3a4c8a"); rect(c, 14, 3, 2, 20, WD.dark); rect(c, 3, 13, 24, 2, WD.dark); c.set(8, 7, "#f2f6ff"); c.set(21, 9, "#f2f6ff"); c.set(19, 6, "#f2f6ff"); rect(c, 0, 24, 30, 2, SN.hi); }),
  bookcase: () => sprite(40, 44, (c) => { rect(c, 0, 0, 40, 44, WD.dark); for (let s = 0; s < 3; s++) { const y = 3 + s * 13; rect(c, 2, y + 9, 36, 2, WD.base); for (let x = 3; x < 37; x += 4) { const hh = 6 + ((x * 7 + s * 3) % 4); rect(c, x, y + 9 - hh, 3, hh, ["#a05a3a", "#5a7ab0", "#7a9a5a", "#c8a050", "#8a5a9a"][(x + s) % 5]); } } }),
  herbs: () => sprite(24, 28, (c) => { rect(c, 0, 0, 24, 2, WD.dark); for (let i = 0; i < 4; i++) { const x = 3 + i * 5; rect(c, x, 2, 1, 6, "#6a5a3a"); disc(c, x, 14 + (i % 2) * 3, 2.4, 6, ["#58a05a", "#7ab05a", "#3a8a5a", "#9ac07a"][i]); } }),
};

/** Reduz um desenho de pixel art: cada pixel novo pega a cor mais comum do bloco (o contorno escuro pesa mais, para não sumir). */
function shrink(src: PixelCanvas, k: number): PixelCanvas {
  const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), out = new PixelCanvas(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x / k), x1 = Math.max(x0 + 1, Math.ceil((x + 1) / k)), y0 = Math.floor(y / k), y1 = Math.max(y0 + 1, Math.ceil((y + 1) / k));
    const votes = new Map<string, number>(); let solid = 0, total = 0;
    for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) { total++; const col = src.get(sx, sy); if (!col) continue; solid++; votes.set(col, (votes.get(col) ?? 0) + (col === FUR_OUT || col === DO || col === "#150e1c" || col === OUT ? 1.6 : 1)); }
    if (solid * 2 < total) continue;
    let best = "", top = -1; for (const [col, n] of votes) if (n > top) { top = n; best = col; }
    out.set(x, y, best);
  }
  return out;
}

let roomVariant = 0;
function drawFurn(c: PixelCanvas, d: Furn): void {
  const raw = FURNITURE[d.type]?.(roomVariant + (d.x > 150 ? 1 : 0)) ?? DRAW[d.type]?.(d);
  if (!raw) return;
  const img = shrink(raw, FURN_SCALE[d.type]);
  const x = Math.round(d.x - img.width / 2), y = Math.round(d.y - img.height);
  // sombra suave no chão, sob o móvel (não nas paredes)
  if (!["window", "banner", "weaponwall", "pelts", "herbs", "rug"].includes(d.type)) {
    const sh = furnSolid(d.type) ?? [img.width * 0.8, 8];
    for (let j = -3; j <= 4; j++) for (let i = -Math.round(sh[0] / 2) - 2; i <= Math.round(sh[0] / 2) + 3; i++) { if (((i - 1) / (sh[0] / 2 + 3)) ** 2 + (j / 4.5) ** 2 > 1) continue; const px = Math.round(d.x + i), py = Math.round(d.y + j), cur = c.get(px, py); if (cur) c.set(px, py, mix(cur, "#0c0810", 0.34)); }
  }
  c.draw(img, x, y);
}

// ---------------------------------------------------------------- decoração das salas
type DecoDraw = (c: PixelCanvas, x: number, y: number) => void;
const DO = "#1a1220";
const put = (c: PixelCanvas, img: PixelCanvas, x: number, y: number): void => c.draw(img, Math.round(x - img.width / 2), Math.round(y - img.height));
const spr = (w: number, h: number, f: (c: PixelCanvas) => void): PixelCanvas => { const c = new PixelCanvas(w, h); f(c); outline(c, DO); return c; };

/** Itens pequenos de parede (x = centro, y = base) e de chão (x = centro, y = pés). */
const DECO: Record<string, DecoDraw> = {
  frameMount: (c, x, y) => put(c, spr(16, 18, (k) => { rect(k, 0, 0, 16, 18, WD.base); rect(k, 0, 0, 16, 1, WD.hi); rect(k, 2, 2, 12, 14, "#3a4c8a"); poly(k, [[2, 16], [6, 8], [9, 12], [11, 6], [14, 16]], "#e8f0ff"); poly(k, [[2, 16], [6, 8], [6, 16]], "#9fb2d0"); rect(k, 10, 3, 2, 2, "#ffe08a"); }), x, y),
  framePortrait: (c, x, y) => put(c, spr(14, 18, (k) => { rect(k, 0, 0, 14, 18, "#a88860"); rect(k, 2, 2, 10, 14, "#2a2230"); disc(k, 7, 8, 3, 3.5, "#d8b890"); rect(k, 4, 12, 6, 4, "#5a4a7a"); rect(k, 5, 6, 4, 1, "#3a2a20"); }), x, y),
  shelf: (c, x, y) => put(c, spr(30, 16, (k) => { rect(k, 0, 11, 30, 3, WD.base); rect(k, 0, 11, 30, 1, WD.hi); rect(k, 2, 14, 2, 2, WD.dark); rect(k, 26, 14, 2, 2, WD.dark); rect(k, 3, 5, 5, 6, "#8ac0a0"); rect(k, 4, 3, 3, 2, WD.base); rect(k, 11, 6, 4, 5, "#c8a050"); rect(k, 12, 4, 2, 2, "#e8d0a0"); rect(k, 18, 4, 5, 7, "#a05a3a"); rect(k, 25, 7, 3, 4, "#7a9a5a"); }), x, y),
  sconce: (c, x, y) => put(c, spr(8, 14, (k) => { rect(k, 3, 6, 2, 7, WD.dark); rect(k, 1, 11, 6, 2, ST.mid); rect(k, 3, 3, 2, 4, "#e8d9b0"); rect(k, 3, 1, 2, 2, "#ffc040"); k.set(3, 0, "#fff0a0"); }), x, y),
  clock: (c, x, y) => put(c, spr(12, 14, (k) => { rect(k, 1, 0, 10, 10, WD.base); disc(k, 6, 5, 3.5, 3.5, "#e8d9b0"); rect(k, 6, 3, 1, 3, DO); rect(k, 6, 5, 3, 1, DO); rect(k, 5, 10, 2, 4, "#c8a050"); }), x, y),
  hooks: (c, x, y) => put(c, spr(22, 26, (k) => { rect(k, 0, 0, 22, 3, WD.dark); poly(k, [[3, 3], [9, 3], [10, 22], [2, 22]], "#6a4a3a"); poly(k, [[12, 3], [19, 3], [20, 18], [12, 18]], "#4a6a8a"); rect(k, 4, 5, 4, 1, "#8a6a5a"); }), x, y),
  trophy: (c, x, y) => put(c, spr(26, 18, (k) => { disc(k, 13, 12, 4, 4.5, "#c8b8a0"); rect(k, 11, 14, 4, 3, "#a89880"); rect(k, 11, 10, 1, 2, DO); rect(k, 14, 10, 1, 2, DO); for (const sgn of [-1, 1]) { rect(k, 13 + sgn * 5, 6, 1, 6, "#d8c8a8"); rect(k, 13 + sgn * 7, 3, 1, 4, "#d8c8a8"); rect(k, 13 + sgn * 9, 1, 1, 3, "#d8c8a8"); } }), x, y),
  tapestry: (c, x, y) => put(c, spr(18, 34, (k) => { rect(k, 0, 0, 18, 3, WD.dark); poly(k, [[1, 3], [17, 3], [17, 28], [9, 33], [1, 28]], "#7a3a4a"); poly(k, [[3, 5], [15, 5], [15, 26], [9, 30], [3, 26]], "#a05468"); disc(k, 9, 14, 4, 4, "#e8c060"); disc(k, 9, 14, 2, 2, "#7a3a4a"); for (let i = 0; i < 4; i++) rect(k, 2 + i * 4, 31 - (i % 2), 2, 3, "#e8c060"); }), x, y),
  garland: (c, x, y) => put(c, spr(34, 10, (k) => { for (let i = 0; i < 34; i++) { const yy = Math.round(2 + Math.sin((i / 33) * Math.PI) * 4); k.set(i, yy, "#3a8a5a"); k.set(i, yy + 1, "#58a05a"); if (i % 5 === 2) { k.set(i, yy + 2, "#c84a4a"); k.set(i, yy + 3, "#c84a4a"); } } }), x, y),
  pots: (c, x, y) => put(c, spr(26, 20, (k) => { rect(k, 0, 0, 26, 2, WD.dark); for (const [px, h] of [[4, 8], [13, 11], [21, 7]] as const) { rect(k, px, 2, 1, 3, ST.mid); rect(k, px - 3, 5, 7, h, "#8a5a3a"); rect(k, px - 3, 5, 7, 2, "#a8744a"); rect(k, px - 2, 7, 2, h - 3, "#b8845a"); } }), x, y),
  horseshoes: (c, x, y) => put(c, spr(26, 10, (k) => { for (let i = 0; i < 3; i++) { const px = 3 + i * 8; rect(k, px, 1, 5, 1, ST.hi); rect(k, px, 2, 1, 5, ST.light); rect(k, px + 4, 2, 1, 5, ST.light); rect(k, px, 7, 2, 1, ST.mid); rect(k, px + 3, 7, 2, 1, ST.mid); } }), x, y),
  candle: (c, x, y) => put(c, spr(6, 12, (k) => { rect(k, 1, 6, 4, 4, "#e8d9b0"); rect(k, 0, 9, 6, 2, "#c8a050"); rect(k, 2, 3, 2, 3, "#ffc040"); k.set(2, 2, "#fff0a0"); }), x, y),
  mug: (c, x, y) => put(c, spr(7, 7, (k) => { rect(k, 0, 1, 5, 5, "#a8744a"); rect(k, 0, 1, 5, 1, "#e8d9b0"); rect(k, 5, 2, 2, 3, "#a8744a"); }), x, y),
  bucket: (c, x, y) => put(c, spr(12, 12, (k) => { rect(k, 1, 3, 10, 8, WD.base); rect(k, 1, 3, 10, 1, WD.hi); rect(k, 1, 6, 10, 1, ST.mid); rect(k, 1, 9, 10, 1, ST.mid); rect(k, 2, 0, 1, 4, ST.light); rect(k, 9, 0, 1, 4, ST.light); rect(k, 2, 0, 8, 1, ST.light); }), x, y),
  broom: (c, x, y) => put(c, spr(8, 26, (k) => { rect(k, 3, 0, 2, 17, WD.light); poly(k, [[1, 17], [7, 17], [8, 25], [0, 25]], "#c8a050"); rect(k, 1, 18, 6, 1, WD.dark); rect(k, 2, 21, 4, 1, WD.dark); }), x, y),
  boots: (c, x, y) => put(c, spr(14, 9, (k) => { rect(k, 0, 0, 5, 7, "#5a3a2a"); rect(k, 0, 6, 7, 3, "#3a2418"); rect(k, 8, 1, 5, 6, "#6a4a3a"); rect(k, 8, 6, 6, 3, "#3a2418"); }), x, y),
  sack: (c, x, y) => put(c, spr(14, 14, (k) => { disc(k, 7, 9, 6, 5, "#b8a070"); rect(k, 4, 2, 6, 4, "#b8a070"); rect(k, 5, 4, 4, 1, "#7a6a48"); rect(k, 3, 8, 2, 2, "#d8c890"); }), x, y),
  logs: (c, x, y) => put(c, spr(22, 12, (k) => { for (const [lx, ly] of [[0, 6], [8, 6], [4, 1]] as const) { rect(k, lx, ly, 14, 5, WD.base); rect(k, lx, ly, 14, 1, WD.light); disc(k, lx + 13, ly + 2, 2, 2.5, "#c8a070"); disc(k, lx + 13, ly + 2, 1, 1.2, WD.base); } }), x, y),
  bowl: (c, x, y) => put(c, spr(10, 7, (k) => { rect(k, 0, 3, 10, 3, "#8a6a4c"); disc(k, 5, 3, 4.5, 2, "#c8a050"); rect(k, 3, 2, 2, 1, "#c84a4a"); }), x, y),
  books: (c, x, y) => put(c, spr(14, 10, (k) => { rect(k, 0, 6, 14, 3, "#5a7ab0"); rect(k, 1, 3, 12, 3, "#a05a3a"); rect(k, 2, 0, 10, 3, "#7a9a5a"); rect(k, 0, 6, 14, 1, "#9ab8e0"); }), x, y),
  scroll: (c, x, y) => put(c, spr(12, 6, (k) => { rect(k, 0, 1, 12, 4, "#e8d9b0"); rect(k, 0, 1, 2, 4, "#c8b890"); rect(k, 10, 1, 2, 4, "#c8b890"); rect(k, 3, 2, 6, 1, "#8a7a5a"); rect(k, 3, 4, 5, 1, "#8a7a5a"); }), x, y),
  lantern: (c, x, y) => put(c, spr(10, 17, (k) => { rect(k, 4, 0, 2, 3, ST.mid); rect(k, 2, 3, 6, 1, "#4a3a2a"); rect(k, 2, 4, 6, 8, "#3a2a22"); rect(k, 3, 5, 4, 6, "#ffc040"); rect(k, 4, 6, 2, 3, "#fff0a0"); rect(k, 2, 12, 6, 1, "#4a3a2a"); rect(k, 4, 13, 2, 3, ST.mid); }), x, y),
  plant: (c, x, y) => put(c, spr(14, 18, (k) => { rect(k, 3, 10, 8, 7, "#8a5a3a"); rect(k, 3, 10, 8, 2, "#a8744a"); rect(k, 4, 12, 2, 4, "#b8845a"); for (const [lx, ly, a] of [[7, 6, 0], [3, 7, -1], [11, 7, 1], [5, 3, -1], [9, 3, 1], [7, 1, 0]] as const) { disc(k, lx, ly, 2.6, 3, a ? "#3a8a5a" : "#58a05a"); k.set(lx, ly - 1, "#9ac07a"); } }), x, y),
  basket: (c, x, y) => put(c, spr(14, 11, (k) => { rect(k, 1, 4, 12, 6, "#a8744a"); for (let i = 1; i < 13; i += 2) rect(k, i, 5, 1, 4, "#7a5230"); rect(k, 1, 4, 12, 1, "#c8945a"); disc(k, 5, 3, 2.2, 2, "#c84a4a"); disc(k, 9, 3, 2.2, 2, "#e8c060"); k.set(5, 2, "#ffffff"); }), x, y),
  coal: (c, x, y) => put(c, spr(16, 8, (k) => { for (const [cx, cy, r] of [[3, 5, 3], [8, 4, 3], [12, 5, 2.5], [6, 6, 2]] as const) disc(k, cx, cy, r, r * 0.8, "#2a2630"); k.set(8, 2, "#ff7a30"); k.set(3, 3, "#5a5a6a"); }), x, y),
  icicle: (c, x, y) => put(c, spr(18, 14, (k) => { for (let i = 0; i < 5; i++) poly(k, [[i * 4, 0], [i * 4 + 3, 0], [i * 4 + 1, 4 + ((i * 5) % 8)]], i % 2 ? "#cfe8f8" : "#8ec8ee"); }), x, y),
  iceShard: (c, x, y) => put(c, spr(14, 18, (k) => { poly(k, [[2, 17], [5, 4], [8, 17]], "#8ec8ee"); poly(k, [[6, 17], [10, 8], [13, 17]], "#cfe8f8"); poly(k, [[5, 4], [8, 17], [5, 17]], "#5aa0d8"); k.set(5, 5, "#ffffff"); }), x, y),
  drift: (c, x, y) => { disc(c, x, y, 11, 3.5, "#a9bdd6"); disc(c, x, y - 1, 10, 3, "#d3e0ef"); disc(c, x - 2, y - 2, 6, 2, "#f2f7fc"); },
  web: (c, x, y) => { for (let i = 0; i < 16; i++) { c.set(x + i * (x < 150 ? 1 : -1), y + Math.round(i * 0.15), "#d8dce8"); c.set(x + (x < 150 ? 1 : -1) * Math.round(i * 0.4), y + i, "#c0c6d8"); } for (let r = 4; r < 16; r += 4) for (let a = 0; a < 6; a++) c.set(x + (x < 150 ? 1 : -1) * Math.round(Math.cos(a * 0.3) * r), y + Math.round(Math.sin(a * 0.3) * r), "#b0b8cc"); },
  stain: (c, x, y) => { for (let i = 0; i < 40; i++) { const px = x + Math.round(Math.cos(i * 2.4) * (3 + (i % 7))), py = y + Math.round(Math.sin(i * 2.4) * (2 + (i % 4))); const cur = c.get(px, py); if (cur) c.set(px, py, mix(cur, "#0c0810", 0.4)); } },
};

type Deco = readonly [keyof typeof DECO, number, number];
/** Decoração à mão (não bloqueia o herói): [item, x, y]. Paredes: y é a base do item; chão: y são os pés. */
const ROOM_DECO: Record<string, readonly Deco[]> = {
  smith: [["horseshoes", 100, 22], ["hooks", 196, 30], ["shelf", 92, 46], ["frameMount", 24, 36], ["sconce", 184, 52], ["bucket", 112, 122], ["coal", 24, 118], ["sack", 20, 132], ["stain", 54, 80], ["iceShard", 284, 70], ["web", 2, 6], ["boots", 190, 142], ["scroll", 200, 142], ["plant", 280, 138], ["basket", 236, 142]],
  tavern: [["trophy", 150, 30], ["shelf", 120, 44], ["frameMount", 190, 40], ["garland", 100, 14], ["sconce", 30, 52], ["mug", 100, 90], ["bowl", 130, 90], ["candle", 220, 112], ["boots", 270, 140], ["icicle", 56, 62], ["web", 298, 6], ["plant", 280, 100], ["sack", 28, 100], ["logs", 20, 140], ["stain", 150, 150]],
  healer: [["pots", 120, 26], ["garland", 190, 14], ["frameMount", 280, 40], ["books", 60, 128], ["bucket", 20, 100], ["bowl", 112, 142], ["sconce", 14, 52], ["scroll", 180, 142], ["icicle", 226, 62], ["web", 2, 6], ["sack", 280, 140], ["lantern", 150, 21], ["plant", 12, 146], ["basket", 150, 146]],
  store: [["shelf", 40, 50], ["shelf", 200, 50], ["frameMount", 108, 40], ["sconce", 20, 52], ["sack", 20, 112], ["sack", 34, 124], ["logs", 280, 142], ["bucket", 200, 120], ["books", 100, 140], ["scroll", 60, 148], ["icicle", 144, 62], ["web", 298, 6], ["stain", 230, 140]],
  captain: [["frameMount", 150, 44], ["trophy", 200, 30], ["hooks", 20, 36], ["sconce", 100, 52], ["sconce", 200, 52], ["clock", 30, 24], ["scroll", 96, 128], ["books", 210, 140], ["candle", 160, 98], ["boots", 80, 146], ["mug", 140, 100], ["web", 298, 6], ["stain", 160, 148], ["plant", 276, 100], ["basket", 270, 146]],
  hunter: [["trophy", 100, 34], ["trophy", 200, 34], ["hooks", 20, 36], ["hooks", 278, 36], ["sconce", 150, 46], ["logs", 190, 76], ["bucket", 100, 140], ["boots", 30, 142], ["mug", 214, 124], ["bowl", 232, 124], ["sack", 270, 140], ["icicle", 8, 62], ["web", 298, 6], ["stain", 150, 100]],
  guardian: [["frameMount", 100, 40], ["frameMount", 200, 40], ["iceShard", 20, 74], ["iceShard", 278, 78], ["iceShard", 262, 66], ["books", 40, 100], ["scroll", 240, 100], ["icicle", 144, 62], ["web", 2, 6], ["web", 298, 6], ["stain", 150, 150], ["lantern", 100, 31], ["lantern", 200, 31], ["plant", 20, 146]],
  secret: [["frameMount", 120, 40], ["frameMount", 190, 36], ["tapestry", 24, 44], ["shelf", 200, 44], ["garland", 220, 14], ["mug", 62, 116], ["candle", 70, 116], ["books", 100, 140], ["scroll", 40, 146], ["boots", 200, 144], ["bucket", 280, 100], ["logs", 24, 136], ["iceShard", 284, 80], ["web", 298, 6], ["lantern", 104, 33], ["plant", 12, 120], ["basket", 130, 148]],
};

/** Itens pequenos que ficam EM CIMA de móveis (desenhados depois deles): velas nas mesas de cabeceira. */
const ROOM_TOP: Record<string, readonly Deco[]> = {
  healer: [["candle", 270, 100]],
  captain: [["candle", 216, 114]],
  secret: [["candle", 216, 108]],
};

function decorate(c: PixelCanvas, def: RoomDef): void {
  // faixa de lambril na parede e reflexo de luar das janelas no chão
  const { width: W } = ROOM_SIZE, wallH = ROOM_WALL_HEIGHT;
  for (let x = 0; x < W; x++) for (let y = wallH - 16; y < wallH - 5; y++) { const cur = c.get(x, y); if (cur) c.set(x, y, mix(cur, "#0c0810", 0.18 + ((y - wallH + 16) / 11) * 0.12)); }
  for (let x = 0; x < W; x += 6) rect(c, x, wallH - 17, 5, 1, def.floor === "wood" ? WD.light : ST.light);
  for (const f of def.furn) if (f.type === "window") {
    // cortinas dos dois lados e um feixe de luar suave no chão
    for (const sgn of [-1, 1]) { const cx = f.x + sgn * 17; poly(c, [[cx - 3, wallH - 48], [cx + 3, wallH - 48], [cx + 4, wallH - 6], [cx - 4, wallH - 6]], "#7a3a4a"); rect(c, cx - 3, wallH - 48, 6, 2, WD.dark); rect(c, cx - 1, wallH - 46, 1, 38, "#a05468"); }
    for (let k = 0; k < 34; k++) { const w = 22 + k * 0.4, yy = wallH + 2 + k; for (let i = -w / 2; i < w / 2; i++) { const px = Math.round(f.x + i + k * 0.9), cur = c.get(px, yy); if (cur) c.set(px, yy, mix(cur, "#9ab8ff", 0.16 * (1 - k / 34))); } }
  }
  // tapete-trilha da porta até o centro
  for (let y = ROOM_EXIT.y - 34; y < ROOM_EXIT.y + 2; y++) for (let x = ROOM_EXIT.x - 7; x < ROOM_EXIT.x + 7; x++) { const edge = x === ROOM_EXIT.x - 7 || x === ROOM_EXIT.x + 6; c.set(x, y, edge ? "#5a2a3a" : (y % 4 === 0 ? "#8a4a5a" : "#7a3a4a")); }
  for (const [name, x, y] of ROOM_DECO[def.id] ?? []) DECO[name](c, x, y);
  // tábuas desgastadas: pregos e uma trilha de uso até a porta
  for (let y = wallH + 6; y < 160; y += 9) for (let x = 12; x < W - 12; x += 46) c.set(x + ((y / 9) % 2) * 20 + 2, y + 4, "#2a1f18");
}

/** Uma sala inteira por dentro: chão, paredes, móveis e luz. */
export function room(def: RoomDef, index: number): PixelCanvas {
  roomVariant = index;
  const rnd = seededRandom(index * 91 + 5);
  const { width: W, height: H } = ROOM_SIZE, c = new PixelCanvas(W, H), wallH = ROOM_WALL_HEIGHT;
  // chão
  for (let y = wallH; y < H; y++) for (let x = 0; x < W; x++) {
    if (def.floor === "wood") { const plank = Math.floor(y / 9), off = (plank % 2) * 20; const seam = y % 9 === 0 || (x + off) % 46 === 0; c.set(x, y, seam ? WD.deep : mix(WD.base, WD.light, hash((x + off) >> 3, plank) * 0.6)); }
    else { const row = Math.floor((y - wallH) / 12), off = (row % 2) * 12; const seam = (y - wallH) % 12 === 0 || (x + off) % 24 === 0; c.set(x, y, seam ? ST.deep : mix(ST.dark, ST.mid, hash((x + off) / 24, row) * 0.7)); }
  }
  // parede de fundo
  for (let y = 0; y < wallH; y++) for (let x = 0; x < W; x++) {
    if (def.floor === "wood") c.set(x, y, mix(WD.dark, WD.base, (y / wallH) * 0.6 + (x % 10 === 0 ? -0.15 : 0.05)));
    else c.set(x, y, mix(ST.deep, ST.dark, (y / wallH) * 0.8 + (hash(x >> 3, y >> 3) - 0.5) * 0.25));
  }
  rect(c, 0, wallH - 4, W, 4, WD.deep); rect(c, 0, wallH - 5, W, 1, WD.light); rect(c, 0, 0, W, 4, WD.deep); // rodapé e viga
  for (let x = 20; x < W; x += 60) rect(c, x, 4, 4, wallH - 8, WD.dark); // vigas verticais
  // paredes laterais (sombra nas bordas)
  for (let y = 0; y < H; y++) for (let x = 0; x < 10; x++) { c.set(x, y, mix(c.get(x, y) ?? WD.deep, "#0c0810", 0.7 - x * 0.05)); c.set(W - 1 - x, y, mix(c.get(W - 1 - x, y) ?? WD.deep, "#0c0810", 0.7 - x * 0.05)); }
  for (let y = H - 6; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, mix(c.get(x, y) ?? WD.deep, "#0c0810", 0.65));
  // decoração de parede e de chão (por baixo dos móveis grandes)
  decorate(c, def);
  // móveis do fundo para a frente
  for (const d of [...def.furn].sort((a, b) => (a.type === "rug" ? -999 : a.y) - (b.type === "rug" ? -999 : b.y))) drawFurn(c, d);
  for (const [name, x, y] of ROOM_TOP[def.id] ?? []) DECO[name](c, x, y);
  // esteira da porta
  rect(c, ROOM_EXIT.x - 16, ROOM_EXIT.y + 4, 32, 9, "#3a2a22"); rect(c, ROOM_EXIT.x - 14, ROOM_EXIT.y + 5, 28, 7, "#5a4636"); for (let i = 0; i < 7; i++) rect(c, ROOM_EXIT.x - 13 + i * 4, ROOM_EXIT.y + 6, 2, 5, "#7a6048");
  // detalhes: poeira e teias
  for (let n = 0; n < 40; n++) { const x = 14 + Math.floor(rnd() * (W - 28)), y = wallH + 4 + Math.floor(rnd() * (H - wallH - 14)); if (rnd() < 0.5) c.set(x, y, mix(c.get(x, y) ?? WD.base, "#ffffff", 0.18)); }
  // ambiente mais escuro: só as luzes iluminam de verdade
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const cur = c.get(x, y); if (cur) c.set(x, y, mix(cur, "#080612", 0.08)); }
  // luz: brilho colorido (aditivo suave) + vinheta
  for (const [lx, ly, r, col] of def.lights) for (let y = Math.floor(ly - r); y <= ly + r; y++) for (let x = Math.floor(lx - r); x <= lx + r; x++) {
    const d = Math.hypot(x - lx, (y - ly) * 1.2) / r; if (d >= 1) continue; const cur = c.get(x, y); if (!cur) continue;
    const [cr, cg, cb] = hex(cur), [lr, lg, lb] = hex(col), k = (1 - d) * (1 - d) * (col === "#9ab8ff" ? 0.14 : 0.4); c.set(x, y, toHex(cr + lr * k, cg + lg * k, cb + lb * k));
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const cur = c.get(x, y); if (!cur) continue; const d = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)); c.set(x, y, mix(cur, "#0c0814", Math.max(0, (d - 0.5) * 0.85))); }
  // marca de interação nos baús e notas (brilho dourado/azul)
  if (def.chest) for (let i = -6; i <= 6; i++) if (i % 3 === 0) c.set(def.chest.x + i, def.chest.y - 20, "#ffe08a");
  return c;
}

export function allRooms(): PixelCanvas[] { return ROOMS.map((r, i) => room(r, i)); }
export { FURN_SOLID };
