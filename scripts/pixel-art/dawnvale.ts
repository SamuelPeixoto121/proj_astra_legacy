// Vila da Alvorada ao amanhecer, para o final do jogo (Etapa 4c): um painel
// com céu, montanhas, casas e a praça; nuvens e pássaros soltos; e quatro
// moradores (mulher, criança, lavrador e ferreiro) no traço do herói.
import { PixelCanvas, outline, seededRandom } from "./canvas.ts";
import { P } from "./palette.ts";
import { bush, ellipse, rock, smallTree, tree } from "./procedural.ts";
import { flowerBush } from "./decor.ts";
import { house, type HouseKind } from "./peaksVillage.ts";
import type { Anim } from "./animations.ts";

export const PLATE = { width: 480, height: 270 } as const;
/** Linha onde o gramado encontra a mata do fundo. */
const GROUND = 138;

const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col);
};
/** Matriz de Bayer 4x4: mistura duas cores em xadrez, sem degradê liso. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Do alto (azul) ao horizonte (dourado). */
const SKY = ["#2f7fc4", "#4b9bd8", "#6fb6e6", "#9acff0", "#c6e2ee", "#f3e3c2", "#ffd79a", "#ffc27e"];
const SUN = { x: 322, y: 100, r: 13 } as const;

/** Noite dos créditos: azul fundo no alto e um resto de pôr do sol no horizonte. */
const NIGHT_SKY = ["#10142e", "#171d40", "#222a56", "#343569", "#574478", "#8a5480", "#c46f74", "#ee9a68"];
const MOON = { x: 172, y: 34, r: 11 } as const;

function nightSky(c: PixelCanvas): void {
  const rnd = seededRandom(404);
  for (let y = 0; y < GROUND; y++) {
    for (let x = 0; x < c.width; x++) {
      const v = Math.min(NIGHT_SKY.length - 1.01, (y / GROUND) ** 1.7 * (NIGHT_SKY.length - 0.9));
      const i = Math.floor(v);
      c.set(x, y, NIGHT_SKY[Math.max(0, (v - i - 0.6) / 0.4) > dither(x, y) ? i + 1 : i]);
    }
  }
  for (let i = 0; i < 190; i++) {
    const x = Math.floor(rnd() * c.width), y = Math.floor(rnd() ** 1.4 * 92);
    if (Math.hypot(x - MOON.x, y - MOON.y) < 20) continue;
    c.set(x, y, rnd() < 0.3 ? "#ffffff" : rnd() < 0.5 ? "#aeb9e8" : "#7682b8");
    if (rnd() < 0.07) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, "#8f9bd0");
  }
  for (let y = MOON.y - 19; y <= MOON.y + 19; y++) {
    for (let x = MOON.x - 19; x <= MOON.x + 19; x++) {
      const d = Math.hypot(x - MOON.x, y - MOON.y);
      if (d <= MOON.r) c.set(x, y, Math.hypot(x - MOON.x + 3, y - MOON.y + 3) <= MOON.r - 2 ? "#fffbe6" : "#e2dcc4");
      else if (d <= 18 && 0.7 - (d - MOON.r) / 10 > dither(x, y)) c.set(x, y, "#4a5088");
    }
  }
  for (const [x, y] of [[-4, -2], [3, 3], [-1, 5]]) ellipseAt(c, MOON.x + x, MOON.y + y, 2, 1.6, "#dcd5b8");
}

/** Onde fica a fogueira da noite dos créditos (a luz dela já vem no painel). */
export const CAMPFIRE = { x: 238, y: 200 } as const;
const WINDOW = new Set(["#ffd891", "#ffd890", "#ffc875"]);

/** Escurece a vila para a noite; janelas acesas e a roda de luz da fogueira ficam. */
function nightfall(c: PixelCanvas): void {
  const sky = new PixelCanvas(c.width, c.height);
  nightSky(sky);
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const col = c.get(x, y);
      if (!col) continue;
      if (WINDOW.has(col)) { c.set(x, y, "#ffe08a"); continue; }
      const n = parseInt(col.slice(1), 16);
      const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      // Luz da fogueira em três degraus, com xadrez na passagem.
      const d = Math.hypot((x - CAMPFIRE.x) / 1.5, (y - CAMPFIRE.y) * 1.15);
      const lit = Math.max(0, Math.min(3, Math.floor((1 - d / 74) * 3.4 + dither(x, y)))) / 3;
      const night = [0.34, 0.38, 0.62], fire = [1.02, 0.78, 0.55];
      const out = rgb.map((v, i) => Math.round(Math.min(255, v * (night[i] + (fire[i] - night[i]) * lit))));
      c.set(x, y, "#" + out.map((v) => v.toString(16).padStart(2, "0")).join(""));
    }
  }
}

