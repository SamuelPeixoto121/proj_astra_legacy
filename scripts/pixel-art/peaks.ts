// Arte dos Picos Congelados: chão do mapa inteiro (neve, trilhas curvas, rio e
// lagos congelados irregulares, pontes, platô do chefe) e os sprites do
// cenário (pinheiros, árvores congeladas, cristais, pedras, arbustos, tocos).
// Tudo desenhado por código; a mesma execução gera sempre as mesmas imagens.
// A geometria vem de src/world/peaksLayout.ts, igual à usada pelo jogo.
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";
import {
  PEAKS_BRIDGES,
  PEAKS_LAKES,
  PEAKS_RIVER,
  PEAKS_SUMMIT_AREA,
  PEAKS_TRAILS,
  lakePolygon,
  riverLine,
  trailLine,
} from "../../src/world/peaksLayout.ts";
import { PEAKS_HEIGHT, PEAKS_WIDTH } from "../../src/config.ts";

const S = 3; // PIXEL_SCALE
export const PEAKS_GROUND_SIZE = { width: Math.ceil(PEAKS_WIDTH / S), height: Math.ceil(PEAKS_HEIGHT / S) } as const;

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };

// ---------------------------------------------------------------- paleta
const SNOW = ["#d5e2ef", "#dce8f3", "#e3edf6", "#eaf2f9"];
const SNOW_HI = "#f6fafd", SNOW_SH = "#b4c6da", SNOW_DEEP = "#93a9c4";
const ICE = { rim: "#f2f8fd", bank: "#a9c3dc", edge: "#7fb4de", shallow: "#98cbee", mid: "#b2dcf6", deep: "#cdeaf9", crack: "#f4fbff", dim: "#6ea6d0" };
const DIRT = { base: "#cbbda5", light: "#dacfbb", dark: "#b3a58e", edge: "#9fb1c6", hi: "#eef4fa" };
const WOODB = { base: "#6a5848", dark: "#40342b", deep: "#231b16", light: "#8b7766" };
const PINE = { deep: "#143238", dark: "#1d4a4c", mid: "#2b6a60", light: "#3f8c72", hi: "#62ad88" };
const ROCK = { base: "#7e8ba0", light: "#a7b4c7", dark: "#566277", deep: "#232d3d" };
const CRY = { hi: "#f2ffff", light: "#8ff0ff", mid: "#43c4ee", dark: "#2a86c4", deep: "#163f78", violet: "#a58cff", violetDark: "#5a3fc0" };

// ---------------------------------------------------------------- máscaras do chão
function chamfer(mask: Uint8Array, W: number, H: number, inside: boolean): Float32Array {
  // distância (em pixels) até o pixel mais próximo do lado oposto
  const INF = 1e6, d = new Float32Array(W * H);
  const want = inside ? 1 : 0;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] === want ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x > 0) v = Math.min(v, d[i - 1] + 1); if (y > 0) { v = Math.min(v, d[i - W] + 1); if (x > 0) v = Math.min(v, d[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 1.41); } d[i] = v; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x < W - 1) v = Math.min(v, d[i + 1] + 1); if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 1.41); if (x > 0) v = Math.min(v, d[i + W - 1] + 1.41); } d[i] = v; }
  return d;
}

function stamp(mask: Uint8Array, W: number, H: number, cx: number, cy: number, r: number): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H && (x - cx) ** 2 + (y - cy) ** 2 <= r * r) mask[y * W + x] = 1;
}

function pointInPoly(x: number, y: number, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside; }
  return inside;
}

