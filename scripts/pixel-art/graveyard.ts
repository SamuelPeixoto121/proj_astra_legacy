// Arte do Cemitério de Dragões: o chão do mapa inteiro (terra fria e escura,
// trilha de lajes gastas, arena do guardião com runas) e os sprites do cenário
// (túmulos, ossos, árvores mortas, pilares quebrados, flores espectrais e o
// esqueleto de dragão gigante). Tudo desenhado por código, como nos outros
// mapas. A trilha e a arena vêm de src/config.ts (as mesmas do jogo).
import { PixelCanvas, seededRandom, outline, line } from "./canvas.ts";
import { GRAVEYARD_ARENA, GRAVEYARD_HEIGHT, GRAVEYARD_PATH, GRAVEYARD_WIDTH } from "../../src/config.ts";

const S = 3; // PIXEL_SCALE
export const GRAVEYARD_GROUND_SIZE = { width: Math.ceil(GRAVEYARD_WIDTH / S), height: Math.ceil(GRAVEYARD_HEIGHT / S) } as const;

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
const OUT = "#0b0a10";
const EARTH = ["#121118", "#16151d", "#1b1a24", "#21202c"] as const;
const SLAB = ["#26242f", "#2f2c3a", "#3a3748", "#47445a"] as const; // lajes da trilha e da arena
const STONE = ["#1f1d27", "#34313f", "#4c485c", "#6c677f"] as const; // túmulos (escuro → claro)
const MOSS = ["#23342d", "#2f4a3c", "#41624c"] as const;
const BONE = { hi: "#e6dcc8", light: "#cdc1aa", mid: "#a2967f", dark: "#6e6454", shadow: "#443d33" };
const SPECTRAL = { dark: "#3a2a5e", mid: "#6a4fa0", light: "#9a7fd8", glow: "#c8b4ff", white: "#ece4ff" };
const WOOD = { dark: "#1a1620", mid: "#2e2a38", light: "#47424f", hi: "#5f5a6a" };

// ---------------------------------------------------------------- geometria
function distToPath(x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < GRAVEYARD_PATH.length - 1; i++) {
    const a = GRAVEYARD_PATH[i], b = GRAVEYARD_PATH[i + 1], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)));
  }
  return best;
}
const arenaD = (x: number, y: number): number => Math.hypot((x - GRAVEYARD_ARENA.x) / GRAVEYARD_ARENA.rx, (y - GRAVEYARD_ARENA.y) / GRAVEYARD_ARENA.ry);

