// Arte das Ruínas do Santuário (Ato 2): chão e muralha, colunas, entulho,
// braseiros, tochas, altar e a Sentinela de Pedra (golem) com animações.
// Tudo desenhado por código (sem imagens prontas); a mesma execução gera
// sempre as mesmas imagens (sorteio com semente).
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";
import type { Anim } from "./animations.ts";

// ---------- cores ----------
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number): string =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => {
  const x = hex(a), y = hex(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
};
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col);
};

type Pal = { base: string; light: string; dark: string; deep: string };
/** Pedra azul-esverdeada do santuário. */
const STONE: Pal = { base: "#3f5560", light: "#5d7a85", dark: "#2c3e48", deep: "#1b2a33" };
/** Pedra mais clara e arroxeada da Sentinela. */
const GOLEM: Pal = { base: "#5a6988", light: "#8b9bb4", dark: "#3a4466", deep: "#262b44" };
const MOSS = ["#3e8948", "#63c74d", "#265c42"];
const WALL_OUTLINE = "#10181e";

/** Bloco de pedra com luz vindo de cima e da esquerda. */
function block(c: PixelCanvas, x: number, y: number, w: number, h: number, p: Pal, seed: number): void {
  if (w < 2 || h < 2) return;
  const rnd = seededRandom(seed);
  rect(c, x, y, w, h, p.base);
  for (let i = 0; i < w; i++) c.set(x + i, y, p.light);
  for (let j = 0; j < h; j++) c.set(x, y + j, p.light);
  for (let i = 0; i < w; i++) c.set(x + i, y + h - 1, p.dark);
  for (let j = 0; j < h; j++) c.set(x + w - 1, y + j, p.dark);
  for (let n = 0; n < (w * h) / 14; n++) {
    c.set(x + 1 + Math.floor(rnd() * (w - 2)), y + 1 + Math.floor(rnd() * (h - 2)), rnd() < 0.5 ? p.dark : p.light);
  }
}

/** Musgo nas bordas de cima das pedras. */
function moss(c: PixelCanvas, x: number, y: number, w: number, seed: number, amount: number): void {
  const rnd = seededRandom(seed);
  for (let i = 0; i < w; i++) {
    if (rnd() < amount) {
      const h = 1 + Math.floor(rnd() * 2);
      for (let j = 0; j < h; j++) c.set(x + i, y + j, MOSS[Math.floor(rnd() * 3)]);
    }
  }
}

/** Parede ou chão de tijolos em fileiras desencontradas. */
function bricks(c: PixelCanvas, x0: number, y0: number, w: number, h: number, bw: number, bh: number, p: Pal, rnd: () => number): void {
  rect(c, x0, y0, w, h, p.deep);
  for (let row = 0, y = y0; y < y0 + h; row++, y += bh) {
    const off = row % 2 ? Math.floor(bw / 2) : 0;
    for (let x = x0 - off; x < x0 + w; x += bw) {
      const tone = rnd();
      const base = tone < 0.33 ? p.base : tone < 0.66 ? mix(p.base, p.dark, 0.5) : mix(p.base, p.light, 0.3);
      for (let j = 1; j < bh && y + j < y0 + h; j++) {
        for (let i = 1; i < bw; i++) {
          const px = x + i;
          if (px < x0 || px >= x0 + w) continue;
          c.set(px, y + j, j === 1 ? mix(base, p.light, 0.45) : i === bw - 1 || j === bh - 1 ? mix(base, p.dark, 0.5) : base);
        }
      }
      if (rnd() < 0.06) for (let k = 0; k < 4; k++) c.set(x + 2 + k, y + 2 + k, p.deep);
    }
  }
}

// ---------- chão e muralha ----------

/** Linhas de tijolos da muralha (em pixels da arte): de 0 até WALL_HEIGHT. */
export const RUINS_WALL_HEIGHT = 44;
/** Nichos escuros na muralha (x, em pixels da arte). */
const NICHES = [55, 105, 165, 305, 365, 415];