// ---------------------------------------------------------------- chão
export function peaksGround(): PixelCanvas {
  const { width: W, height: H } = PEAKS_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(11);

  // neve base: ruído suave (manchas largas e pequenas) em 4 tons parecidos, com pontilhado
  const hash = (x: number, y: number): number => { let h = (x * 374761393 + y * 668265263 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x: number, y: number): number => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v) + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v; };
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = vnoise(x / 30, y / 30) * 0.6 + vnoise(x / 9, y / 9) * 0.3 + vnoise(x / 3, y / 3) * 0.1;
    const v = n * 3.2 + (bayer[y % 4][x % 4] / 16 - 0.5) * 0.9;
    c.set(x, y, SNOW[Math.max(0, Math.min(3, Math.round(v)))]);
  }
  for (let n = 0; n < Math.round((W * H) / 2600); n++) { // ondulações: crista clara em cima, sombra embaixo
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), rx = 5 + Math.floor(rnd() * 9), ry = 2 + Math.floor(rnd() * 3);
    disc(c, x + 1, y + 2, rx, ry, SNOW_SH); disc(c, x, y, rx, ry, "#e8f0f8"); disc(c, x - 1, y - 1, Math.max(2, rx - 3), Math.max(1, ry - 1), SNOW_HI);
  }
  for (let n = 0; n < Math.round((W * H) / 900); n++) c.set(Math.floor(rnd() * W), Math.floor(rnd() * H), "#ffffff"); // brilhos

  // platô do chefe: neve limpa e firme, com borda de pedra exposta
  const sx = PEAKS_SUMMIT_AREA.x / S, sy = PEAKS_SUMMIT_AREA.y / S, srx = PEAKS_SUMMIT_AREA.rx / S, sry = PEAKS_SUMMIT_AREA.ry / S;
  for (let y = Math.floor(sy - sry - 6); y <= sy + sry + 6; y++) for (let x = Math.floor(sx - srx - 8); x <= sx + srx + 8; x++) {
    const d = Math.hypot((x - sx) / srx, (y - sy) / sry);
    if (d > 1.05) continue;
    const wob = 1 + Math.sin(x / 7) * 0.012 + Math.sin(y / 5) * 0.012;
    const e = d / wob;
    if (e > 1) c.set(x, y, e > 1.025 ? "#3a4659" : (x + y) % 3 === 0 ? ROCK.light : ROCK.base);
    else if (e > 0.965) c.set(x, y, "#f6fafd");
    else { const t = (x * 5 + y * 3) % 7; c.set(x, y, t < 2 ? "#f3f8fc" : t < 4 ? "#edf4fa" : "#e7f0f8"); }
  }
  // paredão de pedra no lado sul do platô (altura do nível)
  for (let x = Math.floor(sx - srx - 2); x <= sx + srx + 2; x++) {
    const dx = (x - sx) / srx; if (Math.abs(dx) > 1) continue;
    const yTop = sy + sry * Math.sqrt(1 - dx * dx) * 1.0 + 1;
    for (let k = 0; k < 7; k++) { const col = k === 0 ? "#3a4659" : k > 5 ? "#2b3546" : (x + k * 2) % 5 === 0 ? ROCK.dark : (x % 7 < 3 ? ROCK.base : ROCK.dark); c.set(x, Math.round(yTop + k), col); }
  }
  // rampa de degraus de pedra no paredão (por onde a trilha principal sobe ao platô)
  { const yT = Math.round(sy + sry + 1);
    for (let k = -2; k < 11; k++) for (let x = Math.round(sx - 13); x <= Math.round(sx + 13); x++) {
      const edge = Math.abs(x - sx) > 11, step = (k + 2) % 3;
      c.set(x, yT + k, edge ? "#3a4659" : step === 0 ? "#dfe9f4" : step === 1 ? "#bccbdd" : "#9fb2c9");
    } }
  // sombra suave do paredão na neve
  for (let x = Math.floor(sx - srx); x <= sx + srx; x++) { const dx = (x - sx) / srx; if (Math.abs(dx) > 1) continue; const y0 = Math.round(sy + sry * Math.sqrt(1 - dx * dx) + 8); for (let k = 0; k < 4; k++) { const cur = c.get(x, y0 + k); if (cur) c.set(x, y0 + k, mix(cur, "#8aa0bd", 0.35 - k * 0.08)); } }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; c.set(Math.round(sx + Math.cos(a) * srx * (0.35 + r * 0.14)), Math.round(sy + Math.sin(a) * sry * (0.35 + r * 0.14)), "#c9d9ea"); } // anéis gravados na neve

  // gelo: rio + lagos
  const ice = new Uint8Array(W * H);
  const river = riverLine();
  river.forEach((p, i) => { const r = (PEAKS_RIVER.width / 2 / S) * (1 + Math.sin(i / 9) * 0.13); stamp(ice, W, H, p.x / S, p.y / S, r); });
  for (const lake of PEAKS_LAKES) {
    const poly = lakePolygon(lake).map((p) => ({ x: p.x / S, y: p.y / S }));
    const x0 = Math.floor(Math.min(...poly.map((p) => p.x))), x1 = Math.ceil(Math.max(...poly.map((p) => p.x)));
    const y0 = Math.floor(Math.min(...poly.map((p) => p.y))), y1 = Math.ceil(Math.max(...poly.map((p) => p.y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H && pointInPoly(x + 0.5, y + 0.5, poly)) ice[y * W + x] = 1;
  }
  const inDist = chamfer(ice, W, H, true), outDist = chamfer(ice, W, H, false);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (ice[i]) {
      const d = inDist[i];
      let col = d <= 1 ? ICE.edge : d <= 2.6 ? ICE.shallow : d <= 6 ? ICE.mid : ICE.deep;
      if (d > 2.6 && ((x * 7 + y * 13) % 11 === 0)) col = mix(col, "#ffffff", 0.5);
      if (d > 1 && ((x + y) % 23 === 0 && rnd() < 0.5)) col = ICE.dim;
      c.set(x, y, col);
    } else if (outDist[i] <= 1.5) {
      c.set(x, y, y < H - 1 && ice[(y + 1) * W + x] ? ICE.rim : outDist[i] <= 1 ? ICE.bank : SNOW_HI); // margem: neve alta na borda e sombra do barranco
    } else if (outDist[i] <= 2.6 && rnd() < 0.5) c.set(x, y, SNOW_HI);
  }
  // rachaduras e riscos de luz no gelo
  for (let n = 0; n < 340; n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
    if (!ice[y * W + x] || inDist[y * W + x] < 5) continue;
    const len = 3 + Math.floor(rnd() * 7), dy = rnd() < 0.5 ? -1 : 1;
    for (let k = 0; k < len; k++) { const px = x + k, py = y + Math.round(k * 0.3 * dy); if (ice[py * W + px] && inDist[py * W + px] > 2) c.set(px, py, ICE.crack); }
  }

  // trilhas pisadas (por cima da neve, nunca do gelo)
  const trail = new Uint8Array(W * H), trailEdge = new Uint8Array(W * H);
  for (const t of PEAKS_TRAILS) {
    trailLine(t.id).forEach((p, i) => {
      const r = (t.width / 2 / S) * (1 + Math.sin(i / 5 + t.width) * 0.12);
      stamp(trailEdge, W, H, p.x / S, p.y / S, r + 1.6);
      stamp(trail, W, H, p.x / S, p.y / S, r);
    });
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (ice[i]) continue;
    if (trail[i]) {
      let col = DIRT.base;
      const n = (x * 3 + y * 5) % 9;
      if (n === 0) col = DIRT.light; else if (n === 4) col = DIRT.dark;
      if (rnd() < 0.05) col = DIRT.light;
      if (!trail[i - W] && y > 0) col = DIRT.dark; // beirada de cima na sombra
      c.set(x, y, col);
    } else if (trailEdge[i]) c.set(x, y, y > 0 && trail[i - W] ? DIRT.edge : y < H - 1 && trail[i + W] ? DIRT.hi : DIRT.edge);
  }
  for (let n = 0; n < 700; n++) { // pedrinhas e pegadas na trilha
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
    if (trail[y * W + x] && !ice[y * W + x]) { c.set(x, y, rnd() < 0.5 ? "#8e8c96" : DIRT.dark); if (rnd() < 0.3) c.set(x + 1, y, "#8e8c96"); }
  }

  // pontes de madeira onde as trilhas cruzam o rio
  for (const b of PEAKS_BRIDGES) {
    const bx = Math.round(b.x / S - b.width / S / 2), by = Math.round(b.y / S - b.height / S / 2), bw = Math.round(b.width / S), bh = Math.round(b.height / S);
    rect(c, bx - 1, by + 2, bw + 2, bh, "#2a2018"); // sombra na água
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) c.set(bx + i, by + j, j % 3 === 2 ? "#4a3626" : (i * 7 + j) % 5 === 0 ? "#a88460" : "#8d6c4a");
    rect(c, bx - 1, by, 2, bh, "#4a3626"); rect(c, bx + bw - 1, by, 2, bh, "#4a3626"); // corrimãos
    for (let j = 0; j < bh; j += 8) { rect(c, bx - 2, by + j, 3, 3, "#33261b"); rect(c, bx + bw - 1, by + j, 3, 3, "#33261b"); }
    for (let i = 0; i < bw; i++) { c.set(bx + i, by, "#e8f0f8"); c.set(bx + i, by + bh - 1, "#e8f0f8"); }
  }
  return c;
}

