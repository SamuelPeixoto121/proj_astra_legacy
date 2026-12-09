// Inimigos dos Picos Congelados em pixel art: Cavaleiro de Gelo, Colosso de Gelo (armadura) e Espírito do
// Inverno (segunda forma). Os quadros do Cavaleiro e do Colosso vêm de uma imagem de referência, já reduzida
// para o tamanho do jogo (frost-knight-source.png e frost-colossus-source.png, com contorno escuro).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { PixelCanvas } from "./canvas.ts";
import { P } from "./palette.ts";
import { flash, type Anim } from "./animations.ts";

type Pred = (x: number, y: number) => boolean;

const ellP = (cx: number, cy: number, rx: number, ry: number): Pred =>
  (x, y) => ((x - cx) / (rx + 0.4)) ** 2 + ((y - cy) / (ry + 0.4)) ** 2 <= 1;
const rectP = (ax: number, y0: number, bx: number, y1: number, round = false): Pred =>
  (x, y) => {
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx);
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    if (!round) return true;
    return !((x === x0 || x === x1) && (y === y0 || y === y1));
  };
/** Triângulo/polígono convexo por 3 pontos. */
function triP(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): Pred {
  const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);

  return (x, y) => {
    const d1 = s(x, y, ax, ay, bx, by), d2 = s(x, y, bx, by, cx, cy), d3 = s(x, y, cx, cy, ax, ay);

    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
}

/** Pinta `pred` dentro de `box` com uma rampa (escuro → claro), luz vinda de cima à esquerda, e borda escura. */
function paint(c: PixelCanvas, pred: Pred, box: [number, number, number, number], ramp: string[], edge: string | null = P.noite): void {
  const x0 = Math.min(box[0], box[2]), x1 = Math.max(box[0], box[2]), y0 = Math.min(box[1], box[3]), y1 = Math.max(box[1], box[3]), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = Math.max(1, (x1 - x0) / 2), hh = Math.max(1, (y1 - y0) / 2);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!pred(x, y)) continue;
      const border = !pred(x - 1, y) || !pred(x + 1, y) || !pred(x, y - 1) || !pred(x, y + 1);
      const d = ((x - cx) / hw) * 0.55 + ((y - cy) / hh) * 0.85;
      const t = 1 - Math.max(0, Math.min(0.999, (d + 1.2) / 2.4));

      c.set(x, y, border && edge && (x > cx || y > cy) ? edge : ramp[Math.floor(t * ramp.length)]);
    }
  }
}

function outline(c: PixelCanvas): void {
  const solid = c.data.map((v) => v !== null);

  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (solid[y * c.width + x]) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && solid[(y + dy) * c.width + x + dx]);

      if (near) c.set(x, y, P.contorno);
    }
  }
}

const STEEL = ["#1b2a6b", "#2f4fb0", "#6b9be8", "#b8d8ff"];
const CRYST = ["#2347b8", "#4a86ec", "#8fc4ff", "#e4f4ff"];

function loadSheet(name: string, fw: number, fh: number): (row: number, col: number) => PixelCanvas {
  const png = PNG.sync.read(fs.readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url))));

  return (row, col) => {
    const c = new PixelCanvas(fw, fh);

    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const o = ((row * fh + y) * png.width + col * fw + x) * 4;

        if (png.data[o + 3] < 128) continue;
        c.set(x, y, `#${[0, 1, 2].map((i) => png.data[o + i].toString(16).padStart(2, "0")).join("")}`);
      }
    }

    return c;
  };
}

function shift(src: PixelCanvas, dx: number, dy: number): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);

  c.draw(src, dx, dy);

  return c;
}

// ============================ Cavaleiro de Gelo ============================
// Quadros da referência: linha 0 parado, 1 andando (3), 2 ataque (levanta / estocada), 3 correndo (3), 4 bloqueando (2), 5 morte (5).
// Olha para a direita (o jogo espelha ao andar para a esquerda).

/** Sobe o tronco 1 pixel (respiração): as linhas acima de `waist` sobem, as de baixo ficam. */
function breathe(src: PixelCanvas, waist: number): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) c.set(x, y, src.get(x, y <= waist ? y + 1 : y));
  }

  return c;
}

