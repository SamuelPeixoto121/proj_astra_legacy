// Ancião da Alvorada, desenhado à mão pixel por pixel. Cada letra é uma cor
// da legenda e "." é transparente.
import { PixelCanvas } from "./canvas.ts";
import { P } from "./palette.ts";

export const elder = () => PixelCanvas.fromRows([
  "..o.............",
  ".oco..oooooo....",
  ".oCo.oRRRRRRo...",
  "..o.oRrrrrrrRo..",
  "..k.oRssssssRo..",
  "..k.orsossosro..",
  "..k.orSwwwwSro..",
  "..k.oRwwwwwwRo..",
  "..kooRrWwwWrRo..",
  "..kssrRrWWrRro..",
  "..koorRrrrrRro..",
  "..k.ordRrrRdro..",
  "..k.ordRrrRdro..",
  "..k.odrrrrrrdo..",
  "..k.oddrrrrddo..",
  "..K..oooooooo...",
], {
  o: P.contorno, c: P.ciano, C: P.azul, k: P.marrom, K: P.marromEscuro,
  r: P.cinza, R: P.cinzaClaro, d: P.cinzaAzulado, s: P.pele, S: P.peleSombra,
  w: P.branco, W: P.cinzaClaro,
});