// ---------------------------------------------------------------- pinheiros (6 tipos)
export function pine(seed: number, kind: number): PixelCanvas {
  const rnd = seededRandom(seed * 31 + kind);
  const T = [{ h: 46, tiers: 5, w: 30 }, { h: 40, tiers: 4, w: 26 }, { h: 54, tiers: 6, w: 30 }, { h: 34, tiers: 4, w: 24 }, { h: 44, tiers: 5, w: 28 }, { h: 58, tiers: 6, w: 32 }][kind % 6];
  const W = T.w + 6, H = T.h + 8, cx = Math.floor(W / 2), base = H - 3;
  const c = new PixelCanvas(W, H);
  rect(c, cx - 1, base - 7, 3, 7, WOODB.base); rect(c, cx + 1, base - 7, 1, 7, WOODB.dark);
  const tierH = (T.h - 6) / T.tiers;
  for (let i = 0; i < T.tiers; i++) {
    const t = i / (T.tiers - 1);
    const bottom = Math.round(base - 5 - i * tierH * 0.78), top = Math.round(bottom - tierH * 1.75), half = (T.w / 2) * (1 - t * 0.78) + 1;
    for (let y = top; y <= bottom; y++) {
      const f = (y - top) / (bottom - top || 1), hw = Math.max(0.6, half * Math.pow(f, 0.85) + (rnd() - 0.5) * 1.6 * f);
      for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) {
        const side = (x - cx) / (hw || 1);
        let col = side < -0.35 ? PINE.light : side > 0.35 ? PINE.dark : PINE.mid;
        if (y >= bottom - 1) col = PINE.deep; // sombra do próprio galho
        else if (rnd() < 0.08) col = side > 0 ? PINE.deep : PINE.hi;
        // neve acumulada: mais na parte de cima do galho e no lado da luz (esquerda)
        const snowy = f < 0.5 - side * 0.25 + (rnd() - 0.5) * 0.35 && f > 0.06;
        if (snowy) col = side > 0.45 ? SNOW_SH : side > 0.1 ? "#dce8f3" : SNOW_HI;
        c.set(x, y, col);
      }
      // pontas dos galhos pingando neve
      if (y === bottom - 1 && rnd() < 0.8) { c.set(Math.round(cx - half), y + 1, SNOW_HI); c.set(Math.round(cx + half), y + 1, SNOW_SH); }
    }
  }
  rect(c, cx - 5, base - 1, 11, 1, SNOW_SH); rect(c, cx - 3, base, 7, 1, SNOW_HI); // montinho de neve no pé
  outline(c, "#10242c"); return c;
}

