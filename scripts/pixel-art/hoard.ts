// Arte do Salão do Tesouro (a luta final): o chão de lajes com o símbolo de
// Astra rachado no centro e o tapete real rasgado, as paredes do castelo, as
// montanhas de ouro, o trono quebrado do rei, tochas, cacos de pedra e os
// pedaços do Fragmento Central espalhados. Tudo desenhado por código, nas
// mesmas medidas do jogo (src/config.ts).
import { PixelCanvas, seededRandom, outline, line } from "./canvas.ts";
import { BAYER, BANNER, SOOT, STONE, WOOD, EMBER, bricks, disc, fbm, hash, mix, pick, rect, vnoise } from "./citadel.ts";
import { HOARD_ARENA, HOARD_GOLD_PILES, HOARD_HEIGHT, HOARD_WIDTH, IGNIS_LANDING } from "../../src/config.ts";

const S = 3; // PIXEL_SCALE
export const HOARD_GROUND_SIZE = { width: Math.ceil(HOARD_WIDTH / S), height: Math.ceil(HOARD_HEIGHT / S) } as const;
/** Espessura das paredes (50 px no jogo) e vão da porta (140 px), em pixels de arte. */
const WALL = 17;
const DOOR = { x0: Math.floor((HOARD_WIDTH / 2 - 70) / S), x1: Math.ceil((HOARD_WIDTH / 2 + 70) / S) };

const HALL = ["#171211", "#221b19", "#2d2421", "#3a2f2a"] as const; // lajes do salão
const RED = ["#2a0808", "#461010", "#661818", "#862222"] as const; // tapete
const GL = ["#5a3d0c", "#8a6414", "#c9962a", "#f2cc5a", "#ffe9a0"] as const; // ouro (do escuro ao claro)
const HOUT = "#1c1108";
const GEMS = ["#d83a4a", "#3ab0d8", "#4ad86a", "#b06ad8"] as const;

const cx0 = Math.round(IGNIS_LANDING.x / S);
const cy0 = Math.round(IGNIS_LANDING.y / S);

