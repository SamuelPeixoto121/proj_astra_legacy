// Animações dos seres do Prólogo. Cada animação é uma lista de quadros
// (frames) do mesmo tamanho, que depois viram uma tira PNG (spritesheet).
import { PixelCanvas, outline, line } from "./canvas.ts";
import { P } from "./palette.ts";
import { blob, ellipse } from "./procedural.ts";
import { elder } from "./characters.ts";
import { kaelPose } from "./props.ts";

export type Anim = { name: string; frames: PixelCanvas[]; fps: number };

// ---------- Herói ----------

// Cores que mudam com o equipamento: armadura (colete e ombreira) e arma.
export type ArmorLook = { vest: string; vestShade: string; shoulder: string };
export type WeaponLook = { blade: string; tip: string; guard: string } | null;

export const ARMOR_LOOKS: Record<string, ArmorLook> = {
  tunic: { vest: P.vermelhoEscuro, vestShade: P.vinho, shoulder: P.cinza },
  stone: { vest: P.cinza, vestShade: P.cinzaAzulado, shoulder: P.cinzaClaro },
  ember: { vest: P.laranja, vestShade: P.ferrugem, shoulder: P.ouro },
  none: { vest: P.areia, vestShade: P.bege, shoulder: P.pele },
};

export const WEAPON_LOOKS: Record<string, WeaponLook> = {
  iron: { blade: P.cinzaClaro, tip: P.branco, guard: P.ouro },
  corrupted: { blade: P.magenta, tip: P.rosa, guard: P.roxo },
  glacial: { blade: P.ciano, tip: P.branco, guard: P.azul },
  none: null,
};

function heroLegend(armor: ArmorLook): Record<string, string> {
  return {
    o: P.contorno, h: P.vinho, H: P.marromEscuro, s: P.pele, S: P.peleSombra,
    B: P.marromEscuro, b: P.vinho, g: armor.shoulder, V: armor.vest, v: armor.vestShade,
    y: P.ouro, x: P.noite, L: P.ardosia, c: P.cinzaClaro, p: P.noite, k: P.marromEscuro,
  };
}

const HERO_UPPER: Record<"down" | "up" | "side", string[]> = {
  down: [
    ".....oooooo.....",
    "....ohhhhhho....",
    "....ohHhhHho....",
    "....oSssssSo....",
    "....osossoso....",
    "....oBssssBo....",
    "....oBBbbBBo....",
    "...ogoBBBBoso...",
    "..oggVVByVVsso..",
    "..osoVvVVvVoso..",
    "..osoVVVVVVoso..",
    "..oxoLLcLLLoxo..",
    "..oSoVvVVvVoSo..",
    "...ooppppppoo...",
  ],
  up: [
    ".....oooooo.....",
    "....ohhhhhho....",
    "....ohhHHhho....",
    "....ohhhhhho....",
    "....ohHhhHho....",
    "....oShhhhSo....",
    "....oSSSSSSo....",
    "...osoVVVVogo...",
    "..ossVVVVVVggo..",
    "..osoVvVVvVoso..",
    "..osoVVVVVVoso..",
    "..oxoLLLLLLoxo..",
    "..oSoVvVVvVoSo..",
    "...ooppppppoo...",
  ],
  side: [
    "......oooo......",
    ".....ohhhho.....",
    "....ohhhhHHo....",
    "....ohhhSsso....",
    "....ohhSsoso....",
    "....ohSssssso...",
    ".....oBBBbBo....",
    ".....oBBBBo.....",
    "....ogVVVVyo....",
    "....oggVVVVo....",
    "....oVVVVVVo....",
    "....oLLLLLcs....",
    "....oVvVVVvS....",
    ".....oppppo.....",
  ],
};

// Pernas: parado e passos (as letras seguem a mesma legenda).
const HERO_LEGS: Record<"front" | "side", string[][]> = {
  front: [
    ["....oppooppo....", "....okkookko....", "....okkookko....", "....oooooooo...."],
    ["....oppooppo....", "....okkookko....", "....oooookko....", "........oooo...."],
    ["....oppooppo....", "....okkookko....", "....okkooooo....", "....oooo........"],
  ],
  side: [
    [".....oppppo.....", ".....okkkko.....", ".....okkkko.....", ".....oooooo....."],
    ["....oppooppo....", "...okko..okko...", "...ooo....ooo...", "................"],
    [".....oppppo.....", "....okkokko.....", "....ooooooo.....", "................"],
  ],
};

