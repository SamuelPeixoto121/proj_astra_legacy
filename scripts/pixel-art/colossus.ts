// Colosso de Gelo (chefe dos Picos), desenhado por código: uma armadura antiga com o Espírito do Inverno dentro.
// Corpo em camadas (pernas, tronco, braços, cabeça, espada) que se movem por parâmetros de pose.
import { PixelCanvas } from "./canvas.ts";
import { P } from "./palette.ts";
import { flash, type Anim } from "./animations.ts";

type R = string[];
const ARM: R = [P.cinza, P.cinzaAzulado, P.ardosia, P.noite], ICE: R = [P.branco, P.ciano, P.azul, P.azulEscuro], DARK: R = [P.cinzaAzulado, P.ardosia, P.noite, P.noite];
const GOLD: R = [P.ouro, P.ouro, P.marrom, P.marromEscuro], CAPE: R = [P.azul, P.azulEscuro, P.azulEscuro, P.noite], HORN: R = [P.branco, P.cinzaClaro, P.cinza, P.cinzaAzulado];
const light = (dx: number, dy: number) => -(dx * 0.55 + dy * 0.85);
const pick = (v: number, r: R) => (v > 0.5 ? r[0] : v > 0 ? r[1] : v > -0.5 ? r[2] : r[3]);

function ell(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, r: R) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy > 1) continue; c.set(x, y, pick(light(dx, dy) + ((x + y) & 1 ? 0.07 : 0), r)); }
}
function poly(c: PixelCanvas, pts: [number, number][], r: R) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins; }
    if (ins) c.set(x, y, pick(light((x - cx) / rx, (y - cy) / ry), r)); }
}
function rect(c: PixelCanvas, x: number, y: number, w: number, h: number, r: R) { poly(c, [[x, y], [x + w - 1, y], [x + w - 1, y + h - 1], [x, y + h - 1]], r); for (let i = 0; i < w; i++) c.set(x + i, y, r[0]); for (let j = 0; j < h; j++) c.set(x, y + j, r[0]); }
function ln(c: PixelCanvas, x0: number, y0: number, x1: number, y1: number, col: string) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) c.set(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), col); }
function spike(c: PixelCanvas, x: number, y: number, h: number, w = 3) { for (let j = 0; j < h; j++) { const half = Math.floor((w * (h - j)) / h / 2); for (let i = -half; i <= half; i++) c.set(x + i, y + (h - 1 - j) * -1, i < 0 ? P.branco : i === 0 ? P.ciano : P.azul); } }
function outline(c: PixelCanvas) { const s = c.data.map((v) => v !== null); const o = new PixelCanvas(c.width, c.height); o.draw(c, 0, 0);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { if (s[y * c.width + x]) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && s[(y + dy) * c.width + x + dx])) o.set(x, y, P.contorno); } return o; }

const BW = 76, MX = 14, MY = 26; // largura do corpo e margem (a espada e os braços saem do corpo)
const FW = 160, FH = 158, OX = 42, OY = 62; // quadro folgado: a espada (56 px) nunca é cortada na borda
const mx = (x: number, w = 1) => BW - 1 - x - (w - 1);
const mirror = (c: PixelCanvas, x: number, y: number, w: number, h: number, r: R) => { rect(c, x, y, w, h, r); rect(c, mx(x, w), y, w, h, r); };

export type Pose = {
  bob?: number; lean?: number; legs?: 0 | 1 | 2 | 3; sway?: number; hb?: number;
  rh?: [number, number]; lh?: [number, number]; sa?: number; clip?: number;
  lit?: boolean; glow?: 0 | 1 | 2; white?: boolean;
};

function arm(c: PixelCanvas, sx: number, sy: number, hx: number, hy: number) {
  const n = Math.max(Math.abs(hx - sx), Math.abs(hy - sy), 1);
  for (let i = 0; i <= n; i += 2) ell(c, sx + ((hx - sx) * i) / n, sy + ((hy - sy) * i) / n, 5, 5, ARM);
  ell(c, sx + (hx - sx) * 0.7, sy + (hy - sy) * 0.7, 6, 3, ICE); // braçal de gelo
  ell(c, hx, hy, 7, 6, ARM);
}