// ---------------------------------------------------------------- chão
export function graveyardGround(): PixelCanvas {
  const { width: W, height: H } = GRAVEYARD_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(77);
  const trail = new Uint8Array(W * H), edge = new Uint8Array(W * H), arena = new Uint8Array(W * H), rim = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, wx = x * S + 1.5, wy = y * S + 1.5, d = distToPath(wx, wy), ad = arenaD(wx, wy);
    if (ad <= 1) arena[i] = 1; else if (ad <= 1.1) rim[i] = 1;
    if (d <= 34) trail[i] = 1; else if (d <= 42) edge[i] = 1;
  }

  // terra fria: manchas largas, pontilhado e musgo apagado
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 3);
    let col = pick(EARTH, n * 3.5 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.9);
    const m = vnoise(x / 14, y / 11, 31);
    if (m > 0.66) col = mix(col, "#2f4a3c", Math.min(0.5, (m - 0.66) * 2.2) * (BAYER[y % 4][x % 4] / 16 + 0.4)); // musgo
    c.set(x, y, col);
  }
  for (let n = 0; n < Math.round((W * H) / 220); n++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); c.set(x, y, rnd() < 0.5 ? "#2c2a38" : "#0d0c12"); }

  // capim morto em tufos e pedrinhas
  for (let n = 0; n < Math.round((W * H) / 150); n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x;
    if (trail[i] || arena[i] || rim[i] || edge[i]) continue;
    const blades = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < blades; k++) { const h = 2 + Math.floor(rnd() * 3), lean = Math.round((rnd() - 0.5) * 2), bx = x + k - 1; for (let j = 0; j < h; j++) c.set(bx + Math.round((lean * j) / h), y - j, j === h - 1 ? "#6a657a" : "#46415a"); }
  }

  // rachaduras escuras no chão, com um fiozinho roxo apagado
  for (let n = 0; n < 90; n++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), a = rnd() * 6.28; const len = 8 + Math.floor(rnd() * 22);
    const i0 = y * W + x; if (trail[i0] || arena[i0] || rim[i0] || edge[i0]) continue;
    for (let k = 0; k < len; k++) {
      a += (rnd() - 0.5) * 0.9; x += Math.round(Math.cos(a)); y += Math.round(Math.sin(a) * 0.8); const i = y * W + x;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || trail[i] || arena[i] || rim[i] || edge[i]) break;
      c.set(x, y, "#07060b"); if (k % 6 === 2 && rnd() < 0.6) c.set(x, y + 1, "#3a2a5e");
    }
  }

  // fragmentos de osso espalhados
  for (let n = 0; n < Math.round((W * H) / 1700); n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), i = y * W + x; if (arena[i] || rim[i]) continue;
    const len = 2 + Math.floor(rnd() * 3), horiz = rnd() < 0.6;
    for (let k = 0; k < len; k++) c.set(horiz ? x + k : x, horiz ? y : y + k, k === 0 ? BONE.hi : k === len - 1 ? BONE.dark : BONE.light);
    c.set(horiz ? x + len : x, horiz ? y : y + len, BONE.shadow);
  }

  // trilha: lajes gastas, algumas faltando ou rachadas, borda de cascalho
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (arena[i] || rim[i]) continue;
    if (trail[i]) {
      const row = Math.floor(y / 5), off = (row % 2) * 3, cx = Math.floor((x + off) / 7), seam = y % 5 === 4 || (x + off) % 7 === 6;
      const missing = hash(cx, row, 12) < 0.12;
      let col: string;
      if (missing) col = pick(EARTH, hash(x, y, 2) * 2 + 1);
      else col = seam ? SLAB[0] : pick(SLAB, hash(cx, row, 5) * 2.2 + fbm(x, y, 6) * 1.1 + (y % 5 === 0 ? 0.8 : 0));
      if (!missing && !seam && hash(x, y, 19) < 0.03) col = SLAB[0]; // rachadinha
      c.set(x, y, col);
    } else if (edge[i]) c.set(x, y, hash(x, y, 8) < 0.45 ? "#3a3748" : hash(x, y, 9) < 0.5 ? "#16151d" : "#2b2937");
  }

  // arena do guardião: piso de lajes grandes, anel de pedras e runas roxas
  const A = { x: GRAVEYARD_ARENA.x / S, y: GRAVEYARD_ARENA.y / S, rx: GRAVEYARD_ARENA.rx / S, ry: GRAVEYARD_ARENA.ry / S };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = Math.hypot((x - A.x) / A.rx, (y - A.y) / A.ry);
    if (arena[i]) {
      const cx = Math.floor(x / 9), cy = Math.floor(y / 7), seam = x % 9 === 8 || y % 7 === 6;
      let col = seam ? "#17151e" : pick(SLAB, hash(cx, cy, 21) * 1.6 + fbm(x, y, 22) * 1.2 + (y % 7 === 0 ? 0.7 : 0) - 0.3);
      if (d > 0.9) col = mix(col, "#6a4f8a", (d - 0.9) * 1.6 * (BAYER[y % 4][x % 4] / 16 + 0.3)); // brilho roxo na borda
      if (hash(x, y, 33) < 0.015) col = "#0d0c12";
      c.set(x, y, col);
    } else if (rim[i]) c.set(x, y, hash(Math.floor(x / 3), Math.floor(y / 3), 41) < 0.55 ? (y > A.y ? "#58546a" : "#3a3748") : "#1a1822");
  }
  const ring = (frac: number, col: string, dash: number): void => { for (let a = 0; a < 360; a++) { if (dash && Math.floor(a / dash) % 2) continue; const t = (a / 360) * Math.PI * 2; c.set(Math.round(A.x + Math.cos(t) * A.rx * frac), Math.round(A.y + Math.sin(t) * A.ry * frac), col); } };
  ring(0.93, "#6a4f8a", 0); ring(0.7, "#4a3870", 0); ring(0.7 * 0.92, "#8a6fc0", 6);
  for (let g = 0; g < 12; g++) { // runas em volta (um glifo de 3x3 em cada posição)
    const t = (g / 12) * Math.PI * 2, gx = Math.round(A.x + Math.cos(t) * A.rx * 0.82), gy = Math.round(A.y + Math.sin(t) * A.ry * 0.82);
    rect(c, gx - 1, gy - 1, 3, 3, "#1a1226");
    const kind = g % 4; c.set(gx, gy - 1, SPECTRAL.light); c.set(gx, gy + 1, SPECTRAL.light); if (kind === 0) { c.set(gx - 1, gy, SPECTRAL.mid); c.set(gx + 1, gy, SPECTRAL.mid); } else if (kind === 1) { c.set(gx - 1, gy - 1, SPECTRAL.mid); c.set(gx + 1, gy + 1, SPECTRAL.mid); } else if (kind === 2) { c.set(gx, gy, SPECTRAL.glow); } else { c.set(gx + 1, gy - 1, SPECTRAL.mid); c.set(gx - 1, gy + 1, SPECTRAL.mid); }
  }
  for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2 + 0.4; line(c, Math.round(A.x + Math.cos(t) * A.rx * 0.18), Math.round(A.y + Math.sin(t) * A.ry * 0.18), Math.round(A.x + Math.cos(t) * A.rx * 0.66), Math.round(A.y + Math.sin(t) * A.ry * 0.66), "#3a2a5e"); } // raios apagados
  disc(c, A.x, A.y, 13, 10, "#17151e"); disc(c, A.x, A.y - 1, 12, 9, SLAB[2]); disc(c, A.x, A.y - 1, 9, 6.5, SLAB[1]); disc(c, A.x, A.y - 1, 5, 3.5, "#4a3870"); // pedestal do fragmento

  // brilho fraco e frio em volta da arena (a luz roxa vaza para o chão)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (arena[i] || rim[i]) continue; const d = arenaD(x * S + 1.5, y * S + 1.5); if (d < 1.28) { const cur = c.get(x, y); if (cur) c.set(x, y, mix(cur, "#6a4f8a", (1.28 - d) * 0.42 * (BAYER[y % 4][x % 4] / 16 * 0.5 + 0.75))); } }
  return c;
}

