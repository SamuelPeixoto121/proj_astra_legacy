// Mata da Floresta em estilo "denso": pinheiros, samambaias, arbustos com
// flores, tocos, cogumelos e juncos; e as copas escuras do primeiro plano.
import { PixelCanvas, seededRandom, outline, line } from "./canvas.ts";
import { P } from "./palette.ts";
import { blob, ellipse, bush } from "./procedural.ts";

export function pine(seed: number, h = 34): PixelCanvas {
  const c = new PixelCanvas(30, h + 6);
  ellipse(c, 15, h + 2, 9, 2.5, P.verdeNoite);
  for (let y = h - 5; y < h + 2; y++) { c.set(14, y, P.marromEscuro); c.set(15, y, P.marrom); }
  const r = seededRandom(seed);
  // Copa: 4 andares de galhos, de cima (estreito) para baixo (largo).
  // Cada andar de baixo é desenhado depois e cobre a base do de cima, como
  // na vista de cima de um pinheiro de verdade. A silhueta inteira ganha
  // contorno uma vez só no fim (sem linhas dentro da copa).
  const crown = new PixelCanvas(30, h + 6);
  const tiers = 4;
  const crownBottom = h - 4;
  const tierHeight = Math.round((crownBottom - 1) / tiers) + 4;
  for (let k = 0; k < tiers; k++) {
    const bottom = Math.round(1 + ((k + 1) * (crownBottom - 1)) / tiers);
    const top = bottom - tierHeight;
    const maxHalf = 4 + k * 2.6;
    // Pontas de galho irregulares na borda de baixo de cada andar.
    const jag = Array.from({ length: 30 }, () => Math.floor(r() * 2));
    for (let y = Math.max(0, top); y <= bottom; y++) {
      const t = (y - top) / tierHeight;
      const half = Math.max(1, t * maxHalf);
      for (let x = Math.ceil(15 - half); x <= Math.floor(15 + half); x++) {
        if (y > bottom - jag[x]) continue;
        const dx = x - 15;
        // Luz vem de cima à esquerda; a barra de baixo de cada andar é sombra.
        let color: string = P.verdeEscuro;
        if (y >= bottom - 1) color = P.verdeNoite;
        else if (dx < -half * 0.35 && t < 0.85) color = P.verde;
        else if (dx > half * 0.5) color = P.verdeNoite;
        else if (r() < 0.12) color = P.verde;
        crown.set(x, y, color);
      }
    }
    // Ponta clara no topo da árvore.
    if (k === 0) crown.set(15, Math.max(0, top + 1), P.verdeClaro);
  }
  outline(crown, P.contorno);
  c.draw(crown, 0, 0);
  return c;
}

export function fern(seed: number): PixelCanvas {
  const c = new PixelCanvas(20, 14);
  const r = seededRandom(seed);
  for (let f = 0; f < 6; f++) {
    const ang = Math.PI + 0.35 + f * 0.48;
    const len = 6 + r() * 3;
    const ex = 10 + Math.cos(ang) * len * 1.3, ey = 12 + Math.sin(ang) * len;
    line(c, 10, 12, Math.round(ex), Math.round(ey), f % 2 ? P.verde : P.verdeClaro);
    // Folhinhas ao longo da fronde.
    for (let t = 0.3; t < 1; t += 0.25) {
      const px = Math.round(10 + (ex - 10) * t), py = Math.round(12 + (ey - 12) * t);
      c.set(px, py - 1, P.verdeClaro);
    }
  }
  outline(c, P.verdeNoite);
  return c;
}

export function flowerBush(seed: number): PixelCanvas {
  const c = bush(seed);
  const r = seededRandom(seed + 3);
  for (let i = 0; i < 9; i++) {
    const x = 2 + Math.floor(r() * 12), y = 2 + Math.floor(r() * 9);
    if (c.get(x, y) && c.get(x, y) !== P.contorno) {
      c.set(x, y, P.amarelo); c.set(x + 1, y, P.ouro);
    }
  }
  return c;
}

