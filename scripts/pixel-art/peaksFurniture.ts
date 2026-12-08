// Mobília detalhada das casas dos Picos (camas, mesas, janelas, tapetes, lareira...),
// desenhada por código com sombreado de 5 tons, quinas iluminadas e contorno.
import { PixelCanvas, outline } from "./canvas.ts";

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
export const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
export const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };
export const poly = (c: PixelCanvas, pts: [number, number][], col: string): void => {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) c.set(x, y, col);
  }
};
export const hash = (x: number, y: number): number => { let h = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Rampa de 5 tons: [sombra, escuro, base, claro, brilho]. */
type Ramp = [string, string, string, string, string];
const ramp = (base: string): Ramp => [mix(base, "#0c0810", 0.62), mix(base, "#0c0810", 0.34), base, mix(base, "#ffffff", 0.2), mix(base, "#ffffff", 0.42)];
export const WOOD = ramp("#7a5a40"); export const OAK = ramp("#9a7650"); export const DARKWOOD = ramp("#4e382a");
const STONE = ramp("#7a88a6"); const IRON = ramp("#5a5e72"); const CREAM = ramp("#e4d8bc");
const OUT = "#150e1c";

/** Madeira com veios (tábuas na horizontal ou vertical). */
function planks(c: PixelCanvas, x: number, y: number, w: number, h: number, r: Ramp, vertical = false, seed = 1): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = vertical ? i : j, v = vertical ? j : i, plank = Math.floor(u / 4), seam = u % 4 === 3;
    const grain = hash(Math.floor(v / (3 + (plank % 3))) + seed * 7, plank);
    c.set(x + i, y + j, seam ? r[1] : grain < 0.18 ? r[1] : grain > 0.84 ? r[3] : r[2]);
  }
  for (let i = 0; i < (vertical ? w : h); i++) { if (vertical) c.set(x + i, y, r[4]); else c.set(x, y + i, r[4]); } // quina iluminada
}
const nail = (c: PixelCanvas, x: number, y: number): void => { c.set(x, y, "#2a2230"); c.set(x, y - 1, "#9a9aaa"); };

export type FurnArt = (variant: number) => PixelCanvas;
const sprite = (w: number, h: number, draw: (c: PixelCanvas) => void, out = OUT): PixelCanvas => { const c = new PixelCanvas(w, h); draw(c); outline(c, out); return c; };

// ---------------------------------------------------------------- CAMA
const QUILTS: [string, string][] = [["#3e5a9a", "#6a86c8"], ["#8a3a48", "#c06a78"], ["#3a7a5a", "#6ab08a"]];
export function bed(v = 0): PixelCanvas {
  const [q, ql] = QUILTS[v % QUILTS.length];
  return sprite(34, 42, (c) => {
    // cabeceira alta entalhada
    rect(c, 0, 0, 34, 15, DARKWOOD[1]);
    planks(c, 1, 1, 32, 13, WOOD, true, 3);
    rect(c, 3, 3, 28, 9, DARKWOOD[1]); rect(c, 4, 4, 26, 7, WOOD[2]);
    for (let i = 0; i < 26; i += 5) rect(c, 5 + i, 5, 3, 5, WOOD[3]);
    rect(c, 4, 4, 26, 1, WOOD[4]); rect(c, 0, 14, 34, 2, DARKWOOD[0]);
    for (const px of [0, 31]) { rect(c, px, 0, 3, 40, WOOD[1]); rect(c, px, 0, 1, 40, WOOD[3]); disc(c, px + 1.5, 0, 2.2, 2, OAK[4]); } // colunas com bola no topo
    // colchão e lençol
    rect(c, 3, 15, 28, 24, "#e8e2d4"); rect(c, 3, 15, 28, 1, "#fffdf4"); rect(c, 3, 38, 28, 1, "#b8b0a0");
    // travesseiros
    for (const px of [5, 18]) { rect(c, px, 16, 11, 7, "#f4f0e6"); rect(c, px, 16, 11, 1, "#ffffff"); rect(c, px, 22, 11, 1, "#c8c0b0"); rect(c, px + 1, 17, 1, 5, "#ffffff"); c.set(px + 5, 19, "#d8d0c0"); c.set(px + 6, 19, "#d8d0c0"); }
    // colcha com bainha branca e losangos
    rect(c, 3, 24, 28, 3, "#f4f0e6"); rect(c, 3, 26, 28, 1, "#c8c0b0");
    for (let j = 27; j < 38; j++) for (let i = 3; i < 31; i++) { const dx = (i + (j % 6 < 3 ? 0 : 3)) % 6, pat = (dx === 0 || ((i + j) % 6 === 0)); c.set(i, j, pat ? ql : q); }
    for (let i = 3; i < 31; i++) c.set(i, 27, mix(q, "#0c0810", 0.25));
    rect(c, 3, 37, 28, 2, mix(q, "#0c0810", 0.35));
    // pé da cama
    rect(c, 0, 37, 34, 5, DARKWOOD[1]); planks(c, 1, 38, 32, 3, WOOD, false, 5); rect(c, 0, 41, 34, 1, DARKWOOD[0]);
    for (const px of [1, 31]) rect(c, px, 40, 2, 2, DARKWOOD[0]);
  });
}

