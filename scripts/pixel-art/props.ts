// Kael (chefe do prólogo), ícones dos itens e a Pedra Astral.
import { PixelCanvas, outline } from "./canvas.ts";
import { P } from "./palette.ts";
import { blob, ellipse } from "./procedural.ts";

// Kael, o Senhor da Corrupção (chefe do prólogo).
// Montado por partes para poder ser animado: cada pose diz onde ficam os
// braços, quanto o corpo flutua, como a barra do manto balança e o brilho
// do núcleo. Quadro de 40x44 (os braços abertos e os chifres precisam de espaço).
export type KaelPose = {
  /** Sobe (negativo) ou desce o corpo inteiro, em pixels. */
  dy: number;
  /** Desloca o corpo para os lados (balanço ao andar). */
  dx?: number;
  /** Ângulo de cada braço a partir de "caído" (0); 90 = aberto na horizontal. */
  armLeft: number;
  armRight: number;
  /** Fase da barra rasgada do manto (0 a 3): as pontas se alternam. */
  hem: number;
  /** Brilho do núcleo e dos olhos: 0 normal, 1 forte, 2 máximo. */
  glow: number;
  /** Garras abertas (ataque e investida). */
  claws?: boolean;
};

export const KAEL_WIDTH = 40;
export const KAEL_HEIGHT = 44;
/** Linha da barra do manto (o "chão" de Kael) com dy = 0. */
export const KAEL_FOOT_ROW = 39;

function kaelArm(c: PixelCanvas, sx: number, sy: number, side: number, angle: number, claws: boolean): void {
  // Manga: círculos ao longo do braço, do ombro até a mão.
  const a = (angle * Math.PI) / 180;
  const ux = Math.sin(a) * side, uy = Math.cos(a);
  const sleeve = new PixelCanvas(c.width, c.height);
  const circles: [number, number, number][] = [];
  for (let t = 0; t <= 9; t += 3) circles.push([sx + ux * t, sy + uy * t, 3.6 - t * 0.12]);
  blob(sleeve, circles, [sx - 3, sy - 3], [P.magenta, P.roxo, P.roxo, P.noite], P.contorno, 11);
  c.draw(sleeve, 0, 0);
  // Mão escura com garras claras.
  const hx = Math.round(sx + ux * 11), hy = Math.round(sy + uy * 11);
  const hand = new PixelCanvas(c.width, c.height);
  hand.set(hx, hy, P.noite); hand.set(hx - 1, hy, P.noite); hand.set(hx, hy - 1, P.noite);
  const spread = claws ? 2 : 1;
  for (const k of [-1, 0, 1]) {
    const px = Math.round(hx + ux * 2 + (k * spread * uy) / 1.5);
    const py = Math.round(hy + uy * 2 - (k * spread * ux) / 1.5);
    hand.set(px, py, P.cinzaClaro);
  }
  outline(hand, P.contorno);
  c.draw(hand, 0, 0);
}