export function stump(): PixelCanvas {
  const c = new PixelCanvas(16, 14);
  ellipse(c, 8, 11, 7, 2.5, P.verdeNoite);
  for (let y = 4; y < 11; y++) for (let x = 3; x <= 12; x++) c.set(x, y, x < 6 ? P.marrom : x > 10 ? P.vinho : P.marromEscuro);
  ellipse(c, 7.5, 4.5, 5, 2, P.bege);
  ellipse(c, 7.5, 4.5, 2.5, 1, P.marrom);
  c.set(13, 9, P.verde); c.set(2, 8, P.verdeClaro); // musgo
  outline(c, P.contorno);
  return c;
}

export function mushrooms(): PixelCanvas {
  const c = new PixelCanvas(10, 8);
  for (const [x, y] of [[2, 4], [6, 5]]) {
    c.set(x, y + 1, P.areia); c.set(x, y + 2, P.areia);
    c.set(x - 1, y, P.vermelho); c.set(x, y, P.vermelho); c.set(x + 1, y, P.vermelho);
    c.set(x, y - 1, P.vermelho); c.set(x, y, P.branco);
  }
  outline(c, P.contorno);
  return c;
}

// Taboas (juncos) na beira do lago.
export function reeds(seed: number): PixelCanvas {
  const c = new PixelCanvas(12, 16);
  const r = seededRandom(seed);
  for (let k = 0; k < 4; k++) {
    const x = 2 + k * 2 + Math.floor(r() * 2), top = 2 + Math.floor(r() * 5);
    for (let y = top; y < 15; y++) c.set(x + (y < top + 3 && k % 2 ? 1 : 0), y, y > 11 ? P.verdeEscuro : P.verde);
    if (k % 2 === 0) { c.set(x, top, P.marromEscuro); c.set(x, top + 1, P.marrom); c.set(x, top + 2, P.marrom); }
  }
  outline(c, P.verdeNoite);
  return c;
}


// Copa escura do primeiro plano (canto de cima à esquerda; o jogo espelha
// para os outros cantos). Folhas na borda, recorte irregular e cipós.
export function canopyCorner(width: number, height: number, seed: number): PixelCanvas {
  const c = new PixelCanvas(width, height);
  const dark = ["#1c3a30", "#132a23", "#0d1d18", "#0d1d18"];
  const r = seededRandom(seed);
  const clusters: [number, number, number][] = [];
  // Massa principal colada no canto e "dedos" de folhagem saindo dela.
  clusters.push([0, 0, height * 0.55]);
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    clusters.push([t * width * 0.85, (1 - t) * height * 0.45 * r() + 4, 8 + r() * 12]);
  }
  blob(c, clusters, [width * 0.6, height * 0.6], dark, "#071210", seed);
  // Folhas soltas na borda.
  for (let i = 0; i < width * 2; i++) {
    const x = Math.floor(r() * width), y = Math.floor(r() * height);
    const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => c.get(x + dx * 3, y + dy * 3));
    if (!c.get(x, y) && near) {
      c.set(x, y, "#132a23"); c.set(x + 1, y + 1, "#132a23"); c.set(x + 2, y, "#1c3a30");
    }
  }
  // Cipós pendurados.
  for (let k = 0; k < 3; k++) {
    const x = Math.floor(width * (0.25 + k * 0.22));
    let top = 0;
    while (top < height && c.get(x, top)) top++;
    const len = 8 + Math.floor(r() * 14);
    for (let y = 0; y < len; y++) {
      c.set(x + Math.round(Math.sin(y / 4)), top + y, y % 4 === 0 ? "#1c3a30" : "#0d1d18");
    }
    c.set(x + Math.round(Math.sin(len / 4)), top + len, "#3e8948");
  }
  return c;
}