/** O mapa inteiro das Ruínas (sem objetos): chão, trilha, musgo, muralha. */
export function ruinsGround(width: number, height: number, pathX: number): PixelCanvas {
  const rnd = seededRandom(11);
  const c = new PixelCanvas(width, height);
  const wall = RUINS_WALL_HEIGHT;

  bricks(c, 0, wall, width, height - wall, 16, 8, { base: "#2f434d", light: "#44606b", dark: "#243540", deep: "#152129" }, rnd);
  // trilha central: lajes maiores e mais claras
  bricks(c, pathX - 32, wall + 2, 64, height - wall - 2, 16, 16, STONE, rnd);
  for (let n = 0; n < Math.floor(width * height / 620); n++) {
    moss(c, Math.floor(rnd() * width), wall + 6 + Math.floor(rnd() * (height - wall - 6)), 3 + Math.floor(rnd() * 4), 1000 + n, 0.7);
  }
  for (let n = 0; n < Math.floor(width * height / 4300); n++) {
    const x = Math.floor(rnd() * width), y = wall + 10 + Math.floor(rnd() * (height - wall - 10));
    for (let k = 0; k < 6; k++) c.set(x + k, y + (k % 2), "#152129");
  }
  // rachaduras compridas
  for (let n = 0; n < Math.floor(width * height / 2600); n++) {
    let x = Math.floor(rnd() * width), y = wall + 8 + Math.floor(rnd() * (height - wall - 8));
    const len = 8 + Math.floor(rnd() * 16), dir = rnd() < 0.5 ? 1 : -1;
    for (let k = 0; k < len; k++) {
      c.set(x, y, "#152129");
      if (k % 3 === 0) c.set(x, y + 1, "#1b2a33");
      x += rnd() < 0.55 ? dir : 0;
      y += 1;
    }
  }
  // poças de água parada com um brilho
  for (let n = 0; n < Math.floor(width * height / 9000); n++) {
    const px = 14 + Math.floor(rnd() * (width - 28)), py = wall + 16 + Math.floor(rnd() * (height - wall - 24));
    const rx = 4 + Math.floor(rnd() * 6), ry = 2 + Math.floor(rnd() * 3);
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      const d = (i * i) / (rx * rx) + (j * j) / (ry * ry);
      if (d <= 1) c.set(px + i, py + j, d > 0.6 ? "#1f4f78" : "#2d6e8e");
      else if (d <= 1.35) c.set(px + i, py + j, "#152129");
    }
    c.set(px - 1, py - 1, "#9fe8ff");
    c.set(px + 1, py, "#5ae6f5");
  }
  // pedrinhas e tijolos soltos no chão
  for (let n = 0; n < Math.floor(width * height / 700); n++) {
    const x = Math.floor(rnd() * width), y = wall + 8 + Math.floor(rnd() * (height - wall - 8));
    const w = 2 + Math.floor(rnd() * 2), h = 1 + Math.floor(rnd() * 2);
    rect(c, x, y + h, w, 1, "#152129");
    rect(c, x, y, w, h, rnd() < 0.5 ? "#5d7a85" : "#44606b");
  }
  // manchas de ferrugem/brasa, como nas referências
  for (let n = 0; n < Math.floor(width * height / 1450); n++) {
    c.set(Math.floor(rnd() * width), wall + 14 + Math.floor(rnd() * (height - wall - 14)), rnd() < 0.5 ? "#be4a2f" : "#733e39");
  }

  // muralha com friso, nichos e hera
  bricks(c, 0, 0, width, wall, 14, 7, STONE, rnd);
  rect(c, 0, wall - 4, width, 2, "#5d7a85");
  rect(c, 0, wall - 2, width, 2, "#152129");
  for (const nx of NICHES) {
    rect(c, nx, 14, 18, 26, "#0c1418");
    rect(c, nx, 14, 18, 2, "#152129");
    rect(c, nx + 2, 36, 14, 4, "#1b2a33");
  }
  for (let n = 0; n < Math.floor(width / 12); n++) {
    const x = Math.floor(rnd() * width), len = 4 + Math.floor(rnd() * 14);
    for (let k = 0; k < len; k++) c.set(x, 2 + k, MOSS[k % 3]);
  }
  // pedaços de muro caídos ao pé da muralha
  for (let n = 0; n < Math.floor(width / 60); n++) {
    const x = Math.floor(rnd() * width), y = wall - 6 + Math.floor(rnd() * 5);
    rect(c, x, y, 10, 6, STONE.dark);
    rect(c, x, y, 10, 1, STONE.light);
  }
  return c;
}