// ---------------------------------------------------------------- chão
export function hoardGround(): PixelCanvas {
  const { width: W, height: H } = HOARD_GROUND_SIZE;
  const c = new PixelCanvas(W, H), rnd = seededRandom(808);
  const SW = 16, SH = 16;

  // lajes de pedra escura, uma tonalidade diferente em cada
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / SH), off = 0, col = Math.floor((x + off) / SW);
    const seam = (x + off) % SW === 0 || y % SH === 0;
    let col2: string;
    if (seam) col2 = HALL[0];
    else {
      let tone = 0.8 + hash(col, row, 5) * 1.5 + (y % SH === 1 ? 0.6 : 0) + ((x + off) % SW === 1 ? 0.4 : 0) + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.7;
      tone += (fbm(x, y, 4) - 0.5) * 1.2;
      col2 = pick(HALL, tone);
    }
    // fuligem e queimado, mais forte no meio (onde o dragão pousa)
    const d = Math.hypot((x - cx0) / 1.25, y - cy0);
    const soot = vnoise(x / 12, y / 9, 17) * 0.6 + Math.max(0, 1 - d / 70) * 0.5;
    if (soot > 0.5) col2 = mix(col2, SOOT, Math.min(0.7, (soot - 0.5) * 1.6));
    c.set(x, y, col2);
  }

  // lajes quebradas: uma rachadura curta aqui e ali
  for (let n = 0; n < 40; n++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); const len = 5 + Math.floor(rnd() * 9);
    for (let k = 0; k < len; k++) { c.set(x, y, HALL[0]); x += rnd() < 0.5 ? 1 : 0; y += rnd() < 0.6 ? 1 : 0; if (rnd() < 0.2) x -= 1; }
  }

  // símbolo de Astra no centro: anel dourado, estrela de 8 pontas, tudo gasto e rachado
  const R = 40;
  for (let y = cy0 - R - 2; y <= cy0 + R + 2; y++) for (let x = cx0 - R - 2; x <= cx0 + R + 2; x++) {
    const dx = x - cx0, dy = y - cy0, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    const star = R * 0.8 * (0.22 + 0.78 * Math.abs(Math.cos(4 * th)) ** 7);
    const wear = vnoise(x / 4, y / 4, 23);
    let col: string | null = null;
    if (d > R - 3 && d <= R) col = GL[1 + (y + x) % 2 * 1];
    else if (d > R - 8 && d <= R - 7) col = GL[1];
    else if (d <= star && d > 7) col = GL[1];
    else if (d <= 7) col = d <= 3 ? GL[3] : GL[2];
    if (col && d <= R && wear > 0.74) col = null; // gasto
    if (col) { if (dx + dy < -2 && d > 7) col = mix(col, GL[3], 0.3); c.set(x, y, col); }
  }
  // rachaduras saindo do centro, com brilho dourado fraco no fundo
  for (let k = 0; k < 7; k++) {
    let x = cx0, y = cy0 + 2; const a = (k / 7) * Math.PI * 2 + 0.4, len = 22 + Math.floor(rnd() * 22);
    for (let t = 0; t < len; t++) { x += Math.cos(a + (rnd() - 0.5) * 0.9); y += Math.sin(a + (rnd() - 0.5) * 0.9); c.set(Math.round(x), Math.round(y), SOOT); if (t % 3 === 0) c.set(Math.round(x) + 1, Math.round(y), EMBER.dark); }
  }

  // tapete real rasgado, do portão até o símbolo
  const carpetX0 = Math.floor((HOARD_WIDTH / 2 - 50) / S), carpetX1 = Math.ceil((HOARD_WIDTH / 2 + 50) / S), carpetY0 = cy0 + 41;
  for (let y = carpetY0; y < H; y++) for (let x = carpetX0; x <= carpetX1; x++) {
    const tear = y - carpetY0 < 10 ? hash(x, y, 31) < 0.7 - (y - carpetY0) * 0.07 : false;
    if (tear) continue;
    const edge = x <= carpetX0 + 1 || x >= carpetX1 - 1;
    let col = edge ? GL[1 + (y % 4 < 2 ? 1 : 0)] : pick(RED, 1 + (BAYER[y % 4][x % 4] / 16 - 0.4) * 1.1 + (y % 6 === 0 ? -0.6 : 0.2) + (x - cx0 === 0 ? 0.8 : 0));
    if (!edge && Math.abs(x - cx0) < 2 && y % 8 < 3) col = GL[1]; // fio de ouro no meio
    const burn = vnoise(x / 5, y / 5, 41); if (burn > 0.68) col = mix(col, SOOT, Math.min(0.85, (burn - 0.68) * 3));
    c.set(x, y, col);
  }
  for (let n = 0; n < 8; n++) disc(c, carpetX0 + 2 + Math.floor(rnd() * (carpetX1 - carpetX0 - 3)), carpetY0 + 12 + Math.floor(rnd() * (H - carpetY0 - 14)), 1.5 + rnd() * 1.5, 1.2, HALL[0]); // buracos queimados

  // moedas soltas e brilhos, menos no meio da arena
  for (let n = 0; n < 700; n++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
    const inArena = ((x * S - HOARD_ARENA.x) / (HOARD_ARENA.rx - 80)) ** 2 + ((y * S - HOARD_ARENA.y) / (HOARD_ARENA.ry - 80)) ** 2 < 1;
    if (inArena && rnd() < 0.85) continue;
    const r = rnd(); c.set(x, y, r < 0.5 ? GL[2] : GL[3]); c.set(x + 1, y, GL[1]); if (r > 0.9) c.set(x, y - 1, GL[4]);
  }
  // sombra suave colada nas paredes (as paredes ficam por cima)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, W - 1 - x, y, H - 1 - y) - WALL;
    if (d >= 0 && d < 9 && c.get(x, y)) c.set(x, y, mix(c.get(x, y)!, SOOT, (1 - d / 9) * 0.55));
  }
  // soleira da porta
  for (let y = H - WALL - 3; y < H; y++) for (let x = DOOR.x0; x <= DOOR.x1; x++) if (y < H - WALL) c.set(x, y, mix(c.get(x, y) ?? HALL[0], GL[1], 0.35));
  return c;
}

