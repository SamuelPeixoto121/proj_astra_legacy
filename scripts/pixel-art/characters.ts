// Ancião da Alvorada: velho sábio da vila, um pouco curvado, careca
// com cabelo branco dos lados, sobrancelhas e barba longas, manto de tecido
// simples (verde-musgo com xale bege) e cajado de madeira com um cristal.
import { PixelCanvas } from "./canvas.ts";
import { P } from "./palette.ts";

export const elderBody = () => PixelCanvas.fromRows([
  "......oooooo......",
  ".....osssssSo.....",
  "....osssssssSo....",
  "...owsssssssSwo...",
  "...owWwssssWwwo...",
  "...owsossssosWo...",
  "....oSsssssssSo...",
  "....owwssSswwo....",
  "...oawwwwwwwwwao..",
  "..oaAwwwwwwwwwAao.",
  "..oaAAwwwwwwwAAao.",
  ".ogaAAAwwwwwAAAago",
  ".oggaaAAwwwAAaaggo",
  ".oggggaAAwAAaggggo",
  ".ogggggbbbbbbggggo",
  ".oGgggggbybgggggdo",
  ".oGGgggggggggggddo",
  ".oGGgggggggggggddo",
  ".oGGggggggggggggdo",
  "oGGGgggggggggggddo",
  "oGGggggggggggggddo",
  "ooooookkoookkooooo",
], {
  o: P.contorno, s: P.pele, S: P.peleSombra, w: P.branco, W: P.cinzaClaro,
  a: P.bege, A: P.areia, g: P.verde, G: P.verdeClaro, d: P.verdeEscuro,
  b: P.marromEscuro, y: P.ouro, k: P.marromEscuro,
});

export function elder(): PixelCanvas {
  const body = elderBody();
  const c = new PixelCanvas(24, 26);
  // Cajado de madeira torto, com um cristal azul preso no topo.
  for (let y = 4; y < 26; y++) {
    const x = y < 8 ? 3 : 2;
    c.set(x - 1, y, P.contorno); c.set(x, y, y % 5 === 0 ? P.marromEscuro : P.marrom); c.set(x + 1, y, P.contorno);
  }
  c.draw(body, 5, 4);
  for (const [x, y, col] of [[3, 1, P.branco], [2, 2, P.ciano], [3, 2, P.branco], [4, 2, P.ciano], [3, 3, P.azul]] as [number, number, string][]) c.set(x, y, col);
  for (const [x, y] of [[3, 0], [2, 1], [4, 1], [1, 2], [5, 2], [2, 3], [4, 3]]) if (!c.get(x, y)) c.set(x, y, P.contorno);
  // Braço com a manga do manto até o cajado, e a mão segurando.
  for (let x = 4; x <= 7; x++) {
    c.set(x, 15, P.contorno); c.set(x, 16, P.verde); c.set(x, 17, P.verdeEscuro); c.set(x, 18, P.contorno);
  }
  c.set(3, 16, P.pele); c.set(3, 17, P.peleSombra);
  return c;
}
