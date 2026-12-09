// Lobo: os quadros vêm de uma imagem de referência (scripts/pixel-art/wolf-source.png), já reduzida para
// o tamanho do jogo, com a paleta limitada e contorno escuro, olhando para a ESQUERDA (o jogo espelha).
// A folha tem 8 colunas de 64x36: linha 0 = parado (7), 1 = andando (7), 2 = ataque (5), 3 = dano (5).
// As outras pelagens (branco, sombrio, selvagem) são a mesma arte recolorida por luminosidade.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { PixelCanvas } from "./canvas.ts";
import { flash, type Anim } from "./animations.ts";

const FW = 64, FH = 36;
const OUTLINE = "#181425";

/** Rampa de cores (escura → clara) de cada pelagem; "gray" usa as cores originais da referência. */
const RAMPS: Record<string, { ramp: string[]; eye: string } | null> = {
  gray: null,
  snow: { ramp: ["#56688f", "#8aa0c6", "#c2d1ec", "#f2f7ff"], eye: "#3ab4f0" },
  dark: { ramp: ["#10121c", "#222739", "#3a4260", "#66719a"], eye: "#ee3030" },
  wild: { ramp: ["#37221a", "#6a4228", "#a8723f", "#dcaa72"], eye: "#f0c848" },
};