// ---------------------------------------------------------------- MESA (com toalha, vela, caneca, livro)
export function table(v = 0): PixelCanvas {
  return sprite(40, 28, (c) => {
    planks(c, 0, 4, 40, 11, OAK, false, 2); rect(c, 0, 13, 40, 3, WOOD[1]); rect(c, 0, 15, 40, 1, DARKWOOD[0]); // tampo e espessura
    for (const px of [2, 35]) { rect(c, px, 16, 3, 11, DARKWOOD[1]); rect(c, px, 16, 1, 11, WOOD[2]); rect(c, px - 1, 26, 5, 2, DARKWOOD[0]); }
    rect(c, 5, 22, 30, 2, DARKWOOD[1]); // travessa
    // toalha-trilho
    rect(c, 6, 5, 28, 8, "#d8c8a0"); rect(c, 6, 5, 28, 1, "#f2e8c8"); for (let i = 7; i < 33; i += 3) { c.set(i, 8, "#a04a4a"); c.set(i + 1, 9, "#a04a4a"); } rect(c, 6, 12, 28, 1, "#a89870");
    for (let i = 6; i < 34; i += 2) c.set(i, 13, "#e8dcc0"); // franjas
    // objetos
    rect(c, 9, 1, 5, 6, "#e8e0c8"); rect(c, 9, 6, 5, 1, "#a89870"); rect(c, 11, -1 + 1, 1, 1, "#ffcf60"); c.set(11, 0, "#ffe890"); // vela
    rect(c, 18, 3, 5, 5, "#a06a40"); rect(c, 18, 3, 5, 1, "#f0e0b0"); rect(c, 23, 4, 2, 3, "#a06a40"); // caneca
    rect(c, 26, 4, 9, 6, "#f2e8c8"); rect(c, 26, 4, 9, 1, "#ffffff"); rect(c, 30, 4, 1, 6, "#b8a880"); for (let i = 27; i < 30; i++) c.set(i, 6 + (i % 2), "#6a5a3a"); for (let i = 31; i < 34; i++) c.set(i, 6 + (i % 2), "#6a5a3a"); // livro aberto
    if (v % 2) { rect(c, 14, 8, 3, 1, "#e8e0c8"); disc(c, 14, 8, 2, 1, "#c8c0a8"); }
  });
}