function heroBody(dir: "down" | "up" | "side", legs: number, bob: number, armor: ArmorLook): PixelCanvas {
  const legSet = HERO_LEGS[dir === "side" ? "side" : "front"][legs];
  const rows = [...HERO_UPPER[dir], ...legSet];
  const full = PixelCanvas.fromRows(rows, heroLegend(armor));
  if (!bob) return full;
  // Balanço ao andar: a parte de cima desce 1 pixel.
  const c = new PixelCanvas(full.width, full.height);
  for (let y = 0; y < full.height; y++) {
    for (let x = 0; x < full.width; x++) {
      const src = y < 14 ? full.get(x, y - 1) : full.get(x, y);
      c.set(x, y, src);
    }
  }
  return c;
}

function shield(c: PixelCanvas, cx: number, cy: number, back: boolean): void {
  const r = 3.9;
  for (let y = Math.floor(cy - 5); y < cy + 5; y++) {
    for (let x = Math.floor(cx - 5); x < cx + 5; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r + 0.6) continue;
      let col: string = d > r - 0.4 ? P.contorno : d > r - 1.3 ? P.cinzaAzulado : P.marromEscuro;
      if (!back && col === P.marromEscuro && Math.abs(x + 0.5 - cx + (y + 0.5 - cy)) < 1.2) col = P.vermelhoEscuro;
      if (col === P.marromEscuro && (back ? y % 2 === 0 : (x + y) % 4 === 0)) col = P.marrom;
      if (!back && d < 1) col = P.cinzaClaro;
      c.set(x, y, col);
    }
  }
}

// Espada a partir da mão. O ângulo (graus; 0 = direita, 90 = baixo) é
// arredondado para uma das 8 direções: assim a lâmina é sempre uma linha
// reta, de pixel em pixel, sem "degraus" tortos no meio.
function sword(c: PixelCanvas, hx: number, hy: number, angle: number, look: WeaponLook): void {
  if (!look) return; // sem arma: o herói luta no soco
  const snapped = (Math.round(angle / 45) * 45 * Math.PI) / 180;
  const dx = Math.round(Math.cos(snapped)), dy = Math.round(Math.sin(snapped));
  // Na diagonal cada passo anda mais, então a lâmina tem menos passos.
  const len = dx !== 0 && dy !== 0 ? 5 : 7;
  const blade = new PixelCanvas(c.width, c.height);
  for (let i = 2; i <= len; i++) {
    blade.set(hx + dx * i, hy + dy * i, i === len ? look.tip : look.blade);
  }
  // Guarda atravessada, perpendicular à lâmina.
  blade.set(hx + dx - dy, hy + dy + dx, look.guard);
  blade.set(hx + dx, hy + dy, look.guard);
  blade.set(hx + dx + dy, hy + dy - dx, look.guard);
  outline(blade, P.contorno);
  c.draw(blade, 0, 0);
  c.set(hx, hy, P.marrom); // cabo na mão
}

const F = 32; // quadros do herói: 32x32, com o corpo no centro
const OX = 8, OY = 10;

export type HeroDir = "down" | "up" | "right";

// Sem sombra no desenho: o jogo põe uma sombra transparente embaixo, que
// combina com qualquer chão (grama, neve, lava...).
function heroFrame(dir: HeroDir, legs: number, bob: number, swordAngle: number, armor: ArmorLook, weapon: WeaponLook): PixelCanvas {
  const c = new PixelCanvas(F, F);
  const bodyDir = dir === "right" ? "side" : dir;
  const body = heroBody(bodyDir, legs, bob, armor);
  const by = OY + bob;
  if (dir === "down") {
    c.draw(body, OX, OY);
    sword(c, OX + 3, by + 12, swordAngle, weapon);
    shield(c, OX + 14.3, by + 11.5, false);
  } else if (dir === "up") {
    sword(c, OX + 12, by + 12, swordAngle, weapon); // espada atrás do corpo
    c.draw(body, OX, OY);
    shield(c, OX + 1.7, by + 11.5, true);
  } else {
    shield(c, OX + 3.5, by + 10.5, true); // escudo no braço de trás
    c.draw(body, OX, OY);
    sword(c, OX + 11, by + 12, swordAngle, weapon);
  }
  return c;
}

export function flash(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => {
    c.data[i] = col && col !== P.contorno ? P.branco : col;
  });
  return c;
}

