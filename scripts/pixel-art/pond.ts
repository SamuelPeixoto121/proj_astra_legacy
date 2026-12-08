// Peixinho que pula no laguinho da Floresta. 3 quadros virado para a direita:
// subindo (focinho para cima), no alto (na horizontal) e descendo. O jogo
// espelha o quadro quando o pulo vai para a esquerda.
import { PixelCanvas, outline } from "./canvas.ts";

export const FISH_SIZE = 16;

const BODY = { top: "#c0cbdc", mid: "#8b9bb4", belly: "#e8eef8", fin: "#f77622", eye: "#181425" };

/** Peixe na horizontal (virado para a direita), desenhado no centro de um quadro vazio. */
function levelFish(): PixelCanvas {
  const c = new PixelCanvas(FISH_SIZE, FISH_SIZE);
  const cx = 8, cy = 8;

  // corpo oval (5 de meia largura, 2 de meia altura)
  for (let y = -2; y <= 2; y++) {
    for (let x = -5; x <= 5; x++) {
      if ((x / 5.2) ** 2 + (y / 2.4) ** 2 > 1) continue;
      c.set(cx + x, cy + y, y < 0 ? BODY.top : y === 0 ? BODY.mid : BODY.belly);
    }
  }
  // cauda (esquerda), barbatana de cima e olho
  for (const [x, y] of [[-6, -1], [-7, -2], [-7, -1], [-7, 0], [-7, 1], [-6, 0], [-6, 1], [-8, -3], [-8, 2]] as const) c.set(cx + x, cy + y, BODY.fin);
  c.set(cx - 1, cy - 3, BODY.fin);
  c.set(cx, cy - 3, BODY.fin);
  c.set(cx + 3, cy - 1, BODY.eye);

  return c;
}

/** Gira o desenho (em graus, sentido horário na tela) por vizinho mais próximo. */
function rotate(src: PixelCanvas, degrees: number): PixelCanvas {
  const out = new PixelCanvas(src.width, src.height);
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const cx = (src.width - 1) / 2, cy = (src.height - 1) / 2;

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const dx = x - cx, dy = y - cy;
      // posição de origem = giro inverso
      const sx = Math.round(cx + dx * cos + dy * sin);
      const sy = Math.round(cy - dx * sin + dy * cos);
      out.set(x, y, src.get(sx, sy));
    }
  }

  return out;
}

/** 0 = subindo, 1 = no alto, 2 = descendo. */
export function pondFish(frame: number): PixelCanvas {
  const angle = [-40, 0, 40][frame] ?? 0;
  const c = rotate(levelFish(), angle);

  outline(c, "#181425");

  return c;
}