// ---------------------------------------------------------------- paredes
/** Moldura de pedra do salão (transparente no meio): topo, laterais e baixo com a porta, pilastras e sombras. */
export function hoardWalls(): PixelCanvas {
  const { width: W, height: H } = HOARD_GROUND_SIZE;
  const c = new PixelCanvas(W, H);

  bricks(c, 0, 0, W, WALL, 21, 0.55);
  bricks(c, 0, 0, WALL, H, 22, 0.5);
  bricks(c, W - WALL, 0, WALL, H, 23, 0.5);
  bricks(c, 0, H - WALL, DOOR.x0, WALL, 24, 0.4);
  bricks(c, DOOR.x1 + 1, H - WALL, W - DOOR.x1 - 1, WALL, 25, 0.4);

  // borda de dentro: fio claro e sombra escura (dá volume à parede)
  for (let x = 0; x < W; x++) { c.set(x, WALL - 2, STONE[3]); c.set(x, WALL - 1, STONE[0]); }
  for (let y = 0; y < H; y++) { c.set(WALL - 2, y, STONE[3]); c.set(WALL - 1, y, STONE[0]); c.set(W - WALL, y, STONE[3]); c.set(W - WALL + 1, y, STONE[0]); }
  for (let x = 0; x < W; x++) if (x < DOOR.x0 || x > DOOR.x1) { c.set(x, H - WALL, STONE[3]); c.set(x, H - WALL + 1, STONE[0]); }
  // cantos da porta
  for (let y = H - WALL; y < H; y++) { c.set(DOOR.x0 - 1, y, STONE[0]); c.set(DOOR.x1 + 1, y, STONE[0]); }

  // pilastras ao longo das paredes
  const pilaster = (x: number, y: number, w: number, h: number): void => {
    rect(c, x, y, w, h, STONE[2]); rect(c, x, y, 2, h, STONE[3]); rect(c, x + w - 2, y, 2, h, STONE[0]);
    rect(c, x - 1, y, w + 2, 2, STONE[3]); rect(c, x - 1, y + h - 2, w + 2, 2, STONE[1]); // capitel e base
    for (let j = 3; j < h - 3; j += 3) c.set(x + Math.floor(w / 2), y + j, STONE[1]);
    for (let k = 0; k < 4; k++) c.set(x + Math.floor(hash(k, x, 3) * w), y + 2 + Math.floor(hash(k, y, 4) * (h - 4)), SOOT);
  };
  for (let px = 150; px < HOARD_WIDTH - 100; px += 220) pilaster(Math.round(px / S) - 6, 6, 13, 17);
  for (let py = 180; py < HOARD_HEIGHT - 120; py += 220) { pilaster(6, Math.round(py / S) - 6, 17, 13); pilaster(W - 23, Math.round(py / S) - 6, 17, 13); }
  // estandartes da Guarda Real pendurados na parede de cima, rasgados na ponta
  for (let px = 150; px < HOARD_WIDTH - 100; px += 220) {
    const bx = Math.round((px + 110) / S), by = WALL - 1;
    for (let y = 0; y < 17; y++) for (let x = -4; x <= 4; x++) {
      if (y > 12 && (x + y) % 3 === 0) continue;
      c.set(bx + x, by + y, x === -4 ? BANNER[2] : x === 4 ? BANNER[0] : y === 0 ? STONE[0] : BANNER[1]);
    }
    c.set(bx, by + 5, GL[3]); c.set(bx - 1, by + 6, GL[2]); c.set(bx + 1, by + 6, GL[2]); for (let i = -2; i <= 2; i++) c.set(bx + i, by + 7, GL[3]); c.set(bx, by + 8, GL[2]); c.set(bx, by + 9, GL[1]);
    for (let k = 0; k < 4; k++) c.set(bx - 3 + Math.floor(hash(k, bx, 6) * 7), by + 2 + Math.floor(hash(k, bx, 7) * 12), SOOT);
    for (let i = -5; i <= 5; i++) c.set(bx + i, by - 1, WOOD[2]); // barra
  }
  // rachaduras e buracos de impacto nas paredes
  const r = seededRandom(77);
  for (let n = 0; n < 26; n++) {
    let x = Math.floor(r() * W), y = Math.floor(r() * (WALL - 3)); if (r() < 0.4) { x = Math.floor(r() * (WALL - 3)); y = Math.floor(r() * H); }
    for (let k = 0; k < 4 + Math.floor(r() * 5); k++) { if (c.get(x, y)) c.set(x, y, SOOT); x += r() < 0.5 ? 1 : 0; y += r() < 0.5 ? 1 : 0; }
  }
  return c;
}