// ---------------------------------------------------------------- sprites
export function tombstone(kind: number): PixelCanvas {
  const r = seededRandom(kind * 31 + 7), c = new PixelCanvas(20, 24);
  const face = (x0: number, w: number, top: number, bottom: number, round: boolean): void => {
    for (let y = top; y < bottom; y++) for (let x = x0; x < x0 + w; x++) {
      const k = round && y < top + 4 ? Math.round(Math.sqrt(Math.max(0, 1 - ((y - (top + 4)) / 4) ** 2)) * (w / 2)) : w / 2;
      if (Math.abs(x + 0.5 - (x0 + w / 2)) > k) continue;
      const edgeL = x === x0, edgeR = x === x0 + w - 1;
      c.set(x, y, y === top + (round ? 0 : 0) ? STONE[3] : edgeL ? STONE[2] : edgeR ? STONE[0] : STONE[1] + "");
    }
  };
  if (kind === 0) { // arredondada com cruz gravada
    face(4, 12, 4, 21, true); rect(c, 9, 8, 2, 8, STONE[0]); rect(c, 7, 10, 6, 2, STONE[0]);
  } else if (kind === 1) { // alta, topo quebrado
    face(5, 10, 3, 21, false); for (let x = 5; x < 15; x++) if (x % 3 === 0) c.set(x, 3, null); rect(c, 7, 8, 6, 1, STONE[0]); rect(c, 7, 11, 6, 1, STONE[0]); rect(c, 7, 14, 4, 1, STONE[0]);
  } else if (kind === 2) { // cruz de pedra
    rect(c, 8, 2, 4, 19, STONE[1]); rect(c, 3, 7, 14, 4, STONE[1]); rect(c, 8, 2, 1, 19, STONE[2]); rect(c, 3, 7, 14, 1, STONE[3]); rect(c, 11, 11, 1, 10, STONE[0]); rect(c, 3, 10, 14, 1, STONE[0]); rect(c, 6, 20, 8, 2, STONE[0]);
  } else if (kind === 3) { // lápide tombada, inclinada
    for (let y = 8; y < 21; y++) for (let x = 3; x < 17; x++) { if (x - 3 < (y - 8) * 0.25 - 1) continue; c.set(x, y, y < 10 ? STONE[3] : x < 5 ? STONE[2] : x > 14 ? STONE[0] : STONE[1]); } rect(c, 6, 13, 6, 1, STONE[0]); rect(c, 6, 16, 4, 1, STONE[0]);
  } else { // pequena com musgo
    face(5, 10, 9, 21, true); rect(c, 8, 13, 4, 1, STONE[0]); rect(c, 8, 16, 4, 1, STONE[0]);
    for (let x = 5; x < 15; x++) { c.set(x, 20, MOSS[1]); if (r() < 0.6) c.set(x, 19, MOSS[2]); if (r() < 0.3) c.set(x, 18, MOSS[0]); }
  }
  for (let x = 2; x < 18; x++) if (r() < 0.8) c.set(x, 21, kind === 4 ? MOSS[0] : "#17151e"); // base na terra
  if (kind !== 4) for (let k = 0; k < 4; k++) c.set(5 + Math.floor(r() * 10), 12 + Math.floor(r() * 8), MOSS[1 + (k % 2)]); // musgo solto
  outline(c, OUT); return c;
}
export function boneMound(kind: number): PixelCanvas {
  const r = seededRandom(kind * 13 + 5), c = new PixelCanvas(26, 14), B = [BONE.hi, BONE.light, BONE.mid, BONE.dark];
  const femur = (x: number, y: number, len: number, a: number): void => { const dx = Math.cos(a), dy = Math.sin(a) * 0.6; for (let k = 0; k < len; k++) c.set(Math.round(x + dx * k), Math.round(y + dy * k), k < 2 || k > len - 3 ? B[0] : B[1]); c.set(Math.round(x + dx * len), Math.round(y + dy * len - 1), B[0]); c.set(Math.round(x + dx * len), Math.round(y + dy * len + 1), B[1]); c.set(Math.round(x - 1), Math.round(y - 1), B[0]); c.set(Math.round(x - 1), Math.round(y + 1), B[1]); };
  if (kind === 0) { // ossos cruzados e caveira
    femur(4, 9, 15, -0.5); femur(5, 4, 15, 0.5);
    disc(c, 13, 6, 4.2, 3.6, B[0]); disc(c, 13, 7.5, 3.4, 2.2, B[1]); rect(c, 11, 6, 2, 2, OUT); rect(c, 14, 6, 2, 2, OUT); c.set(13, 9, OUT); c.set(12, 9, B[3]); c.set(14, 9, B[3]);
  } else if (kind === 1) { // costelas saindo da terra
    for (let i = 0; i < 5; i++) { const x = 4 + i * 4; for (let k = 0; k < 7; k++) { const yy = 11 - k, xx = x + Math.round(Math.sin(k / 6 * 1.5) * 2); c.set(xx, yy, k > 4 ? B[0] : B[1]); c.set(xx + 1, yy, B[2]); } }
    rect(c, 2, 11, 22, 2, "#17151e");
  } else { // montinho de ossos soltos
    for (let k = 0; k < 7; k++) femur(3 + Math.floor(r() * 12), 4 + Math.floor(r() * 7), 6 + Math.floor(r() * 8), (r() - 0.5) * 2.6);
    disc(c, 18, 9, 3.2, 2.6, B[0]); disc(c, 18, 10, 2.6, 1.6, B[1]); c.set(17, 9, OUT); c.set(19, 9, OUT);
  }
  outline(c, OUT); return c;
}
export function deadTree(seed: number): PixelCanvas {
  const r = seededRandom(seed * 17 + 3), h = 30 + Math.floor(r() * 8), c = new PixelCanvas(36, h + 4), cx = 18;
  const trunk = (y: number): number => cx + Math.round(Math.sin(y / 7 + seed) * 1.4);
  for (let y = 0; y < h; y++) { const w = y > h - 8 ? 6 : y > h * 0.5 ? 4 : 3, yy = h + 2 - y; for (let x = 0; x < w; x++) c.set(trunk(y) - 2 + x, yy, x === 0 ? WOOD.hi : x === w - 1 ? WOOD.dark : WOOD.mid); }
  const branch = (x: number, y: number, dir: number, len: number, depth: number): void => {
    let px = x, py = y;
    for (let k = 0; k < len; k++) {
      px += dir; py -= k % 2 === 0 ? 1 : 0; c.set(px, py, depth ? WOOD.light : WOOD.mid); c.set(px, py + 1, WOOD.dark);
      if (depth < 1 && k > 3 && k % 4 === 0 && r() < 0.7) branch(px, py, dir, 3 + Math.floor(r() * 3), depth + 1);
    }
  };
  for (let b = 0; b < 4; b++) { const by = h - 8 - b * 6 - Math.floor(r() * 2); branch(trunk(h - by), by, b % 2 ? 1 : -1, 4 + Math.floor(r() * 5), 0); }
  branch(trunk(h - 3), 3, r() < 0.5 ? 1 : -1, 4, 1); // galho do topo
  for (let i = -5; i <= 5; i++) c.set(trunk(0) + i, h + 2, i % 3 === 0 ? WOOD.dark : WOOD.mid); // raízes
  outline(c, OUT); return c;
}
export function pillar(kind: number): PixelCanvas {
  const r = seededRandom(kind * 21 + 9), h = kind === 0 ? 30 : 18, c = new PixelCanvas(18, h + 6);
  for (let y = 0; y < h; y++) for (let x = 3; x < 15; x++) { const wy = h + 4 - y; c.set(x, wy, x < 5 ? STONE[2] : x > 12 ? STONE[0] : y % 7 === 0 ? STONE[0] : STONE[1]); }
  for (let x = 3; x < 15; x++) { c.set(x, 4 + (kind === 0 ? 0 : 0), STONE[3]); } // topo claro
  for (let x = 3; x < 15; x++) if (r() < 0.55) c.set(x, 5, null); // topo quebrado
  rect(c, 2, h + 3, 14, 2, STONE[2]); rect(c, 2, h + 4, 14, 1, STONE[0]); // base
  for (let k = 0; k < 6; k++) c.set(4 + Math.floor(r() * 10), 7 + Math.floor(r() * (h - 4)), MOSS[k % 3]);
  if (kind === 1) for (let k = 0; k < 8; k++) { const rx = Math.floor(r() * 16), ry = h + 3 + Math.floor(r() * 3); c.set(rx, ry, STONE[1 + (k % 2)]); } // entulho
  outline(c, OUT); return c;
}
export function ghostBloom(kind: number): PixelCanvas { // flores espectrais: brilham
  const r = seededRandom(kind * 19 + 2), n = 2 + kind, c = new PixelCanvas(16, 14);
  for (let k = 0; k < n; k++) {
    const bx = 3 + Math.floor((k / n) * 10) + Math.floor(r() * 2), h = 4 + Math.floor(r() * 4);
    for (let j = 0; j < h; j++) c.set(bx, 12 - j, j % 2 ? "#2c3f38" : "#3a5248");
    c.set(bx - 1, 12 - Math.floor(h / 2), "#3a5248"); c.set(bx + 1, 11 - Math.floor(h / 2), "#3a5248");
    const hy = 11 - h; disc(c, bx, hy, 2, 1.6, SPECTRAL.mid); disc(c, bx, hy - 0.5, 1.2, 1, SPECTRAL.light); c.set(bx, hy - 1, SPECTRAL.white);
    c.set(bx - 2, hy + 1, SPECTRAL.dark); c.set(bx + 2, hy + 1, SPECTRAL.dark);
  }
  outline(c, "#0d0a14"); return c;
}

