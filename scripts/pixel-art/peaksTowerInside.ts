// Torre dos Picos por dentro: a escada em espiral (vista de cima, meio de lado)
// e o mirante no alto, com a vila bem pequena lá embaixo.
import { PixelCanvas } from "./canvas.ts";
import { rect, disc, poly, hash, mix } from "./peaksFurniture.ts";
import { STAIRS, TOP, TOWER_ROOM } from "../../src/world/peaksTowerData.ts";

const ST = { deep: "#232b40", dark: "#3a4660", mid: "#56668a", light: "#7a8cb2", hi: "#a3b6d8" };
const W = TOWER_ROOM.width, H = TOWER_ROOM.height;

function stoneAt(x: number, y: number, bw: number, bh: number, light: number): string {
  const course = Math.floor(y / bh), u = x + (course % 2) * (bw / 2);
  const joint = y % bh === 0 || Math.floor(u) % bw === 0;
  return joint ? mix(ST.dark, ST.deep, 0.35) : mix(ST.mid, ST.hi, Math.max(0, Math.min(1, hash(Math.floor(u / bw), course) * 0.5 + light)));
}

const ring = (theta: number, rx: number, ry: number, lift: number): [number, number] => [STAIRS.cx + rx * Math.cos(theta), STAIRS.cy + ry * Math.sin(theta) - lift];

const ln = (c: PixelCanvas, x0: number, y0: number, x1: number, y1: number, col: string): void => {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) c0(c, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), col);
};

/** Pedra de bloco: cor própria por bloco, quina clara em cima/esquerda, sombra embaixo/direita. */
function blockStone(x: number, y: number, bw: number, bh: number, shade: number, seed: number): string {
  const course = Math.floor(y / bh), off = (course % 2) * (bw / 2) + hash(course, seed) * bw * 0.6;
  const u = Math.floor(x + off), bx = Math.floor(u / bw), lx = u - bx * bw, ly = y - course * bh;
  if (lx === 0 || ly === 0) return mix(ST.deep, "#0a0e1a", 0.45);
  const id = hash(bx, course * 7 + seed);
  let c = mix(mix(ST.dark, ST.mid, 0.15 + id * 0.6), ST.hi, Math.max(0, shade) * 0.5);
  if (ly === 1 || lx === 1) c = mix(c, ST.hi, 0.3);
  if (ly === bh - 1 || lx === bw - 1) c = mix(c, "#10162a", 0.32);
  const r = hash(x * 3 + seed, y);
  if (r < 0.07) c = mix(c, "#0a0e1a", 0.2); else if (r > 0.96) c = mix(c, "#ffffff", 0.14);
  return c;
}

/** Laje do piso: pedras irregulares (pontos sorteados, a junta é a fronteira entre eles). */
function flagAt(x: number, y: number): string {
  const cw = 22, ch = 9, gx = Math.floor(x / cw), gy = Math.floor(y / ch);
  let best = 1e9, second = 1e9, id = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const px = (gx + dx + 0.1 + hash(gx + dx, gy + dy) * 0.8) * cw, py = (gy + dy + 0.1 + hash(gy + dy, gx + dx + 50) * 0.8) * ch;
    const d = Math.hypot(x - px, (y - py) * 2.2);
    if (d < best) { second = best; best = d; id = hash(gx + dx, (gy + dy) * 5); } else if (d < second) second = d;
  }
  if (second - best < 2.2) return ST.deep;
  let col = mix(mix(ST.dark, ST.mid, id * 0.7), "#0a0e1a", 0.22);
  if (second - best < 3.6) col = mix(col, ST.hi, 0.18);
  return hash(x, y) < 0.08 ? mix(col, "#0a0e1a", 0.2) : col;
}

function glowWall(c: PixelCanvas, gx: number, gy: number, r: number, color: string, k: number): void {
  for (let y = Math.max(0, Math.floor(gy - r)); y <= gy + r && y < c.height; y++) for (let x = Math.max(0, Math.floor(gx - r)); x <= gx + r && x < c.width; x++) {
    const d = Math.hypot(x - gx, (y - gy) * 1.2) / r, cur = c.get(x, y);
    if (d < 1 && typeof cur === "string") c.set(x, y, mix(cur, color, k * (1 - d) ** 2));
  }
}