// ---------------------------------------------------------------- JANELA
export function windowArt(): PixelCanvas {
  return sprite(36, 36, (c) => {
    rect(c, 0, 0, 36, 33, DARKWOOD[1]); rect(c, 1, 1, 34, 31, WOOD[2]); rect(c, 1, 1, 34, 1, WOOD[4]);
    for (let j = 0; j < 25; j++) for (let i = 0; i < 28; i++) c.set(4 + i, 4 + j, mix("#17224a", "#3a54a0", j / 25 + (hash(i, j) - 0.5) * 0.1)); // noite
    for (const [sx, sy] of [[8, 8], [22, 11], [16, 17], [27, 7], [11, 22], [25, 21]]) { c.set(sx, sy, "#f6f8ff"); c.set(sx + 1, sy, "#9ab8f0"); }
    disc(c, 24, 10, 3, 3, "#f2f0d8"); disc(c, 25, 9, 2.4, 2.4, "#17224a"); // lua crescente
    rect(c, 17, 4, 2, 25, WOOD[1]); rect(c, 4, 15, 28, 2, WOOD[1]); rect(c, 17, 4, 1, 25, WOOD[3]); rect(c, 4, 15, 28, 1, WOOD[3]);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) if (i + j < 5) c.set(4 + i, 4 + j, mix(c.get(4 + i, 4 + j) ?? "#3a54a0", "#ffffff", 0.18 - (i + j) * 0.03)); // reflexo
    rect(c, 6, 29, 24, 1, WOOD[0]); // peitoril com neve e vaso
    rect(c, -1 + 1, 31, 36, 3, OAK[3]); rect(c, 0, 31, 36, 1, OAK[4]); rect(c, 0, 33, 36, 2, DARKWOOD[0]);
    for (const [sx, sw] of [[2, 8], [24, 9]]) { disc(c, sx + sw / 2, 31, sw / 2, 2, "#d3e0ef"); disc(c, sx + sw / 2 - 1, 30, sw / 2 - 2, 1.4, "#f4f8fc"); }
    rect(c, 15, 27, 6, 5, "#8a5a3a"); rect(c, 15, 27, 6, 1, "#b0804e"); rect(c, 17, 22, 1, 5, "#3a8a4a"); disc(c, 16, 22, 2, 2, "#58a05a"); disc(c, 19, 21, 2, 2, "#7ab05a"); c.set(18, 19, "#e8506a");
  });
}

// ---------------------------------------------------------------- TAPETE
const RUGS: [string, string, string][] = [["#7a2a3a", "#d8b878", "#a04a5a"], ["#2a4a7a", "#d8d0a8", "#4a72b0"], ["#2a5a4a", "#d8b060", "#4a9078"], ["#5a3a6a", "#d8b878", "#8a5a9a"]];
export function rug(v = 0): PixelCanvas {
  const [dark, trim, field] = RUGS[v % RUGS.length];
  const W = 76, H = 34, c = new PixelCanvas(W, H);
  const inside = (x: number, y: number, inset: number): boolean => { const rr = 6 - inset * 0.5; const dx = Math.max(0, Math.abs(x - W / 2 + 0.5) - (W / 2 - inset - rr)), dy = Math.max(0, Math.abs(y - H / 2 + 0.5) - (H / 2 - inset - rr)); return dx * dx + dy * dy <= rr * rr; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (inside(x, y, 0)) c.set(x, y, mix(dark, "#0c0810", 0.35));
    if (inside(x, y, 1)) c.set(x, y, dark);
    if (inside(x, y, 4)) c.set(x, y, trim);
    if (inside(x, y, 5)) c.set(x, y, (x + y) % 6 < 3 ? mix(trim, dark, 0.45) : trim);
    if (inside(x, y, 7)) c.set(x, y, field);
  }
  for (let y = 7; y < H - 7; y++) for (let x = 7; x < W - 7; x++) if (inside(x, y, 7) && (x + y) % 8 === 0) c.set(x, y, mix(field, "#ffffff", 0.18));
  // medalhão central em losango
  for (let j = -9; j <= 9; j++) for (let i = -17; i <= 17; i++) { const d = Math.abs(i) / 17 + Math.abs(j) / 9; if (d <= 1) c.set(38 + i, 17 + j, d > 0.82 ? trim : d > 0.55 ? dark : mix(field, "#ffffff", 0.12)); }
  disc(c, 38, 17, 3, 2, trim);
  for (let x = 8; x < W - 8; x += 3) { c.set(x, 0, "#e8dcc0"); c.set(x, H - 1, "#e8dcc0"); } // franjas
  return c;
}

// ---------------------------------------------------------------- BANQUINHO e POLTRONA
export function stool(): PixelCanvas { return sprite(12, 14, (c) => { disc(c, 6, 4, 5.5, 3, OAK[2]); disc(c, 6, 3.4, 4.6, 2.4, OAK[3]); disc(c, 5, 3, 2.4, 1.2, OAK[4]); rect(c, 2, 6, 2, 7, DARKWOOD[1]); rect(c, 8, 6, 2, 7, DARKWOOD[1]); rect(c, 5, 7, 2, 6, WOOD[1]); rect(c, 3, 10, 6, 1, DARKWOOD[0]); }); }
export function armchair(v = 0): PixelCanvas {
  const [a, b] = QUILTS[(v + 1) % QUILTS.length];
  return sprite(26, 26, (c) => {
    rect(c, 3, 0, 20, 12, mix(a, "#0c0810", 0.2)); rect(c, 4, 1, 18, 9, a); rect(c, 4, 1, 18, 2, b); for (let i = 6; i < 22; i += 5) for (let j = 3; j < 9; j += 3) c.set(i, j, b);
    rect(c, 0, 9, 6, 13, mix(a, "#0c0810", 0.15)); rect(c, 20, 9, 6, 13, mix(a, "#0c0810", 0.15)); rect(c, 0, 9, 6, 3, b); rect(c, 20, 9, 6, 3, b);
    rect(c, 5, 12, 16, 9, b); rect(c, 5, 12, 16, 1, mix(b, "#ffffff", 0.25)); rect(c, 5, 20, 16, 1, mix(a, "#0c0810", 0.3));
    for (const px of [1, 22]) { rect(c, px, 22, 3, 4, DARKWOOD[1]); }
  });
}