function sword(c: PixelCanvas, hx: number, hy: number, deg: number, clip: number) {
  const a = (deg * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a);
  const at = (s: number, k: number): [number, number] => [Math.round(hx + dx * s + px * k), Math.round(hy + dy * s + py * k)];
  for (let s = -7; s <= -1; s += 0.5) { const [x, y] = at(s, 0); c.set(x, y, P.marromEscuro); const [x2, y2] = at(s, 1); c.set(x2, y2, P.marrom); }
  const col = [P.azulEscuro, P.azul, P.ciano, P.branco, P.ciano, P.azul];
  for (let s = 3; s <= 56; s += 0.5) { const taper = s > 48 ? (56 - s) / 2 + 0.5 : 9;
    for (let k = -3; k <= 2; k++) { if (Math.abs(k + 0.5) > taper) continue; const [x, y] = at(s, k); if (y <= clip) c.set(x, y, col[k + 3]); } }
  for (let k = -9; k <= 8; k++) for (let s = 1; s <= 3; s++) { const [x, y] = at(s, k); c.set(x, y, k === 0 || k === -1 ? P.branco : GOLD[s - 1]); }
  ell(c, hx - dx * 8, hy - dy * 8, 2, 2, GOLD);
}

function colossusPose(p: Pose): PixelCanvas {
  const lit = p.lit ?? true, glow = p.glow ?? 0, bob = p.bob ?? 0, lean = p.lean ?? 0, hb = p.hb ?? 0, sway = p.sway ?? 0;
  const rh = p.rh ?? [67, 60], lh = p.lh ?? [10, 59], sa = p.sa ?? 0, clip = p.clip ?? 999;
  const body = new PixelCanvas(BW + MX * 2, 90 + MY);
  const legs = p.legs ?? 0;
  const U = new PixelCanvas(BW + MX * 2, 90 + MY); // camada de cima (tronco, braços, cabeça, espada)
  const u = (fn: (c: PixelCanvas) => void) => fn(U);

  // capa atrás
  const cs = sway;
  poly(body, [[17, 30], [58, 30], [64 + cs, 74], [58 + cs, 70], [52 + cs, 77], [46 + cs, 70], [38 + cs, 78], [30 + cs, 70], [24 + cs, 77], [18 + cs, 70], [12 + cs, 74]].map(([x, y]) => [x + MX, y + MY] as [number, number]), CAPE);
  // pernas
  const ly = legs === 1 ? -3 : 0, ry = legs === 2 ? -3 : 0, wide = legs === 3 ? 2 : 0;
  const leg = (side: 1 | -1, dy: number) => { const f = (x: number, w: number) => (side === 1 ? x : mx(x, w)); const o = side === 1 ? -wide : wide;
    rect(body, f(24, 11) + o + MX, 60 + dy + MY, 11, 14, ARM); rect(body, f(22, 14) + o + MX, 62 + dy + MY, 14, 5, ARM); rect(body, f(20, 16) + o + MX, 73 + dy + MY, 16, 7, ARM); rect(body, f(20, 16) + o + MX, 71 + dy + MY, 16, 3, ICE); };
  leg(1, ly); leg(-1, ry);

  // tronco
  u((c) => {
    const T = (x: number, y: number): [number, number] => [x + MX, y + MY];
    poly(c, [[22, 28], [53, 28], [56, 44], [51, 60], [24, 60], [19, 44]].map(([x, y]) => T(x, y)), ARM);
    for (const y of [37, 46, 54]) ln(c, 21 + MX, y + MY, 54 + MX, y + MY, P.noite);
    for (const y of [33, 42]) for (const x of [25, 50]) c.set(x + MX, y + MY, P.cinzaClaro);
    ell(c, 38 + MX, 42 + MY, 7, 7, DARK);
    if (lit) { ell(c, 38 + MX, 42 + MY, 6, 6, [P.azul, P.azulEscuro, P.azulEscuro, P.azulEscuro]); ell(c, 38 + MX, 42 + MY, 4, 4, [P.branco, P.ciano, P.ciano, P.azul]);
      for (let y = 50; y < 60; y++) c.set(38 + MX, y + MY, y % 3 === 0 ? P.branco : P.ciano); for (let i = 0; i < 5; i++) { c.set(29 - i + MX, 42 + (i >> 1) + MY, P.ciano); c.set(47 + i + MX, 42 + (i >> 1) + MY, P.ciano); }
      if (glow > 0) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; c.set(Math.round(38 + MX + Math.cos(a) * (glow === 2 ? 12 : 10)), Math.round(42 + MY + Math.sin(a) * (glow === 2 ? 12 : 10)), k % 2 ? P.branco : P.ciano); } }
    else ell(c, 38 + MX, 42 + MY, 4, 4, [P.cinza, P.ardosia, P.noite, P.noite]);
    rect(c, 23 + MX, 58 + MY, 29, 4, GOLD); c.set(38 + MX, 59 + MY, lit ? P.ciano : P.marromEscuro);
    poly(c, [[32, 62], [43, 62], [44, 72], [38, 68], [31, 72]].map(([x, y]) => T(x, y)), CAPE);
    rect(c, 33 + MX, 22 + MY, 10, 8, DARK);
  });
  // braços
  u((c) => { arm(c, 11 + MX, 36 + MY, lh[0] + MX, lh[1] + MY); arm(c, 65 + MX, 36 + MY, rh[0] + MX, rh[1] + MY); });
  // ombreiras
  u((c) => { for (let i = 0; i < 3; i++) { rect(c, 3 + i + MX, 22 + i * 4 + MY, 21 - i * 2, 6, ARM); rect(c, mx(3 + i, 21 - i * 2) + MX, 22 + i * 4 + MY, 21 - i * 2, 6, ARM); }
    for (let x = 5; x < 23; x += 3) { c.set(x + MX, 22 + MY, P.branco); c.set(mx(x) + MX, 22 + MY, P.branco); }
    for (const [x, h] of [[8, 9], [15, 6]] as number[][]) { spike(c, x + MX, 22 + MY, h, 3); spike(c, mx(x) + MX, 22 + MY, h, 3); } });
  // espada na mão direita
  u((c) => { sword(c, rh[0] + MX, rh[1] + MY, sa, clip + MY); ell(c, rh[0] + MX, rh[1] + MY, 7, 6, ARM); });
  // cabeça
  u((c) => { const y0 = hb + MY, x0 = MX;
    ell(c, 38 + x0, 14 + y0, 10, 11, ARM); rect(c, 29 + x0, 10 + y0, 19, 5, [P.noite, P.noite, P.noite, P.noite]);
    for (let x = 30; x < 47; x++) { c.set(x + x0, 11 + y0, lit ? P.ciano : P.ardosia); c.set(x + x0, 12 + y0, lit ? P.branco : P.cinzaAzulado); c.set(x + x0, 13 + y0, lit ? P.azul : P.azulEscuro); }
    rect(c, 36 + x0, 8 + y0, 5, 16, ARM); for (let y = 18; y < 24; y += 2) { c.set(31 + x0, y + y0, P.noite); c.set(45 + x0, y + y0, P.noite); }
    poly(c, [[29, 8], [21, 8], [14, 1], [17, 8], [16, 13], [26, 12]].map(([x, y]) => [x + x0, y + y0] as [number, number]), HORN); poly(c, [[47, 8], [55, 8], [62, 1], [59, 8], [60, 13], [50, 12]].map(([x, y]) => [x + x0, y + y0] as [number, number]), HORN);
    spike(c, 38 + x0, 4 + y0 + 1, 5, 3); });

  body.draw(U, lean, bob);
  const out = new PixelCanvas(FW, FH); out.draw(body, OX - MX, OY - MY);
  const o = outline(out);
  return p.white ? flash(o) : o;
}

