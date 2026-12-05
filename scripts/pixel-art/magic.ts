// Coisas mágicas em pixel art: o Fragmento Astral (cristal dourado que
// brilha) e os portais (espiral de luz girando sobre um círculo de runas).
import { PixelCanvas, outline } from "./canvas.ts";

// ---------- Fragmento Astral ----------

export const FRAGMENT_WIDTH = 24;
export const FRAGMENT_HEIGHT = 34;

/** Cristal dourado facetado; `frame` move o reflexo e as faíscas. */
export function fragmentFrame(frame: number): PixelCanvas {
  const c = new PixelCanvas(FRAGMENT_WIDTH, FRAGMENT_HEIGHT);
  const cx = 12, top = 3, mid = 14, bottom = 30;
  const halfWidth = (y: number): number =>
    y <= mid ? ((y - top) / (mid - top)) * 7 : ((bottom - y) / (bottom - mid)) * 7;

  for (let y = top; y <= bottom; y++) {
    const hw = Math.round(halfWidth(y));
    for (let x = -hw; x <= hw; x++) {
      let col = x < 0 ? "#fee761" : "#feae34"; // lado da luz e lado da sombra
      if (x >= -1 && x <= 0) col = "#fffbe8"; // quina central clara
      if (y > mid && x > 0) col = "#d77643"; // faceta de baixo, mais escura
      if (Math.abs(x) === hw && hw > 1 && x > 0) col = "#d77643"; // beirada
      c.set(cx + x, y, col);
    }
  }
  // linha da cintura (separa as facetas de cima e de baixo)
  for (let x = -7; x <= 7; x++) c.set(cx + x, mid, x < 0 ? "#ead4aa" : "#be4a2f");
  outline(c, "#733e39");

  // reflexo que passa pelo cristal
  const sweep = (frame % 5) * 4 - 2;
  for (let k = 0; k < 9; k++) {
    const x = cx - 5 + sweep + k, y = top + 4 + k * 2;
    if (c.get(x, y) && c.get(x, y) !== "#733e39") { c.set(x, y, "#ffffff"); c.set(x + 1, y, "#ffffff"); }
  }

  // faíscas em cruz em volta
  const sparks: [number, number][][] = [
    [[3, 8], [20, 20]], [[21, 6], [4, 24]], [[2, 17], [20, 11]], [[19, 28], [5, 5]], [[22, 16], [3, 29]],
  ];
  for (const [x, y] of sparks[frame % sparks.length]) {
    c.set(x, y, "#ffffff");
    c.set(x - 1, y, "#fee761"); c.set(x + 1, y, "#fee761"); c.set(x, y - 1, "#fee761"); c.set(x, y + 1, "#fee761");
  }
  return c;
}

// ---------- Portais ----------

export type PortalLook = {
  /** Anel de fora: sombra, tom médio e brilho. */
  ring: [string, string, string];
  /** Espiral: escuro, médio e claro. */
  swirl: [string, string, string];
  core: string;
};

export const PORTAL_LOOKS: Record<string, PortalLook> = {
  light: { ring: ["#be8a34", "#feae34", "#fee761"], swirl: ["#3b2f7a", "#8a72e0", "#e0d4ff"], core: "#ffffff" },
  fire: { ring: ["#a22633", "#f77622", "#feae34"], swirl: ["#5a1a22", "#d9402a", "#feae34"], core: "#fee761" },
  astral: { ring: ["#be8a34", "#fee761", "#ffffff"], swirl: ["#a8742c", "#ffd76a", "#fffbe8"], core: "#ffffff" },
};

export const PORTAL_WIDTH = 30;
export const PORTAL_HEIGHT = 44;
/** Linha do centro da elipse do portal (o resto fica abaixo: runas). */
export const PORTAL_CENTER_ROW = 19;
export const PORTAL_FRAMES = 6;

/** Um quadro do portal: espiral girando dentro de um anel, em cima de runas. */
export function portalFrame(look: PortalLook, frame: number): PixelCanvas {
  const c = new PixelCanvas(PORTAL_WIDTH, PORTAL_HEIGHT);
  const cx = 15, cy = PORTAL_CENTER_ROW, rx = 12, ry = 17;
  const turn = (frame / PORTAL_FRAMES) * Math.PI * 2;

  for (let y = 0; y < PORTAL_HEIGHT; y++) {
    for (let x = 0; x < PORTAL_WIDTH; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      const r = Math.hypot(nx, ny);
      if (r > 1) continue;
      const a = Math.atan2(ny, nx);

      if (r > 0.8) {
        // anel: brilho que corre em volta
        const run = Math.sin(a * 3 - turn * 2);
        c.set(x, y, run > 0.7 ? look.ring[2] : ny > 0.2 && nx < 0 ? look.ring[0] : look.ring[1]);
      } else if (r < 0.16) {
        c.set(x, y, look.core);
      } else {
        // espiral: três braços que giram
        const v = Math.sin(3 * a + r * 6 - turn);
        const dither = (x + y) % 2 === 0;
        c.set(x, y, v > 0.5 ? look.swirl[2] : v > -0.1 ? (dither && v < 0.15 ? look.swirl[2] : look.swirl[1]) : look.swirl[0]);
      }
    }
  }
  outline(c, "#181425");

  // círculo de runas no chão, embaixo do portal (as runas piscam em ordem)
  const rcx = 15, rcy = 38;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const x = Math.round(rcx + Math.cos(t) * 14), y = Math.round(rcy + Math.sin(t) * 4);
    const lit = (i + frame * 3) % 16 < 4;
    c.set(x, y, lit ? look.ring[2] : look.ring[0]);
    if (lit) c.set(x, y + 1, look.ring[1]);
  }
  return c;
}