// ---------------------------------------------------------------- ESTANTE, GUARDA-ROUPA, CRIADO-MUDO
export function bookcase(v = 0): PixelCanvas {
  return sprite(46, 52, (c) => {
    rect(c, 0, 0, 46, 52, DARKWOOD[1]); rect(c, 0, 0, 46, 4, WOOD[2]); rect(c, 0, 0, 46, 1, WOOD[4]); rect(c, 0, 3, 46, 1, DARKWOOD[0]);
    for (let s = 0; s < 3; s++) {
      const y0 = 6 + s * 15; rect(c, 3, y0, 40, 13, DARKWOOD[0]);
      let x = 4; let n = 0;
      while (x < 41) { const w = 3 + Math.floor(hash(x + v * 11, s) * 3), h = 8 + Math.floor(hash(x, s * 5 + v) * 5), cols = ["#a05a3a", "#3e5a9a", "#5a8a5a", "#c8a050", "#8a4a8a", "#a83a3a", "#4a8a9a", "#d8d0b8"]; const col = cols[Math.floor(hash(x * 3, s + v) * cols.length)];
        if (n === 6 && s === 1) { disc(c, x + 3, y0 + 8, 3, 4, "#7ac0d8"); rect(c, x + 2, y0 + 3, 2, 3, "#c8e8f0"); x += 8; n++; continue; } // frasco
        rect(c, x, y0 + 13 - h, w, h, col); rect(c, x, y0 + 13 - h, 1, h, mix(col, "#ffffff", 0.3)); rect(c, x + w - 1, y0 + 13 - h, 1, h, mix(col, "#0c0810", 0.35)); rect(c, x, y0 + 13 - h + 2, w, 1, "#e8d8a0"); x += w + (hash(x, 9) < 0.15 ? 2 : 0); n++; }
      rect(c, 2, y0 + 13, 42, 2, WOOD[2]); rect(c, 2, y0 + 13, 42, 1, WOOD[3]);
    }
    rect(c, 0, 50, 46, 2, DARKWOOD[0]);
  });
}
export function wardrobe(): PixelCanvas {
  return sprite(32, 44, (c) => {
    rect(c, 0, 0, 32, 44, DARKWOOD[1]); rect(c, 0, 0, 32, 5, WOOD[2]); rect(c, 0, 0, 32, 1, WOOD[4]); rect(c, 0, 4, 32, 1, DARKWOOD[0]);
    for (const px of [2, 17]) { planks(c, px, 7, 13, 33, WOOD, true, px); rect(c, px + 2, 10, 9, 12, WOOD[1]); rect(c, px + 3, 11, 7, 10, OAK[2]); rect(c, px + 2, 25, 9, 12, WOOD[1]); rect(c, px + 3, 26, 7, 10, OAK[2]); }
    rect(c, 14, 7, 3, 33, DARKWOOD[0]); disc(c, 13, 24, 1.3, 1.6, "#e8c060"); disc(c, 18, 24, 1.3, 1.6, "#e8c060");
    rect(c, 0, 41, 32, 3, DARKWOOD[0]);
  });
}
export function nightstand(): PixelCanvas {
  return sprite(18, 22, (c) => {
    rect(c, 0, 5, 18, 14, DARKWOOD[1]); planks(c, 1, 6, 16, 5, OAK, false, 4); rect(c, 2, 12, 14, 6, WOOD[2]); rect(c, 3, 13, 12, 4, WOOD[3]); disc(c, 9, 15, 1.3, 1.3, "#e8c060"); rect(c, 1, 19, 3, 3, DARKWOOD[0]); rect(c, 14, 19, 3, 3, DARKWOOD[0]);
    rect(c, 3, 1, 5, 5, "#e8e0c8"); rect(c, 4, -1 + 1, 1, 1, "#ffcf60"); c.set(5, 0, "#ffe890"); rect(c, 10, 3, 6, 3, "#8a4a4a"); rect(c, 10, 3, 6, 1, "#c07a7a");
  });
}