/**
 * Esqueleto de dragão gigante visto de cima: crânio com chifres à direita
 * (olhando para a direita), pescoço, coluna, costelas e cauda para a esquerda.
 * O crânio fica em (SKULL.x, SKULL.y), o ponto onde o jogo ancora o sprite.
 */
export const DRAGON_SKELETON = { width: 164, height: 70, skullX: 132, skullY: 42 } as const;
export function dragonSkeleton(): PixelCanvas {
  const { width: W, height: H, skullX, skullY } = DRAGON_SKELETON, c = new PixelCanvas(W, H), r = seededRandom(91);
  const spineY = (x: number): number => 44 + Math.round(Math.sin((x / W) * 7) * 3 + (1 - x / W) * 5);
  const rib = (x: number, up: boolean, len: number): void => { // costela em arco
    const y0 = spineY(x);
    for (let k = 0; k < len; k++) { const t = k / len, xx = x + Math.round(Math.sin(t * 1.6) * 5), yy = y0 + (up ? -1 : 1) * Math.round(k * (up ? 1 : 0.8)); c.set(xx, yy, k > len - 3 ? BONE.hi : BONE.light); c.set(xx - 1, yy, BONE.dark); c.set(xx + 1, yy, BONE.mid); }
    c.set(x + 5 + 1, y0 + (up ? -len : len * 0.8), BONE.hi);
  };
  // costelas atrás (parte de baixo) e coluna, depois costelas da frente
  for (let i = 0; i < 9; i++) { const x = 30 + i * 9; rib(x, false, 12 - Math.abs(i - 4) * 1 - 1); }
  for (let x = 4; x < 122; x += 2) { const y = spineY(x), size = x < 28 ? 1 + Math.floor(x / 14) : x > 100 ? 3 : 4; disc(c, x, y, size + 0.6, size * 0.8 + 0.3, BONE.mid); disc(c, x, y - 0.4, size, size * 0.7, BONE.light); c.set(x, y - 1, BONE.hi); if (x % 6 === 0) { c.set(x, y - size - 1, BONE.mid); c.set(x, y - size - 2, BONE.dark); } } // vértebras com espinhos
  for (let i = 0; i < 9; i++) { const x = 30 + i * 9; rib(x, true, 14 - Math.abs(i - 4) * 1); }
  // pata/garra solta perto do meio
  for (let k = 0; k < 3; k++) { line(c, 70 + k * 3, 58, 68 + k * 4, 64, BONE.light); c.set(68 + k * 4, 64, BONE.hi); }
  // crânio
  disc(c, skullX - 8, skullY, 13, 10, BONE.mid); disc(c, skullX - 8, skullY - 1, 12, 9, BONE.light); disc(c, skullX - 9, skullY - 3, 8, 5, BONE.hi); // cabeça
  for (let x = 0; x < 20; x++) for (let y = -4; y <= 4; y++) { if (Math.abs(y) > 5 - x * 0.12) continue; c.set(skullX + 2 + x, skullY + 2 + y, y < -2 ? BONE.hi : y < 2 ? BONE.light : BONE.mid); } // focinho
  for (let x = 0; x < 16; x += 3) { c.set(skullX + 6 + x, skullY + 7, BONE.hi); c.set(skullX + 6 + x, skullY + 8, BONE.light); c.set(skullX + 6 + x, skullY + 9, BONE.dark); } // dentes de baixo
  for (let x = 0; x < 16; x += 4) { c.set(skullX + 8 + x, skullY - 2, BONE.hi); c.set(skullX + 8 + x, skullY - 3, BONE.dark); }
  disc(c, skullX - 6, skullY - 3, 3.2, 2.6, "#07060b"); disc(c, skullX - 6, skullY - 3, 1.8, 1.4, SPECTRAL.dark); c.set(skullX - 6, skullY - 3, SPECTRAL.glow); // olho vazio com brilho roxo
  disc(c, skullX + 18, skullY + 1, 1.4, 1, "#07060b"); // narina
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) { const px = skullX - 16 - Math.round(k * 0.9), py = skullY + s * (8 + Math.round(k * 0.55)) - Math.round(s * 0), w = k < 12 ? 2 : 1; for (let q = 0; q < w; q++) c.set(px, py - q * s, k % 5 === 0 ? BONE.hi : BONE.mid); } // chifres para trás
  // detalhes: rachaduras e musgo
  for (let k = 0; k < 14; k++) { const x = 6 + Math.floor(r() * 120), y = spineY(x) + Math.floor(r() * 4) - 2; if (c.get(x, y)) c.set(x, y, k % 3 ? BONE.dark : MOSS[1]); }
  outline(c, OUT); return c;
}