// ---------- objetos ----------

/** Coluna alta (inteira) ou baixa (quebrada). */
export function ruinsColumn(broken: boolean, seed: number): PixelCanvas {
  const h = broken ? 18 : 44;
  const rnd = seededRandom(seed);
  const c = new PixelCanvas(18, h + 14);
  const top = broken ? 6 : 4;
  for (let i = 3; i < 15; i++) {
    const cut = broken ? Math.floor(rnd() * 5) + (i % 5 === 0 ? 3 : 0) : 0;
    for (let j = top + cut; j < h + 7; j++) {
      c.set(i, j, i < 5 ? STONE.light : i > 12 ? STONE.dark : i % 4 === 0 ? mix(STONE.base, STONE.dark, 0.4) : STONE.base);
    }
  }
  if (!broken) {
    block(c, 1, 0, 16, 5, STONE, seed + 1);
    block(c, 2, 5, 14, 2, STONE, seed + 2);
  }
  block(c, 1, h + 6, 16, 6, STONE, seed + 3);
  block(c, 0, h + 11, 18, 3, STONE, seed + 4);
  moss(c, 3, broken ? 6 : 5, 12, seed + 5, 0.35);
  moss(c, 1, h + 5, 16, seed + 6, 0.5);
  outline(c, STONE.deep);
  return c;
}

/** Entulho: alguns blocos soltos. */
export function ruinsRubble(seed: number): PixelCanvas {
  const rnd = seededRandom(seed);
  const c = new PixelCanvas(20, 10);
  for (let n = 0; n < 4; n++) {
    block(c, 1 + Math.floor(rnd() * 12), 2 + Math.floor(rnd() * 4), 4 + Math.floor(rnd() * 4), 3 + Math.floor(rnd() * 3), STONE, seed * 7 + n);
  }
  moss(c, 2, 2, 14, seed + 9, 0.25);
  outline(c, STONE.deep);
  return c;
}

/** Chama: `dx` e `tall` mudam de quadro para quadro e ela parece tremer. */
export function flame(c: PixelCanvas, cx: number, baseY: number, wide: number, dx: number, tall: number): void {
  const f = ["#be4a2f", "#f77622", "#feae34", "#fee761"];
  rect(c, cx - wide / 2, baseY, wide, 3, f[0]);
  rect(c, cx - wide / 2 + 1 + dx, baseY - 2, wide - 2, 3, f[1]);
  rect(c, cx - 1 + dx, baseY - 4 - tall, 2, 3 + tall, f[2]);
  rect(c, cx - 1, baseY - 1, 2, 3, f[3]);
  c.set(cx - 1 + dx * 2, baseY - 5 - tall, f[1]);
}

export const FLAME_FRAMES: [number, number][] = [[0, 0], [1, 1], [0, 2], [-1, 1]];

/** Braseiro de ferro aceso (4 quadros: a chama balança). */
export function ruinsBrazier(frame: number): PixelCanvas {
  const c = new PixelCanvas(14, 26);
  rect(c, 6, 13, 2, 9, "#3a4466");
  rect(c, 3, 21, 8, 3, "#262b44");
  rect(c, 4, 20, 6, 1, "#5a6988");
  rect(c, 2, 10, 10, 3, "#5a6988");
  rect(c, 2, 10, 10, 1, "#8b9bb4");
  rect(c, 3, 13, 8, 1, "#3a4466");
  const [dx, tall] = FLAME_FRAMES[frame % FLAME_FRAMES.length];
  flame(c, 7, 9, 6, dx, tall);
  outline(c, "#181425");
  return c;
}