// Rolamento: o herói vira uma "bola" girando, com as cores do colete.
function rollFrame(dir: HeroDir, step: number, armor: ArmorLook): PixelCanvas {
  const c = new PixelCanvas(F, F);
  const ball = new PixelCanvas(F, F);
  const cx = 16 + (dir === "right" ? step - 1.5 : 0), cy = 21 + (dir === "down" ? step - 1.5 : dir === "up" ? 1.5 - step : 0);
  const colors = [P.vinho, armor.vest, P.noite, armor.vest];
  for (let y = 0; y < F; y++) {
    for (let x = 0; x < F; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > 6.2) continue;
      const ang = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) + step * (Math.PI / 2) * (dir === "up" ? -1 : 1);
      const seg = Math.floor(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2));
      let col = colors[seg];
      if (d < 2.2) col = P.marromEscuro;
      if (d > 4.8 && seg === 0) col = P.marrom;
      ball.set(x, y, col);
    }
  }
  ball.set(Math.round(cx - 2), Math.round(cy - 3), P.cinzaClaro);
  outline(ball, P.contorno);
  c.draw(ball, 0, 0);
  return c;
}

/** Nomes das animações do herói, na ordem das linhas da folha de sprites. */
export const HERO_ANIM_NAMES = ["idle", "walk", "attack", "roll", "hurt"] as const;

export function heroAnims(armor: ArmorLook, weapon: WeaponLook): Anim[] {
  const anims: Anim[] = [];
  const dirs: HeroDir[] = ["down", "up", "right"];
  // Parado e andando: espada reta, apontando para baixo (de lado, na
  // diagonal para a frente). Ela não gira ao andar: só sobe e desce com o corpo.
  const idleAngle: Record<HeroDir, number> = { down: 90, up: 90, right: 45 };
  // Golpe: 4 quadros, de um lado ao outro, sempre em ângulos de 45°.
  const attackAngles: Record<HeroDir, [number, number, number, number]> = {
    down: [180, 135, 45, 0], up: [0, -45, -135, -180], right: [-90, -45, 45, 90],
  };
  const f = (d: HeroDir, legs: number, bob: number, angle: number) => heroFrame(d, legs, bob, angle, armor, weapon);
  for (const d of dirs) {
    const rest = idleAngle[d];
    anims.push({ name: `idle-${d}`, fps: 3, frames: [f(d, 0, 0, rest), f(d, 0, 1, rest)] });
    anims.push({
      name: `walk-${d}`, fps: 8,
      frames: [f(d, 0, 0, rest), f(d, 1, 1, rest), f(d, 0, 0, rest), f(d, 2, 1, rest)],
    });
    const [a0, a1, a2, a3] = attackAngles[d];
    anims.push({ name: `attack-${d}`, fps: 14, frames: [f(d, 0, 0, a0), f(d, 0, 1, a1), f(d, 0, 1, a2), f(d, 0, 0, a3)] });
    anims.push({ name: `roll-${d}`, fps: 14, frames: [0, 1, 2, 3].map((s) => rollFrame(d, s, armor)) });
    const base = f(d, 0, 0, rest);
    const pushed = new PixelCanvas(F, F);
    pushed.draw(base, d === "right" ? -1 : 0, d === "down" ? -1 : d === "up" ? 1 : 0);
    anims.push({ name: `hurt-${d}`, fps: 10, frames: [flash(base), pushed, flash(base), base] });
  }
  return anims;
}

// ---------- Lobo Corrompido (de lado, olhando para a esquerda) ----------

const WOLF_LEGEND = {
  o: P.contorno, f: P.ardosia, F: P.cinzaAzulado, d: P.noite,
  m: P.roxo, M: P.magenta, e: P.vermelho, w: P.branco, k: P.noite, r: P.vermelhoEscuro,
};
const WOLF_TOP = [
  "....o.o.............",
  "...ofoFo............",
  "..offFFfo........oo.",
  ".ofefFFfo.......oFfo",
  "offffFFfooooooooFfo.",
  "owwfffFFFFFFFFFFffo.",
  "oooffffFFFFFFFFfffo.",
  "..odfffffmmffffffdo.",
  "...odfffmMMmffffdo..",
  "...offffmmffffffdo..",
];
const WOLF_LEGS = [
  ["...offdoooooooffdo..", "...ofdo.....ofddo...", "...ofdo.....ofdo....", "..okko.....okko.....", "..ooo......ooo......"],
  ["...offdoooooooffdo..", "..ofdo.......ofdo...", ".ofdo.........ofdo..", ".oko..........okko..", ".oo............ooo.."],
  ["...offdoooooooffdo..", "....ofdo....ofdo....", "....ofdo....ofdo....", "....okko....okko....", "....ooo.....ooo....."],
  ["...offdoooooooffdo..", "....ofdo.....ofo....", "...ofdo.......ofo...", "..okko.........oko..", "..ooo..........oo..."],
];