function sky(c: PixelCanvas): void {
  for (let y = 0; y < GROUND; y++) {
    for (let x = 0; x < c.width; x++) {
      // Perto do sol o dourado sobe mais.
      const glow = Math.max(0, 1 - Math.hypot((x - SUN.x) / 1.7, y - SUN.y) / 95) * 1.7;
      const v = Math.min(SKY.length - 1.01, (y / GROUND) ** 1.25 * (SKY.length - 1.6) + glow);
      const i = Math.floor(v);
      // Faixas limpas, com xadrez só na passagem de uma cor para a outra.
      const edge = Math.max(0, (v - i - 0.6) / 0.4);
      c.set(x, y, SKY[edge > dither(x, y) ? i + 1 : i]);
    }
  }
  for (let y = SUN.y - 22; y <= SUN.y + 22; y++) {
    for (let x = SUN.x - 22; x <= SUN.x + 22; x++) {
      const d = Math.hypot(x - SUN.x, y - SUN.y);
      if (d <= SUN.r - 3) c.set(x, y, "#fffdf0");
      else if (d <= SUN.r) c.set(x, y, "#fff2b8");
      else if (d <= 21 && 1 - (d - SUN.r) / 9 > dither(x, y)) c.set(x, y, "#ffe9a6");
    }
  }
}

/** Cadeia de montanhas: `seed` muda os picos; com `snow`, ganha neve no topo. */
function mountains(c: PixelCanvas, base: number, height: number, seed: number, light: string, dark: string, snow?: string): void {
  const rnd = seededRandom(seed);
  const peaks: { x: number; h: number; w: number }[] = [];
  for (let x = -20; x < c.width + 40; x += 34 + rnd() * 34) peaks.push({ x, h: height * (0.5 + rnd() * 0.5), w: 34 + rnd() * 26 });
  for (let x = 0; x < c.width; x++) {
    let top = 0;
    let peak = peaks[0];
    for (const p of peaks) {
      const h = p.h * (1 - Math.abs(x - p.x) / p.w);
      if (h > top) { top = h; peak = p; }
    }
    const jag = Math.round(Math.sin(x * 0.9) * 0.8 + Math.sin(x * 0.37) * 1.2);
    const y0 = Math.round(base - top) + jag;
    for (let y = y0; y < GROUND; y++) {
      // Face da direita recebe o sol; o divisor desce torto pelo pico.
      const lit = x > peak.x + Math.sin(y * 0.5) * 2 - (y - (base - peak.h)) * 0.15;
      const isSnow = snow && y < base - peak.h * 0.68 + Math.sin(x * 1.3) * 2;
      c.set(x, y, isSnow ? (lit ? "#ffffff" : snow) : lit ? light : dark);
    }
  }
}

function treeLine(c: PixelCanvas, base: number, seed: number, colors: [string, string]): void {
  const rnd = seededRandom(seed);
  for (let x = -6; x < c.width + 6; x += 5 + rnd() * 5) {
    const r = 5 + rnd() * 5;
    ellipseAt(c, x, base - r * 0.5, r, r, colors[1]);
    ellipseAt(c, x + 1, base - r * 0.8, r * 0.65, r * 0.55, colors[0]);
  }
  rect(c, 0, Math.round(base), c.width, GROUND - Math.round(base) + 1, colors[1]);
}

function ellipseAt(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, color);
    }
  }
}

const GRASS = { light: "#8fd65c", base: "#6dbd4a", mid: "#58a844", dark: "#3e8948" };
const DIRT = { light: "#f0cf98", base: "#dfb27c", dark: "#c08e5e", edge: "#9a6c48" };