/** Braseiro apagado: sem chama, só uma brasa fraca no cesto. */
export function ruinsBrazierUnlit(): PixelCanvas {
  const c = new PixelCanvas(14, 26);
  rect(c, 6, 13, 2, 9, "#3a4466");
  rect(c, 3, 21, 8, 3, "#262b44");
  rect(c, 4, 20, 6, 1, "#5a6988");
  rect(c, 2, 10, 10, 3, "#5a6988");
  rect(c, 2, 10, 10, 1, "#8b9bb4");
  rect(c, 3, 13, 8, 1, "#3a4466");
  // carvão apagado dentro do cesto e uma brasa fraquinha
  rect(c, 4, 9, 6, 1, "#262b44");
  rect(c, 5, 8, 4, 1, "#181425");
  c.set(7, 8, "#be4a2f");
  outline(c, "#181425");
  return c;
}

/** Tocha de parede (4 quadros). */
export function ruinsSconce(frame: number): PixelCanvas {
  const c = new PixelCanvas(8, 18);
  rect(c, 3, 11, 2, 6, "#3a4466");
  rect(c, 1, 10, 6, 2, "#5a6988");
  const [dx, tall] = FLAME_FRAMES[frame % FLAME_FRAMES.length];
  flame(c, 4, 9, 4, dx, tall - 1 < 0 ? 0 : tall - 1);
  outline(c, "#181425");
  return c;
}

/** Altar com runas roxas (o Fragmento Astral aparece por cima, pelo jogo). */
export function ruinsAltar(): PixelCanvas {
  const c = new PixelCanvas(76, 28);
  block(c, 0, 18, 76, 10, STONE, 301);
  block(c, 8, 10, 60, 9, STONE, 302);
  block(c, 18, 3, 40, 8, STONE, 303);
  const rune = "#b88cff";
  for (let i = 0; i < 6; i++) { c.set(22 + i * 6, 6, rune); c.set(22 + i * 6, 7, rune); }
  for (let i = 0; i < 7; i++) c.set(12 + i * 8, 14, rune);
  for (let i = 0; i < 5; i++) c.set(8 + i * 15, 23, rune);
  moss(c, 2, 18, 72, 304, 0.3);
  outline(c, WALL_OUTLINE);
  return c;
}

/** Monte de entulho: blocos empilhados (grande, para dar volume ao chão). */
export function ruinsHeap(seed: number): PixelCanvas {
  const rnd = seededRandom(seed);
  const c = new PixelCanvas(38, 20);
  const rows: [number, number][] = [[3, 11], [6, 8], [9, 5]];

  rows.forEach(([count, h], r) => {
    const y = 20 - rows.slice(0, r + 1).reduce((a, [, rh]) => a + rh, 0) + r * 2;
    for (let i = 0; i < count; i++) {
      const w = 7 + Math.floor(rnd() * 5);
      const x = 2 + Math.floor(((38 - 4 - w) * (i + rnd() * 0.5)) / Math.max(1, count - 0.5)) + r * 2;
      block(c, Math.min(x, 38 - w - 1), y + Math.floor(rnd() * 3), w, 4 + Math.floor(rnd() * 4), STONE, seed * 11 + r * 5 + i);
    }
  });
  moss(c, 3, 6, 30, seed + 3, 0.3);
  outline(c, STONE.deep);
  return c;
}

/** Coluna caída no chão (deitada), com a ponta quebrada. */
export function ruinsFallenColumn(seed: number): PixelCanvas {
  const rnd = seededRandom(seed);
  const w = 44, h = 15;
  const c = new PixelCanvas(w, h);

  for (let x = 4; x < w - 1; x++) {
    // a ponta da direita é quebrada (irregular)
    const cut = x > w - 8 ? Math.floor(rnd() * 3) : 0;
    for (let y = 2 + cut; y < h - 2 - Math.floor(cut / 2); y++) {
      const t = (y - 2) / (h - 4);
      c.set(x, y, t < 0.25 ? STONE.light : t < 0.7 ? STONE.base : STONE.dark);
    }
  }
  // sulcos ao longo da coluna e anéis
  for (let x = 4; x < w - 3; x++) { c.set(x, 6, mix(STONE.base, STONE.dark, 0.45)); c.set(x, 9, mix(STONE.base, STONE.dark, 0.45)); }
  for (const rx of [10, 11, 30, 31]) for (let y = 2; y < h - 2; y++) c.set(rx, y, STONE.dark);
  block(c, 0, 1, 6, h - 2, STONE, seed + 1); // capitel
  moss(c, 8, 2, 28, seed + 2, 0.35);
  outline(c, STONE.deep);
  return c;
}

