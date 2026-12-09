// Guerreiro de Gelo (opção "Sentinela"), desenhado do zero por código no estilo do herói:
// corpo compacto, paleta Endesga, contorno escuro e sombreado chapado. Olha para a direita.
import { PixelCanvas, line } from "./canvas.ts";
import { P } from "./palette.ts";
import { flash, type Anim } from "./animations.ts";

const FW = 32, FH = 26, OX = 6, OY = 3;
const L: Record<string, string> = {
  o: P.contorno, e: P.cinzaClaro, d: P.cinza, c: P.cinzaAzulado, l: P.ardosia, k: P.noite,
  w: P.branco, i: P.azul, I: P.azulEscuro, y: P.ciano,
};
const rows = (r: string[]) => PixelCanvas.fromRows(r.map((s) => s.padEnd(18, ".")), L);

const UPPER = rows([
  "......oooo",
  ".....oeeeeo",
  "....oeewweo",
  "....oedddddo",
  "....oedooyyo",
  "....oeddddddo",
  ".....occddco",
  "....oeeeeeeo",
  "...oeewwddcco",
  "...oeedddcccco",
  "...oiiiiiiiio",
  "....oIccccIo",
  ".....oiiiio",
]);

const LEGS = [
  rows([".....olllo", ".....okkko", ".....okkko", ".....ooooo"]),
  rows(["....ollolll", "...okko.okko", "...ooo...ooo", "............"]),
  rows([".....olllo", "....okkoko", "....ooooooo", "............"]),
  rows(["....olllo", "....okkko", "...okkkko", "...ooooo"]),
];

const SHIELD = PixelCanvas.fromRows(["..oooo..", ".oeeedo.", "oeewydco", "oedyyydo", "oedywydo", "ocddyddo", ".occddco", "..oooo.."], L);

type Pose = {
  legs?: 0 | 1 | 2 | 3; bob?: number; lean?: number; down?: number;
  sword?: number; guard?: boolean; white?: boolean;
};

// [mão x, mão y, ponta x, ponta y] no espaço do corpo (A2)
const SW: [number, number, number, number][] = [
  [12, 13, 17, 19], // 0 baixa
  [12, 13, 17, 19], // 1 ao lado
  [12, 11, 14, 0],  // 2 erguida
  [12, 12, 22, 12], // 3 estocada
  [12, 12, 26, 12], // 4 estocada longa
  [13, 8, 21, 18],  // 5 golpe de cima
];

function knightPose(p: Pose): PixelCanvas {
  const c = new PixelCanvas(24, 24);
  const lean = p.lean ?? 0, by = (p.bob ?? 0) + (p.down ?? 0);
  const sw = p.sword ?? 1;
  const [hx, hy, tx, ty] = SW[sw];
  const drawSword = () => {
    const horizontal = Math.abs(tx - hx) > Math.abs(ty - hy);
    const [ox, oy] = horizontal ? [0, 1] : [1, 0];
    line(c, hx + lean, hy + by, tx + lean, ty + by, P.branco);
    line(c, hx + lean + ox, hy + by + oy, tx + lean + ox, ty + by + oy, P.cinzaClaro);
    for (let i = -1; i <= 2; i++) c.set(horizontal ? hx + lean : hx + lean + i, horizontal ? hy + by + i : hy + by, P.ouro);
  };

  c.draw(LEGS[p.legs ?? 0], 3, 15);
  c.draw(UPPER, 3 + lean, 2 + by);
  if (sw < 2) drawSword();
  c.draw(SHIELD, (p.guard ? 12 : 11) + lean, (p.guard ? 8 : 10) + by);
  if (sw >= 2) drawSword();

  const out = new PixelCanvas(FW, FH);
  out.draw(c, OX, OY - 2);
  const solid = out.data.map((v) => v !== null);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    if (solid[y * FW + x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => out.inside(x + dx, y + dy) && solid[(y + dy) * FW + x + dx])) out.set(x, y, P.contorno);
  }

  return p.white ? flash(out) : out;
}

export function iceKnightAnims(): Anim[] {
  const k = knightPose;
  const idle = [k({}), k({}), k({ bob: 1 }), k({ bob: 1 })];
  const walk = [k({ legs: 1 }), k({ legs: 0, bob: 1 }), k({ legs: 3 }), k({ legs: 0, bob: 1 })];
  const run = [k({ legs: 1, lean: 1 }), k({ legs: 2, lean: 1, bob: 1 }), k({ legs: 3, lean: 1 }), k({ legs: 2, lean: 1, bob: 1 })];
  const attack = [
    k({ sword: 2, lean: -1 }), k({ sword: 2, lean: -1, bob: -1 }), k({ sword: 5, lean: 1 }), k({ sword: 3, lean: 2, legs: 1 }),
    k({ sword: 4, lean: 3, legs: 1 }), k({ sword: 4, lean: 3, legs: 1 }), k({ sword: 1, lean: 1 }), k({}),
  ];
  const windup = [k({ sword: 2, lean: -1 }), k({ sword: 2, lean: -1, bob: -1 }), k({ sword: 2, lean: -1, bob: -1 })];
  const block = [k({ guard: true, down: 1 }), k({ guard: true, down: 1, lean: 1 })];
  const hurt = [k({ white: true, lean: -2 }), k({ lean: -2, bob: 1 }), k({ lean: -1 }), k({})];
  const die = [k({ lean: -1, bob: 1 }), k({ lean: -2, down: 3, sword: 0 }), k({ lean: -3, down: 6, sword: 0 }), k({ lean: -3, down: 8, sword: 0 })];

  return [
    { name: "idle", fps: 3, frames: idle },
    { name: "walk", fps: 8, frames: walk },
    { name: "run", fps: 12, frames: run },
    { name: "attack", fps: 12, frames: attack },
    { name: "block", fps: 8, frames: block },
    { name: "windup", fps: 6, frames: windup },
    { name: "hurt", fps: 10, frames: hurt },
    { name: "die", fps: 7, frames: die },
  ];
}
