// Cavaleiro Dracônico em pixel art: armadura escura com detalhes vermelhos,
// elmo com chifres de dragão, ombreiras em forma de asa e capa rasgada.
// A espada é um desenho separado (a cena gira ela). Folhas:
// - "dragon-knight": dormant (apagado), idle (respira) e hurt;
// - "dragon-knight-rage": igual, mas com olhos e gema em brasa e rachaduras.
// - "dragon-knight-sword": a espada larga apontando para a direita.
import { PixelCanvas, line } from "./canvas.ts";
import type { Anim } from "./animations.ts";

const W = 36;
const H = 46;
const OUT = "#0e0c12";
const DARK = "#24232b";
const MID = "#3b3944";
const LIGHT = "#55525f";
const HI = "#7a7686";
const CAPE = ["#2a0a0c", "#4a1416", "#6a1c1e"];
const OFF = "#3a2626";

interface Look { accent: string; accentDark: string; eye: string; gem: string; rage: boolean }

const CALM: Look = { accent: "#9a2a2a", accentDark: "#5c1a1e", eye: "#ff4a3a", gem: "#ff4a3a", rage: false };
const RAGE: Look = { accent: "#e0402a", accentDark: "#8a1c14", eye: "#fff0c0", gem: "#fff0c0", rage: true };

function rect(c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col);
}

function disc(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, shade: (nx: number, ny: number) => string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) c.set(x, y, shade(nx, ny));
    }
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

const metal = (nx: number, ny: number): string => {
  const l = -nx * 0.6 - ny * 0.7;
  return l > 0.55 ? HI : l > 0.1 ? LIGHT : l > -0.5 ? MID : DARK;
};

/** bob: respiração (0-1); sway: balanço da capa (0-3); awake: olhos e gema acesos. */
interface Extra { hurt?: boolean; crouch?: number; lean?: number; lift?: 0 | 1 | -1 }

/** Empurra as linhas de cima (tronco e elmo) `dx` pixels de lado: o corpo se inclina. */
function leanUpper(c: PixelCanvas, dx: number, splitY: number): void {
  if (dx === 0) return;
  const rows: (string | null)[][] = [];
  for (let y = 0; y < splitY; y++) {
    rows.push(Array.from({ length: c.width }, (_, x) => c.get(x, y)));
    for (let x = 0; x < c.width; x++) c.data[y * c.width + x] = null;
  }
  rows.forEach((row, y) => row.forEach((col, x) => c.set(x + dx, y, col)));
}

function pose(look: Look, bob: number, sway: number, awake: boolean, extra: Extra = {}): PixelCanvas {
  const { hurt = false, crouch = 0, lean = 0, lift = 0 } = extra;
  const c = new PixelCanvas(W, H);
  const cx = 18;
  const y0 = 6 - bob + crouch;
  const glow = awake ? look.eye : OFF;

  // Capa rasgada atrás.
  for (let y = y0 + 10; y <= 42; y++) {
    const t = (y - (y0 + 10)) / (42 - y0 - 10);
    const half = Math.round(8 + t * 9);
    for (let x = cx - half; x <= cx + half; x++) {
      const jag = ((x + sway * 2) % 4 + 4) % 4;
      const bottom = 42 - (jag === 0 ? 3 : jag === 1 ? 0 : jag === 2 ? 2 : 1);
      if (y > bottom) continue;
      const edge = Math.abs(x - cx) / half;
      c.set(x, y, edge > 0.8 ? CAPE[0] : edge > 0.4 ? CAPE[1] : CAPE[2]);
    }
  }

  // Pernas e botas.
  [11, 20].forEach((lx, i) => {
    const up = lift === 0 ? 0 : (i === 0 ? lift : -lift) > 0 ? 2 : 0; // a perna que dá o passo sobe
    rect(c, lx, 37 - up, 6, 6, DARK);
    rect(c, lx, 37 - up, 1, 6, MID);
    rect(c, lx + 1, 39 - up, 4, 1, LIGHT); // joelheira
    rect(c, lx - 1, 42 - up, 8, 3, DARK);
    rect(c, lx, 42 - up, 6, 1, MID);
  });

  // Saiote de placas.
  rect(c, 10, y0 + 31, 16, 5, DARK);
  for (let x = 10; x < 26; x += 4) rect(c, x, y0 + 31, 1, 5, MID);
  rect(c, 10, y0 + 31, 16, 1, look.accentDark);

  // Tronco.
  rect(c, 9, y0 + 13, 18, 18, MID);
  rect(c, 11, y0 + 14, 14, 11, LIGHT);
  rect(c, 11, y0 + 14, 14, 1, HI);
  rect(c, 11, y0 + 14, 1, 11, HI);
  rect(c, 24, y0 + 15, 1, 10, MID);
  rect(c, cx, y0 + 14, 1, 11, MID); // crista do peitoral
  rect(c, 9, y0 + 25, 18, 1, DARK);
  rect(c, 9, y0 + 28, 18, 3, look.accent); // cinto
  rect(c, 9, y0 + 30, 18, 1, look.accentDark);
  rect(c, cx - 1, y0 + 28, 3, 3, "#c9a24a"); // fivela
  c.set(cx, y0 + 29, DARK);
  // Gema no peito.
  rect(c, cx - 1, y0 + 18, 3, 3, glow);
  c.set(cx, y0 + 19, awake && look.rage ? "#ffffff" : awake ? "#ffb0a0" : OFF);
  if (awake) { c.set(cx, y0 + 17, look.accentDark); c.set(cx, y0 + 21, look.accentDark); }

  // Rachaduras de fúria (só na versão furiosa).
  if (look.rage) {
    for (const [a, b, d, e] of [[12, y0 + 22, 14, y0 + 27], [23, y0 + 16, 21, y0 + 21], [12, 39, 13, 43], [23, 38, 22, 43]]) {
      line(c, a, b, d, e, look.eye);
    }
  }

  // Ombreiras em forma de asa, com espinhos para cima e para fora.
  for (const side of [-1, 1]) {
    const px = side < 0 ? 2 : 24;
    rect(c, px, y0 + 12, 10, 6, DARK);
    rect(c, px, y0 + 12, 10, 1, LIGHT);
    rect(c, px + (side < 0 ? 0 : 9), y0 + 12, 1, 6, MID);
    rect(c, px + 1, y0 + 17, 8, 1, look.accentDark);
    const ox = side < 0 ? 2 : 33;
    line(c, ox, y0 + 12, ox + side * 2, y0 + 5, look.accent);
    line(c, ox + (side < 0 ? 1 : -1), y0 + 12, ox + side * 1, y0 + 6, look.accentDark);
    line(c, ox + side * 4, y0 + 12, ox + side * 5, y0 + 8, look.accent);
  }

  // Elmo com chifres de dragão.
  disc(c, cx, y0 + 8, 6.5, 7, metal);
  rect(c, 13, y0 + 12, 10, 3, DARK); // queixo
  rect(c, 13, y0 + 8, 10, 2, "#0a080c"); // fenda
  rect(c, cx - 1, y0 + 1, 2, 5, look.accent); // crista
  const eye = hurt ? "#ffffff" : glow;
  for (const ex of [14, 20]) { rect(c, ex, y0 + 8, 2, 2, eye); }
  for (const side of [-1, 1]) {
    const hx = cx + side * 6;
    line(c, hx, y0 + 4, hx + side * 3, y0 + 1, "#d8cdb0");
    line(c, hx + side * 3, y0 + 1, hx + side * 4, y0 - 3, "#d8cdb0");
    line(c, hx + side * 4, y0 + 2, hx + side * 5, y0 - 2, look.accentDark);
    c.set(hx + side * 4, y0 - 4, look.accent);
  }

  leanUpper(c, lean, 36);
  outline(c);
  return c;
}