function wolfFrame(legs: number, dy = 0, head?: string[]): PixelCanvas {
  const top = head ? [...head, ...WOLF_TOP.slice(head.length)] : WOLF_TOP;
  const w = PixelCanvas.fromRows([...top, ...WOLF_LEGS[legs]], WOLF_LEGEND);
  const c = new PixelCanvas(24, 18);
  c.draw(w, 2, 1 + dy);
  return c;
}

// Cabeça com a boca aberta (mordida).
const WOLF_BITE = [
  "....o.o.............",
  "...ofoFo............",
  "..offFFfo........oo.",
  ".ofefFFfo.......oFfo",
  "offffFFfooooooooFfo.",
  "orrooFFFFFFFFFFFffo.",
  "owwofffFFFFFFFFfffo.",
];

export function wolfAnims(): Anim[] {
  const lunge = (dx: number, legs: number, bite: boolean) => {
    const c = new PixelCanvas(24, 18);
    c.draw(wolfFrame(legs, bite ? 0 : 1, bite ? WOLF_BITE : undefined), dx, 0);
    return c;
  };
  return [
    { name: "idle", fps: 3, frames: [wolfFrame(2), wolfFrame(2, 1)] },
    { name: "walk", fps: 9, frames: [wolfFrame(0), wolfFrame(1), wolfFrame(2), wolfFrame(3)] },
    { name: "attack", fps: 10, frames: [lunge(1, 2, false), lunge(2, 2, false), lunge(-2, 1, true), lunge(-1, 1, true), lunge(0, 2, false)] },
    { name: "hurt", fps: 10, frames: [flash(wolfFrame(2)), lunge(1, 2, false)] },
  ];
}

// ---------- Aranha Corrompida (vista de cima) ----------

function spiderFrame(phase: number, raised = false): PixelCanvas {
  const c = new PixelCanvas(20, 18);
  // Pernas alternadas: pares opostos se mexem juntos.
  const legs: [number, number, number, number, number, number][] = [
    [7, 6, 3, 3, 1, 1], [7, 8, 2, 6, 0, 5], [7, 10, 2, 10, 0, 12], [7, 11, 3, 14, 2, 17],
  ];
  legs.forEach(([x0, y0, kx, ky, ex, ey], i) => {
    const s = phase === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * (phase === 1 ? 1 : -1);
    const lift = raised && i === 0 ? -2 : 0;
    line(c, x0, y0, kx, ky + s + lift, P.noite); line(c, kx, ky + s + lift, ex, ey + s + lift, P.noite);
    line(c, 19 - x0, y0, 19 - kx, ky - s + lift, P.noite); line(c, 19 - kx, ky - s + lift, 19 - ex, ey - s + lift, P.noite);
  });
  const body = new PixelCanvas(20, 18);
  blob(body, [[10, 11.5, 4.6]], [8, 9], [P.magenta, P.roxo, P.roxo, P.vinho], P.contorno, 3);
  c.draw(body, 0, 0);
  const head = new PixelCanvas(20, 18);
  blob(head, [[10, 5.5, 3.3]], [9, 4], [P.roxo, P.vinho, P.vinho], P.contorno, 4);
  c.draw(head, 0, 0);
  c.set(10, 11, P.rosa); c.set(10, 12, P.magenta); c.set(9, 12, P.magenta); c.set(11, 12, P.magenta);
  const eye = raised ? P.amarelo : P.verdeClaro;
  c.set(8, 5, eye); c.set(11, 5, eye); c.set(9, 4, eye); c.set(10, 4, eye);
  if (raised) { c.set(9, 2, P.branco); c.set(10, 2, P.branco); } // presas
  return c;
}

export function spiderAnims(): Anim[] {
  return [
    { name: "idle", fps: 2, frames: [spiderFrame(0), spiderFrame(1)] },
    { name: "walk", fps: 10, frames: [spiderFrame(1), spiderFrame(0), spiderFrame(2), spiderFrame(0)] },
    { name: "attack", fps: 8, frames: [spiderFrame(0, true), spiderFrame(1, true), spiderFrame(0)] },
    { name: "hurt", fps: 10, frames: [flash(spiderFrame(0)), spiderFrame(0)] },
  ];
}