// ---------------------------------------------------------------- LAREIRA
export function hearth(): PixelCanvas {
  return sprite(54, 52, (c) => {
    for (let j = 0; j < 52; j++) for (let i = 0; i < 54; i++) { const course = Math.floor(j / 6), u = i + (course % 2) * 5, joint = j % 6 === 0 || u % 11 === 0; c.set(i, j, joint ? STONE[1] : mix(STONE[2], STONE[3], hash(Math.floor(u / 11), course) * 0.8)); }
    rect(c, 0, 0, 54, 5, WOOD[2]); planks(c, 0, 0, 54, 5, OAK, false, 6); rect(c, 0, 5, 54, 1, DARKWOOD[0]); // manto de madeira
    rect(c, 9, 15, 36, 37, "#0c0810"); poly(c, [[9, 15], [45, 15], [41, 12], [13, 12]], STONE[1]); // boca da lareira
    rect(c, 9, 15, 2, 37, STONE[0]); rect(c, 43, 15, 2, 37, STONE[0]);
    rect(c, 12, 46, 30, 6, "#2a1a10"); for (let i = 0; i < 4; i++) rect(c, 12 + i * 8, 44 - (i % 2), 7, 4, i % 2 ? WOOD[2] : WOOD[1]); // lenha
    poly(c, [[16, 46], [22, 26], [28, 38], [33, 22], [40, 46]], "#ff6a20"); poly(c, [[20, 46], [25, 32], [30, 40], [34, 30], [37, 46]], "#ffa030"); poly(c, [[24, 46], [28, 36], [32, 46]], "#ffe070"); poly(c, [[26, 46], [28, 40], [30, 46]], "#fff8c0");
    for (const [sx, sy] of [[14, 44], [38, 43], [20, 42], [33, 44]]) c.set(sx, sy, "#ff9040");
    rect(c, 8, 48, 38, 3, IRON[1]); for (let i = 9; i < 45; i += 4) rect(c, i, 46, 1, 5, IRON[2]); // grelha
    for (const [cx, hh] of [[8, 5], [30, 4], [44, 6]] as const) { rect(c, cx, -1 + 1, 3, 1, "#e8e0c8"); }
    rect(c, 6, -2 + 2, 4, 3, "#e8e0c8"); c.set(7, 1, "#ffc040"); rect(c, 40, 0, 4, 3, "#e8e0c8"); c.set(41, 0, "#ffc040");
  });
}

// ---------------------------------------------------------------- CALDEIRÃO DE CURA
export function cauldron(): PixelCanvas {
  return sprite(28, 28, (c) => {
    for (const px of [2, 12, 22]) { rect(c, px, 18, 3, 9, IRON[1]); rect(c, px, 18, 1, 9, IRON[3]); }
    disc(c, 14, 25, 9, 2.4, "#ff7a30"); disc(c, 14, 25, 6, 1.6, "#ffc040"); for (const px of [6, 12, 19]) c.set(px, 24, "#fff0a0"); // brasas
    disc(c, 14, 15, 11, 9, IRON[1]); disc(c, 14, 14, 11, 8, IRON[2]); disc(c, 11, 11, 6, 4, IRON[3]); disc(c, 14, 9, 11, 4, IRON[0]); disc(c, 14, 9, 9.6, 3, "#3ad060"); disc(c, 14, 9, 8, 2.2, "#7af09a"); disc(c, 11, 8, 3, 1, "#c8ffd8");
    rect(c, 2, 8, 24, 2, IRON[3]); rect(c, 2, 8, 24, 1, IRON[4]);
    for (const [bx, by] of [[9, 8], [14, 7], [19, 9], [16, 9]]) c.set(bx, by, "#e8ffe8"); rect(c, 22, 2, 1, 7, "#8a6a4c"); disc(c, 22, 2, 2, 1, "#9ab0a0"); // concha
    for (const [bx, by] of [[10, 2], [15, 0], [18, 3]]) { c.set(bx, by, "#c8f0d0"); c.set(bx + 1, by + 1, "#a0d8b0"); } // vapor
  });
}