function archWindow(c: PixelCanvas, sx: number, sy: number): void {
  const R = 8, h = 30;
  const inside = (x: number, y: number, r: number): boolean => Math.abs(x - sx) <= r && (y >= sy + r || Math.hypot(x - sx, y - (sy + r)) <= r) && y <= sy + h;
  for (let y = sy - 1; y <= sy + h + 3; y++) for (let x = sx - R - 3; x <= sx + R + 3; x++) {
    if (inside(x, y, R + 2)) c0(c, x, y, blockStone(x, y, 5, 4, 0.5, 31));
    if (inside(x, y, R - 2)) c0(c, x, y, mix("#8cc4ff", "#eaf6ff", (y - sy) / h));
  }
  rect(c, sx, sy + 4, 1, h - 4, ST.dark); rect(c, sx - R + 2, sy + 16, R * 2 - 3, 1, ST.dark);
  rect(c, sx - R - 3, sy + h, R * 2 + 7, 3, ST.hi); rect(c, sx - R - 3, sy + h + 3, R * 2 + 7, 1, ST.deep);
  glowWall(c, sx, sy + h + 6, 30, "#bfe0ff", 0.16);
}

function torch(c: PixelCanvas, sx: number, sy: number): void {
  glowWall(c, sx, sy, 34, "#ffb060", 0.4);
  rect(c, sx - 1, sy + 8, 3, 12, "#2a1f18"); rect(c, sx - 3, sy + 7, 7, 3, "#1c1c28"); rect(c, sx - 4, sy + 4, 9, 4, "#4a3a30"); rect(c, sx - 3, sy + 3, 7, 1, "#6a5848");
  poly(c, [[sx - 4, sy + 4], [sx - 3, sy - 4], [sx, sy - 12], [sx + 3, sy - 4], [sx + 4, sy + 4]], "#ff8a20");
  poly(c, [[sx - 2, sy + 3], [sx - 1, sy - 3], [sx, sy - 9], [sx + 2, sy - 3], [sx + 2, sy + 3]], "#ffc850");
  poly(c, [[sx - 1, sy + 2], [sx, sy - 5], [sx + 1, sy + 2]], "#fff4b0");
}

function barrel(c: PixelCanvas, bx: number, by: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) {
    const k = Math.sin((j / (h - 1)) * Math.PI), ww = Math.round(w * (0.82 + 0.18 * k)), x0 = Math.round(bx - ww / 2);
    for (let i = 0; i < ww; i++) { const t = i / (ww - 1); c0(c, x0 + i, by + j, mix(i % 3 === 0 ? "#4a3220" : "#6a4a30", t < 0.4 ? "#a88458" : "#2a1c12", t < 0.4 ? 0.3 - t * 0.5 : (t - 0.4) * 0.8)); }
  }
  for (const hy of [3, h - 5]) { rect(c, bx - Math.round(w * 0.5), by + hy, w, 2, "#242634"); rect(c, bx - Math.round(w * 0.5), by + hy, w, 1, "#6a6e86"); }
  disc(c, bx, by + 1, w * 0.42, 2.2, "#3a2818"); disc(c, bx, by, w * 0.42, 2.2, "#9a7a54"); disc(c, bx - 1, by - 0.5, w * 0.26, 1.2, "#b89868");
}

/** Corrimão de ferro: balaústres, mourões com bola e a barra por cima. */
function railing(c: PixelCanvas, pts: { p: [number, number]; post: boolean }[]): void {
  for (const { p, post } of pts) {
    const x = Math.round(p[0]), y = Math.round(p[1]);
    if (post) { rect(c, x - 1, y - 15, 3, 16, "#1c2030"); rect(c, x - 1, y - 15, 1, 15, "#6a728c"); disc(c, x, y - 16, 2.4, 2.4, "#2a2e44"); c0(c, x - 1, y - 17, "#9aa2bc"); }
    else { rect(c, x, y - 11, 1, 12, "#1c2030"); c0(c, x - 1, y - 8, "#4a5270"); }
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i].p, [x1, y1] = pts[i + 1].p;
    ln(c, x0, y0 - 11, x1, y1 - 11, "#1c2030"); ln(c, x0, y0 - 12, x1, y1 - 12, "#2a2e44"); ln(c, x0, y0 - 13, x1, y1 - 13, "#7a82a0");
  }
}