// ---------------------------------------------------------------- ouro
export function goldPile(index: number): PixelCanvas {
  const p = HOARD_GOLD_PILES[index];
  const w = Math.ceil((p.rx * 2.1) / S), h = Math.ceil((p.ry * 2.0) / S);
  const c = new PixelCanvas(w, h), rnd = seededRandom(300 + index * 19);
  const cx = (w - 1) / 2, baseRy = Math.max(5, Math.round((p.ry * 1.15) / S / 2)), baseCy = h - 1 - baseRy, peak = baseCy - 1;

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / (w / 2 - 1), inBase = y >= baseCy && dx * dx + ((y - baseCy) / baseRy) ** 2 <= 1;
    const dome = peak * Math.max(0, 1 - dx * dx) ** 0.8, inDome = y < baseCy && baseCy - y <= dome;
    if (!inBase && !inDome) continue;
    const height = inDome ? (baseCy - y) / Math.max(1, dome) : 0;
    let tone = -0.3 + height * 3.0 - dx * 1.2 + (hash(x, y, index) - 0.5) * 1.1 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 1.0;
    tone += (vnoise(x / 3, y / 3, index + 9) - 0.5) * 1.6; // montinhos e vales no ouro
    if (inBase) tone -= ((y - baseCy) / baseRy) * 2.2; // a base afunda na sombra
    c.set(x, y, pick(GL, tone));
  }
  // moedas: discos com brilho em cima e sombra embaixo
  for (let n = 0; n < Math.round((w * h) / 12); n++) {
    const x = 1 + Math.floor(rnd() * (w - 4)), y = 1 + Math.floor(rnd() * (h - 4)); if (!c.get(x, y)) continue;
    const lit = Math.max(0, Math.min(4, Math.round((baseCy - y) / Math.max(1, peak) * 3 + rnd())));
    c.set(x, y, GL[Math.min(4, lit + 1)]); c.set(x + 1, y, GL[Math.min(4, lit)]); c.set(x, y + 1, GL[Math.max(0, lit - 1)]); c.set(x + 1, y + 1, GL[0]);
  }
  // pedaços do tesouro, maiores e em quantidade que cresce com a montanha
  const spot = (): { x: number; y: number } => ({ x: Math.round(cx - 8 + (rnd() - 0.5) * (w - 40)), y: Math.round(baseCy - 5 - rnd() * Math.max(2, peak * 0.5)) });
  const items = Math.max(2, Math.round((w * h) / 1000));
  for (let k = 0; k < items; k++) {
    const t = (k + index) % 6, s = spot();
    if (t === 0) { rect(c, s.x, s.y + 1, 14, 4, GL[3]); rect(c, s.x, s.y + 4, 14, 1, GL[1]); for (let i = 0; i < 14; i += 3) { rect(c, s.x + i, s.y - 2, 2, 3, GL[4]); c.set(s.x + i, s.y - 2, i === 6 ? GEMS[0] : "#fff6c0"); } rect(c, s.x + 6, s.y + 2, 2, 2, GEMS[0]); } // coroa
    else if (t === 1) { rect(c, s.x, s.y, 7, 3, GL[4]); rect(c, s.x + 1, s.y + 3, 5, 2, GL[3]); rect(c, s.x + 3, s.y + 5, 1, 4, GL[2]); rect(c, s.x, s.y + 9, 7, 2, GL[1]); c.set(s.x + 2, s.y + 1, "#fffbe0"); } // cálice
    else if (t === 2 && w > 40) { rect(c, s.x, s.y + 4, 18, 11, "#5a3a1e"); rect(c, s.x, s.y + 4, 18, 2, "#8a5a2a"); rect(c, s.x, s.y + 9, 18, 2, GL[1]); rect(c, s.x + 1, s.y, 16, 4, GL[3]); rect(c, s.x + 3, s.y, 5, 1, GL[4]); rect(c, s.x + 8, s.y + 10, 2, 3, GL[4]); } // baú aberto
    else if (t === 3) { rect(c, s.x, s.y - 8, 2, 14, "#c0c8d4"); rect(c, s.x, s.y - 8, 1, 14, "#e8eef6"); rect(c, s.x - 3, s.y + 5, 8, 2, GL[3]); rect(c, s.x, s.y + 7, 2, 4, "#5a3a1e"); } // espada
    else if (t === 4) { disc(c, s.x, s.y, 6, 6, "#7a1c1c"); disc(c, s.x, s.y, 4, 4, GL[2]); disc(c, s.x, s.y, 2, 2, "#7a1c1c"); c.set(s.x - 1, s.y - 1, GL[4]); } // escudo
    else { for (let g = 0; g < 4; g++) { const gx = s.x + (g % 2) * 4, gy = s.y + Math.floor(g / 2) * 3, col = GEMS[(k + g) % 4]; rect(c, gx, gy, 3, 3, col); c.set(gx, gy, mix(col, "#ffffff", 0.65)); c.set(gx + 2, gy + 2, mix(col, "#000000", 0.4)); } } // joias
  }
  // brilhos
  for (let n = 0; n < 8; n++) { const s = spot(); c.set(s.x, s.y, "#fffbe0"); c.set(s.x + 1, s.y, GL[4]); c.set(s.x, s.y - 1, GL[4]); }
  outline(c, HOUT);
  return c;
}