// ---------------------------------------------------------------- árvores congeladas (3 tipos)
export function frozenTree(seed: number, kind: number): PixelCanvas {
  const rnd = seededRandom(seed * 17 + kind), W = 44, H = 58, c = new PixelCanvas(W, H), cx = 22, base = H - 4;
  const seg = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = (w0 + (w1 - w0) * t) / 2; for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) if (j * j + k * k <= r * r + 0.3) c.set(Math.round(x + j), Math.round(y + k), WOODB.base); }
  };
  const tips: [number, number][] = [];
  const br = (x: number, y: number, a: number, len: number, wd: number, dep: number): void => {
    let bx = x, by = y, an = a;
    for (let i = 1; i <= 6; i++) { an += (rnd() - 0.5) * 0.6; const nx = bx + Math.cos(an) * len / 6, ny = by + Math.sin(an) * len / 6; seg(bx, by, nx, ny, wd * (1 - i / 6 * 0.5) + 0.6, wd * (1 - (i + 1) / 6 * 0.5) + 0.6); bx = nx; by = ny; if (dep > 0 && i === 3) br(bx, by, an + (rnd() < 0.5 ? -0.8 : 0.8), len * 0.6, wd * 0.6, dep - 1); }
    tips.push([bx, by]);
  };
  const lean = [0, 5, -4][kind % 3], trunk = [26, 20, 30][kind % 3];
  let px = cx, py = base;
  for (let i = 1; i <= 12; i++) { const t = i / 12, x = cx + Math.sin(t * 3 + kind) * 2 + lean * t, y = base - t * trunk; seg(px, py, x, y, 7 - 3 * t, 7 - 3 * (t + 1 / 12)); px = x; py = y; }
  br(px, py, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 12, 3.4, 2);
  for (let f = 0; f < 3; f++) br(px, py + 4 + f * 6, f % 2 ? -0.35 - rnd() * 0.4 : -Math.PI + 0.35 + rnd() * 0.4, 11 + rnd() * 7, 3, 2);
  const m = new PixelCanvas(W, H); for (let i = 0; i < c.data.length; i++) m.data[i] = c.data[i];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m.get(x, y)) continue;
    if (!m.get(x, y - 1)) c.set(x, y, SNOW_HI); // geada por cima de cada galho
    else if (!m.get(x - 1, y)) c.set(x, y, WOODB.light); else if (!m.get(x + 1, y)) c.set(x, y, WOODB.deep); else if (rnd() < 0.1) c.set(x, y, WOODB.dark);
  }
  for (const [x, y] of tips) { if (rnd() < 0.7) { const sx = Math.round(x), len = 2 + Math.floor(rnd() * 5); for (let k = 0; k < len; k++) c.set(sx, Math.round(y) + 1 + k, k === len - 1 ? "#ffffff" : "#bfe6fa"); } } // pingentes
  rect(c, cx - 6, base, 13, 1, SNOW_SH); rect(c, cx - 4, base - 1, 9, 1, SNOW_HI);
  outline(c, "#1b2230"); return c;
}