/** Desenha os degraus de trás (front=false) ou da frente (front=true), com o corrimão. */
function steps(c: PixelCanvas, front: boolean): void {
  const { rxIn, ryIn, rxOut, ryOut, turns, rise, steps: N } = STAIRS;
  const dl = (rise * turns) / N, thick = 6, down = 9;
  const rail: { p: [number, number]; post: boolean }[] = [];
  for (let k = 0; k < N; k++) {
    const a = Math.PI / 2 + (k / N) * turns * Math.PI * 2, b = Math.PI / 2 + ((k + 1) / N) * turns * Math.PI * 2, m = (a + b) / 2;
    if ((Math.sin(m) >= 0) !== front) continue;
    const lift = dl * (k + 0.5);
    const i0 = ring(a, rxIn, ryIn, lift), o0 = ring(a, rxOut, ryOut, lift), o1 = ring(b, rxOut, ryOut, lift), i1 = ring(b, rxIn, ryIn, lift);
    const sh = -Math.cos(m) * 0.5 + 0.5;
    const tread = mix(mix(ST.mid, ST.hi, 0.2 + 0.45 * sh), k % 2 ? "#e8f0fc" : "#34406a", k % 2 ? 0.1 : 0.16);
    const side = mix(ST.dark, ST.mid, 0.2 + 0.35 * sh);
    const e0 = front ? o0 : i0, e1 = front ? o1 : i1;
    // lateral da laje (parede da escada): blocos
    poly(c, [e0, e1, [e1[0], e1[1] + down], [e0[0], e0[1] + down]], side);
    ln(c, e0[0], e0[1] + down, e1[0], e1[1] + down, "#0a0e1a"); ln(c, e0[0], e0[1] + 1, e1[0], e1[1] + 1, mix(side, ST.hi, 0.3));
    ln(c, e0[0], e0[1], e0[0], e0[1] + down, ST.deep);
    // espelho (frente do degrau) e piso
    poly(c, [i0, o0, [o0[0], o0[1] + thick], [i0[0], i0[1] + thick]], mix(tread, "#141a34", 0.42));
    poly(c, [i0, o0, o1, i1], tread);
    ln(c, i0[0], i0[1], o0[0], o0[1], mix(tread, "#ffffff", 0.45)); ln(c, i0[0], i0[1] + thick, o0[0], o0[1] + thick, ST.deep);
    
    // gasto no meio, manchas e rachaduras
    const lerp = (p: [number, number], q: [number, number], f: number): [number, number] => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    for (let q = 0; q < 22; q++) {
      const u = hash(k, q * 3 + 1), v = hash(k, q * 3 + 2), pt = lerp(lerp(i0, o0, v), lerp(i1, o1, v), u);
      c0(c, Math.round(pt[0]), Math.round(pt[1]), q % 3 === 0 ? mix(tread, "#ffffff", 0.25) : mix(tread, "#141a34", 0.28));
    }
    if (hash(k, 77) < 0.4) { const p0 = lerp(lerp(i0, o0, 0.3), lerp(i1, o1, 0.3), hash(k, 78) * 0.6 + 0.1); for (let i = 0; i < 7; i++) c0(c, Math.round(p0[0] + i), Math.round(p0[1] + ((i * 5) % 3) - 1), "#252c4a"); }
    if (hash(k, 91) < 0.25) { const p0 = lerp(lerp(i0, o0, 0.6), lerp(i1, o1, 0.6), 0.5); rect(c, Math.round(p0[0]), Math.round(p0[1]), 3, 1, mix(tread, "#5a7a5c", 0.5)); }
    if (hash(k, 3) < 0.35) { const p0 = lerp(lerp(i0, o0, 0.8), lerp(i1, o1, 0.8), 0.3 + hash(k, 5) * 0.4); rect(c, Math.round(p0[0]), Math.round(p0[1]), 4, 1, "#dcecfa"); }
    rail.push({ p: ring((a + b) / 2, rxOut + 1, ryOut + 1, lift), post: k % 5 === 0 });
  }
  if (rail.length) railing(c, rail);
}