// ---------------------------------------------------------------- tochas
import { flame, FLAME_FRAMES } from "./ruins.ts";

const IRON = { dark: "#1c1b26", mid: "#34323f", light: "#58566a" };
export const GRAVE_TORCH_SIZE = { width: 16, height: 30 } as const;

/** Poste de ferro num monte de pedras, com um cesto no alto (igual aceso ou apagado). */
function torchBody(c: PixelCanvas): void {
  // monte de pedras e osso na base
  disc(c, 8, 27, 7, 2.6, STONE[0]); disc(c, 8, 26, 6, 2.2, STONE[1]);
  rect(c, 3, 26, 3, 1, STONE[2]); rect(c, 10, 25, 3, 1, STONE[2]); rect(c, 6, 27, 4, 1, STONE[0]);
  rect(c, 11, 27, 3, 1, BONE.light); c.set(14, 26, BONE.hi);
  // poste de ferro
  rect(c, 7, 13, 2, 13, IRON.mid); rect(c, 7, 13, 1, 13, IRON.light); rect(c, 8, 13, 1, 13, IRON.dark);
  c.set(7, 19, IRON.dark); c.set(8, 22, IRON.light);
  // cesto: aro de cima, fundo em V e três garras
  rect(c, 3, 10, 10, 1, IRON.light); rect(c, 3, 11, 10, 1, IRON.mid);
  rect(c, 4, 12, 8, 1, IRON.mid); rect(c, 5, 13, 6, 1, IRON.dark);
  for (const x of [3, 8, 12]) { c.set(x, 9, IRON.mid); c.set(x, 8, IRON.light); }
}

export function graveTorchUnlit(): PixelCanvas {
  const c = new PixelCanvas(GRAVE_TORCH_SIZE.width, GRAVE_TORCH_SIZE.height);
  torchBody(c);
  rect(c, 4, 9, 8, 2, "#2a1c20"); c.set(7, 10, "#7a2a2a"); c.set(9, 9, "#5a2024"); // carvão apagado com uma brasa fraca
  outline(c, "#0b0a10"); return c;
}

export function graveTorchLit(frame: number): PixelCanvas {
  const c = new PixelCanvas(GRAVE_TORCH_SIZE.width, GRAVE_TORCH_SIZE.height);
  torchBody(c);
  rect(c, 4, 10, 8, 1, "#3a2428");
  const [dx, tall] = FLAME_FRAMES[frame % FLAME_FRAMES.length];
  flame(c, 8, 10, 8, dx, tall + 1);
  outline(c, "#0b0a10"); return c;
}
