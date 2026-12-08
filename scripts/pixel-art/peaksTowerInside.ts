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

/** Desenha os degraus de trás (front=false) ou da frente (front=true). */
function steps(c: PixelCanvas, front: boolean): void {
  const { rxIn, ryIn, rxOut, ryOut, turns, rise, steps: N } = STAIRS;
  for (let k = 0; k < N; k++) {
    const a = Math.PI / 2 + (k / N) * turns * Math.PI * 2, b = Math.PI / 2 + ((k + 1) / N) * turns * Math.PI * 2, m = (a + b) / 2;
    if ((Math.sin(m) >= 0) !== front) continue;
    const lift = (rise * turns * (k + 0.5)) / N;
    const pIn0 = ring(a, rxIn, ryIn, lift), pOut0 = ring(a, rxOut, ryOut, lift), pOut1 = ring(b, rxOut, ryOut, lift), pIn1 = ring(b, rxIn, ryIn, lift);
    const sh = -Math.cos(m) * 0.5 + 0.5;
    const tread = mix(mix(ST.mid, ST.hi, 0.25 + 0.4 * sh), k % 2 ? "#f0f6ff" : "#34406a", k % 2 ? 0.14 : 0.18);
    const skirtCol = mix(ST.dark, ST.mid, 0.25 + 0.3 * sh), down = 7;
    // lateral visível: fora (frente) ou dentro (trás)
    const e0 = front ? pOut0 : pIn0, e1 = front ? pOut1 : pIn1;
    poly(c, [e0, e1, [e1[0], e1[1] + down], [e0[0], e0[1] + down]], skirtCol);
    poly(c, [[e0[0], e0[1] + down - 1], [e1[0], e1[1] + down - 1], [e1[0], e1[1] + down], [e0[0], e0[1] + down]], ST.deep);
    poly(c, [pIn0, pOut0, pOut1, pIn1], tread);
    // quina clara (frente do degrau) e linha escura entre degraus
    const nose = front ? [pOut0, pOut1] : [pIn0, pIn1];
    for (let i = 0; i <= 6; i++) { const f = i / 6; c.set(Math.round(nose[0][0] + (nose[1][0] - nose[0][0]) * f), Math.round(nose[0][1] + (nose[1][1] - nose[0][1]) * f), "#e8f0fc"); }
    for (let i = 0; i <= 10; i++) { const f = i / 10; c.set(Math.round(pIn0[0] + (pOut0[0] - pIn0[0]) * f), Math.round(pIn0[1] + (pOut0[1] - pIn0[1]) * f), ST.deep); }
    // textura da pedra: manchas claras/escuras e rachaduras
    const lerp = (p: [number, number], q: [number, number], f: number): [number, number] => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    for (let q = 0; q < 14; q++) {
      const u = hash(k, q * 3 + 1), v = hash(k, q * 3 + 2), pt = lerp(lerp(pIn0, pOut0, v), lerp(pIn1, pOut1, v), u);
      c.set(Math.round(pt[0]), Math.round(pt[1]), q % 3 === 0 ? mix(tread, "#ffffff", 0.22) : mix(tread, "#141a34", 0.25));
    }
    if (hash(k, 77) < 0.3) { const f0 = hash(k, 78) * 0.5 + 0.2, a0 = lerp(lerp(pIn0, pOut0, 0.3), lerp(pIn1, pOut1, 0.3), f0); for (let i = 0; i < 5; i++) c.set(Math.round(a0[0] + i), Math.round(a0[1] + (i % 2) + Math.floor(i / 2)), "#2a3252"); }
    // balaústre de pedra na borda de fora (um poste a cada dois degraus)
    if (k % 2 === 0) {
      const mx = Math.round((pOut0[0] + pOut1[0]) / 2), my = Math.round((pOut0[1] + pOut1[1]) / 2);
      rect(c, mx - 1, my - 7, 3, 8, mix(ST.light, ST.hi, 0.3)); rect(c, mx + 1, my - 7, 1, 8, ST.dark); rect(c, mx - 2, my - 9, 5, 3, ST.hi); rect(c, mx - 2, my - 7, 5, 1, ST.dark);
      const nA = (k + 2) / N * turns * Math.PI * 2 + Math.PI / 2, liftN = (rise * turns * (k + 2.5)) / N, nx = ring(nA, rxOut, ryOut, liftN);
      if (k + 2 < N) for (let i = 1; i < 8; i++) { const f = i / 8; c.set(Math.round(mx + (nx[0] - mx) * f), Math.round(my - 6 + (nx[1] - 6 + 7 - (my - 6)) * f * 0.0 + (nx[1] - my) * f - 1), mix(ST.light, ST.hi, 0.5)); }
    }
    // desgaste e gelo
    if (hash(k, 3) < 0.3) { const f = 0.3 + hash(k, 5) * 0.5; const px = Math.round(pIn0[0] + (pOut1[0] - pIn0[0]) * f), py = Math.round(pIn0[1] + (pOut1[1] - pIn0[1]) * f); rect(c, px, py, 3, 1, "#d8e8f8"); }
  }
}