function flashWhite(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col && col !== OUT ? "#ffffff" : col; });
  return c;
}

function anims(look: Look): Anim[] {
  return [
    { name: "dormant", fps: 2, frames: [pose(look, 0, 0, false)] },
    { name: "idle", fps: 3, frames: [pose(look, 0, 0, true), pose(look, 1, 1, true), pose(look, 1, 2, true), pose(look, 0, 3, true)] },
    { name: "walk", fps: 7, frames: [pose(look, 0, 0, true, { lift: 1 }), pose(look, 1, 1, true), pose(look, 0, 2, true, { lift: -1 }), pose(look, 1, 3, true)] },
    { name: "windup", fps: 8, frames: [pose(look, 0, 0, true, { crouch: 1, lean: -1 }), pose(look, 0, 1, true, { crouch: 2, lean: -2 })] },
    { name: "strike", fps: 14, frames: [pose(look, 0, 0, true, { crouch: 2, lean: 2 }), pose(look, 0, 1, true, { crouch: 1, lean: 1 })] },
    { name: "guard", fps: 6, frames: [pose(look, 0, 0, true, { crouch: 2 }), pose(look, 0, 1, true, { crouch: 3 })] },
    { name: "hurt", fps: 10, frames: [flashWhite(pose(look, 0, 0, true)), pose(look, 0, 1, true, { hurt: true })] },
  ];
}

export function dragonKnightAnims(): Anim[] { return anims(CALM); }
export function dragonKnightRageAnims(): Anim[] { return anims(RAGE); }

/** A espada larga apontando para a direita (o cabo fica na ponta esquerda). */
export function dragonKnightSword(): PixelCanvas {
  const c = new PixelCanvas(26, 11);
  const my = 5;
  rect(c, 1, my - 1, 5, 3, "#3a2a1e"); // cabo
  for (const x of [2, 4]) c.set(x, my, "#5a4430");
  rect(c, 0, my - 2, 2, 5, "#c9a24a"); // pomo
  rect(c, 6, my - 5, 2, 11, "#9a2a2a"); // guarda
  rect(c, 6, my - 5, 2, 1, "#c9a24a"); rect(c, 6, my + 5, 2, 1, "#c9a24a");
  rect(c, 8, my - 2, 15, 5, "#d0d4dc"); // lâmina
  rect(c, 8, my - 2, 15, 1, "#f2f5fa");
  rect(c, 8, my + 2, 15, 1, "#8a90a0");
  rect(c, 9, my, 13, 1, "#aab0bc"); // sulco
  for (let i = 0; i < 3; i++) rect(c, 23 + i, my - 1 + (i > 1 ? 1 : 0), 1, 3 - (i > 1 ? 2 : 0), "#e4e8f0"); // ponta
  outline(c);
  return c;
}

/** Braço de manopla apontando para a direita; gira em volta do ombro (esquerda). */
export function dragonKnightArm(): PixelCanvas {
  const c = new PixelCanvas(11, 8);
  rect(c, 0, 2, 4, 4, MID); rect(c, 0, 2, 4, 1, LIGHT); // braço
  rect(c, 3, 1, 2, 6, DARK); rect(c, 3, 1, 2, 1, LIGHT); // cotoveleira
  rect(c, 5, 2, 3, 4, MID); rect(c, 5, 2, 3, 1, LIGHT); // antebraço
  rect(c, 7, 1, 3, 6, DARK); rect(c, 7, 1, 3, 1, LIGHT); rect(c, 9, 3, 1, 2, MID); // punho
  outline(c);
  return c;
}
