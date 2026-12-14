// Brasa Viva em pixel art: criaturinha de rocha escura com rachaduras de
// magma, olhos acesos e uma chama na cabeça. Animações: idle (a chama
// dança), walk (saltitando), fuse (pavio aceso: rachaduras brilham, boca
// aberta e a chama cresce) e hurt.
import { PixelCanvas } from "./canvas.ts";
import type { Anim } from "./animations.ts";

const W = 26;
const H = 28;
const OUT = "#150b0b";
const SHELL = ["#1f1311", "#38231d", "#5a3a2d", "#80583f"]; // do escuro ao claro (rocha chamuscada)
const MAGMA = { low: "#c9421a", mid: "#ff5a1f", high: "#ff8a2a", hot: "#ffb347", white: "#fff0a0" };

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

/** Uma pose. bob: sobe/desce o corpo; step: pé que levanta; flame: 0-2; angry: pavio aceso. */
function pose(bob: number, step: number, flame: number, angry: boolean, hurt = false): PixelCanvas {
  const c = new PixelCanvas(W, H);
  const cx = 13;
  const by = 17 - bob; // centro do corpo

  // Pés (dois tocos de rocha).
  const lift = (side: number) => (step === side ? 2 : 0);
  disc(c, cx - 5, 25 - lift(1), 3, 2, (_x, y) => (y < 0 ? SHELL[2] : SHELL[0]));
  disc(c, cx + 5, 25 - lift(-1), 3, 2, (_x, y) => (y < 0 ? SHELL[2] : SHELL[0]));

  // Casca: rocha com luz vinda de cima à esquerda.
  disc(c, cx, by, 10.5, 9, (nx, ny) => {
    const lit = -nx * 0.55 - ny * 0.85;
    return lit > 0.55 ? SHELL[3] : lit > 0.05 ? SHELL[2] : lit > -0.5 ? SHELL[1] : SHELL[0];
  });
  // Placas de rocha (textura).
  for (const [x, y] of [[cx - 7, by - 4], [cx + 6, by - 5], [cx - 3, by - 8], [cx + 8, by + 2], [cx - 8, by + 3]]) {
    c.set(x, y, SHELL[3]); c.set(x + 1, y, SHELL[2]);
  }

  // Rachaduras de magma (mais vivas quando está zangada).
  const crack = angry ? MAGMA.hot : MAGMA.mid;
  const crackLow = angry ? MAGMA.high : MAGMA.low;
  const cracks: [number, number][][] = [
    [[cx - 8, by + 1], [cx - 7, by + 2], [cx - 6, by + 4], [cx - 6, by + 6]],
    [[cx + 8, by - 1], [cx + 7, by + 1], [cx + 7, by + 3], [cx + 5, by + 5]],
    [[cx - 2, by + 6], [cx - 1, by + 7], [cx + 1, by + 7]],
  ];
  cracks.forEach((path, i) => path.forEach(([x, y], k) => c.set(x, y, (k + i + flame) % 3 === 0 ? crack : crackLow)));

  // Núcleo na barriga: brilha.
  const core = angry ? MAGMA.white : MAGMA.hot;
  disc(c, cx, by + 4, 3, 2.2, () => MAGMA.mid);
  disc(c, cx, by + 4, 1.8, 1.4, () => core);
  c.set(cx, by + 4, MAGMA.white);

  // Rosto: olhos acesos sob uma sobrancelha de rocha.
  const eye = hurt ? "#ffffff" : angry ? MAGMA.white : MAGMA.hot;
  for (const ex of [cx - 4, cx + 3]) {
    c.set(ex, by - 3, SHELL[0]); c.set(ex + 1, by - 3, SHELL[0]); c.set(ex + 2, by - 3, SHELL[0]);
    c.set(ex, by - 2, eye); c.set(ex + 1, by - 2, eye);
    c.set(ex, by - 1, MAGMA.mid); c.set(ex + 1, by - 1, MAGMA.mid);
  }
  if (angry) { // boca aberta, brilhando
    for (let x = cx - 3; x <= cx + 3; x++) c.set(x, by + 1, SHELL[0]);
    for (let x = cx - 2; x <= cx + 2; x++) c.set(x, by + 2, MAGMA.high);
  }

  // Chama na cabeça (3 formas; maior com o pavio aceso).
  const base = by - 9;
  const heights = angry ? [9, 12, 10] : [7, 9, 8];
  const h = heights[flame % 3];
  for (let i = 0; i < h; i++) {
    const half = Math.max(0, Math.round((1 - i / h) * (angry ? 3 : 2.2)));
    const sway = flame === 1 ? (i > h / 2 ? 1 : 0) : flame === 2 ? (i > h / 2 ? -1 : 0) : 0;
    for (let x = -half; x <= half; x++) {
      const outer = Math.abs(x) === half;
      c.set(cx + x + sway, base - i, i < h * 0.35 ? (outer ? MAGMA.high : MAGMA.hot) : outer ? MAGMA.mid : MAGMA.high);
    }
  }
  c.set(cx + (flame === 1 ? 1 : flame === 2 ? -1 : 0), base - 1, MAGMA.white);

  outline(c);
  return c;
}

function flashWhite(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col && col !== OUT ? "#ffffff" : col; });
  return c;
}

export function emberAnims(): Anim[] {
  return [
    { name: "idle", fps: 5, frames: [pose(0, 0, 0, false), pose(0, 0, 1, false), pose(1, 0, 2, false), pose(0, 0, 1, false)] },
    { name: "walk", fps: 9, frames: [pose(0, 1, 0, false), pose(1, 0, 1, false), pose(0, -1, 2, false), pose(1, 0, 1, false)] },
    { name: "fuse", fps: 12, frames: [pose(0, 0, 0, true), pose(1, 0, 1, true), pose(0, 0, 2, true), pose(1, 0, 1, true)] },
    { name: "hurt", fps: 10, frames: [flashWhite(pose(0, 0, 0, false)), pose(0, 0, 1, false, true)] },
  ];
}