// ---------- Kael ----------

export function recolor(src: PixelCanvas, map: Record<string, string>): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col ? (map[col] ?? col) : null; });
  return c;
}

// Kael ganha vida pelas poses: flutua, balança os braços ao andar, ergue
// os braços para a onda de corrupção e abre as garras na investida.
export function kaelAnims(): Anim[] {
  const k = kaelPose;
  // Onda de corrupção saindo do núcleo (desenhada por cima da pose).
  const wave = (pose: Parameters<typeof kaelPose>[0], r: number) => {
    const c = k(pose);
    for (let a = 0; a < Math.PI * 2; a += 0.04) {
      c.set(Math.round(20 + Math.cos(a) * r), Math.round(26 + pose.dy + Math.sin(a) * r * 0.55), r % 2 ? P.magenta : P.rosa);
    }
    return c;
  };
  const raised = { armLeft: 135, armRight: 135, glow: 2, claws: true };
  return [
    {
      name: "idle", fps: 6, frames: [
        k({ dy: 0, armLeft: 24, armRight: 20, hem: 0, glow: 0 }),
        k({ dy: -1, armLeft: 27, armRight: 22, hem: 1, glow: 0 }),
        k({ dy: -2, armLeft: 30, armRight: 26, hem: 2, glow: 1 }),
        k({ dy: -2, armLeft: 27, armRight: 30, hem: 3, glow: 1 }),
        k({ dy: -1, armLeft: 22, armRight: 27, hem: 0, glow: 0 }),
        k({ dy: 0, armLeft: 20, armRight: 24, hem: 1, glow: 0 }),
      ],
    },
    {
      // Deslizando: braços balançam alternados e o manto tremula mais.
      name: "walk", fps: 10, frames: [
        k({ dy: 0, dx: 0, armLeft: 50, armRight: 15, hem: 0, glow: 0 }),
        k({ dy: -1, dx: 1, armLeft: 40, armRight: 25, hem: 1, glow: 0 }),
        k({ dy: -2, dx: 1, armLeft: 25, armRight: 40, hem: 2, glow: 0 }),
        k({ dy: -2, dx: 0, armLeft: 15, armRight: 50, hem: 3, glow: 1 }),
        k({ dy: -1, dx: -1, armLeft: 25, armRight: 40, hem: 0, glow: 0 }),
        k({ dy: 0, dx: -1, armLeft: 40, armRight: 25, hem: 1, glow: 0 }),
      ],
    },
    {
      // Prepara a investida: sobe, ergue os braços, o núcleo explode numa onda.
      name: "attack", fps: 8, frames: [
        k({ dy: 0, armLeft: 40, armRight: 40, hem: 0, glow: 1 }),
        k({ dy: -2, armLeft: 80, armRight: 80, hem: 1, glow: 1, claws: true }),
        k({ dy: -3, hem: 2, ...raised }),
        wave({ dy: -3, hem: 3, ...raised }, 9),
        wave({ dy: -3, hem: 0, ...raised }, 13),
        wave({ dy: -2, hem: 1, ...raised }, 16),
      ],
    },
    {
      // Investida: braços abertos para a frente, garras à mostra, manto voando.
      name: "charge", fps: 12, frames: [
        k({ dy: -1, armLeft: 95, armRight: 95, hem: 0, glow: 2, claws: true }),
        k({ dy: -2, armLeft: 100, armRight: 100, hem: 2, glow: 2, claws: true }),
      ],
    },
    {
      name: "hurt", fps: 10, frames: [
        flash(k({ dy: 0, armLeft: 50, armRight: 50, hem: 0, glow: 0 })),
        k({ dy: 1, armLeft: 50, armRight: 50, hem: 1, glow: 0 }),
      ],
    },
  ];
}

// ---------- Ancião ----------

export function elderAnims(): Anim[] {
  // Respira devagar (sobe 1 pixel) e o cristal do cajado pisca.
  const a = new PixelCanvas(24, 27);
  a.draw(elder(), 0, 1);
  const b = new PixelCanvas(24, 27);
  b.draw(recolor(elder(), { [P.ciano]: P.branco, [P.azul]: P.ciano }), 0, 0);
  return [{ name: "idle", fps: 2, frames: [a, b] }];
}