// ---------------------------------------------------------------- cristais (4 tipos)
function shard(c: PixelCanvas, x: number, base: number, w: number, h: number, lean: number, col: { l: string; m: string; d: string }): void {
  for (let y = 0; y < h; y++) {
    const f = y / h, half = (w / 2) * (1 - Math.pow(f, 1.6) * 0.92), cxx = x + lean * f;
    for (let i = Math.round(-half); i <= Math.round(half); i++) {
      const side = i / (half || 1);
      c.set(Math.round(cxx + i), base - y, side < -0.3 ? col.l : side > 0.35 ? col.d : col.m);
    }
  }
  c.set(Math.round(x + lean), base - h, CRY.hi); c.set(Math.round(x + lean * 0.6), base - Math.round(h * 0.7), CRY.hi);
}
export function crystal(kind: number): PixelCanvas {
  const W = [16, 22, 32, 24][kind], H = [18, 26, 36, 30][kind], c = new PixelCanvas(W, H), cx = Math.floor(W / 2);
  const cyan = { l: CRY.light, m: CRY.mid, d: CRY.dark }, vio = { l: "#c9bbff", m: CRY.violet, d: CRY.violetDark };
  const b = H - 3;
  if (kind === 0) shard(c, cx, b, 6, 13, 1, cyan);
  else if (kind === 1) { shard(c, cx - 4, b, 6, 12, -3, cyan); shard(c, cx + 3, b, 7, 19, 1, cyan); }
  else if (kind === 2) { shard(c, cx - 9, b, 6, 14, -4, cyan); shard(c, cx + 8, b, 6, 15, 4, cyan); shard(c, cx - 3, b, 9, 24, -1, cyan); shard(c, cx + 3, b, 8, 31, 2, cyan); shard(c, cx + 1, b, 5, 18, 0, vio); }
  else { shard(c, cx - 5, b, 7, 16, -2, vio); shard(c, cx + 4, b, 8, 24, 2, vio); shard(c, cx, b, 5, 13, 0, cyan); }
  for (let i = -Math.floor(W / 2) + 1; i < W / 2 - 1; i++) { c.set(cx + i, H - 2, SNOW_HI); if (i % 2) c.set(cx + i, H - 3, SNOW_SH); }
  outline(c, CRY.deep); return c;
}