// ---------------------------------------------------------------- trono
/** O trono do rei, destruído: encosto partido, veludo rasgado com marcas de garra e a coroa caída. */
export function throne(): PixelCanvas {
  const c = new PixelCanvas(50, 58);
  // degraus
  rect(c, 2, 50, 46, 7, STONE[1]); rect(c, 2, 50, 46, 1, STONE[3]); rect(c, 2, 56, 46, 1, STONE[0]);
  rect(c, 7, 44, 36, 7, STONE[2]); rect(c, 7, 44, 36, 1, STONE[3]); rect(c, 7, 50, 36, 1, STONE[0]);
  for (let x = 2; x < 48; x += 7) c.set(x, 53, STONE[0]);
  // assento e braços
  rect(c, 13, 30, 24, 15, STONE[2]); rect(c, 13, 30, 24, 2, STONE[3]); rect(c, 13, 44, 24, 1, STONE[0]);
  rect(c, 9, 26, 6, 19, STONE[2]); rect(c, 35, 26, 6, 19, STONE[2]); rect(c, 9, 26, 6, 2, GL[3]); rect(c, 35, 26, 6, 2, GL[3]);
  rect(c, 9, 28, 2, 17, STONE[3]); rect(c, 39, 28, 2, 17, STONE[0]);
  rect(c, 16, 32, 18, 6, RED[2]); rect(c, 16, 32, 18, 1, RED[3]); rect(c, 16, 37, 18, 1, RED[0]); // almofada
  // encosto alto com arco dourado; o lado direito está partido
  for (let y = 2; y < 31; y++) for (let x = 12; x < 38; x++) {
    const arch = y < 10 ? Math.hypot((x - 25) / 13, (y - 10) / 8) <= 1 : true; if (!arch) continue;
    const broken = x > 29 && y < 12 + (x - 29) * 0.4 + (x % 3); if (broken) continue;
    c.set(x, y, x < 15 ? STONE[3] : x > 35 ? STONE[0] : STONE[2]);
  }
  for (let y = 7; y < 31; y++) for (let x = 17; x < 33; x++) if (!((x > 29) && y < 14 + (x - 29))) c.set(x, y, pick(RED, 1.3 + (BAYER[y % 4][x % 4] / 16 - 0.4) * 1.2 + (y > 24 ? -0.5 : 0)));
  for (let x = 13; x < 30; x++) { const yy = Math.round(10 - Math.sqrt(Math.max(0, 1 - ((x - 25) / 13) ** 2)) * 8) ; c.set(x, yy + 1, GL[3]); c.set(x, yy, GL[4]); } // arco de ouro
  rect(c, 12, 10, 1, 21, GL[2]); rect(c, 12, 30, 7, 1, GL[2]);
  for (let k = 0; k < 3; k++) line(c, 19 + k * 3, 12 + k, 24 + k * 3, 29, SOOT); // marcas de garra no veludo
  rect(c, 22, 4, 6, 1, GL[4]); c.set(25, 3, GEMS[0]); c.set(24, 4, GEMS[0]); // jóia no alto
  // pedaços do encosto no chão e a coroa caída
  rect(c, 36, 46, 6, 4, STONE[2]); rect(c, 36, 46, 6, 1, STONE[3]); rect(c, 30, 49, 4, 3, STONE[1]); rect(c, 42, 49, 3, 3, STONE[2]);
  rect(c, 14, 47, 9, 3, GL[3]); for (let i = 0; i < 9; i += 2) c.set(14 + i, 46, GL[4]); c.set(18, 46, GEMS[1]); rect(c, 14, 49, 9, 1, GL[1]);
  outline(c, HOUT);
  return c;
}