/** Distância normalizada à praça e às trilhas (≤ 1 = terra batida). */
function pathValue(x: number, y: number): number {
  const plaza = Math.hypot((x - 240) / 122, (y - 196) / 26);
  // Trilha para a esquerda (de onde vem o portal) e para baixo.
  const left = x < 200 ? Math.abs(y - (192 + Math.sin(x * 0.03) * 4)) / 11 : 9;
  const down = y > 200 ? Math.abs(x - (252 + (y - 200) * 0.35 + Math.sin(y * 0.08) * 5)) / (17 + (y - 200) * 0.12) : 9;
  return Math.min(plaza, left, down);
}

function ground(c: PixelCanvas): void {
  const rnd = seededRandom(77);
  const doors = [92, 187, 389];
  for (let y = GROUND; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const wobble = Math.sin(x * 0.45) * 0.05 + Math.sin(y * 0.8 + x * 0.2) * 0.05;
      let d = pathValue(x, y) + wobble;
      // Caminhozinhos das portas até a praça.
      for (const door of doors) if (y >= 160 && y < 202) d = Math.min(d, Math.abs(x - door - (y - 162) * (240 - door) * (door > 300 ? 0.0085 : 0.004)) / 7 + wobble);
      const r = rnd();
      if (d <= 1) c.set(x, y, d > 0.93 ? DIRT.dark : r < 0.05 ? DIRT.dark : r < 0.13 ? DIRT.light : DIRT.base);
      else if (d <= 1.07) c.set(x, y, GRASS.dark);
      else {
        // Manchas largas de luz e sombra no gramado.
        const patch = Math.sin(x * 0.045 + y * 0.09) + Math.sin(x * 0.021 - y * 0.06 + 2);
        c.set(x, y, patch > 0.75 + dither(x, y) * 0.5 ? GRASS.light : patch < -0.95 - dither(x, y) * 0.5 ? GRASS.mid : r < 0.03 ? GRASS.mid : GRASS.base);
      }
    }
  }
  // Tufos de grama e florezinhas.
  for (let i = 0; i < 520; i++) {
    const x = Math.floor(rnd() * c.width), y = GROUND + 4 + Math.floor(rnd() * (c.height - GROUND - 6));
    if (pathValue(x, y) < 1.18) continue;
    if (rnd() < 0.24) {
      const col = [P.branco, P.rosa, P.amarelo, "#c9a6ff"][Math.floor(rnd() * 4)];
      c.set(x, y - 1, col); c.set(x - 1, y, col); c.set(x + 1, y, col); c.set(x, y + 1, GRASS.dark); c.set(x, y, P.ouro);
    } else { c.set(x, y, GRASS.dark); c.set(x - 1, y - 1, GRASS.light); c.set(x + 1, y - 1, GRASS.light); c.set(x + 1, y, GRASS.dark); }
  }
}

/** Poço da praça, com telhadinho. */
function well(): PixelCanvas {
  const c = new PixelCanvas(26, 32);
  ellipse(c, 13, 25, 10, 5, "#6b7a96"); rect(c, 3, 19, 20, 6, "#8e9db8");
  for (let x = 3; x < 23; x += 5) rect(c, x, 21, 1, 3, "#5a6988");
  ellipse(c, 13, 19, 10, 4, "#c0cbdc"); ellipse(c, 13, 19, 7.5, 2.6, "#124e89"); ellipse(c, 12, 18.6, 3, 0.9, "#6fb6e6");
  rect(c, 4, 7, 2, 13, "#6a4e38"); rect(c, 20, 7, 2, 13, "#6a4e38"); rect(c, 12, 8, 1, 8, P.areia); rect(c, 11, 15, 3, 3, "#8a6a4c");
  for (let k = 0; k < 7; k++) rect(c, 12 - k * 2, 1 + k, 2 + k * 4, 1, k % 3 === 2 ? "#7a3a4a" : "#a05468");
  outline(c, P.contorno);
  return c;
}

function fence(w: number): PixelCanvas {
  const c = new PixelCanvas(w, 14);
  rect(c, 1, 5, w - 2, 2, "#a88860"); rect(c, 1, 9, w - 2, 2, "#8a6a4c");
  for (let x = 2; x < w - 3; x += 9) { rect(c, x, 2, 3, 11, "#a88860"); rect(c, x + 2, 2, 1, 11, "#6a4e38"); rect(c, x, 2, 3, 1, "#d8bc8c"); }
  outline(c, P.contorno);
  return c;
}

