// Arte de Ignis, o Dragão das Sombras, visto de cima e olhando para a direita
// (+x). Cada parte é uma imagem separada: o jogo monta o dragão, gira tudo
// junto e anima cauda, patas, asas e mandíbula (src/characters/ignis.ts).
import { PixelCanvas, outline, line } from "./canvas.ts";
import { BAYER, hash, mix, pick, rect } from "./citadel.ts";

const SC = ["#1a0606", "#2e0a0a", "#4a1010", "#6a1a14", "#8a2a1c", "#a8402a"] as const; // escamas
const GD = ["#7a5018", "#c98a3a", "#f2c25a", "#ffe49a"] as const; // espinhos dourados
const WM = ["#1c0606", "#2e0a0c", "#4a1214", "#6a1c1c", "#8a2a24"] as const; // membrana da asa
const BONE = ["#2a1a18", "#5a3e32", "#8a6a50", "#c8a878"] as const; // ossos e garras
const HORN = ["#6a4a30", "#a8844e", "#d8b878", "#f4e0a8"] as const;
const OUTL = "#0c0404";

/** Escama: tom base (0 escuro a 5 claro) com o desenho de escamas em fileiras. */
function scaleTone(x: number, y: number, base: number): number {
  const row = Math.floor(y / 3);
  const edge = (x + (row % 2) * 2) % 4 === 0 && y % 3 !== 1;

  return base + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.6 - (edge ? 0.42 : 0) + (hash(x, y, 9) - 0.5) * 0.3;
}

function inPolygon(px: number, py: number, pts: [number, number][]): boolean {
  let inside = false;

  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];

    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
}

function spike(c: PixelCanvas, x: number, y: number, big = false): void {
  rect(c, x - 1, y, 3, 1, GD[1]);
  c.set(x - 1, y - 1, GD[2]);
  c.set(x, y - 1, GD[3]);
  c.set(x - 1, y + 1, GD[0]);
  c.set(x, y + 1, GD[1]);
  if (big) {
    c.set(x - 2, y, GD[0]);
    c.set(x - 2, y - 1, GD[1]);
    c.set(x - 2, y + 1, GD[0]);
  }
}

// ---------------------------------------------------------------- corpo
export function body(): PixelCanvas {
  const c = new PixelCanvas(48, 30);
  const cx = 24;
  const cy = 15;

  for (let y = 0; y < 30; y++) {
    for (let x = 0; x < 48; x++) {
      const nx = (x - cx) / 22;
      const ny = (y - cy) / 13.5;

      if (nx * nx + ny * ny > 1) continue;

      // luz vem de cima: o lado de cima é mais claro; faixa mais clara nas costas
      let tone = 3.4 - ny * 1.5 - Math.abs(nx) ** 3 * 1.2;

      if (Math.abs(ny) < 0.32) tone += 0.7;
      c.set(x, y, pick(SC, scaleTone(x, y, tone)));
    }
  }

  // espinhos dourados no meio das costas
  [11, 18, 25, 32].forEach((x, i) => spike(c, x, cy, i === 0 || i === 3));
  // barriga/ombros: sombra nas pontas
  outline(c, OUTL);

  return c;
}

// ---------------------------------------------------------------- cabeça
/** 40x27: pescoço, crânio com chifres e focinho. Quadro 0 fechado, 1 aberto. */
export function head(open: boolean): PixelCanvas {
  const W = 40;
  const H = 27;
  const c = new PixelCanvas(W, H);
  const cy = 13;

  const fill = (cx: number, ry: number, rx: number, ofy: number, base: number): void => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - (cy + ofy)) / ry;

        if (nx * nx + ny * ny > 1) continue;
        c.set(x, y, pick(SC, scaleTone(x, y, base - 0.9 + (1 - Math.abs(ny)) * 1.4)));
      }
    }
  };

  // (o pescoço é feito de segmentos separados, que se mexem no jogo)

  const jaw = open ? 4 : 0;

  // mandíbula de baixo (desce quando abre) e focinho de cima
  fill(30, 4.2, 8, jaw, 2.4);

  if (open) {
    // dentro da boca: brasa
    for (let x = 25; x < 39; x++) {
      for (let y = cy - 2; y <= cy + 2; y++) {
        c.set(x, y, y === cy ? "#ffc15a" : "#e0561f");
      }
    }
    // dentes
    for (let x = 28; x < 39; x += 3) {
      c.set(x, cy - 3, "#f4ecd8");
      c.set(x, cy + 4 + 0, "#f4ecd8");
    }
  }

  fill(30, 4.4, 9, -jaw * 0.6, 3.5);
  fill(20, 7.4, 9.5, 0, 3.4); // crânio

  // chifres curvos para trás
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [[18, cy + s * 6], [12, cy + s * 9], [6, cy + s * 11], [1, cy + s * 12]];

    for (let i = 0; i < pts.length - 1; i++) {
      line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], HORN[2]);
      line(c, pts[i][0], pts[i][1] - s, pts[i + 1][0], pts[i + 1][1] - s, HORN[1]);
    }
    c.set(18, cy + s * 6, HORN[3]);
    c.set(17, cy + s * 6, HORN[2]);
    c.set(1, cy + s * 12, HORN[0]);
    // pequenos espinhos na testa
    c.set(14, cy + s * 4, GD[1]);
    c.set(12, cy + s * 3, GD[0]);
  }

  // olhos amarelos e narinas
  for (const s of [-1, 1]) {
    const ey = cy + s * 5;

    rect(c, 22, ey - 1, 3, 2, "#ffd84a");
    c.set(23, ey - 1, "#fff6b0");
    c.set(24, ey, "#6a2a00");
    c.set(36, cy + s * 2, SC[0]);
    c.set(37, cy + s * 2, SC[1]);
  }
  // crista dourada no meio da cabeça
  for (let x = 12; x < 28; x += 3) c.set(x, cy, GD[x % 2 ? 1 : 2]);

  return c;
}