// ---------------------------------------------------------------- ALTAR DE CRISTAIS
export function altar(): PixelCanvas {
  return sprite(44, 44, (c) => {
    rect(c, 2, 34, 40, 8, STONE[1]); rect(c, 4, 30, 36, 5, STONE[2]); rect(c, 4, 30, 36, 1, STONE[4]); // degraus
    for (let j = 0; j < 14; j++) for (let i = 0; i < 32; i++) c.set(6 + i, 16 + j, (j % 5 === 0 || (i + (Math.floor(j / 5) % 2) * 4) % 8 === 0) ? STONE[1] : mix(STONE[2], STONE[3], hash(i >> 3, j >> 2) * 0.7));
    rect(c, 3, 13, 38, 5, STONE[3]); rect(c, 3, 13, 38, 1, STONE[4]); rect(c, 3, 17, 38, 1, STONE[1]);
    rect(c, 8, 18, 28, 1, "#7fe6ff"); for (let i = 10; i < 34; i += 5) { rect(c, i, 21, 1, 5, "#7fe6ff"); c.set(i + 1, 23, "#7fe6ff"); } // runas brilhantes
    rect(c, 8, 10, 28, 4, "#7a3a6a"); rect(c, 8, 10, 28, 1, "#b06a98"); // pano
    for (const [x, h, col, dk, lt] of [[10, 13, "#7fe6ff", "#3fa8e0", "#d8faff"], [22, 21, "#a8f0ff", "#4ab8f0", "#ffffff"], [33, 12, "#b8a0ff", "#7a5ad8", "#ece0ff"], [16, 8, "#7fe6ff", "#3fa8e0", "#d8faff"], [28, 9, "#a8f0ff", "#4ab8f0", "#ffffff"]] as const) {
      poly(c, [[x - 3, 12], [x - 1, 12 - h + 4], [x, 12 - h], [x + 2, 12 - h + 4], [x + 3, 12]], col); poly(c, [[x, 12 - h], [x + 2, 12 - h + 4], [x + 3, 12], [x, 12]], dk); poly(c, [[x - 3, 12], [x - 1, 12 - h + 4], [x - 1, 12]], lt); }
  });
}

// ---------------------------------------------------------------- MESA DE MAPA
export function maptable(): PixelCanvas {
  return sprite(50, 32, (c) => {
    planks(c, 0, 4, 50, 14, WOOD, false, 8); rect(c, 0, 16, 50, 3, DARKWOOD[1]); rect(c, 0, 18, 50, 1, DARKWOOD[0]);
    for (const px of [2, 45]) { rect(c, px, 19, 3, 12, DARKWOOD[1]); rect(c, px, 19, 1, 12, WOOD[2]); }
    rect(c, 5, 5, 40, 11, "#e4d4a8"); rect(c, 5, 5, 40, 1, "#f6ecc8"); rect(c, 5, 15, 40, 1, "#b8a470");
    for (let i = 0; i < 40; i++) { const y = 8 + Math.round(Math.sin(i / 4) * 1.6); c.set(6 + i, y, "#6a8aa8"); if (i % 3 === 0) c.set(6 + i, y + 3 + (i % 5 === 0 ? 1 : 0), "#8a7a5a"); } // costa e trilhas
    for (const [px, py] of [[12, 10], [22, 12], [32, 8], [38, 11]]) { c.set(px, py, "#c83a3a"); c.set(px, py - 1, "#ff6a6a"); }
    disc(c, 40, 10, 3, 2.4, "#c8a050"); c.set(40, 8, "#3a2a1a"); c.set(40, 12, "#3a2a1a"); // bússola
    rect(c, 3, 4, 3, 3, "#e8e0c8"); c.set(4, 3, "#ffc040"); rect(c, 44, 4, 3, 3, "#e8e0c8"); c.set(45, 3, "#ffc040"); rect(c, 8, 2, 3, 4, "#2a2a3a"); rect(c, 9, 0, 1, 3, "#e8e0c8"); // velas e tinteiro
  });
}