export function kaelPose(pose: KaelPose): PixelCanvas {
  const W = KAEL_WIDTH, H = KAEL_HEIGHT;
  const c = new PixelCanvas(W, H);
  const ox = 4 + (pose.dx ?? 0), oy = 4 + pose.dy; // canto do "Kael de 32x36" no quadro

  // Manto (flutua; a barra balança).
  const robe = new PixelCanvas(W, H);
  blob(robe, [[ox + 16, oy + 19, 9], [ox + 16, oy + 25, 9.5], [ox + 16, oy + 29, 8]], [ox + 10, oy + 14],
    [P.magenta, P.roxo, P.roxo, P.roxo, P.noite], P.contorno, 6);
  // Pontas rasgadas: alternam de tamanho conforme a fase, parecendo tecido ao vento.
  for (let i = 0; i < 6; i++) {
    const x = ox + 9 + i * 3;
    const len = (i + pose.hem) % 3 === 0 ? 3 : (i + pose.hem) % 3 === 1 ? 2 : 1;
    for (let k = 0; k < len; k++) robe.set(x + ((i + pose.hem) % 2 === 0 ? 0 : k > 0 ? 1 : 0), oy + 35 + k, P.noite);
  }
  outline(robe, P.contorno);

  // Braços atrás quando caídos, na frente quando erguidos.
  const shoulderY = oy + 16;
  const armsInFront = pose.armLeft > 40 || pose.armRight > 40;
  if (!armsInFront) {
    kaelArm(c, ox + 7, shoulderY, -1, pose.armLeft, !!pose.claws);
    kaelArm(c, ox + 25, shoulderY, 1, pose.armRight, !!pose.claws);
  }
  c.draw(robe, 0, 0);
  if (armsInFront) {
    kaelArm(c, ox + 7, shoulderY, -1, pose.armLeft, !!pose.claws);
    kaelArm(c, ox + 25, shoulderY, 1, pose.armRight, !!pose.claws);
  }

  // Chifres.
  const horn = (dir: number) => {
    const base = ox + 16 + dir * 5;
    const pts: [number, number][] = [[base, 8], [base + dir, 7], [base + dir * 2, 6], [base + dir * 3, 5], [base + dir * 4, 4], [base + dir * 4, 3], [base + dir * 4, 2], [base + dir * 3, 1], [base + dir * 3, 0]];
    pts.forEach(([x, y], i) => {
      c.set(x, oy + y, i < 4 ? P.cinzaAzulado : P.cinzaClaro);
      if (i < 6) c.set(x, oy + y + 1, P.ardosia);
    });
  };
  horn(-1); horn(1);

  // Capuz escuro.
  const hood = new PixelCanvas(W, H);
  blob(hood, [[ox + 16, oy + 10.5, 6.6], [ox + 16, oy + 6, 3.5]], [ox + 13, oy + 5], [P.ardosia, P.noite, P.noite, P.contorno], P.contorno, 7);
  outline(hood, P.contorno);
  c.draw(hood, 0, 0);

  // Olhos vermelhos (mais claros com brilho forte).
  const eyeHot = pose.glow > 0;
  for (const ex of [ox + 13, ox + 18]) {
    c.set(ex, oy + 10, eyeHot ? P.rosa : P.vermelho); c.set(ex + 1, oy + 10, eyeHot ? P.branco : P.rosa);
    c.set(ex, oy + 11, P.vermelhoEscuro); c.set(ex + 1, oy + 11, P.vermelho);
  }

  // Núcleo de corrupção no peito, maior quando brilha.
  const core = new PixelCanvas(W, H);
  const r = 3.2 + pose.glow * 0.5;
  ellipse(core, ox + 16, oy + 22, r, r, pose.glow === 2 ? P.rosa : P.vermelho);
  ellipse(core, ox + 16, oy + 22, r - 1.4, r - 1.4, pose.glow > 0 ? P.branco : P.rosa);
  core.set(ox + 15, oy + 21, P.branco);
  outline(core, pose.glow === 2 ? P.magenta : P.vermelhoEscuro);
  c.draw(core, 0, 0);
  return c;
}

// ---------- Ícones de itens (16x16) ----------

type SwordColors = { light: string; shade: string; guard: string; grip: string; pommel: string };

function swordIcon(k: SwordColors, wavy = false): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  for (let i = 0; i <= 8; i++) {
    const x = 5 + i, y = 10 - i;
    const off = wavy && i % 3 === 1 ? 1 : 0; // lâmina serrilhada
    c.set(x, y, k.light);
    if (i < 8) c.set(x + 1, y, k.shade);
    if (off) c.set(x + 1, y - 1, k.shade);
  }
  c.set(13, 2, k.light);
  for (let i = -2; i <= 2; i++) c.set(4 + i, 11 + i, k.guard);
  c.set(3, 12, k.grip); c.set(2, 13, k.grip);
  c.set(1, 14, k.pommel);
  outline(c, P.contorno);
  return c;
}

export const ironSword = () => swordIcon({ light: P.cinzaClaro, shade: P.cinza, guard: P.cinzaAzulado, grip: P.marrom, pommel: P.cinzaAzulado });
export const corruptedBlade = () => swordIcon({ light: P.rosa, shade: P.magenta, guard: P.roxo, grip: P.vinho, pommel: P.vermelho }, true);
export const glacialBlade = () => swordIcon({ light: P.branco, shade: P.ciano, guard: P.azul, grip: P.azulEscuro, pommel: P.ciano });

function armorIcon(main: string, shade: string, belt: string, buckle: string, light: string): PixelCanvas {
  const c = PixelCanvas.fromRows([
    "................",
    "................",
    "....ll....ll....",
    "...lAAl..lAAl...",
    "..lAAAAAAAAAAa..",
    ".lAAAaAAAAaAAAa.",
    ".AAAaaAAAAaaAAa.",
    ".aaa.aAAAAAa.aa.",
    ".....AAAAAAa....",
    ".....BBByBBB....",
    ".....AAAAAAa....",
    ".....AAAAAAa....",
    ".....aAAAAaa....",
    ".....aa..aaa....",
    "................",
    "................",
  ], { A: main, a: shade, B: belt, y: buckle, l: light });
  outline(c, P.contorno);
  return c;
}