/** Quadros: [fundo (parede, chão, degraus de trás), pilar com a portinha, degraus da frente]. */
export function towerStairs(): PixelCanvas[] {
  const { cx, cy, rxIn, ryIn } = STAIRS;
  const bg = new PixelCanvas(W, H), pillar = new PixelCanvas(W, H), front = new PixelCanvas(W, H);
  const RX = 124, RY = 44;
  for (let x = 0; x < W; x++) {
    const e = (x - cx) / RX;
    if (Math.abs(e) > 1) continue;
    const f = Math.sqrt(1 - e * e), top = cy - RY * f, bottom = cy + RY * f;
    for (let y = 0; y < H; y++) {
      if (y < top - 4) { // parede de blocos, mais escura no teto e nas bordas
        let col = blockStone(x, y, 14, 8, 0.35 - Math.abs(e) * 0.5, 3);
        if (hash(x >> 3, y >> 2) > 0.93 && y > 60) col = mix(col, "#3a5a44", 0.25); // musgo
        col = mix(col, ST.deep, Math.max(0, Math.abs(e) - 0.5) * 1.1);
        c0(bg, x, y, mix(col, "#05070c", 0.15 + Math.max(0, 1 - y / 70) * 0.5));
      } else if (y < top) { c0(bg, x, y, y === Math.floor(top) - 1 ? ST.deep : mix(ST.light, ST.dark, 0.4)); } // rodapé
      else if (y <= bottom) c0(bg, x, y, mix(flagAt(x, y), "#05070c", Math.abs(e) * 0.3 + Math.max(0, 1 - (bottom - y) / 8) * 0.0));
    }
  }
  // meio-fio de pedra na frente do piso (a saída fica aberta)
  for (let x = 0; x < W; x++) {
    const e = (x - cx) / RX;
    if (Math.abs(e) > 1 || Math.abs(x - cx) < 34) continue;
    const b = Math.round(cy + RY * Math.sqrt(1 - e * e));
    for (let j = 0; j < 9; j++) c0(bg, x, b + j, j === 0 ? mix(ST.hi, "#ffffff", 0.2) : blockStone(x, b + j, 12, 4, 0.2 - Math.abs(e) * 0.2, 9));
    c0(bg, x, b + 9, "#05070c");
  }
  // saída: portal em arco aberto para a neve
  for (let y = 124; y < H; y++) for (let x = cx - 32; x <= cx + 32; x++) {
    const dx = x - cx, inArch = Math.abs(dx) <= 26 && (y >= 138 || Math.hypot(dx, y - 138) <= 26);
    if (!inArch) { if (Math.abs(dx) <= 32 && (y >= 138 || Math.hypot(dx, y - 138) <= 32)) c0(bg, x, y, stoneAt(x, y, 8, 6, 0.15 - Math.abs(dx) * 0.004)); continue; }
    const f = Math.min(1, (y - 124) / 46);
    c0(bg, x, y, y < 150 ? mix("#bcd4f0", "#e8f2ff", f) : mix("#dce8f6", "#f4f9ff", (y - 150) / 20));
  }
  for (const [px, py, h] of [[cx - 15, 152, 14], [cx + 12, 154, 11], [cx + 2, 150, 8]] as const) { poly(bg, [[px - 4, py + 6], [px, py - h], [px + 4, py + 6]], "#3a6a64"); poly(bg, [[px - 3, py + 2], [px, py - h + 5], [px + 3, py + 2]], "#2a5450"); c0(bg, px, py - h, "#ffffff"); }
  for (let i = 0; i < 40; i++) c0(bg, cx - 24 + Math.floor(hash(i, 8) * 49), 142 + Math.floor(hash(i, 9) * 28), "#ffffff");
  for (const sx of [cx - 32, cx + 31]) rect(bg, sx, 128, 2, 42, ST.deep);
  for (let x = cx - 30; x <= cx + 30; x += 6) { const y = 124 + Math.round(((x - cx) / 30) ** 2 * 10); rect(bg, x, y, 3, 3, i2(x)); }
  rect(bg, cx - 34, 168, 68, 2, "#e8f2ff");
  // janelas em arco, tochas acesas e cristais de gelo
  for (const sx of [38, 262]) archWindow(bg, sx, 38);
  for (const sx of [58, 242]) torch(bg, sx, 26);
  for (const [x, y, h] of [[62, 112, 12], [70, 117, 7], [236, 112, 12], [228, 118, 7]] as const) { poly(bg, [[x - 3, y], [x, y - h], [x + 3, y]], "#8ec8ee"); poly(bg, [[x, y - h], [x + 3, y], [x, y]], "#4a90d8"); poly(bg, [[x - 3, y], [x, y - h], [x - 1, y]], "#cfe8f8"); }
  // barris, caixote e lampião no chão
  barrel(bg, 262, 110, 13, 16); barrel(bg, 248, 117, 11, 14);
  rect(bg, 34, 108, 14, 11, "#6a4a30"); rect(bg, 34, 108, 14, 2, "#9a7a54"); rect(bg, 34, 116, 14, 3, "#3a2818"); ln(bg, 34, 110, 47, 117, "#3a2818"); ln(bg, 47, 110, 34, 117, "#3a2818"); rect(bg, 33, 108, 1, 11, "#2a1c12"); rect(bg, 48, 108, 1, 11, "#2a1c12");
  rect(bg, 54, 118, 6, 7, "#2a2a3a"); rect(bg, 55, 119, 4, 5, "#ffc875"); rect(bg, 56, 120, 2, 2, "#fff4b0"); rect(bg, 54, 117, 6, 1, "#4a4a5a"); glowWall(bg, 57, 121, 18, "#ffb060", 0.5);
  steps(bg, false);

  // pilar central: blocos curvos, faixas de pedra, correntes e a portinha do topo
  for (let x = cx - rxIn; x <= cx + rxIn; x++) {
    const e = (x - cx) / rxIn, bottom = cy + ryIn * Math.sqrt(Math.max(0, 1 - e * e)), u = Math.asin(Math.max(-1, Math.min(1, e))) * rxIn + 80;
    for (let y = 0; y <= bottom; y++) {
      let col = blockStone(u, y, 12, 7, 0.4 - (e + 1) * 0.3, 5);
      if (e > 0.1) col = mix(col, ST.deep, 0.15 + e * 0.5);
      c0(pillar, x, y, mix(col, "#05070c", Math.max(0, (50 - y) / 50) * 0.4));
    }
  }
  for (const by of [62, 84]) { rect(pillar, cx - rxIn, by, rxIn * 2 + 1, 3, "#4a5470"); rect(pillar, cx - rxIn, by, rxIn * 2 + 1, 1, ST.hi); rect(pillar, cx - rxIn, by + 3, rxIn * 2 + 1, 1, ST.deep); }
  for (const chx of [cx - 20, cx + 21]) for (let y = 48; y < 80; y += 3) { rect(pillar, chx - (y % 6 === 0 ? 1 : 0), y, 2, 3, "#8a8ea4"); c0(pillar, chx, y, "#d0d4e4"); }
  // portinha de madeira em arco, com moldura de pedra, ferragens e cadeado
  const door = (x: number, y: number, r: number): boolean => Math.abs(x - cx) <= r && (y >= 18 || Math.hypot(x - cx, y - 18) <= r) && y <= 46;
  for (let y = 0; y <= 48; y++) for (let x = cx - 18; x <= cx + 18; x++) {
    if (door(x, y, 17)) c0(pillar, x, y, blockStone(x, y, 5, 4, 0.5, 21));
    if (door(x, y, 13)) c0(pillar, x, y, "#161024");
    if (door(x, y, 12)) c0(pillar, x, y, ((x - cx + 12) % 4 === 0) ? "#4a3220" : ((x - cx + 12) % 4 === 1 ? "#8a6a48" : "#6a4a30"));
  }
  for (const by of [24, 38]) { rect(pillar, cx - 12, by, 25, 2, "#2a2a3a"); rect(pillar, cx - 12, by, 25, 1, "#5a5e78"); }
  rect(pillar, cx - 12, 22, 3, 6, "#2a2a3a"); rect(pillar, cx + 10, 22, 3, 6, "#2a2a3a");
  rect(pillar, cx + 6, 30, 4, 5, "#d4a840"); rect(pillar, cx + 7, 28, 2, 3, "#9a9ab0"); c0(pillar, cx + 7, 32, "#3a2a10"); disc(pillar, cx + 4, 31, 1.6, 1.6, "#3a3a4a");
  rect(pillar, cx - 17, 47, 35, 2, ST.hi); rect(pillar, cx - 17, 49, 35, 1, ST.deep); rect(pillar, cx - 11, 8, 22, 1, "#7a98b8");
  steps(front, true);
  return [bg, pillar, front];
}