export function iceKnightAnims(): Anim[] {
  const f = loadSheet("frost-knight-source.png", 36, 32);
  const idle = f(0, 0), up = breathe(idle, 17);
  const [w0, w1, w2] = [f(1, 0), f(1, 1), f(1, 2)];
  const [r0, r1, r2] = [f(3, 0), f(3, 1), f(3, 2)];
  const [raise, thrust] = [f(2, 0), f(2, 1)];

  return [
    { name: "idle", fps: 3, frames: [idle, up, idle, up] },
    { name: "walk", fps: 10, frames: [w0, shift(w1, 0, -1), w1, w2, shift(w2, 0, -1), w1] },
    { name: "run", fps: 12, frames: [r0, r1, r2, r1] },
    // golpe: ergue a espada, avança com a estocada, segura e recolhe
    { name: "attack", fps: 13, frames: [shift(idle, -1, 0), shift(raise, -1, 0), raise, shift(raise, 0, -1), shift(raise, 1, -1), shift(thrust, 1, 0), shift(thrust, 3, 0), shift(thrust, 4, 0), shift(thrust, 3, 0), shift(thrust, 2, 0), shift(idle, 1, 0), idle] },
    { name: "block", fps: 8, frames: [f(4, 0), f(4, 1)] },
    // prepara o golpe: ergue a espada e segura no alto
    { name: "windup", fps: 6, frames: [shift(idle, 0, -1), raise, shift(raise, 0, -1), shift(raise, 0, -1)] },
    // morte: ajoelha e cai de costas (linha 5 da folha)
    { name: "die", fps: 8, frames: [f(5, 0), f(5, 1), f(5, 2), f(5, 3), f(5, 4)] },
    // dano: recua com o corpo branco, depois se firma
    { name: "hurt", fps: 10, frames: [flash(shift(idle, -2, 0)), shift(idle, -2, 0), shift(idle, -1, 0), idle] },
  ];
}

// ============================ Colosso de Gelo ============================
// Um quadro grande da referência; andar, respirar e erguer o corpo são deslocamentos dele.

function darken(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);

  src.data.forEach((col, i) => {
    if (!col) return;
    if (col === P.contorno) { c.data[i] = col; return; }
    const v = [1, 3, 5].map((k) => parseInt(col.slice(k, k + 2), 16));
    const g = (v[0] + v[1] + v[2]) / 3;

    c.data[i] = `#${v.map((x) => Math.round((x * 0.45 + g * 0.2) * 0.8).toString(16).padStart(2, "0")).join("")}`;
  });

  return c;
}

export function colossusAnims(): Anim[] {
  const f = loadSheet("frost-colossus-source.png", 70, 72);
  const row = (r: number, n: number): PixelCanvas[] => Array.from({ length: n }, (_, i) => f(r, i));
  const hurt = row(7, 3);

  // Linhas da folha: 0 dormindo, 1 respirando, 2 andando, 3-4 golpe no chão (ergue / bate),
  // 5-6 espinhos (prepara / finca), 7 dano, 8 tonto, 9 despertar, 10 rugido.
  return [
    { name: "dormant", fps: 1, frames: [darken(f(0, 0))] },
    { name: "idle", fps: 3, frames: row(1, 4) },
    { name: "walk", fps: 7, frames: row(2, 6) },
    { name: "slam-wind", fps: 7, frames: row(3, 4) },
    { name: "slam-hit", fps: 12, frames: row(4, 5) },
    { name: "spike-wind", fps: 7, frames: row(5, 3) },
    { name: "spike-hit", fps: 10, frames: row(6, 4) },
    { name: "hurt", fps: 10, frames: [flash(hurt[0]), hurt[1], hurt[2]] },
    { name: "dizzy", fps: 4, frames: row(8, 4) },
    { name: "wake", fps: 5, frames: row(9, 4) },
    { name: "roar", fps: 6, frames: row(10, 3) },
  ];
}

// ========================= Espírito do Inverno (fase 2) =========================

function spiritFrame(f: number): PixelCanvas {
  const c = new PixelCanvas(24, 28), cx = 11.5, pulse = f % 2;
  const ORB = [P.azulEscuro, P.azul, P.ciano, P.branco];

  // caudas de luz embaixo, tremulando
  for (const [dx, len] of [[-4, 6], [0, 8], [4, 6]] as [number, number][]) {
    const l = len + ((f + (dx > 0 ? 1 : 0)) % 3) - 1;

    for (let i = 0; i < l; i++) {
      const w = Math.max(0, Math.round(2 - (i * 2) / l));
      for (let x = -w; x <= w; x++) c.set(Math.round(cx + dx + x + Math.sin((i + f * 2) * 0.9) * 0.7), 19 + i, i < l / 2 ? P.ciano : P.azul);
    }
  }

  paint(c, ellP(cx, 12, 7 + pulse * 0.4, 7 + pulse * 0.4), [3, 4, 20, 21], ORB, P.azulEscuro);
  paint(c, ellP(cx, 12, 4, 4), [8, 8, 15, 16], [P.ciano, P.branco, P.branco], null);
  for (const x of [9, 10, 13, 14]) c.set(x, 11, P.noite);
  c.set(10, 12, P.azul); c.set(13, 12, P.azul);

  outline(c);

  return c;
}

export function spiritAnims(): Anim[] {
  return [
    { name: "idle", fps: 6, frames: [0, 1, 2, 3].map(spiritFrame) },
    { name: "hurt", fps: 10, frames: [flash(spiritFrame(0)), spiritFrame(1)] },
  ];
}

/** Estilhaço de gelo (aponta para cima; o jogo gira). */
export function frostShard(): PixelCanvas {
  const c = new PixelCanvas(7, 11);

  paint(c, triP(0, 10, 6, 10, 3, 0), [0, 0, 6, 10], [P.ciano, P.cinzaClaro, P.branco], P.azul);
  c.set(3, 5, P.azul); c.set(3, 6, P.azul);
  outline(c);

  return c;
}
