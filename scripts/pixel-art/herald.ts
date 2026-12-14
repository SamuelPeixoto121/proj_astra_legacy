// Arauto de Ignis em pixel art: sacerdote de manto carmesim que flutua, com
// máscara de chifres, olhos de brasa e coroa de chamas. Duas folhas:
// "herald" (normal) e "herald-rage" (furioso: manto escuro, chamas altas,
// olhos brancos). Animações: dormant (apagado), idle, cast (braços para o
// alto: colunas), nova (junta as mãos e explode), summon (braços abertos),
// hurt (pisca).
import { PixelCanvas } from "./canvas.ts";
import type { Anim } from "./animations.ts";

const W = 36;
const H = 40;
const CX = 18;
const OUT = "#0e070a";

interface Look {
  robe: [string, string, string, string]; // escuro → claro
  trim: [string, string, string];
  mask: [string, string, string];
  horn: [string, string];
  flame: [string, string, string, string]; // borda → miolo
  eye: string;
  glow: string;
  off: string;
}

const NORMAL: Look = {
  robe: ["#2a0b0d", "#4a1412", "#6a1d18", "#8a2a1f"],
  trim: ["#8a5a1c", "#c9862a", "#ffc15a"],
  mask: ["#1a1110", "#2a1c1a", "#3d2a26"],
  horn: ["#1a1110", "#4a3a34"],
  flame: ["#c9421a", "#ff7a2a", "#ffb347", "#fff0a0"],
  eye: "#ffc15a",
  glow: "#ffa04a",
  off: "#4a3330",
};

const RAGE: Look = {
  robe: ["#12060a", "#2c0c14", "#4a1220", "#6a1a26"],
  trim: ["#a8301a", "#ff5a1f", "#ffb347"],
  mask: ["#0e0808", "#1c1212", "#2e1c1c"],
  horn: ["#0e0808", "#5a3a34"],
  flame: ["#a8201a", "#ff4a2a", "#ff8a2a", "#fff0a0"],
  eye: "#ffffff",
  glow: "#ff4a2a",
  off: "#4a3330",
};

interface Pose {
  bob: number; // sobe/desce
  lh: [number, number]; // mão esquerda (relativa ao centro)
  rh: [number, number];
  flame: number; // quadro da chama (0-2)
  flameBoost: number; // altura extra das chamas
  glow: number; // raio do brilho nas mãos
  awake: boolean;
  hem: number; // balanço da barra do manto
}

function disc(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: (nx: number, ny: number) => string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) c.set(x, y, col(nx, ny));
    }
  }
}

function line(c: PixelCanvas, x0: number, y0: number, x1: number, y1: number, col: string, thick = 1): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps), y = Math.round(y0 + ((y1 - y0) * i) / steps);
    for (let t = 0; t < thick; t++) c.set(x, y + t, col);
  }
}

function outline(c: PixelCanvas): void {
  const copy = c.data.slice();
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (copy[y * c.width + x]) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && copy[(y + dy) * c.width + x + dx]);
    if (near) c.set(x, y, OUT);
  }
}

function pose(look: Look, p: Pose): PixelCanvas {
  const c = new PixelCanvas(W, H);
  const b = p.bob;
  const awake = p.awake;
  const on = (col: string): string => (awake ? col : look.off);

  // Barra do manto: larga, com pontas que tremem.
  for (let y = 19 + b; y <= 34 + b; y++) {
    const t = (y - (19 + b)) / 15;
    const half = Math.round(4 + t * 7.5);
    for (let x = -half; x <= half; x++) {
      const edge = Math.abs(x) >= half - 1;
      const lit = x < -half * 0.3 ? 2 : x > half * 0.4 ? 0 : 1;
      c.set(CX + x, y, edge ? look.robe[0] : look.robe[lit + (t < 0.35 ? 1 : 0)]);
    }
  }
  // Pontas da barra (flutuando).
  for (let x = -11; x <= 11; x++) {
    const tooth = (x + p.hem * 2 + 22) % 4;
    const len = tooth === 0 ? 3 : tooth === 1 || tooth === 3 ? 2 : 1;
    for (let k = 1; k <= len; k++) c.set(CX + x, 34 + b + k, k === len ? look.robe[0] : look.robe[1]);
  }
  // Faixa dourada no meio e barra.
  for (let y = 21 + b; y <= 34 + b; y++) c.set(CX, y, look.trim[1]);
  for (let x = -10; x <= 10; x++) c.set(CX + x, 33 + b, look.trim[(x + 10) % 3 === 0 ? 2 : 1]);

  // Braços: manga larga do ombro até a mão.
  const shoulderY = 20 + b;
  for (const side of [-1, 1]) {
    const [hx, hy] = side < 0 ? p.lh : p.rh;
    const sx = CX + side * 5, sy = shoulderY;
    const ex = CX + hx, ey = shoulderY + hy;
    line(c, sx, sy - 1, ex, ey - 1, look.robe[0], 5);
    line(c, sx, sy, ex, ey, look.robe[2], 3);
    line(c, sx, sy, ex, ey, look.robe[3], 1);
    // Mão brilhando.
    if (p.glow > 0 && awake) {
      disc(c, ex, ey + 1, p.glow, p.glow, (nx, ny) => (nx * nx + ny * ny < 0.35 ? look.flame[3] : look.glow));
    } else {
      disc(c, ex, ey + 1, 1.6, 1.6, () => on(look.glow));
    }
  }

  // Capuz, máscara e chifres.
  const hy = 12 + b;
  disc(c, CX, hy, 6.6, 6.8, (nx, ny) => (ny < -0.5 ? look.robe[3] : nx < -0.4 ? look.robe[2] : look.robe[1]));
  disc(c, CX, hy + 1, 4.2, 4.6, (_nx, ny) => (ny < -0.3 ? look.mask[2] : look.mask[1]));
  for (const side of [-1, 1]) { // chifres curvos
    line(c, CX + side * 5, hy - 5, CX + side * 7, hy - 8, look.horn[0], 2);
    line(c, CX + side * 7, hy - 8, CX + side * 6, hy - 11, look.horn[0], 1);
    c.set(CX + side * 7, hy - 8, look.horn[1]);
  }
  // Olhos.
  const eye = on(look.eye);
  for (const ex of [CX - 3, CX + 1]) { c.set(ex, hy + 1, eye); c.set(ex + 1, hy + 1, eye); c.set(ex, hy + 2, awake ? look.flame[1] : look.off); }
  // Boca/fenda da máscara.
  for (let x = CX - 2; x <= CX + 2; x++) c.set(x, hy + 5, look.mask[0]);

  // Coroa de chamas.
  const heights = [4 + p.flameBoost, 7 + p.flameBoost, 4 + p.flameBoost];
  if (awake) {
    [-5, 0, 5].forEach((fx, i) => {
      const h = heights[i] + ((p.flame + i) % 3 === 0 ? 1 : 0);
      const sway = (p.flame + i) % 3 === 1 ? 1 : (p.flame + i) % 3 === 2 ? -1 : 0;
      for (let k = 0; k < h; k++) {
        const half = k < h * 0.4 ? 1 : 0;
        for (let x = -half; x <= half; x++) {
          const s = Math.round(sway * (k / h));
          c.set(CX + fx + x + s, hy - 7 - k, k < h * 0.3 ? look.flame[1] : k < h * 0.65 ? look.flame[2] : look.flame[3]);
        }
      }
      c.set(CX + fx, hy - 7, look.flame[1]);
    });
  } else {
    [-5, 0, 5].forEach((fx) => { for (let k = 0; k < 3; k++) c.set(CX + fx, hy - 7 - k, look.off); });
  }

  outline(c);
  return c;
}