// ---------- Sentinela de Pedra (golem) ----------

interface Pose {
  by?: number; hy?: number; lean?: number;
  /** Centro dos punhos (esquerdo e direito), em pixels do corpo. */
  lf?: [number, number]; rf?: [number, number];
  /** Quanto cada perna sobe (passo). */
  ll?: number; rl?: number;
  /** Brilho do núcleo e dos olhos (0 = apagado, 1 = aceso). */
  core?: number; eyes?: number;
  /** Pisca em branco (levou dano). */
  flash?: number;
  /** Desmoronando (0 = inteira, 1 = só entulho). */
  boom?: number;
}

export const SENTINEL_WIDTH = 80;
export const SENTINEL_HEIGHT = 98;
/** Linha onde ficam os pés do golem (a base do desenho). */
export const SENTINEL_FOOT_ROW = 96;
const OX = 8, OY = 30;
const FIST_L: [number, number] = [8, 58], FIST_R: [number, number] = [56, 58];

function limb(c: PixelCanvas, sx: number, sy: number, f: [number, number], seed: number): void {
  const n = 4;
  for (let k = 0; k < n; k++) {
    const t = k / n;
    block(c, Math.round(sx + (f[0] - sx) * t) - 5, Math.round(sy + (f[1] - sy) * t) - 3, 11, 11, { ...GOLEM, base: GOLEM.dark }, seed + k);
  }
}

function crack(c: PixelCanvas, x: number, y: number, len: number, col: string, seed: number): void {
  const rnd = seededRandom(seed);
  let cx = x, cy = y;
  for (let k = 0; k < len; k++) {
    c.set(cx, cy, col);
    cy += 1;
    cx += rnd() < 0.5 ? 0 : rnd() < 0.5 ? 1 : -1;
  }
}