const REST: Pose = {};
const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

export function colossusAnims(): Anim[] {
  const k = colossusPose;
  const idle = [k({}), k({ bob: 1, sway: 1, glow: 1 }), k({ bob: 1, sway: 1 }), k({ sway: 0, glow: 1 })];
  const walk = [0, 1, 2, 3, 4, 5].map((i) => k({ legs: ([1, 0, 2, 0, 1, 2][i] as 0 | 1 | 2), bob: i % 2 ? 0 : 1, lean: i % 3 === 0 ? 1 : 0, sway: i % 2, lh: [10, 59 + (i % 2 ? -2 : 2)] as [number, number], rh: [67, 60 + (i % 2 ? 2 : -1)] as [number, number], sa: i % 2 ? 2 : -2 }));
  const wind = [0, 1, 2, 3].map((i) => { const t = i / 3; return k({ legs: 3, lean: lerp(0, -2, t), bob: lerp(0, -2, t), glow: i > 1 ? 1 : 0, rh: [lerp(67, 66, t), lerp(60, 14, t)] as [number, number], lh: [lerp(10, 12, t), lerp(59, 14, t)] as [number, number], sa: lerp(0, 18, t), hb: lerp(0, -1, t) }); });
  const hit = [
    k({ legs: 3, lean: 0, bob: -1, rh: [66, 20], lh: [12, 22], sa: 55, glow: 1 }),
    k({ legs: 3, lean: 1, bob: 1, rh: [60, 28], lh: [12, 38], sa: 120, glow: 1, hb: 1 }),
    k({ legs: 3, lean: 2, bob: 3, rh: [56, 38], lh: [14, 52], sa: 172, glow: 2, hb: 2, clip: 82 }),
    k({ legs: 3, lean: 2, bob: 3, rh: [56, 38], lh: [14, 52], sa: 172, glow: 2, hb: 2, clip: 82 }),
    k({ legs: 3, lean: 1, bob: 2, rh: [56, 36], lh: [12, 50], sa: 160, clip: 82 }),
  ];
  const spikeWind = [
    k({ legs: 3, lean: -1, rh: [67, 44], sa: 30 }),
    k({ legs: 3, lean: -1, bob: -1, rh: [66, 26], sa: 95, lh: [12, 40] }),
    k({ legs: 3, lean: -2, bob: -2, rh: [62, 12], sa: 160, lh: [12, 24], glow: 1 }),
    k({ legs: 3, lean: -2, bob: -2, rh: [62, 4], sa: 180, lh: [12, 20], glow: 2, hb: -1 }),
  ];
  const spikeHit = [
    k({ legs: 3, lean: 0, bob: 0, rh: [62, 14], sa: 180, lh: [12, 30], glow: 2, clip: 82 }),
    k({ legs: 3, lean: 1, bob: 3, rh: [62, 28], sa: 180, lh: [14, 46], glow: 2, hb: 2, clip: 82 }),
    k({ legs: 3, lean: 1, bob: 3, rh: [62, 28], sa: 180, lh: [14, 46], glow: 2, hb: 2, clip: 82 }),
    k({ legs: 3, lean: 1, bob: 2, rh: [62, 28], sa: 180, lh: [14, 44], glow: 1, hb: 1, clip: 82 }),
  ];
  const hurt = [k({ white: true, lean: -3, bob: 1 }), k({ lean: -3, bob: 1, hb: 1 }), k({ lean: -1 })];
  const dizzy = [k({ legs: 3, lean: -2, bob: 3, rh: [62, 30], sa: 175, clip: 82, lit: false, hb: 3 }), k({ legs: 3, lean: 0, bob: 3, rh: [62, 30], sa: 175, clip: 82, lit: false, hb: 3 }), k({ legs: 3, lean: 2, bob: 3, rh: [62, 30], sa: 175, clip: 82, lit: false, hb: 3 }), k({ legs: 3, lean: 0, bob: 3, rh: [62, 30], sa: 175, clip: 82, lit: false, hb: 3 })];
  const sleep: Pose = { legs: 3, bob: 3, rh: [62, 30], lh: [14, 50], sa: 180, clip: 82, lit: false, hb: 3 };
  const wake = [k(sleep), k({ ...sleep, lit: true }), k({ legs: 3, bob: 1, rh: [64, 36], sa: 120, lh: [12, 50], glow: 1, hb: 1 }), k({ glow: 2, bob: -1 })];
  const roar = [k({ lean: 0, bob: -1, hb: -1, glow: 2, lh: [2, 34], rh: [73, 34], sa: 25 }), k({ bob: -2, hb: -2, glow: 2, lh: [0, 28], rh: [75, 28], sa: 35 }), k({ bob: -2, hb: -2, glow: 2, lh: [0, 28], rh: [75, 28], sa: 35, legs: 3 })];
  void REST;
  return [
    { name: "dormant", fps: 2, frames: [k(sleep)] },
    { name: "idle", fps: 4, frames: idle },
    { name: "walk", fps: 7, frames: walk },
    { name: "slam-wind", fps: 6, frames: wind },
    { name: "slam-hit", fps: 11, frames: hit },
    { name: "spike-wind", fps: 5, frames: spikeWind },
    { name: "spike-hit", fps: 10, frames: spikeHit },
    { name: "hurt", fps: 12, frames: hurt },
    { name: "dizzy", fps: 3, frames: dizzy },
    { name: "wake", fps: 4, frames: wake },
    { name: "roar", fps: 6, frames: roar },
  ];
}