const i2 = (x: number): string => (x % 12 === 0 ? ST.hi : ST.light);
function c0(c: PixelCanvas, x: number, y: number, col: string): void { if (x >= 0 && y >= 0 && x < c.width && y < c.height) c.set(x, y, col); }

// ------------------------------------------------------------------ mirante
function vnoise(x: number, y: number, s: number): number {
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Quadros: [mundo lá embaixo + plataforma, parapeito da frente, vento (neblina), baú]. */
export function towerTop(): PixelCanvas[] {
  const bg = new PixelCanvas(W, H), front = new PixelCanvas(W, H), mist = new PixelCanvas(W, H), chest = new PixelCanvas(W, H), flag = new PixelCanvas(W, H);
  const { cx, cy } = TOP;
  // (o mundo lá embaixo é o mapa real, colocado pelo jogo atrás desta arte)
  // parede da torre descendo sob a plataforma: pedra maciça, janelas e gelo
  for (let x = cx - 96; x <= cx + 96; x++) {
    const e = (x - cx) / 96;
    const base = cy + 35 * Math.sqrt(1 - Math.min(1, Math.abs(e)) ** 2);
    for (let y = Math.round(base); y < H; y++) { // laterais retas: o cilindro desce até sumir na neblina
      const k = y - Math.round(base), fog = Math.max(0, (y - 118) / (H - 118));
      let col = stoneAt(x, y, 12, 7, 0.0 - (e + 1) * 0.14);
      if (e > 0.55) col = mix(col, ST.deep, (e - 0.55) * 1.3);
      col = mix(col, "#0e1226", Math.min(0.35, k / 60 * 0.4));
      c0(bg, x, y, k < 3 ? mix(ST.light, ST.deep, k / 3) : mix(col, "#2a3256", Math.min(0.92, fog * fog * 1.1)));
    }
    if (x % 9 === 0) { const y0 = Math.round(base); for (let k = 0; k < 4; k++) rect(bg, x - 2, y0 + k, 5, 1, k < 2 ? ST.mid : ST.deep); } // mísulas sob o aro
  }
  for (const wx of [cx - 46, cx - 8, cx + 34]) { const e = (wx - cx) / 96, wy = Math.round(cy + 35 * Math.sqrt(1 - e * e)) + 12; rect(bg, wx - 3, wy, 7, 14, ST.hi); rect(bg, wx - 2, wy + 1, 5, 12, "#161024"); rect(bg, wx - 1, wy + 3, 3, 8, "#4a8ae8"); rect(bg, wx, wy + 4, 1, 6, "#bfe0ff"); }
  for (let i = 0; i < 34; i++) { const x = cx - 88 + i * 5.2, e = (x - cx) / 96; if (Math.abs(e) > 1 || hash(i, 12) < 0.4) continue; const y = Math.round(cy + 35 * Math.sqrt(1 - e * e)) + 4, h = 3 + Math.floor(hash(i, 13) * 8); for (let k = 0; k < h; k++) c0(bg, Math.round(x), y + k, k < h - 2 ? "#cfe8f8" : "#8ec8ee"); } // gelo pendurado
  for (let i = 0; i < 30; i++) { const x = cx - 120 + i * 9 + hash(i, 20) * 6, y = cy + 35 + 40 + hash(i, 21) * 8; disc(bg, x, y, 10 + hash(i, 22) * 6, 3 + hash(i, 23) * 2, i % 2 ? "#3a4670" : "#2e3860"); }
  // plataforma: aro de pedra, lajes e anel gravado
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = ((x - cx) / 96) ** 2 + ((y - cy) / 35) ** 2;
    if (e > 1) continue;
    let col: string;
    if (e > 0.82) col = mix(ST.light, ST.hi, 0.35 + hash(x >> 3, y >> 2) * 0.2);
    else { const tile = ((x >> 4) + (y >> 3)) & 1, seam = x % 16 === 0 || y % 8 === 0; col = seam ? ST.dark : mix(tile ? ST.mid : ST.light, "#e0ecf8", hash(x >> 2, y >> 2) * 0.14); }
    c0(bg, x, y, col);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = ((x - cx) / 44) ** 2 + ((y - cy - 3) / 15) ** 2; if (e < 1 && e > 0.8) c0(bg, x, y, "#9ad0ff"); }
  for (const [px, py, r] of [[110, 78, 7], [196, 118, 8], [140, 120, 6], [100, 100, 5]] as const) { disc(bg, px, py, r, r * 0.4, "#f2f7fc"); disc(bg, px - 1, py - 1, r - 2, (r - 2) * 0.4, "#ffffff"); }
  // alçapão de volta à escada
  const hx = TOP.hatch.x, hy = TOP.hatch.y;
  disc(bg, hx, hy, 15, 6, "#161024"); disc(bg, hx, hy - 1, 13, 5, "#6a4a30"); for (let i = -12; i <= 12; i += 4) rect(bg, hx + i, hy - 5, 1, 9, "#4a3220"); rect(bg, hx - 13, hy - 2, 26, 1, "#2a2a3a"); disc(bg, hx + 8, hy - 1, 1.6, 1.2, "#ffd36b"); disc(bg, hx, hy - 4, 10, 2, "#8a6a48");
  // parapeito: costas no fundo, frente por cima do herói
  const merlon = (c: PixelCanvas, mx: number, my: number): void => { rect(c, mx - 4, my - 11, 9, 12, mix(ST.mid, ST.light, 0.4)); rect(c, mx - 4, my - 11, 9, 2, ST.hi); rect(c, mx + 3, my - 10, 2, 11, ST.dark); rect(c, mx - 4, my - 10, 1, 10, ST.hi); rect(c, mx - 4, my + 1, 9, 1, ST.deep); };
  for (let i = 0; i <= 26; i++) { const a = Math.PI + (i / 26) * Math.PI, mx = Math.round(cx + Math.cos(a) * 93), my = Math.round(cy + Math.sin(a) * 33); if (i % 2 === 0) merlon(bg, mx, my); else rect(bg, mx - 4, my - 4, 9, 5, ST.dark); }
  for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI, mx = Math.round(cx + Math.cos(a) * 93), my = Math.round(cy + Math.sin(a) * 33); if (i % 2 === 0 && i > 1 && i < 25) merlon(front, mx, my + 1); }
  for (let i = 0; i < 70; i++) { const a = hash(i, 9) * Math.PI * 2, mx = Math.round(cx + Math.cos(a) * 93), my = Math.round(cy + Math.sin(a) * 33) - 11; const t = Math.sin(a) < 0 ? bg : front; disc(t, mx, my, 2.2, 1, "#f2f7fc"); }
  // braseiros de ferro sobre três pés, com brasas (as chamas são do jogo)
  for (const br of TOP.braziers) {
    const { x: bx, y: by } = br;
    disc(bg, bx, by + 2, 9, 3, "#1a2644");
    for (const o of [-6, 0, 6]) rect(bg, bx + o - 1, by - 6, 2, 9, "#2a2a3a");
    disc(bg, bx, by - 7, 8, 3, "#3a3a4e"); disc(bg, bx, by - 8, 6.5, 2.2, "#161024"); disc(bg, bx, by - 8, 5, 1.6, "#ff7a30"); disc(bg, bx - 1, by - 8, 2.5, 0.9, "#ffd36b");
    rect(bg, bx - 8, by - 8, 1, 2, "#8a8aa0"); rect(bg, bx + 8, by - 8, 1, 2, "#8a8aa0");
  }
  // cristais de gelo brotando do piso
  for (const cr of TOP.crystals) for (const [dx, h] of [[-4, 9], [0, 15], [5, 8]] as const) { const x = cr.x + dx, y = cr.y; poly(bg, [[x - 3, y], [x, y - h], [x + 3, y]], "#8ec8ee"); poly(bg, [[x, y - h], [x + 3, y], [x, y]], "#4a90d8"); poly(bg, [[x - 3, y], [x, y - h], [x - 1, y]], "#dff2ff"); }
  // pegadas de vento: montinhos de neve junto às ameias
  for (let i = 0; i < 24; i++) { const a = Math.PI + hash(i, 30) * Math.PI, px = Math.round(cx + Math.cos(a) * 86), py = Math.round(cy + Math.sin(a) * 30); disc(bg, px, py, 4 + hash(i, 31) * 3, 1.6, "#eef5fc"); }
  // baú (quadro próprio, ordenado pela altura do herói)
  const bx = TOP.chest.x, by = TOP.chest.y;
  rect(chest, bx - 9, by - 11, 18, 13, "#4a3322"); rect(chest, bx - 8, by - 10, 16, 11, "#8a6a4c"); poly(chest, [[bx - 9, by - 10], [bx - 6, by - 15], [bx + 6, by - 15], [bx + 9, by - 10]], "#a88860"); rect(chest, bx - 8, by - 6, 16, 2, "#4a5470"); rect(chest, bx - 8, by - 14, 16, 1, "#d8bc90"); rect(chest, bx - 2, by - 8, 4, 5, "#ffd36b"); rect(chest, bx - 1, by - 6, 2, 2, "#3a2a10"); rect(chest, bx - 9, by + 1, 18, 1, "#1c130c"); disc(chest, bx, by + 2, 11, 3, "#1a2644"); rect(chest, bx - 8, by - 10, 1, 10, "#c8a878");
  // neblina de vento (faixas claras que o jogo faz deslizar)
  for (let k = 0; k < 16; k++) { const y = Math.floor(hash(k, 4) * H), x0 = Math.floor(hash(k, 5) * W), len = 40 + Math.floor(hash(k, 6) * 70); for (let i = 0; i < len; i++) { const x = (x0 + i) % W, fade = Math.sin((i / len) * Math.PI); for (let j = 0; j < 3; j++) if (fade > 0.3 + j * 0.25) c0(mist, x, y + j, "#ffffff"); } }
  // bandeira azul no mastro do parapeito (quadro à parte: o jogo a faz balançar)
  const fx = TOP.flag.x, fy = TOP.flag.y;
  rect(flag, fx, fy - 4, 2, 36, "#6a4a38"); disc(flag, fx + 0.5, fy - 5, 2, 2, "#e8c060");
  poly(flag, [[fx + 2, fy], [fx + 28, fy + 4], [fx + 21, fy + 9], [fx + 28, fy + 15], [fx + 2, fy + 16]], "#2a3a78"); poly(flag, [[fx + 2, fy], [fx + 14, fy + 2], [fx + 14, fy + 16], [fx + 2, fy + 16]], "#3a52a0");
  rect(flag, fx + 6, fy + 3, 2, 10, "#b8c8f0"); rect(flag, fx + 4, fy + 7, 7, 2, "#b8c8f0"); rect(flag, fx + 2, fy, 26, 1, "#6a82d0");
  return [bg, front, mist, chest, flag, stormSky(), stormClouds(false), stormClouds(true)];
}