/** Copa mais clara: as árvores da floresta noturna recebem a luz do dia. */
const DAY: Record<string, string> = { [P.verdeClaro]: "#a4e063", [P.verde]: "#63c74d", [P.verdeEscuro]: P.verde, [P.verdeNoite]: P.verdeEscuro };
function daylight(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col ? DAY[col] ?? col : null; });
  return c;
}

/** Varal de bandeirinhas entre dois pontos (a vila em festa). */
function bunting(c: PixelCanvas, x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const colors = [P.vermelho, P.amarelo, P.azul, P.branco, P.verdeClaro];
  let n = 0;
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
    c.set(x, y, P.vinho);
    if ((x - x0) % 9 === 4) { const col = colors[n++ % colors.length]; rect(c, x - 2, y + 1, 5, 2, col); rect(c, x - 1, y + 3, 3, 1, col); c.set(x, y + 4, col); }
  }
}

export function villagePlate(night = false): PixelCanvas {
  const c = new PixelCanvas(PLATE.width, PLATE.height);
  // À noite, a terra é pintada sozinha, escurecida e só então posta sobre o céu.
  if (!night) sky(c);
  mountains(c, 134, 46, 5, "#a9b8dc", "#8c9cc8", "#dfe8f8");
  mountains(c, 138, 24, 19, "#7fa8b0", "#66909e");
  treeLine(c, 132, 8, ["#6fb069", "#4b8c5c"]);
  treeLine(c, 139, 31, ["#5fae50", "#3b7c4c"]);
  ground(c);

  // Tudo o que fica em pé, do fundo para a frente (pela linha dos pés).
  const items: { art: PixelCanvas; x: number; foot: number }[] = [];
  const put = (art: PixelCanvas, x: number, foot: number): void => { items.push({ art, x, foot }); };
  const homes: [HouseKind, number, number][] = [["healer", 95, 163], ["captain", 190, 158], ["store", 392, 163]];
  for (const [kind, x, foot] of homes) put(house(kind, true), x, foot);
  for (const [seed, x, foot] of [[1, 16, 160], [2, 42, 152], [4, 142, 151], [3, 246, 150], [6, 330, 152], [2, 452, 156], [5, 474, 166], [7, 300, 149]]) {
    put(daylight(seed % 2 ? tree(seed) : smallTree(seed)), x, foot);
  }
  put(well(), 286, 170);
  put(fence(56), 28, 178); put(fence(56), 452, 180);
  for (const [seed, x, foot] of [[3, 58, 168], [5, 134, 168], [2, 232, 164], [6, 348, 168], [4, 434, 170], [8, 20, 214], [9, 462, 216]]) {
    put(daylight(seed % 2 ? flowerBush(seed) : bush(seed)), x, foot);
  }
  put(daylight(rock(3)), 384, 226); put(daylight(rock(6)), 96, 230);
  put(daylight(tree(9)), 8, 246); put(daylight(tree(11)), 470, 250);
  items.sort((a, b) => a.foot - b.foot);
  for (const { art, x, foot } of items) {
    // Sombra comprida para a esquerda: o sol nasce à direita.
    if (art.width > 40 && art.height > 40) for (let k = 0; k < 6; k++) for (let i = 0; i < 64; i++) { const sx = x - 38 + i - k, sy = foot - 4 + k; const p = c.get(sx, sy); if (p) c.set(sx, sy, pathValue(sx, sy) <= 1 ? DIRT.dark : GRASS.dark); }
    c.draw(art, Math.round(x - art.width / 2), foot - art.height);
  }
  bunting(c, 131, 126, 154, 122, 4);
  bunting(c, 228, 122, 353, 126, 9);
  if (!night) return c;
  nightfall(c);
  const out = new PixelCanvas(PLATE.width, PLATE.height);
  nightSky(out);
  out.draw(c, 0, 0);
  return out;
}

