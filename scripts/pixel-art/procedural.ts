// Arte gerada por código: grama, árvores, arbustos e pedras.
import { PixelCanvas, seededRandom } from "./canvas.ts";
import { P } from "./palette.ts";

export const TILE = 16;

// ---------- Grama ----------
export function grassTile(seed: number): PixelCanvas {
  const rnd = seededRandom(seed);
  const c = new PixelCanvas(TILE, TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const r = rnd();
      c.set(x, y, r < 0.06 ? P.verdeClaro : r < 0.12 ? P.verdeEscuro : P.verde);
    }
  }
  // Tufinhos de grama em "v".
  const tufts = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < tufts; i++) {
    const x = 1 + Math.floor(rnd() * 13);
    const y = 2 + Math.floor(rnd() * 12);
    c.set(x, y - 1, P.verdeClaro);
    c.set(x + 2, y - 1, P.verdeClaro);
    c.set(x + 1, y, P.verdeClaro);
    c.set(x, y, P.verdeEscuro);
    c.set(x + 2, y, P.verdeEscuro);
  }
  return c;
}

// ---------- Copas redondas (árvores e arbustos) ----------
type Circle = [cx: number, cy: number, r: number];

export function blob(
  c: PixelCanvas,
  circles: Circle[],
  light: [number, number],
  shades: string[],
  outline: string,
  seed: number,
): void {
  const rnd = seededRandom(seed);
  const inside = (x: number, y: number) =>
    circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  const maxR = Math.max(...circles.map((k) => k[2])) * 2;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (inside(x + 0.5, y + 0.5)) {
        // Mais perto da luz = cor mais clara. O "ondulado" cria tufos de folhas.
        const dist = Math.hypot(x - light[0], y - light[1]) / maxR;
        const wave = 0.12 * Math.sin(x * 1.7 + y * 0.6) * Math.cos(y * 1.3 - x * 0.4);
        const v = dist + wave + (rnd() - 0.5) * 0.08;
        const i = Math.min(shades.length - 1, Math.max(0, Math.floor(v * shades.length * 1.1)));
        c.set(x, y, shades[i]);
      }
    }
  }
  // Contorno escuro em volta.
  const copy = c.data.slice();
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (copy[y * c.width + x]) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return c.inside(nx, ny) && copy[ny * c.width + nx];
      });
      if (near) c.set(x, y, outline);
    }
  }
}

export function ellipse(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, color: string) {
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) c.set(x, y, color);
    }
  }
}

export const LEAVES = [P.verdeClaro, P.verde, P.verde, P.verdeEscuro, P.verdeNoite];

export function tree(seed: number): PixelCanvas {
  const c = new PixelCanvas(32, 40);
  ellipse(c, 16, 36, 11, 3.5, P.verdeEscuro); // sombra no chão
  // Tronco.
  for (let y = 24; y < 37; y++) {
    for (let x = 13; x <= 18; x++) {
      const edge = x === 13 || x === 18 || y === 36;
      c.set(x, y, edge ? P.contorno : x <= 14 ? P.marrom : x >= 17 ? P.vinho : P.marromEscuro);
    }
  }
  c.set(12, 36, P.contorno); c.set(19, 36, P.contorno); // raízes
  const crown = new PixelCanvas(32, 30);
  blob(crown, [[16, 12, 11], [8, 18, 7.5], [24, 18, 7.5], [16, 20, 8]], [9, 5], LEAVES, P.contorno, seed);
  c.draw(crown, 0, 0);
  return c;
}

export function bush(seed: number): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  ellipse(c, 8, 13.5, 7, 2.5, P.verdeEscuro);
  const b = new PixelCanvas(16, 15);
  blob(b, [[5, 9, 4.5], [11, 9, 4.5], [8, 6.5, 5]], [5, 3], LEAVES, P.contorno, seed);
  c.draw(b, 0, 0);
  // Frutinhas.
  const rnd = seededRandom(seed + 7);
  for (let i = 0; i < 3; i++) {
    const x = 3 + Math.floor(rnd() * 10), y = 4 + Math.floor(rnd() * 7);
    if (b.get(x, y) && b.get(x, y) !== P.contorno) c.set(x, y, P.vermelho);
  }
  return c;
}

export function rock(seed: number): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  ellipse(c, 8, 13.5, 7, 2.5, P.verdeEscuro);
  const r = new PixelCanvas(16, 15);
  blob(r, [[6, 10, 4.5], [10, 9, 4.5]], [5, 6], [P.cinzaClaro, P.cinza, P.cinzaAzulado, P.ardosia], P.contorno, seed);
  c.draw(r, 0, 0);
  return c;
}

// Árvore menor (24x30), para variar o tamanho da floresta.
export function smallTree(seed: number): PixelCanvas {
  const c = new PixelCanvas(24, 30);
  ellipse(c, 12, 27, 8, 2.6, P.verdeEscuro);
  for (let y = 18; y < 28; y++) {
    for (let x = 10; x <= 13; x++) {
      const edge = x === 10 || x === 13 || y === 27;
      c.set(x, y, edge ? P.contorno : x === 11 ? P.marrom : P.marromEscuro);
    }
  }
  const crown = new PixelCanvas(24, 22);
  blob(crown, [[12, 9, 8], [6.5, 13, 5.5], [17.5, 13, 5.5]], [7, 4], LEAVES, P.contorno, seed);
  c.draw(crown, 0, 0);
  return c;
}