function golem(p: Pose): PixelCanvas {
  const P = GOLEM;
  const c = new PixelCanvas(SENTINEL_WIDTH, SENTINEL_HEIGHT);
  const by = p.by ?? 0, hy = p.hy ?? 0, lean = p.lean ?? 0, ll = p.ll ?? 0, rl = p.rl ?? 0;
  const core = p.core ?? 1, eyes = p.eyes ?? core, boom = p.boom ?? 0;
  const lf = p.lf ?? FIST_L, rf = p.rf ?? FIST_R;
  const glow = mix("#3a2a44", "#b06bff", core), glowHi = mix("#4a3a56", "#efd9ff", core);
  const eye = mix("#3a2a44", "#b06bff", eyes), eyeHi = mix("#4a3a56", "#efd9ff", eyes);
  const rc = mix("#2b1c36", "#d27bff", core);

  // pernas e quadril
  block(c, 14 + OX, 50 - ll + OY, 14, 16 + ll, { ...P, base: P.dark }, 101);
  block(c, 12 + OX, 62 - ll + OY, 18, 5, P, 102);
  block(c, 36 + OX, 50 - rl + OY, 14, 16 + rl, { ...P, base: P.dark }, 103);
  block(c, 34 + OX, 62 - rl + OY, 18, 5, P, 104);
  block(c, 20 + OX, 48 + OY, 24, 8, { ...P, base: P.dark }, 105);

  // braços (atrás do tronco; ao desmoronar, abrem e caem)
  const e = boom * 10;
  limb(c, OX + 10 + lean - e / 2, OY + 24 + by + e, [lf[0] + OX - e, lf[1] + OY + e * 0.6], 110);
  limb(c, OX + 54 + lean + e / 2, OY + 24 + by + e, [rf[0] + OX + e, rf[1] + OY + e * 0.6], 120);

  // tronco (desmorona de cima para baixo) e núcleo
  const cut = Math.round(boom * 16);
  block(c, 18 + lean + OX, 22 + by + cut + OY, 28, 32 - cut, P, 130);
  if (cut < 10) block(c, 22 + lean + OX, 26 + by + cut + OY, 20, 20 - cut, { ...P, base: mix(P.base, P.light, 0.25) }, 131);
  const cx = OX + 32 + lean, cy = OY + 35 + by + cut;
  if (cut < 8) {
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= 16) c.set(cx + i, cy + j, i * i + j * j <= 4 ? glowHi : glow);
    rect(c, cx - 3, cy - 4, 6, 1, "#10181e");
    rect(c, cx - 3, cy + 5, 6, 1, "#10181e");
  }
  if (core > 0.7) for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6]]) c.set(cx + dx, cy + dy, mix(glow, "#ffffff", 0.2));
  crack(c, OX + 24 + lean, OY + 28 + by + cut, Math.max(2, 12 - cut / 2), rc, 140);
  crack(c, OX + 40 + lean, OY + 30 + by + cut, Math.max(2, 10 - cut / 2), rc, 141);

  // ombros
  const sdx = Math.round(boom * 6), sdy = Math.round(boom * 8);
  block(c, 4 + lean - sdx + OX, 18 + by + sdy + OY, 16, 14, P, 150);
  block(c, 44 + lean + sdx + OX, 18 + by + sdy + OY, 16, 14, P, 151);
  moss(c, 5 + lean - sdx + OX, 17 + by + sdy + OY, 14, 160, 0.7);
  moss(c, 45 + lean + sdx + OX, 17 + by + sdy + OY, 14, 161, 0.7);

  // cabeça com viseira
  const hx = 24 + lean + OX, hyy = 8 + by + hy + Math.round(boom * boom * 24) + OY;
  block(c, hx, hyy, 16, 15, P, 170);
  rect(c, hx + 2, hyy + 6, 12, 4, "#10181e");
  rect(c, hx + 3, hyy + 7, 3, 2, eye);
  rect(c, hx + 10, hyy + 7, 3, 2, eye);
  if (eyes > 0.6) { c.set(hx + 4, hyy + 7, eyeHi); c.set(hx + 11, hyy + 7, eyeHi); }
  moss(c, hx + 1, hyy - 1, 14, 171, 0.4);

  // punhos
  const fl = [lf[0] + OX - e, lf[1] + OY + e * 0.6], fr = [rf[0] + OX + e, rf[1] + OY + e * 0.6];
  block(c, Math.round(fl[0] - 8), Math.round(fl[1] - 6), 17, 12, P, 180);
  block(c, Math.round(fr[0] - 8), Math.round(fr[1] - 6), 17, 12, P, 181);
  crack(c, Math.round(fl[0]), Math.round(fl[1] - 5), 5, rc, 182);

  // restos no chão quando já desmoronou
  if (boom >= 0.9) {
    for (const [x, y, w, h] of [[22, 83, 10, 6], [34, 85, 14, 5], [48, 82, 9, 7], [28, 79, 8, 5]]) {
      block(c, x + OX - 8, y + 1, w, h, P, x * 3 + y);
    }
  }

  outline(c, "#10101c");
  if (p.flash) for (let i = 0; i < c.data.length; i++) if (c.data[i]) c.data[i] = mix(c.data[i]!, "#ffffff", p.flash);
  return c;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const UP_L: [number, number] = [2, -10], UP_R: [number, number] = [62, -10];
const DOWN_L: [number, number] = [10, 66], DOWN_R: [number, number] = [54, 66];

/**
 * Animações da Sentinela (uma linha da folha cada). Ordem e quantidade de
 * quadros: ver SENTINEL_ANIMS no jogo (characters/sentinel.ts).
 * - windup: ergue os punhos (dura o aviso do golpe, ~750 ms);
 * - smash: esmaga o chão e se recupera.
 */