// ---------------------------------------------------------------- pedras (4)
export function rock(seed: number): PixelCanvas {
  const rnd = seededRandom(seed * 13), W = [22, 28, 18, 32][seed % 4], H = [16, 20, 14, 22][seed % 4], c = new PixelCanvas(W, H);
  const cx = W / 2, cy = H - 6;
  for (let y = 0; y < H - 2; y++) for (let x = 0; x < W; x++) {
    const nx = (x - cx) / (W / 2), ny = (y - cy) / (H * 0.55), d = nx * nx + ny * ny + (rnd() - 0.5) * 0.08;
    if (d > 1 || y > cy + 4) continue;
    const lit = nx * -0.6 + ny * -0.5;
    c.set(x, y, lit > 0.35 ? ROCK.light : lit > -0.15 ? ROCK.base : ROCK.dark);
  }
  for (let y = 0; y < H - 2; y++) for (let x = 0; x < W; x++) { // neve no topo
    const cur = c.get(x, y); if (!cur) continue;
    const nx = (x - cx) / (W / 2); if (y < cy - H * 0.22 + nx * 2 + (rnd() - 0.5) * 2.4) c.set(x, y, nx > 0.4 ? SNOW_SH : SNOW_HI);
  }
  rect(c, 2, H - 3, W - 4, 1, SNOW_SH); rect(c, 4, H - 2, W - 8, 1, SNOW_HI);
  outline(c, ROCK.deep); return c;
}

// ---------------------------------------------------------------- arbustos de geada (3), toco e montes de neve
export function frostBush(seed: number): PixelCanvas {
  const rnd = seededRandom(seed * 7), c = new PixelCanvas(22, 14);
  disc(c, 11, 9, 9, 5, PINE.dark); disc(c, 7, 7, 6, 4, PINE.mid); disc(c, 14, 8, 5, 4, PINE.mid);
  for (let n = 0; n < 16; n++) { const x = 3 + Math.floor(rnd() * 16), y = 3 + Math.floor(rnd() * 8); if (c.get(x, y)) c.set(x, y, rnd() < 0.5 ? PINE.light : PINE.deep); }
  disc(c, 9, 5, 6, 2, SNOW_HI); disc(c, 15, 6, 3, 1.5, "#dce8f3");
  if (seed % 3 === 0) { c.set(6, 8, "#d94a5a"); c.set(13, 6, "#d94a5a"); c.set(17, 9, "#d94a5a"); }
  outline(c, "#10242c"); return c;
}
export function stump(): PixelCanvas {
  const c = new PixelCanvas(18, 16);
  rect(c, 4, 6, 10, 8, WOODB.base); rect(c, 4, 6, 3, 8, WOODB.light); rect(c, 11, 6, 3, 8, WOODB.dark);
  disc(c, 9, 5, 6, 2.4, "#a98b6a"); disc(c, 9, 5, 3.4, 1.4, "#c4a784"); disc(c, 7, 4, 5, 1.6, SNOW_HI);
  rect(c, 2, 14, 14, 1, SNOW_SH); outline(c, WOODB.deep); return c;
}
export function mound(seed: number): PixelCanvas {
  const rnd = seededRandom(seed * 5), c = new PixelCanvas(24, 10), w = 9 + (seed % 3) * 2;
  disc(c, 12, 6, w, 3, SNOW_SH); disc(c, 11, 5, w - 1, 3, "#e8f0f8"); disc(c, 9, 4, w - 4, 2, SNOW_HI);
  for (let i = 0; i < 5; i++) c.set(4 + Math.floor(rnd() * 16), 3 + Math.floor(rnd() * 4), "#ffffff");
  return c;
}
