// Tocha de poste da Floresta (prólogo): um tronco fino com a ponta envolta em
// pano e preso por um aro de ferro. Apagada, só uma brasa fraca; acesa, a
// chama balança (4 quadros). Desenhada por código, como o resto da arte.
import { PixelCanvas, outline } from "./canvas.ts";
import { flame, FLAME_FRAMES } from "./ruins.ts";

const WOOD = { base: "#8a5a3c", light: "#b4805a", dark: "#5a3a28" };
const IRON = { base: "#3a4466", light: "#5a6988" };
const STONE = { base: "#5d7a85", dark: "#3f5560" };

export const FOREST_TORCH_WIDTH = 12;
export const FOREST_TORCH_HEIGHT = 30;

const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col);
};

/** Poste, pedras de apoio no chão e o aro de ferro da ponta (igual aceso ou apagado). */
function post(c: PixelCanvas): void {
  // pedras que seguram o poste
  rect(c, 2, 27, 8, 2, STONE.base);
  rect(c, 3, 26, 3, 1, STONE.base);
  rect(c, 7, 26, 2, 1, STONE.dark);
  rect(c, 2, 28, 8, 1, STONE.dark);
  // tronco (claro à esquerda, escuro à direita) e um nó na madeira
  rect(c, 5, 13, 3, 14, WOOD.base);
  rect(c, 5, 13, 1, 14, WOOD.light);
  rect(c, 7, 13, 1, 14, WOOD.dark);
  c.set(6, 19, WOOD.dark);
  c.set(6, 22, WOOD.dark);
  // aro de ferro e pano enrolado na ponta
  rect(c, 3, 10, 7, 1, IRON.light);
  rect(c, 3, 11, 7, 2, IRON.base);
  rect(c, 4, 13, 5, 1, IRON.base);
}

/** Tocha apagada: pano queimado e uma brasa fraca. */
export function forestTorchUnlit(): PixelCanvas {
  const c = new PixelCanvas(FOREST_TORCH_WIDTH, FOREST_TORCH_HEIGHT);
  post(c);
  rect(c, 4, 8, 5, 3, "#262b44");
  rect(c, 5, 7, 3, 1, "#262b44");
  c.set(6, 8, "#be4a2f");
  outline(c, "#181425");
  return c;
}

/** Tocha acesa (4 quadros: a chama balança). */
export function forestTorchLit(frame: number): PixelCanvas {
  const c = new PixelCanvas(FOREST_TORCH_WIDTH, FOREST_TORCH_HEIGHT);
  post(c);
  rect(c, 4, 9, 5, 2, "#3a2a2a");
  const [dx, tall] = FLAME_FRAMES[frame % FLAME_FRAMES.length];
  flame(c, 6, 9, 6, dx, tall);
  outline(c, "#181425");
  return c;
}