export function sentinelAnims(): Anim[] {
  const make = (name: string, fps: number, poses: Pose[]): Anim => ({ name, fps, frames: poses.map(golem) });

  const idle = [[0, 0.75], [0, 0.9], [-1, 1], [-1, 0.9], [-1, 0.8], [0, 0.7]].map(([by, core], i): Pose => ({
    by, core, eyes: 1, hy: i === 2 ? -1 : 0, lf: [8, 58 + (by === -1 ? -1 : 0)], rf: [56, 58 + (by === -1 ? -1 : 0)],
  }));

  const walk = [
    { ll: 0, rl: 0, by: 0, ax: 0, lean: 0 }, { ll: 4, rl: 0, by: -1, ax: -2, lean: 1 }, { ll: 2, rl: 0, by: 1, ax: -1, lean: 1 },
    { ll: 0, rl: 0, by: 0, ax: 0, lean: 0 }, { ll: 0, rl: 4, by: -1, ax: 2, lean: -1 }, { ll: 0, rl: 2, by: 1, ax: 1, lean: -1 },
  ].map((f): Pose => ({
    ll: f.ll, rl: f.rl, by: f.by, lean: f.lean, core: 0.9, eyes: 1,
    lf: [8 - f.ax, 58 + Math.abs(f.ax)], rf: [56 - f.ax, 58 + Math.abs(f.ax)],
  }));

  const windup: Pose[] = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    windup.push({ core: lerp(0.9, 1, t), eyes: 1, by: Math.round(lerp(0, -2, t)), lean: Math.round(lerp(0, -2, t)), lf: lerp2(FIST_L, UP_L, t), rf: lerp2(FIST_R, UP_R, t), hy: Math.round(lerp(0, 1, t)) });
  }
  windup.push({ core: 1, eyes: 1, by: -2, lean: -2, lf: UP_L, rf: UP_R });

  const smash: Pose[] = [
    { core: 1, eyes: 1, by: 2, lean: 3, lf: [12, 50], rf: [52, 50], hy: 2 },
    { core: 1, eyes: 1, by: 4, lean: 3, lf: DOWN_L, rf: DOWN_R, hy: 2 },
    { core: 0.9, eyes: 1, by: 4, lean: 3, lf: DOWN_L, rf: DOWN_R, hy: 2 },
    { core: 0.8, eyes: 1, by: 3, lean: 2, lf: lerp2(DOWN_L, FIST_L, 0.4), rf: lerp2(DOWN_R, FIST_R, 0.4) },
    { core: 0.7, eyes: 1, by: 1, lean: 1, lf: lerp2(DOWN_L, FIST_L, 0.8), rf: lerp2(DOWN_R, FIST_R, 0.8) },
    { core: 0.7, eyes: 1 },
  ];

  return [
    make("dormant", 1, [{ core: 0, eyes: 0, hy: 3, by: 1 }]),
    make("wake", 6, [
      { core: 0, eyes: 0, hy: 3, by: 1 }, { core: 0.1, eyes: 0, hy: 3, by: 1, lean: -1 }, { core: 0.3, eyes: 0, hy: 3, by: 1, lean: 1 },
      { core: 0.5, eyes: 0.3, hy: 2, by: 0, lean: -1 }, { core: 0.7, eyes: 0.7, hy: 0, by: -1 },
      { core: 1, eyes: 1, hy: -1, by: -2, lf: [14, 44], rf: [50, 44] }, { core: 1, eyes: 1, by: -2, lf: [18, 36], rf: [46, 36] },
      { core: 1, eyes: 1, lf: [14, 44], rf: [50, 44] }, { core: 1, eyes: 1 },
    ]),
    make("idle", 4, idle),
    make("walk", 6, walk),
    make("windup", 8, windup),
    make("smash", 10, smash),
    make("hurt", 8, [
      { core: 0.9, eyes: 1, flash: 0.75, lean: 1 }, { core: 0.9, eyes: 1, flash: 0.4, lean: 2, by: 1 },
      { core: 0.9, eyes: 1, flash: 0.15, lean: 1 }, { core: 0.9, eyes: 1 },
    ]),
    make("die", 5, [
      { core: 1, eyes: 1, flash: 0.7 }, { core: 1, eyes: 1, boom: 0.15, flash: 0.3, by: 1 }, { core: 1, eyes: 0.6, boom: 0.35, by: 2 },
      { core: 0.7, eyes: 0, boom: 0.6, by: 3 }, { core: 0.3, eyes: 0, boom: 0.85, by: 4 }, { core: 0, eyes: 0, boom: 1, by: 5 },
    ]),
  ];
}