// ---------------------------------------------------------------- tocha de parede
/** Tocha em suporte de ferro, 4 quadros de chama. */
export function torchFrame(frame: number): PixelCanvas {
  const c = new PixelCanvas(14, 28), sway = [0, 1, 0, -1][frame % 4], hgt = [11, 13, 12, 14][frame % 4];
  rect(c, 6, 15, 2, 12, WOOD[2]); rect(c, 6, 15, 1, 12, WOOD[3]); rect(c, 4, 14, 6, 2, "#4a4036"); rect(c, 5, 12, 4, 2, "#2a2420"); rect(c, 4, 23, 6, 1, "#4a4036");
  for (let y = 0; y < hgt; y++) {
    const t = y / hgt, half = Math.max(0.4, 4.2 * Math.sin((1 - t) * 1.45) * (1 - t * 0.2)), off = Math.round(sway * t * 2 + Math.sin(frame + y / 3) * 0.5), py = 12 - y;
    for (let x = -Math.round(half); x <= Math.round(half); x++) {
      const d = Math.abs(x) / Math.max(0.5, half);
      c.set(7 + x + off, py, d < 0.35 && t < 0.7 ? EMBER.hot : d < 0.7 && t < 0.85 ? EMBER.light : t > 0.9 ? EMBER.dark : EMBER.mid);
    }
  }
  outline(c, "#14080a");
  return c;
}

// ---------------------------------------------------------------- cacos e fragmentos
/** Pedaços de pedra caídos do teto. */
export function debris(kind: number): PixelCanvas {
  const c = new PixelCanvas(14, 8), r = seededRandom(40 + kind * 7);
  for (let k = 0; k < 2 + kind; k++) { const x = 1 + Math.floor(r() * 8), y = 2 + Math.floor(r() * 3), w = 3 + Math.floor(r() * 4), h = 2 + Math.floor(r() * 2); rect(c, x, y, w, h, STONE[2]); rect(c, x, y, w, 1, STONE[3]); rect(c, x, y + h - 1, w, 1, STONE[0]); }
  outline(c, HOUT);
  return c;
}

export const SHARD_COLORS = ["#7be07b", "#6fb8ff", "#e8f2ff", "#c48cf0", "#ff7a5a"] as const;
/** Caco do Fragmento Central, brilhando no chão; um por região do mundo. */
export function shard(kind: number): PixelCanvas {
  const c = new PixelCanvas(11, 15), base = SHARD_COLORS[kind % SHARD_COLORS.length];
  const widths = [1, 3, 5, 7, 7, 7, 7, 7, 5, 3]; // pontas para cima
  widths.forEach((wd, i) => { const y = 1 + i, x0 = 5 - Math.floor(wd / 2); for (let x = 0; x < wd; x++) c.set(x0 + x, y, x < wd * 0.35 ? mix(base, "#ffffff", 0.55) : x > wd * 0.7 ? mix(base, "#000000", 0.35) : base); });
  rect(c, 4, 0, 3, 1, mix(base, "#ffffff", 0.7)); c.set(5, 11, mix(base, "#000000", 0.4)); c.set(5, 12, mix(base, "#000000", 0.5));
  c.set(3, 4, "#ffffff"); c.set(3, 5, mix(base, "#ffffff", 0.7));
  outline(c, "#0c0810");
  return c;
}