// ------------------------------------------------------------------ tempestade (fundo do mirante)
function wrapNoise(x: number, y: number, cell: number, seed: number): number {
  const cols = Math.round(W / cell), fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const a = hash(ix % cols, iy + seed), b = hash((ix + 1) % cols, iy + seed), c = hash(ix % cols, iy + 1 + seed), d = hash((ix + 1) % cols, iy + 1 + seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Céu noturno, montanhas escuras e a vila lá embaixo com as janelas acesas. */
function stormSky(): PixelCanvas {
  const c = new PixelCanvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, mix(mix("#080a1e", "#242c58", y / H), "#34406e", Math.max(0, y / H - 0.55) * (0.5 + wrapNoise(x, y, 20, 3) * 0.5)));
  for (let i = 0; i < 70; i++) c.set(Math.floor(hash(i, 41) * W), Math.floor(hash(i, 42) * 80), hash(i, 43) > 0.8 ? "#cfd8ff" : "#6a76b0");
  for (const [col, hh, ph, base] of [["#161c3c", 50, 0.9, 112], ["#1c2448", 38, 2.1, 124], ["#222c54", 24, 4.0, 136]] as const) {
    for (let x = 0; x < W; x++) { const top = Math.round(base - hh * (0.5 + 0.5 * Math.sin(x / 33 + ph)) * (0.6 + 0.6 * wrapNoise(x, 0, 12, 9))); for (let y = top; y < H; y++) c.set(x, y, col); if (hh > 40) { c.set(x, top, "#6a78b0"); if (top % 3 === 0) c.set(x, top + 1, "#46528a"); } }
  }
  for (let y = 138; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, mix("#10142c", "#1a2040", hash(x >> 2, y >> 2) * 0.6));
  for (let x = 0; x < W; x++) { const y = Math.round(150 + Math.sin(x / 26) * 5); c.set(x, y, "#2a4a8a"); c.set(x, y + 1, "#1c3468"); }
  for (const [hx, hy] of [[18, 144], [34, 152], [52, 146], [250, 146], [268, 154], [284, 144], [24, 162], [276, 164], [8, 154], [290, 156]] as const) {
    rect(c, hx - 3, hy, 7, 5, "#2a2a44"); poly(c, [[hx - 5, hy + 1], [hx, hy - 4], [hx + 5, hy + 1]], "#3a2438"); rect(c, hx - 1, hy + 2, 2, 2, "#ffc060"); c.set(hx + 2, hy + 1, "#ffe090");
  }
  for (let i = 0; i < 60; i++) disc(c, Math.floor(hash(i, 50) * W), 142 + Math.floor(hash(i, 51) * 26), 2, 1, "#101a3a");
  return c;
}

/** Nuvens de tempestade (sem transparência parcial: o jogo as desliza e as ilumina nos raios). */
function stormClouds(near: boolean): PixelCanvas {
  const c = new PixelCanvas(W, H);
  const y0 = near ? 108 : 14, y1 = near ? H : 108, th = near ? 0.6 : 0.64;
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
    const n = wrapNoise(x, y, 28, near ? 11 : 5) * 0.55 + wrapNoise(x, y, 10, near ? 13 : 7) * 0.3 + wrapNoise(x, y, 4, 1) * 0.15;
    const edge = Math.min(1, Math.max(0, (y - y0) / 14), Math.max(0, (y1 - y) / 16));
    if (n * (0.55 + edge * 0.6) < th) continue;
    const up = wrapNoise(x, y - 3, 28, near ? 11 : 5) * 0.55 + wrapNoise(x, y - 3, 10, near ? 13 : 7) * 0.3 + wrapNoise(x, y - 3, 4, 1) * 0.15, lit = up * (0.55 + edge * 0.6) < th ? 1 : 0;
    const base = near ? mix("#3a4272", "#7a86b8", n * 0.7) : mix("#262c54", "#4a5486", n * 0.7);
    c.set(x, y, lit ? mix(base, "#aab6e8", 0.45) : mix(base, "#0c1030", Math.max(0, (y - y0) / (y1 - y0)) * 0.35));
  }
  return c;
}
