// Peças da interface em pixel art (inventário). As molduras são "9-slice":
// os cantos ficam fixos e as bordas/meio esticam para qualquer tamanho
// (Phaser NineSlice). A borda de cada uma está em UI_SLICES.
import { PixelCanvas, outline } from "./canvas.ts";
import { P } from "./palette.ts";
import { ellipse, blob } from "./procedural.ts";

/** Largura da borda (em pixels da arte) de cada moldura. */
export const UI_SLICES = { "ui-frame": 6, "ui-box": 3, "ui-slot": 3 } as const;

// Moldura grande: madeira escura com friso dourado e rebites nos cantos.
export function uiFrame(): PixelCanvas {
  const S = 16;
  const c = new PixelCanvas(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.min(x, y, S - 1 - x, S - 1 - y); // distância até a beirada
      let col: string;
      if (d === 0) col = P.contorno;
      else if (d === 1) col = x === 1 || y === 1 ? P.amarelo : P.marrom; // luz em cima/esquerda
      else if (d === 2) col = P.ouro;
      else if (d === 3) col = P.marromEscuro;
      else if (d === 4) col = P.contorno;
      else col = P.noite;
      c.set(x, y, col);
    }
  }
  // Rebites dourados nos 4 cantos.
  for (const [x, y] of [[2, 2], [S - 3, 2], [2, S - 3], [S - 3, S - 3]]) {
    c.set(x, y, P.areia);
  }
  return c;
}

// Painel interno (cada coluna): pedra azulada com relevo.
export function uiBox(): PixelCanvas {
  const S = 9;
  const c = new PixelCanvas(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.min(x, y, S - 1 - x, S - 1 - y);
      let col: string;
      if (d === 0) col = P.contorno;
      else if (d === 1) col = x === 1 || y === 1 ? P.cinzaAzulado : P.noite;
      else if (d === 2) col = P.contorno;
      else col = P.ardosia;
      c.set(x, y, col);
    }
  }
  return c;
}

// Encaixe de item: afundado (sombra em cima/esquerda, luz embaixo/direita).
export function uiSlot(): PixelCanvas {
  const S = 9;
  const c = new PixelCanvas(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.min(x, y, S - 1 - x, S - 1 - y);
      let col: string;
      if (d === 0) col = P.contorno;
      else if (d === 1) col = x === 1 || y === 1 ? P.contorno : P.cinzaAzulado;
      else if (d === 2) col = x === 2 || y === 2 ? P.noite : P.ardosia;
      else col = P.noite;
      c.set(x, y, col);
    }
  }
  return c;
}

// Botão de fechar: pedra vermelha com um X claro.
export function uiClose(): PixelCanvas {
  const c = new PixelCanvas(13, 13);
  ellipse(c, 6.5, 6.5, 6, 6, P.vermelhoEscuro);
  ellipse(c, 6, 6, 4.6, 4.6, P.vermelho);
  for (let i = 0; i < 5; i++) {
    c.set(4 + i, 4 + i, P.branco);
    c.set(8 - i, 4 + i, P.branco);
  }
  outline(c, P.contorno);
  return c;
}

// Pedestal de pedra com grama, onde o herói fica no inventário.
export function uiPedestal(): PixelCanvas {
  const c = new PixelCanvas(48, 18);
  const stone = new PixelCanvas(48, 18);
  ellipse(stone, 24, 10, 22, 6.5, P.cinzaAzulado);
  ellipse(stone, 24, 8, 21, 5.5, P.cinza);
  ellipse(stone, 24, 7.5, 18, 4, P.cinzaClaro);
  outline(stone, P.contorno);
  c.draw(stone, 0, 0);
  // Tufos de grama e flores na borda.
  const grass = new PixelCanvas(48, 18);
  blob(grass, [[9, 6, 3], [38, 6, 3.2], [16, 4.5, 2]], [8, 4], [P.verdeClaro, P.verde, P.verdeEscuro], P.contorno, 9);
  c.draw(grass, 0, 0);
  c.set(9, 5, P.amarelo); c.set(38, 5, P.rosa); c.set(16, 3, P.branco);
  return c;
}