export function cloud(kind: number): PixelCanvas {
  const c = new PixelCanvas(78, 26);
  const puffs = [
    [[14, 17, 9], [27, 12, 11], [43, 11, 10], [58, 16, 9], [36, 17, 12]],
    [[12, 18, 6], [24, 15, 8], [37, 17, 7]],
    [[20, 17, 7], [34, 13, 9], [50, 16, 8], [64, 19, 5]],
  ][kind];
  for (const [x, y, r] of puffs) ellipseAt(c, x, y, r * 1.15, r * 0.8, "#cfe0f2");
  for (const [x, y, r] of puffs) ellipseAt(c, x + 1, y - 2, r * 1.0, r * 0.6, "#ffffff");
  // Base reta, como nuvem de tempo bom.
  for (let y = 21; y < 26; y++) for (let x = 0; x < c.width; x++) c.data[y * c.width + x] = null;
  return c;
}

/** Fogueira com pedras em volta (4 quadros). */
export function campfireFrame(frame: number): PixelCanvas {
  const c = new PixelCanvas(26, 30);
  const flame = new PixelCanvas(26, 30);
  const sway = [0, 1, 0, -1][frame], tall = [0, 2, 1, -1][frame];
  for (let y = 0; y < 26; y++) {
    const t = (25 - y) / (19 + tall); // 0 na base, 1 na ponta
    if (t > 1) continue;
    const half = 7.2 * (1 - t) ** 0.75 * (0.75 + 0.35 * Math.sin(t * 6 + frame * 1.6));
    const mid = 13 + sway * t * 2.4 + Math.sin(t * 5 + frame * 1.5) * t * 1.4;
    for (let x = 0; x < 26; x++) {
      const d = Math.abs(x + 0.5 - mid) / Math.max(0.6, half);
      if (d <= 1) flame.set(x, y, d < 0.35 && t < 0.5 ? "#fffbe0" : d < 0.65 && t < 0.72 ? P.amarelo : d < 0.86 ? P.ouro : P.laranjaVivo);
    }
  }
  outline(flame, P.vermelho);
  c.draw(flame, 0, 0);
  for (let i = -7; i <= 7; i++) { rect(c, 13 + i, 25 + Math.round(i * 0.22), 1, 2, P.marromEscuro); rect(c, 13 + i, 25 - Math.round(i * 0.22), 1, 2, i % 3 ? P.marrom : P.vinho); }
  for (const [x, y] of [[3, 25], [6, 27], [10, 28], [15, 28], [19, 27], [22, 25]]) { ellipseAt(c, x, y, 1.8, 1.3, P.cinza); c.set(x, y - 1, P.cinzaClaro); }
  return c;
}

/** Estátua do herói na vila, depois do fim da história. */
export function heroStatue(hero: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(36, 46);
  const STONE = ["#3f4a66", "#66728f", "#8e9ab4", "#b7c2d6", "#e2e9f4"];
  const figure = new PixelCanvas(hero.width, hero.height);
  hero.data.forEach((col, i) => {
    if (!col) return;
    if (col === P.contorno) { figure.data[i] = "#272e45"; return; }
    const n = parseInt(col.slice(1), 16);
    const lum = (((n >> 16) & 255) * 0.35 + ((n >> 8) & 255) * 0.5 + (n & 255) * 0.15) / 255;
    figure.data[i] = STONE[Math.min(4, Math.floor(0.6 + lum * 5))];
  });
  ellipseAt(c, 18, 42.5, 15, 3, P.verdeEscuro);
  // Pedestal de dois degraus com placa dourada.
  rect(c, 7, 30, 22, 3, STONE[4]); rect(c, 8, 33, 20, 7, STONE[2]); rect(c, 8, 33, 3, 7, STONE[3]); rect(c, 25, 33, 3, 7, STONE[1]);
  rect(c, 5, 40, 26, 3, STONE[3]); rect(c, 5, 42, 26, 1, STONE[1]);
  rect(c, 13, 34, 10, 4, P.ouro); rect(c, 13, 34, 10, 1, P.amarelo); rect(c, 15, 36, 6, 1, P.marromEscuro);
  const top = new PixelCanvas(36, 46);
  top.draw(figure, 2, 3);
  c.draw(top, 0, 0);
  outline(c, "#1c2238");
  // Flores deixadas pelos moradores.
  for (const [x, y, col] of [[4, 43, P.rosa], [7, 44, P.branco], [10, 43, P.amarelo], [27, 44, P.rosa], [30, 43, P.branco], [32, 44, P.amarelo]] as [number, number, string][]) {
    c.set(x, y, col); c.set(x - 1, y, col); c.set(x + 1, y, col); c.set(x, y - 1, col); c.set(x, y + 1, P.verdeClaro);
    c.set(x, y, P.ouro);
  }
  return c;
}