/** Quadros: [fundo (parede, chão, degraus de trás), pilar com a portinha, degraus da frente]. */
export function towerStairs(): PixelCanvas[] {
  const { cx, cy, rxIn, ryIn } = STAIRS;
  const bg = new PixelCanvas(W, H), pillar = new PixelCanvas(W, H), front = new PixelCanvas(W, H);
  const RX = 106, RY = 40;
  for (let x = 0; x < W; x++) {
    const e = (x - cx) / RX;
    if (Math.abs(e) > 1) continue;
    const f = Math.sqrt(1 - e * e), top = cy - RY * f, bottom = cy + RY * f;
    for (let y = 0; y < H; y++) {
      if (y < top) { // parede curva
        let col = stoneAt(x, y, 12, 7, 0.1 - (e + 1) * 0.12);
        if (Math.abs(e) > 0.55) col = mix(col, ST.deep, (Math.abs(e) - 0.55) * 1.3);
        c0(bg, x, y, mix(col, "#05070c", 0.25 + (1 - y / top) * 0.35));
      } else if (y <= bottom) { // piso de lajes
        const tile = ((x >> 4) + (y >> 3)) & 1, seam = x % 16 === 0 || y % 8 === 0;
        c0(bg, x, y, seam ? ST.deep : mix(tile ? ST.dark : ST.mid, "#0a0e1a", 0.28 + (Math.abs(e) * 0.3) + hash(x >> 2, y >> 2) * 0.08));
      }
    }
  }
  // rodapé escuro e aro de pedra do piso
  for (let x = 0; x < W; x++) { const e = (x - cx) / RX; if (Math.abs(e) > 1) continue; const t = Math.round(cy - RY * Math.sqrt(1 - e * e)); for (let k = 0; k < 3; k++) c0(bg, x, t - 1 + k, k === 2 ? "#0a0e1a" : ST.deep); }
  // saída: portal em arco aberto para a neve
  for (let y = 124; y < H; y++) for (let x = cx - 32; x <= cx + 32; x++) {
    const dx = x - cx, inArch = Math.abs(dx) <= 26 && (y >= 138 || Math.hypot(dx, y - 138) <= 26);
    if (!inArch) { if (Math.abs(dx) <= 32 && (y >= 138 || Math.hypot(dx, y - 138) <= 32)) c0(bg, x, y, stoneAt(x, y, 8, 6, 0.15 - Math.abs(dx) * 0.004)); continue; }
    const f = Math.min(1, (y - 124) / 46);
    c0(bg, x, y, y < 150 ? mix("#bcd4f0", "#e8f2ff", f) : mix("#dce8f6", "#f4f9ff", (y - 150) / 20));
  }
  for (const [px, py, h] of [[cx - 15, 152, 14], [cx + 12, 154, 11], [cx + 2, 150, 8]] as const) { poly(bg, [[px - 4, py + 6], [px, py - h], [px + 4, py + 6]], "#3a6a64"); poly(bg, [[px - 3, py + 2], [px, py - h + 5], [px + 3, py + 2]], "#2a5450"); c0(bg, px, py - h, "#ffffff"); } // pinheiros lá fora
  for (let i = 0; i < 40; i++) c0(bg, cx - 24 + Math.floor(hash(i, 8) * 49), 142 + Math.floor(hash(i, 9) * 28), "#ffffff");
  for (const sx of [cx - 32, cx + 31]) rect(bg, sx, 128, 2, 42, ST.deep);
  for (let x = cx - 30; x <= cx + 30; x += 6) { const y = 124 + Math.round(((x - cx) / 30) ** 2 * 10); rect(bg, x, y, 3, 3, i2(x)); } // aduelas do arco
  rect(bg, cx - 34, 168, 68, 2, "#e8f2ff");
  // frestas de luz azul, tochas e bandeiras na parede
  for (const sx of [92, 208]) { rect(bg, sx - 4, 14, 8, 28, ST.hi); rect(bg, sx - 3, 15, 6, 26, "#161024"); rect(bg, sx - 2, 17, 4, 22, "#4a8ae8"); rect(bg, sx - 1, 19, 2, 18, "#bfe0ff"); for (let k = 0; k < 6; k++) rect(bg, sx - 1, 44 + k * 2, 2, 1, "#2a4a8a"); }
  for (const sx of [58, 242]) { rect(bg, sx - 1, 36, 3, 14, "#2a1f18"); rect(bg, sx - 4, 32, 9, 5, "#6a4e38"); rect(bg, sx - 3, 26, 7, 7, "#ffa030"); rect(bg, sx - 2, 22, 5, 6, "#ffd36b"); rect(bg, sx - 1, 20, 3, 4, "#fff4b0"); }
  for (const sx of [128, 172]) { poly(bg, [[sx - 6, 8], [sx + 6, 8], [sx + 6, 46], [sx, 54], [sx - 6, 46]], "#2a3a78"); poly(bg, [[sx - 6, 8], [sx, 8], [sx, 54], [sx - 6, 46]], "#3a52a0"); rect(bg, sx - 1, 16, 2, 14, "#b8c8f0"); rect(bg, sx - 5, 21, 10, 2, "#b8c8f0"); rect(bg, sx - 6, 6, 13, 3, "#6a4a38"); }
  for (const lx of [74, 226]) { rect(bg, lx, 0, 1, 12, "#6a6a80"); for (let k = 0; k < 6; k++) c0(bg, lx + (k % 2), 1 + k * 2, "#8a8aa0"); rect(bg, lx - 4, 12, 9, 2, "#2a2a3a"); rect(bg, lx - 3, 14, 7, 9, "#161024"); rect(bg, lx - 2, 15, 5, 7, "#ffc875"); rect(bg, lx - 1, 17, 3, 3, "#fff4b0"); rect(bg, lx - 4, 23, 9, 2, "#2a2a3a"); }
  // cristais de gelo e neve que entrou pelas frestas
  for (const [x, y, h] of [[48, 92, 14], [58, 100, 8], [252, 96, 16], [242, 104, 9], [78, 126, 9]] as const) { poly(bg, [[x - 3, y], [x, y - h], [x + 3, y]], "#8ec8ee"); poly(bg, [[x, y - h], [x + 3, y], [x, y]], "#4a90d8"); poly(bg, [[x - 3, y], [x, y - h], [x - 1, y]], "#cfe8f8"); }
  for (const sx of [92, 208]) { disc(bg, sx, 128 - 16, 14, 4, mix("#cfe0f4", "#0a0e1a", 0.45)); }
  steps(bg, false);

  // pilar central de pedra, com a portinha do topo
  for (let x = cx - rxIn; x <= cx + rxIn; x++) {
    const e = (x - cx) / rxIn, bottom = cy + ryIn * Math.sqrt(Math.max(0, 1 - e * e));
    for (let y = 0; y <= bottom; y++) {
      let col = stoneAt(x, y, 10, 7, 0.22 - (e + 1) * 0.3);
      if (e > 0.6) col = mix(col, ST.deep, 0.5);
      c0(pillar, x, y, mix(col, "#05070c", Math.max(0, (60 - y) / 60) * 0.35));
    }
  }
  for (const by of [66, 84]) { rect(pillar, cx - rxIn, by, rxIn * 2 + 1, 3, "#4a5470"); rect(pillar, cx - rxIn, by, rxIn * 2 + 1, 1, ST.hi); rect(pillar, cx - rxIn, by + 3, rxIn * 2 + 1, 1, ST.deep); }
  // portinha de madeira no alto do pilar (leva ao mirante)
  rect(pillar, cx - 14, 14, 28, 30, "#161024"); poly(pillar, [[cx - 14, 18], [cx, 8], [cx + 14, 18]], "#161024");
  rect(pillar, cx - 12, 18, 24, 26, "#6a4a30"); poly(pillar, [[cx - 12, 19], [cx, 11], [cx + 12, 19]], "#6a4a30");
  for (let x = cx - 12; x < cx + 12; x += 4) { rect(pillar, x, 14, 1, 30, "#4a3220"); rect(pillar, x + 1, 14, 1, 30, "#8a6a48"); }
  rect(pillar, cx - 12, 24, 24, 2, "#2a2a3a"); rect(pillar, cx - 12, 36, 24, 2, "#2a2a3a"); rect(pillar, cx + 5, 29, 3, 3, "#ffd36b");
  rect(pillar, cx - 14, 44, 28, 1, "#cfe8ff"); rect(pillar, cx - 11, 8, 22, 1, "#7a98b8");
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