// ---------------------------------------------------------------- tronco em partes
/** 26x27: 0 peito, 1 barriga, 2 quadril. Cada parte se curva separada. */
export function trunkSegment(kind: number): PixelCanvas {
  const c = new PixelCanvas(26, 27);
  const rx = [10.5, 11.5, 10][kind];
  const ry = [11.5, 12.2, 10.2][kind];
  const cx = 12.5;
  const cy = 13;

  for (let y = 0; y < 27; y++) {
    for (let x = 0; x < 26; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;

      if (nx * nx + ny * ny > 1) continue;

      let tone = 2.5 + (1 - Math.abs(ny)) * 1.7 - Math.abs(nx) ** 3 * 0.7;

      c.set(x, y, pick(SC, scaleTone(x + kind * 5, y, tone)));
    }
  }
  spike(c, 12, 13, kind === 0);
  if (kind === 1) {
    spike(c, 7, 13);
    spike(c, 17, 13);
  }
  return c;
}

/** Coxa: 10x8, sai do quadril (origem à esquerda) até o joelho. */
export function thigh(): PixelCanvas {
  const c = new PixelCanvas(10, 8);

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 10; x++) {
      const nx = (x - 4.5) / 5;
      const ny = (y - 3.5) / (3.2 + (4.5 - x) * 0.08);

      if (nx * nx + ny * ny <= 1) c.set(x, y, pick(SC, scaleTone(x, y, 2.2 + (1 - Math.abs(ny)) * 1.4)));
    }
  }
  return c;
}

/** Canela e pé com garras: 14x8, do joelho (esquerda) até as garras. */
export function shin(): PixelCanvas {
  const c = new PixelCanvas(14, 8);

  for (let x = 0; x < 11; x++) {
    const half = x < 7 ? 3 - x * 0.1 : 3.4 + (x - 7) * 0.2;

    for (let y = 0; y < 8; y++) {
      const ny = (y - 3.5) / half;

      if (Math.abs(ny) <= 1) c.set(x, y, pick(SC, scaleTone(x + 3, y, 2.1 + (1 - Math.abs(ny)) * 1.3)));
    }
  }
  [1, 3, 5].forEach((y, k) => {
    rect(c, 10, y, 3, 1, BONE[3]);
    c.set(12 + (k === 1 ? 1 : 0), y, BONE[2]);
    c.set(10, y, BONE[2]);
  });
  return c;
}

// ---------------------------------------------------------------- cauda
/** 16x16: segmento i (0 grosso a 7 fino); o quadro 8 é a lâmina da ponta. */
export function tailSegment(i: number): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  const cx = 7.5;
  const cy = 7.5;

  if (i === 8) {
    // lâmina dourada apontando para trás (-x)
    for (let x = 0; x < 15; x++) {
      const half = Math.max(0, 4 * Math.sin(((x + 1) / 16) * Math.PI) ** 0.8 * (x < 4 ? x / 4 : 1));

      for (let y = 0; y < 16; y++) {
        const dy = Math.abs(y - 7.5);

        if (dy <= half) c.set(x, y, dy < half * 0.4 ? GD[3] : dy < half * 0.8 ? GD[2] : GD[1]);
      }
    }
      return c;
  }

  const r = 6.4 - i * 0.55;
  const ry = r * 0.85;

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const nx = (x - cx) / r;
      const ny = (y - cy) / ry;

      if (nx * nx + ny * ny > 1) continue;
      c.set(x, y, pick(SC, scaleTone(x + i * 3, y, 2.4 + (1 - Math.abs(ny)) * 1.7)));
    }
  }
  if (i < 7) spike(c, 7, 7, false);
  return c;
}

// ---------------------------------------------------------------- patas
/** 14x12: pata de cima (a de baixo é o espelho); garras para +x. */
export function leg(): PixelCanvas {
  const c = new PixelCanvas(14, 12);

  // coxa/perna subindo para o corpo (+y) e pé largo
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 14; x++) {
      const nx = (x - 6) / 5.2;
      const ny = (y - 4) / 3.8;
      const thigh = (x - 5) ** 2 / 14 + (y - 8) ** 2 / 16 <= 1;

      if (nx * nx + ny * ny <= 1 || thigh) {
        c.set(x, y, pick(SC, scaleTone(x, y, 2.6 - (y - 4) * 0.12)));
      }
    }
  }
  // garras
  [2, 4, 6].forEach((y, k) => {
    rect(c, 10, y, 3, 1, BONE[3]);
    c.set(12 + (k === 1 ? 1 : 0), y, BONE[2]);
    c.set(10, y, BONE[2]);
  });
  outline(c, OUTL);

  return c;
}