export function birdFrames(): PixelCanvas[] {
  const make = (rows: string[]): PixelCanvas => PixelCanvas.fromRows(rows, { o: P.ardosia });
  return [
    make([".oo...oo.", "o..o.o..o", "....o....", "........."]),
    make([".........", ".ooo.ooo.", "o...o...o", "........."]),
    make([".........", "....o....", ".ooo.ooo.", "o.......o"]),
    make([".........", ".ooo.ooo.", "o...o...o", "........."]),
  ];
}

// ---------------------------------------------------------------- moradores
export const VILLAGERS = ["woman", "child", "farmer", "smith"] as const;
export type VillagerKind = (typeof VILLAGERS)[number];
type Pose = "idle" | "breath" | "look" | "cheerA" | "cheerB";

interface Look {
  skin: string; skinShade: string; hair: string; hairLight: string;
  top: string; topLight: string; topShade: string; legs: string;
  skirt?: boolean; hat?: boolean; beard?: boolean; apron?: string; small?: boolean; braids?: boolean;
}
const LOOKS: Record<VillagerKind, Look> = {
  woman: { skin: "#d29a72", skinShade: "#a86f50", hair: P.vinho, hairLight: P.marromEscuro, top: P.magenta, topLight: P.rosa, topShade: P.roxo, legs: P.roxo, skirt: true, apron: P.areia },
  child: { skin: P.pele, skinShade: P.peleSombra, hair: P.laranja, hairLight: P.ouro, top: P.amarelo, topLight: "#fff3a0", topShade: P.ouro, legs: P.ouro, skirt: true, small: true, braids: true },
  farmer: { skin: P.pele, skinShade: P.peleSombra, hair: P.marrom, hairLight: P.bege, top: P.azulEscuro, topLight: P.azul, topShade: P.noite, legs: P.marromEscuro, hat: true },
  smith: { skin: "#9a6246", skinShade: "#74452f", hair: P.contorno, hairLight: P.noite, top: P.cinzaAzulado, topLight: P.cinza, topShade: P.ardosia, legs: P.vinho, beard: true, apron: P.marromEscuro },
};
/** Quadro de 24x30; os pés ficam na linha 28. */
const FOOT = 28;