export const travelerTunic = () => armorIcon(P.bege, P.marrom, P.marromEscuro, P.ouro, P.areia);
export const stoneArmor = () => armorIcon(P.cinza, P.cinzaAzulado, P.ardosia, P.cinzaClaro, P.cinzaClaro);
export const emberMantle = () => armorIcon(P.laranja, P.ferrugem, P.vermelhoEscuro, P.amarelo, P.ouro);

function amuletIcon(gem: string, gemLight: string, gemDark: string, metal: string): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  for (let i = 0; i <= 6; i++) {
    const col = i % 2 === 0 ? metal : P.marrom;
    c.set(3 + Math.round(i * 0.7), 2 + i, col);
    c.set(12 - Math.round(i * 0.7), 2 + i, col);
  }
  ellipse(c, 8, 11.5, 3.6, 3.6, metal);
  ellipse(c, 8, 11.5, 2.4, 2.4, gem);
  c.set(7, 10, gemLight); c.set(8, 10, gemLight); c.set(7, 11, gemLight);
  c.set(9, 13, gemDark); c.set(8, 13, gemDark);
  outline(c, P.contorno);
  return c;
}

export const swampAmulet = () => amuletIcon(P.verdeClaro, P.ciano, P.verde, P.cinzaClaro);
export const dragonHeart = () => amuletIcon(P.vermelho, P.rosa, P.vermelhoEscuro, P.ouro);

export function potion(): PixelCanvas {
  const c = new PixelCanvas(16, 16);
  ellipse(c, 8, 10.5, 4.6, 4.6, P.cinzaClaro);
  for (let y = 9; y <= 14; y++) for (let x = 5; x <= 11; x++) if (Math.hypot(x + 0.5 - 8, y + 0.5 - 10.5) < 3.6) c.set(x, y, y > 12 ? P.vermelhoEscuro : P.vermelho);
  c.set(6, 8, P.branco); c.set(5, 9, P.branco); c.set(6, 9, P.branco); // reflexo
  for (let y = 3; y <= 5; y++) { c.set(7, y, P.cinzaClaro); c.set(8, y, P.cinza); }
  for (let x = 6; x <= 9; x++) { c.set(x, 1, P.marrom); c.set(x, 2, P.marromEscuro); }
  outline(c, P.contorno);
  return c;
}

// ---------- Objetos do mundo ----------

// Pedra Astral (checkpoint): apagada ou acesa.
export function shrine(lit: boolean): PixelCanvas {
  const c = new PixelCanvas(20, 28);
  for (let y = 19; y <= 24; y++) for (let x = 3; x <= 16; x++) c.set(x, y, y === 19 ? P.cinzaClaro : x < 6 ? P.cinza : P.cinzaAzulado);
  for (let y = 13; y <= 18; y++) for (let x = 6; x <= 13; x++) c.set(x, y, y === 13 ? P.cinzaClaro : x < 8 ? P.cinza : P.cinzaAzulado);
  c.set(9, 22, P.ardosia); c.set(10, 22, P.ardosia); c.set(9, 16, P.ardosia); // runas
  const [a, b, d] = lit ? [P.branco, P.ciano, P.azul] : [P.cinza, P.cinzaAzulado, P.ardosia];
  const crystal = [[10, 2], [9, 3], [10, 3], [8, 4], [9, 4], [10, 4], [11, 4], [8, 5], [9, 5], [10, 5], [11, 5],
    [8, 6], [9, 6], [10, 6], [11, 6], [8, 7], [9, 7], [10, 7], [11, 7], [8, 8], [9, 8], [10, 8], [11, 8], [9, 9], [10, 9], [9, 10], [10, 10], [9, 11], [10, 11], [10, 12], [9, 12]];
  for (const [x, y] of crystal) c.set(x, y, x === 9 ? (y < 6 ? a : b) : x < 10 ? b : x === 10 ? b : d);
  for (const [x, y] of crystal) if (x === 11 || (x === 10 && y > 8)) c.set(x, y, d);
  c.set(9, 4, a); c.set(9, 5, a);
  outline(c, P.contorno);
  if (lit) {
    for (const [x, y] of [[4, 3], [15, 6], [5, 9], [14, 1], [16, 11]]) c.set(x, y, P.ciano);
  }
  return c;
}