// ---------------------------------------------------------------- asas
/** Asa dobrada (lado de baixo; o de cima é o espelho): 40x12. */
export function wingFolded(): PixelCanvas {
  const c = new PixelCanvas(42, 14);
  const pts: [number, number][] = [[10, 1], [40, 2], [1, 12]];

  for (let y = 0; y < 14; y++) {
    for (let x = 0; x < 42; x++) {
      if (inPolygon(x + 0.5, y + 0.5, pts)) c.set(x, y, pick(WM, 2.2 + y * 0.08 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.7));
    }
  }
  // osso do braço e dedo até a ponta
  line(c, 10, 1, 40, 2, BONE[2]);
  line(c, 10, 2, 40, 3, BONE[1]);
  line(c, 10, 1, 1, 12, BONE[1]);
  line(c, 25, 2, 6, 10, BONE[0]);
  // garra no pulso
  c.set(41, 2, BONE[3]);
  c.set(40, 1, BONE[3]);
  outline(c, OUTL);

  return c;
}

/** Quadros da batida da asa (lado de baixo; o de cima é o espelho): 64x60. */
export const WING_FRAMES = 16;

export function wingOpen(frame = 0): PixelCanvas {
  const W = 64;
  const H = 60;
  const c = new PixelCanvas(W, H);
  const T = (frame / WING_FRAMES) * Math.PI * 2;
  // f: quanto a asa está estendida (batida para cima encurta vista de cima);
  // sweep: a ponta fica para trás da base.
  const f = 0.78 + 0.22 * Math.cos(T);
  const sweep = Math.sin(T) * 5;
  const P = ([x, y]: [number, number]): [number, number] => [x + 10 + sweep * (y / 58), y * f];

  const shoulderL: [number, number] = [31, 1];
  const shoulderR: [number, number] = [54, 3];
  const tip: [number, number] = [38, 58];
  const back: [number, number] = [1, 45];
  const raw: [number, number][] = [shoulderL, shoulderR, tip];
  const fingers: [number, number][] = [];

  for (let k = 1; k <= 3; k++) {
    const t = k / 4;
    const bx = tip[0] + (back[0] - tip[0]) * t;
    const by = tip[1] + (back[1] - tip[1]) * t;
    const mx = tip[0] + (back[0] - tip[0]) * (t - 0.125);
    const my = tip[1] + (back[1] - tip[1]) * (t - 0.125);

    raw.push([mx + (shoulderL[0] - mx) * 0.14, my + (shoulderL[1] - my) * 0.14]);
    raw.push([bx, by]);
    fingers.push([bx, by]);
  }
  raw.push([back[0] + (shoulderL[0] - back[0]) * 0.1, back[1] + (shoulderL[1] - back[1]) * 0.1 - 2]);
  raw.push(back);

  const pts = raw.map(P);
  const wrist = P([46, 4]);
  const shade = (1 - f) * -0.9;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inPolygon(x + 0.5, y + 0.5, pts)) continue;

      const d = Math.hypot(x - 50, y - 4) / 55;

      c.set(
        x,
        y,
        pick(WM, 1.4 + d * 2.3 + shade + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.8 + (hash(x >> 1, y >> 1, 4) - 0.5) * 0.5),
      );
    }
  }

  const tipP = P(tip);
  const sL = P(shoulderL);
  const sR = P(shoulderR);
  const bone = (a: [number, number], b: [number, number], col: string): void =>
    line(c, Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1]), col);

  bone([sL[0] + 6, sL[1] + 1], tipP, BONE[1]);
  bone([sL[0] + 6, sL[1] + 2], [tipP[0], tipP[1] - 1], BONE[2]);
  bone([sR[0] - 2, sR[1] + 1], [tipP[0] + 1, tipP[1]], BONE[0]);
  [...fingers.map(P), P(back)].forEach((fp) => {
    bone([wrist[0] - 4, wrist[1]], fp, BONE[1]);
    bone([wrist[0] - 4, wrist[1] + 1], fp, BONE[0]);
  });
  rect(c, Math.round(sR[0]) - 2, Math.max(0, Math.round(sR[1]) - 2), 3, 3, BONE[3]);
  [...fingers.map(P), P(back), tipP].forEach(([fx, fy]) => c.set(Math.round(fx), Math.round(fy), BONE[3]));
  outline(c, OUTL);

  return c;
}

export const IGNIS_COLORS = { glow: mix("#ff8a2a", "#ffc15a", 0.5) };

/** Silhueta escura (a imagem + 1 pixel em volta): vira o contorno único do dragão. */
export function silhouette(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width + 2, src.height + 2);

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (!src.get(x, y)) continue;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        c.set(x + 1 + dx, y + 1 + dy, OUTL);
      }
    }
  }

  return c;
}
