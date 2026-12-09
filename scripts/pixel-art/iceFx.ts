// Efeitos de gelo do chefe dos Picos: espinho que brota do chão e estilhaço arremessado.
import { PixelCanvas } from "./canvas.ts";
import { P } from "./palette.ts";
import type { Anim } from "./animations.ts";

function spire(c: PixelCanvas, cx: number, base: number, h: number, w: number): void {
  for (let j = 0; j < h; j++) {
    const half = Math.max(0, Math.round((w / 2) * Math.pow(1 - j / h, 0.85)));
    for (let i = -half; i <= half; i++) {
      const edge = i === -half ? 1 : i === half ? 3 : 0;
      c.set(cx + i, base - j, i <= -half / 2 ? (edge === 1 ? P.branco : P.ciano) : i < half / 2 ? P.azul : edge === 3 ? P.azulEscuro : P.azul);
    }
    if (h > 8 && j % 5 === 2) c.set(cx - Math.floor(half / 3), base - j, P.branco);
  }
  c.set(cx, base - h + 1, P.branco);
}
function outline(c: PixelCanvas): PixelCanvas {
  const s = c.data.map((v) => v !== null); const o = new PixelCanvas(c.width, c.height); o.draw(c, 0, 0);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { if (s[y * c.width + x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && s[(y + dy) * c.width + x + dx])) o.set(x, y, P.contorno); }
  return o;
}

const SW = 22, SH = 30, BASE = 27;
function spikeFrame(center: number, side: number, chips: boolean): PixelCanvas {
  const c = new PixelCanvas(SW, SH);
  for (let x = 3; x < SW - 3; x++) { c.set(x, BASE + 1, P.azulEscuro); if (x > 5 && x < SW - 6) c.set(x, BASE + 2, P.noite); }
  for (let x = 5; x < SW - 5; x++) c.set(x, BASE, x % 3 === 0 ? P.branco : P.ciano);
  if (side) { spire(c, 6, BASE - 1, side, 4); spire(c, SW - 7, BASE - 1, side - 2, 4); }
  spire(c, SW / 2, BASE - 1, center, center > 8 ? 7 : 5);
  if (chips) for (const [x, y] of [[2, BASE - 9], [SW - 3, BASE - 12], [4, BASE - 18], [SW - 5, BASE - 5]] as number[][]) { c.set(x, y, P.branco); c.set(x + 1, y + 1, P.ciano); }
  return outline(c);
}

export function iceSpikeAnims(): Anim[] {
  return [{ name: "erupt", fps: 18, frames: [spikeFrame(3, 0, false), spikeFrame(9, 5, false), spikeFrame(20, 13, true), spikeFrame(18, 11, false), spikeFrame(18, 11, false)] }];
}

/** Estilhaço de gelo arremessado (aponta para a direita). */
export function iceShard(): PixelCanvas {
  const c = new PixelCanvas(18, 9);
  for (let x = 0; x < 15; x++) { const half = x < 4 ? 2 : x < 11 ? 3 : Math.max(0, Math.round((15 - x) * 0.9)); for (let y = -half; y <= half; y++) c.set(x + 1, 4 + y, y < 0 ? P.branco : y === 0 ? P.ciano : P.azul); }
  for (let x = 0; x < 6; x++) { c.set(x, 4, P.ciano); if (x > 1) { c.set(x, 3, P.azul); c.set(x, 5, P.azulEscuro); } }
  c.set(15, 4, P.branco); c.set(16, 4, P.branco);
  return outline(c);
}