// ---------------------------------------------------------------- BAÚ, BARRIL, CAIXOTE
export function chest(): PixelCanvas {
  return sprite(24, 20, (c) => {
    rect(c, 0, 8, 24, 11, WOOD[1]); planks(c, 1, 9, 22, 9, OAK, false, 12);
    disc(c, 12, 8, 12, 7, WOOD[1]); for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) if (((i - 11.5) / 12) ** 2 + ((j - 7) / 7) ** 2 <= 1 && j < 8) c.set(i, j, (hash(i >> 2, j) > 0.7) ? OAK[3] : OAK[2]);
    rect(c, 0, 8, 24, 2, IRON[2]); rect(c, 0, 8, 24, 1, IRON[4]); for (const px of [2, 20]) { rect(c, px, 1, 3, 18, IRON[2]); rect(c, px, 1, 1, 18, IRON[4]); nail(c, px + 1, 6); nail(c, px + 1, 14); }
    rect(c, 10, 8, 5, 6, "#c8a040"); rect(c, 10, 8, 5, 1, "#f0d070"); rect(c, 12, 10, 1, 3, "#3a2a10"); rect(c, 0, 18, 24, 1, DARKWOOD[0]);
  });
}
export function barrel(): PixelCanvas {
  return sprite(16, 20, (c) => {
    for (let j = 3; j < 19; j++) { const bulge = 1 + Math.round(Math.sin(((j - 3) / 15) * Math.PI) * 1.2); for (let i = 3 - bulge + 1; i < 13 + bulge - 1; i++) c.set(i, j, (i + 3) % 4 === 0 ? WOOD[1] : i < 6 ? OAK[3] : i > 11 ? WOOD[1] : OAK[2]); }
    for (const y of [6, 15]) rect(c, 1, y, 14, 2, IRON[2]); for (const y of [6, 15]) rect(c, 1, y, 14, 1, IRON[3]);
    disc(c, 8, 3, 6, 2.6, OAK[3]); disc(c, 8, 3, 4.4, 1.7, WOOD[1]); disc(c, 7, 2.6, 2, 0.8, OAK[4]);
  });
}
export function crate(): PixelCanvas {
  return sprite(18, 18, (c) => {
    planks(c, 0, 3, 18, 15, OAK, true, 15); rect(c, 0, 0, 18, 4, OAK[3]); rect(c, 0, 0, 18, 1, OAK[4]); rect(c, 0, 3, 18, 1, DARKWOOD[1]);
    rect(c, 0, 3, 3, 15, DARKWOOD[1]); rect(c, 15, 3, 3, 15, DARKWOOD[1]); rect(c, 3, 10, 12, 2, DARKWOOD[1]); nail(c, 1, 6); nail(c, 16, 6); nail(c, 1, 15); nail(c, 16, 15);
    rect(c, 0, 17, 18, 1, DARKWOOD[0]);
  });
}