function villager(kind: VillagerKind, pose: Pose): PixelCanvas {
  const l = LOOKS[kind];
  const c = new PixelCanvas(24, 30);
  const big = kind === "smith" ? 1 : 0;
  const legH = l.small ? 2 : 3, bodyH = l.small ? 4 : 7;
  const hop = pose === "cheerB" ? 1 : 0;
  const feet = FOOT - hop;
  const by = feet - legH - bodyH + (pose === "breath" ? 1 : 0); // topo do tronco
  const hy = by - 8; // topo do rosto
  const x0 = 7 - big, w = 10 + big * 2;
  const up = pose === "look" || pose === "cheerA" || pose === "cheerB";

  // Pernas ou saia.
  if (l.skirt) {
    for (let j = 0; j < legH + 1; j++) { rect(c, x0 - (j > 1 ? 1 : 0), feet - legH - 1 + j, w + (j > 1 ? 2 : 0), 1, j === legH ? l.topShade : l.legs); }
    rect(c, 8, feet - 1, 3, 1, P.vinho); rect(c, 13, feet - 1, 3, 1, P.vinho);
  } else {
    rect(c, x0 + 1, feet - legH, 3 + big, legH, l.legs); rect(c, x0 + w - 4 - big, feet - legH, 3 + big, legH, l.legs);
    rect(c, x0 + 1, feet - 2, 3 + big, 2, P.vinho); rect(c, x0 + w - 4 - big, feet - 2, 3 + big, 2, P.vinho);
  }
  // Tronco (luz vinda da direita, onde o sol nasce).
  rect(c, x0, by, w, feet - legH - by, l.top); rect(c, x0, by, 2, feet - legH - by, l.topShade); rect(c, x0 + w - 2, by, 1, feet - legH - by, l.topLight);
  if (l.apron) { const h = feet - by - (l.skirt ? 3 : 3); rect(c, x0 + 3, by + 3, w - 6, h - 1, l.apron); rect(c, x0 + 3, by + 3, 1, h - 1, l.skirt ? P.bege : P.vinho); }
  else if (!l.skirt) rect(c, x0, feet - legH - 1, w, 1, P.marromEscuro);
  // Suspensórios do lavrador.
  if (l.hat) { rect(c, x0 + 2, by, 1, 7, P.bege); rect(c, x0 + w - 3, by, 1, 7, P.bege); }

  // Braços: para baixo, ou erguidos na comemoração.
  if (pose === "cheerA" || pose === "cheerB") {
    const spread = pose === "cheerB" ? 1 : 0;
    for (let k = 0; k < 7; k++) { rect(c, x0 - 2 - (k > 3 ? spread : 0), by + 1 - k, 2, 1, k > 5 ? l.skin : l.topShade); rect(c, x0 + w - (k > 3 ? -spread : 0), by + 1 - k, 2, 1, k > 5 ? l.skin : l.topLight); }
  } else {
    const arm = l.small ? 3 : 5;
    rect(c, x0 - 2, by + 1, 2, arm, l.topShade); rect(c, x0 + w, by + 1, 2, arm, l.top); rect(c, x0 + w + 1, by + 1, 1, arm - 1, l.topLight);
    rect(c, x0 - 2, by + arm, 2, 2, l.skinShade); rect(c, x0 + w, by + arm, 2, 2, l.skin);
  }

  // Cabeça: 8 de largura; olhando para cima, o rosto inteiro sobe um pixel.
  const f = hy;
  rect(c, 8, f, 8, 8, l.skin); rect(c, 8, f + 1, 1, 7, l.skinShade); rect(c, 9, f + 7, 6, 1, l.skinShade);
  rect(c, 7, f + 3, 1, 2, l.skinShade); rect(c, 16, f + 3, 1, 2, l.skin);
  const fringe = up ? 1 : 2;
  rect(c, 8, f - 2, 8, 2 + fringe, l.hair); rect(c, 7, f - 1, 1, 4, l.hair); rect(c, 16, f - 1, 1, 4, l.hair); rect(c, 11, f - 2, 4, 1, l.hairLight);
  const eye = up ? f + 3 : f + 4;
  c.set(10, eye, P.contorno); c.set(13, eye, P.contorno);
  if (up) { c.set(10, eye - 1, P.branco); c.set(13, eye - 1, P.branco); rect(c, 11, f + 6, 2, 1, pose === "look" ? l.skinShade : P.vermelhoEscuro); }
  else c.set(11, f + 6, l.skinShade);
  if (l.beard) { rect(c, 8, f + 5, 8, 3, l.hair); rect(c, 9, f + 8, 6, 1, l.hair); if (up) rect(c, 11, f + 6, 2, 1, P.vermelhoEscuro); }
  if (kind === "woman") { rect(c, 7, f + 2, 1, 6, l.hair); rect(c, 16, f + 2, 1, 6, l.hair); rect(c, 9, f - 4, 6, 2, l.hair); rect(c, 10, f - 5, 4, 1, l.hair); rect(c, 11, f - 4, 3, 1, l.hairLight); }
  if (l.braids) { rect(c, 6, f + 3, 2, 5, l.hair); rect(c, 16, f + 3, 2, 5, l.hair); rect(c, 6, f + 7, 2, 1, P.vermelho); rect(c, 16, f + 7, 2, 1, P.vermelho); }
  if (l.hat) { const hat = up ? f : f + 1; rect(c, 5, hat, 14, 1, P.ouro); rect(c, 5, hat + 1, 14, 1, P.laranja); rect(c, 8, hat - 4, 8, 4, P.amarelo); rect(c, 8, hat - 4, 2, 4, P.ouro); rect(c, 8, hat - 1, 8, 1, P.vermelhoEscuro); }
  outline(c, P.contorno);
  return c;
}

export function villagerAnims(kind: VillagerKind): Anim[] {
  return [
    { name: "idle", fps: 2, frames: [villager(kind, "idle"), villager(kind, "breath")] },
    { name: "look", fps: 1, frames: [villager(kind, "look")] },
    { name: "cheer", fps: 5, frames: [villager(kind, "cheerA"), villager(kind, "cheerB")] },
  ];
}