const hex = (n: number[]): string => `#${n.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function ramp(stops: string[], t: number): string {
  const k = Math.max(0, Math.min(1, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)), f = k - i;
  const a = rgb(stops[i]), b = rgb(stops[i + 1]);
  return hex(a.map((v, j) => Math.round(v + (b[j] - v) * f)));
}

/** Troca uma cor da pelagem cinza pela da pelagem pedida (olho amarelo vira o olho da pelagem). */
function tint(color: string, look: string): string {
  const r = RAMPS[look];

  if (color === OUTLINE || !r) return color;

  const [R, G, B] = rgb(color);
  const isEye = R > 150 && G > 110 && B < 120 && R - B > 60; // o olho amarelo da referência

  return isEye ? r.eye : ramp(r.ramp, ((R * 0.3 + G * 0.59 + B * 0.11) / 255 - 0.1) / 0.62);
}

let sheet: PNG | null = null;
function frame(row: number, col: number, look: string): PixelCanvas {
  sheet ??= PNG.sync.read(fs.readFileSync(fileURLToPath(new URL("./wolf-source.png", import.meta.url))));
  const c = new PixelCanvas(FW, FH), r = RAMPS[look];

  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const o = ((row * FH + y) * sheet.width + col * FW + x) * 4;
    if (sheet.data[o + 3] < 128) continue;
    const [R, G, B] = [sheet.data[o], sheet.data[o + 1], sheet.data[o + 2]];
    c.set(x, y, tint(hex([R, G, B]), look));
  }

  return c;
}

// ---- Andando para cima / para baixo (visto de frente e de costas) ----
// A referência só tem o lobo de lado; estes quadros são desenhados aqui, com as mesmas cores da arte cinza.
const G = { dark: "#323041", shade: "#46425a", mid: "#645e7b", base: "#7c7490", light: "#9c91aa", pale: "#b0a4b8", hi: "#c6bac8", eye: "#e8d060" };

function ell(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / (rx + 0.4)) ** 2 + ((y - cy) / (ry + 0.4)) ** 2 <= 1) c.set(x, y, color);
    }
  }
}

function outline(c: PixelCanvas): void {
  const solid = c.data.map((v) => v !== null);

  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (solid[y * c.width + x]) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && solid[(y + dy) * c.width + x + dx]);

      if (near) c.set(x, y, OUTLINE);
    }
  }
}

/** `down` = indo para a câmera (cabeça embaixo); senão de costas (cabeça em cima). step: 0..3 do ciclo de passos. */
function wolfVertical(down: boolean, step: number, look: string): PixelCanvas {
  const c = new PixelCanvas(FW, FH), cx = 32;
  const sw = [0, 1, 0, -1][step], lift = [-2, 0, 2, 0][step], bob = step % 2 === 1 ? -1 : 0;
  // y(): em "up" espelha na vertical (cabeça em cima, rabo embaixo)
  const Y = (v: number): number => (down ? v : 35 - v) + bob;

  // rabo (atrás do corpo: em cima quando desce, embaixo quando sobe)
  ell(c, cx + sw, Y(6), 2.5, 4, G.mid); ell(c, cx + sw * 2, Y(3), 1.5, 2, G.pale);
  // patas de trás
  ell(c, cx - 6, Y(14 + lift / 2), 2, 4, G.shade); ell(c, cx + 6, Y(14 - lift / 2), 2, 4, G.shade);
  // corpo
  ell(c, cx, Y(15), 6, 9, G.mid); ell(c, cx, Y(13), 4, 6, G.base);
  if (!down) { ell(c, cx, Y(11), 2, 5, G.shade); } else { ell(c, cx, Y(10), 1, 6, G.shade); } // faixa escura nas costas
  // patas da frente
  ell(c, cx - 5, Y(28 - lift / 2), 2, 4, G.mid); ell(c, cx + 5, Y(28 + lift / 2), 2, 4, G.mid);
  ell(c, cx - 5, Y(30 - lift / 2), 2, 1, G.pale); ell(c, cx + 5, Y(30 + lift / 2), 2, 1, G.pale);
  // ombros/peito
  ell(c, cx, Y(23), 6, 5, G.base); ell(c, cx, Y(25), 4, 3, G.light);
  // orelhas (triângulos pontudos no alto da cabeça)
  for (const sx of [-1, 1]) {
    const ear = [[3, 0], [4, 0], [3, 1], [4, 1], [5, 1], [3, 2], [4, 2], [5, 2], [4, 3], [5, 3], [4, 4], [5, 4], [6, 4]];
    for (const [dx, dy] of ear) c.set(cx + sx * dx, Y(20 + dy), G.shade);
    c.set(cx + sx * 4, Y(22), down ? G.pale : G.shade);
    c.set(cx + sx * 4, Y(23), down ? G.pale : G.shade);
  }
  // cabeça
  ell(c, cx, Y(26), 6, 4.5, down ? G.light : G.mid);
  if (down) {
    ell(c, cx, Y(29), 3, 3, G.hi);                       // focinho
    c.set(cx, Y(31), G.dark); c.set(cx - 1, Y(31), G.dark); c.set(cx + 1, Y(31), G.dark); // nariz
    c.set(cx - 3, Y(25), G.eye); c.set(cx + 3, Y(25), G.eye);                            // olhos
    c.set(cx - 3, Y(24), G.dark); c.set(cx + 3, Y(24), G.dark);
    c.set(cx - 5, Y(28), G.pale); c.set(cx + 5, Y(28), G.pale);                         // bochechas
  } else {
    ell(c, cx, Y(25), 4, 3, G.shade);                    // nuca
  }

  // Encolhe para o tamanho do lobo de lado (amostra o pixel mais próximo) e só depois põe o contorno.
  const small = new PixelCanvas(FW, FH), k = 0.74, bottom = 33;

  for (let y = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++) {
      const sx = Math.round(cx + (x - cx) / k), sy = Math.round(bottom + (y - bottom) / k);

      small.set(x, y, c.get(sx, sy));
    }
  }

  outline(small);
  const out = new PixelCanvas(FW, FH);

  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const v = small.get(x, y); if (v) out.set(x, y, tint(v, look)); };

  return out;
}

export function wolfAnims(look: string = "gray"): Anim[] {
  const f = (row: number, col: number): PixelCanvas => frame(row, col, look);
  const range = (row: number, n: number): PixelCanvas[] => Array.from({ length: n }, (_, i) => f(row, i));

  return [
    { name: "idle", fps: 6, frames: range(0, 6) },
    { name: "walk", fps: 10, frames: range(1, 6) },
    { name: "attack", fps: 10, frames: range(2, 5) },
    { name: "run", fps: 14, frames: range(4, 7) },
    { name: "hurt", fps: 10, frames: [flash(f(3, 0)), f(3, 1), f(3, 2), f(3, 3)] },
    { name: "die", fps: 8, frames: range(5, 6) },
    { name: "walk-down", fps: 8, frames: [0, 1, 2, 3].map((i) => wolfVertical(true, i, look)) },
    { name: "walk-up", fps: 8, frames: [0, 1, 2, 3].map((i) => wolfVertical(false, i, look)) },
  ];
}