// ---------------------------------------------------------------- PAREDE: pele, bandeira, armas, ervas
export function pelts(): PixelCanvas {
  return sprite(38, 30, (c) => {
    rect(c, 0, 0, 38, 3, DARKWOOD[1]); rect(c, 0, 0, 38, 1, WOOD[3]);
    for (const [px, base, dk] of [[2, "#8a6a4c", "#5a4230"], [19, "#cfc0a4", "#8a7a62"]] as const) {
      poly(c, [[px, 3], [px + 15, 3], [px + 17, 12], [px + 13, 22], [px + 9, 28], [px + 6, 22], [px + 1, 14]], base);
      for (let j = 4; j < 27; j++) for (let i = px; i < px + 17; i++) { if (c.get(i, j) === base && hash(i, j) < 0.2) c.set(i, j, dk); }
      for (let j = 4; j < 14; j++) c.set(px + 3 + (j % 3), j, mix(base, "#ffffff", 0.3));
    }
  });
}
export function banner(): PixelCanvas {
  return sprite(28, 46, (c) => {
    rect(c, 0, 0, 28, 3, DARKWOOD[1]); disc(c, 1, 1.5, 2, 2, "#e8c060"); disc(c, 26, 1.5, 2, 2, "#e8c060");
    poly(c, [[3, 3], [25, 3], [25, 34], [14, 43], [3, 34]], "#2a4a8a"); poly(c, [[3, 3], [14, 3], [14, 43], [3, 34]], "#3e62b0"); poly(c, [[14, 3], [25, 3], [25, 34], [14, 43]], "#223e74");
    rect(c, 3, 5, 22, 2, "#e8c060"); disc(c, 14, 19, 7, 7, "#e8c060"); disc(c, 14, 19, 5.4, 5.4, "#2a4a8a"); for (let a = 0; a < 8; a++) { const ax = Math.round(14 + Math.cos(a * Math.PI / 4) * 4), ay = Math.round(19 + Math.sin(a * Math.PI / 4) * 4); c.set(ax, ay, "#e8c060"); } rect(c, 13, 14, 2, 11, "#fff0b0"); rect(c, 9, 18, 10, 2, "#fff0b0");
    for (let i = 4; i < 25; i += 4) { rect(c, i, 33 + Math.abs(14 - i) / 4, 2, 2, "#e8c060"); }
  });
}
export function weaponwall(): PixelCanvas {
  return sprite(64, 34, (c) => {
    rect(c, 0, 0, 64, 4, DARKWOOD[1]); rect(c, 0, 0, 64, 1, WOOD[3]);
    for (const px of [4, 58]) { rect(c, px, 4, 2, 6, IRON[1]); }
    // espada
    rect(c, 9, 7, 3, 22, "#c8d0e0"); rect(c, 9, 7, 1, 22, "#f0f4ff"); rect(c, 11, 7, 1, 22, "#8a92a8"); poly(c, [[9, 29], [12, 29], [10.5, 33]], "#c8d0e0"); rect(c, 5, 22, 11, 3, "#c8a040"); rect(c, 9, 25, 3, 5, "#6a3a2a"); disc(c, 10.5, 31, 2, 2, "#c8a040");
    // machado
    rect(c, 26, 6, 3, 26, WOOD[2]); rect(c, 26, 6, 1, 26, WOOD[4]); poly(c, [[29, 7], [38, 5], [40, 12], [38, 19], [29, 17]], "#9aa4b8"); poly(c, [[29, 7], [38, 5], [36, 12], [29, 12]], "#d0d8ea"); rect(c, 38, 7, 2, 10, "#d8e0f0");
    // lança
    rect(c, 46, 8, 2, 25, WOOD[2]); poly(c, [[44, 14], [47, 4], [50, 14], [47, 12]], "#c8d0e0"); rect(c, 46, 14, 2, 2, "#c83a3a");
    // escudo redondo
    disc(c, 55, 20, 7, 7, "#6a4a30"); disc(c, 55, 20, 6, 6, "#3e62b0"); disc(c, 55, 20, 2.4, 2.4, "#c8d0e0"); disc(c, 54.6, 19.6, 1, 1, "#ffffff"); for (let a = 0; a < 6; a++) c.set(Math.round(55 + Math.cos(a * 1.05) * 5), Math.round(20 + Math.sin(a * 1.05) * 5), "#e8c060");
  });
}
export function herbs(): PixelCanvas {
  return sprite(32, 34, (c) => {
    rect(c, 0, 0, 32, 3, DARKWOOD[1]); rect(c, 0, 0, 32, 1, WOOD[3]);
    const bundles: [number, string, string, number][] = [[4, "#7a5ac0", "#a888e8", 15], [11, "#3a8a4a", "#6ab870", 18], [18, "#c85a30", "#f08a50", 13], [25, "#c8b050", "#ece0a0", 16]];
    for (const [x, d, l, h] of bundles) { rect(c, x, 3, 1, 5, "#6a5a3a"); rect(c, x - 1, 7, 3, 2, "#c8a060"); for (let j = 0; j < h; j++) { const w = Math.round(2.5 + Math.sin((j / h) * Math.PI) * 1.8); for (let i = -w; i <= w; i++) c.set(x + i, 9 + j, hash(x + i, j) < 0.3 ? l : d); } }
  });
}

/** Mobília por tipo. `v` varia a cor (cama, tapete, poltrona). */
export const FURNITURE: Record<string, FurnArt> = {
  bed, table, window: () => windowArt(), rug, stool: () => stool(), armchair, bookcase, wardrobe: () => wardrobe(), nightstand: () => nightstand(), hearth: () => hearth(),
  cauldron: () => cauldron(), altar: () => altar(), maptable: () => maptable(), chest: () => chest(), barrel: () => barrel(), crate: () => crate(), pelts: () => pelts(), banner: () => banner(),
  weaponwall: () => weaponwall(), herbs: () => herbs(),
};