function flashWhite(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col && col !== OUT ? "#ffffff" : col; });
  return c;
}

const base: Pose = { bob: 0, lh: [-5, 7], rh: [5, 7], flame: 0, flameBoost: 0, glow: 0, awake: true, hem: 0 };

function animsFor(look: Look, rage: boolean): Anim[] {
  const boost = rage ? 3 : 0;
  const P = (o: Partial<Pose>): PixelCanvas => pose(look, { ...base, flameBoost: boost, ...o });
  return [
    { name: "dormant", fps: 2, frames: [P({ awake: false, lh: [-3, 9], rh: [3, 9], bob: 1 }), P({ awake: false, lh: [-3, 9], rh: [3, 9], bob: 0 })] },
    { name: "idle", fps: 6, frames: [P({ bob: 0, flame: 0, hem: 0 }), P({ bob: 0, flame: 1, hem: 1 }), P({ bob: 1, flame: 2, hem: 2 }), P({ bob: 1, flame: 1, hem: 3 })] },
    // Braços para o alto, mãos acesas: as colunas de fogo.
    { name: "cast", fps: 8, frames: [
      P({ lh: [-7, -4], rh: [7, -4], glow: 2, flame: 0, flameBoost: boost + 2 }),
      P({ lh: [-8, -6], rh: [8, -6], glow: 3, flame: 1, flameBoost: boost + 3 }),
      P({ lh: [-7, -5], rh: [7, -5], glow: 3, flame: 2, flameBoost: boost + 3 }),
    ] },
    // Junta as mãos (carrega) e abre os braços (explode).
    { name: "nova", fps: 7, frames: [
      P({ lh: [-2, 8], rh: [2, 8], glow: 2, bob: 1 }),
      P({ lh: [-1, 6], rh: [1, 6], glow: 3, bob: 1, flameBoost: boost + 2 }),
      P({ lh: [-14, 2], rh: [14, 2], glow: 3, flameBoost: boost + 4, flame: 1 }),
      P({ lh: [-15, 4], rh: [15, 4], glow: 2, flameBoost: boost + 3, flame: 2 }),
    ] },
    // Braços abertos, palmas para baixo: chama as brasas.
    { name: "summon", fps: 6, frames: [
      P({ lh: [-12, 7], rh: [12, 7], glow: 2, flame: 0 }),
      P({ lh: [-13, 8], rh: [13, 8], glow: 3, flame: 1, flameBoost: boost + 2 }),
      P({ lh: [-12, 7], rh: [12, 7], glow: 2, flame: 2 }),
    ] },
    // Braço para trás, mãos acesas: o leque de bolas de fogo.
    { name: "fan", fps: 8, frames: [
      P({ lh: [-9, 4], rh: [9, 4], glow: 2, flame: 0 }),
      P({ lh: [-12, 2], rh: [12, 2], glow: 3, flame: 1, flameBoost: boost + 2 }),
      P({ lh: [-4, 10], rh: [4, 10], glow: 3, flame: 2, flameBoost: boost + 3 }),
    ] },
    { name: "hurt", fps: 10, frames: [flashWhite(P({})), P({ flame: 1 })] },
  ];
}

export function heraldAnims(): Anim[] { return animsFor(NORMAL, false); }
export function heraldRageAnims(): Anim[] { return animsFor(RAGE, true); }
