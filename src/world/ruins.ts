// Cenário das Ruínas do Santuário (Ato 2), em pixel art:
// - o chão e a muralha do mapa inteiro são uma imagem só (folha
//   "ruins-ground", gerada em scripts/pixel-art/ruins.ts);
// - colunas, entulho, braseiros, tochas de parede e altar são sprites em
//   cima dela. As posições das tochas e dos nichos da muralha vêm do gerador.
// A luz (braseiros, tochas, altar) fica em `lights` e é desenhada por
// createForestLighting (world/forestLighting.ts).

import Phaser from "phaser";
import { RUINS_HEIGHT, RUINS_WIDTH } from "../config";
import {
  FEET_DEPTH_OFFSET,
  PIXEL_SCALE,
  animKey,
} from "../sprites/pixelSprites";
import { registerOccluder } from "./seeThrough";
import { registerReactive } from "./reactiveScenery";
import { createImpactEffect } from "../effects/combatEffects";
import { createSeededRandom } from "./geometry";
import type { ForestLight } from "./forestLighting";

export interface RuinsWorld {
  /** Obstáculos (colunas, braseiros, altar), usados pela cena para as colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
  /** Luzes fixas do cenário. */
  lights: ForestLight[];
}

const PATH_X = RUINS_WIDTH / 2;
const FIRE_COLOR = 0xff9a3c;

/** Cor do filtro de noite das Ruínas (azul-esverdeado, um pouco escuro). */
export const RUINS_TINT = 0x6b8aab;

/** Tochas na muralha: x (em pixels da arte) do meio de cada uma. */
const SCONCE_X = [30, 80, 135, 190, 276, 331, 386, 436];
/** Base da tocha, em pixels da arte, contada de cima do mapa. */
const SCONCE_BASE_Y = 38;

/** Braseiros nos dois lados da trilha. */
const BRAZIER_ROWS = [215, 520, 900];
const BRAZIER_OFFSET = 126;

/** Colunas: y de cada fileira e qual lado está quebrado. */
const COLUMN_ROWS = [
  { y: 820, broken: [false, true] },
  { y: 640, broken: [true, false] },
  { y: 460, broken: [false, false] },
  { y: 300, broken: [false, true] },
];
const COLUMN_OFFSET = 190;

export function createRuinsWorld(scene: Phaser.Scene): RuinsWorld {
  scene.add
    .image(0, 0, "ruins-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const lights: ForestLight[] = [];

  obstacles.push(createAltar(scene, lights));
  obstacles.push(...createColumns(scene));
  const braziers = createBraziers(scene, lights);

  obstacles.push(...braziers);
  obstacles.push(...createClutter(scene, [...obstacles]));
  createSconces(scene, lights);

  return { obstacles, sign: createSign(scene), lights };
}

/** Sombra escura e achatada no chão, embaixo de um objeto. */
function addShadow(scene: Phaser.Scene, x: number, y: number, width: number, depth: number): void {
  scene.add.ellipse(x, y, width, width * 0.28, 0x05080a, 0.4).setDepth(depth - 1);
}

/** Obstáculo invisível (a física só enxerga retângulos). */
function addObstacle(scene: Phaser.Scene, x: number, y: number, width: number, height: number): Phaser.GameObjects.Rectangle {
  const obstacle = scene.add.rectangle(x, y, width, height, 0xffffff);

  obstacle.setVisible(false);
  scene.physics.add.existing(obstacle, true);

  return obstacle;
}

/** Altar no topo da trilha, onde fica o Fragmento Astral. */
function createAltar(scene: Phaser.Scene, lights: ForestLight[]): Phaser.GameObjects.Rectangle {
  const baseY = 188;

  scene.add
    .image(PATH_X, baseY, "ruins-altar", 0)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(baseY + FEET_DEPTH_OFFSET);

  // Brilho roxo das runas.
  lights.push({ x: PATH_X, y: 130, color: 0xc9a0ff, radius: 170, alpha: 0.35, pulse: true });

  return addObstacle(scene, PATH_X, 172, 210, 30);
}

function createColumns(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  // Quadros da folha "ruins-columns": 0-1 inteiras, 2-3 quebradas.
  let variant = 0;

  for (const row of COLUMN_ROWS) {
    [-1, 1].forEach((side, index) => {
      const broken = row.broken[index];
      const x = PATH_X + side * COLUMN_OFFSET;
      const baseY = row.y + 8;
      const frame = (broken ? 2 : 0) + (variant++ % 2);
      const depth = baseY + FEET_DEPTH_OFFSET;

      addShadow(scene, x + 6, baseY - 4, 70, depth);

      const image = scene.add
        .image(x, baseY, "ruins-columns", frame)
        .setOrigin(0.5, 1)
        .setScale(PIXEL_SCALE)
        .setDepth(depth);

      // Coluna inteira é alta: fica transparente quando o herói passa atrás.
      if (!broken) registerOccluder(scene, image);

      // Treme e solta poeira quando levam um golpe.
      registerReactive(scene, image, "column");

      obstacles.push(addObstacle(scene, x, row.y - 2, 34, 18));
    });
  }

  return obstacles;
}

/** Quadros de plantas e pedras da folha "forest-decor" (samambaias, arbustos...). */
const PLANT_FRAMES = [4, 5, 6, 4, 5, 6, 10];

/**
 * Destroços e mato espalhados pelo mapa para o cenário ficar cheio: montes de
 * entulho e colunas caídas (com colisão), pedras soltas e plantas crescendo
 * entre as ruínas (só decoração). A trilha do meio fica sempre livre.
 */
function createClutter(
  scene: Phaser.Scene,
  existing: Phaser.GameObjects.Rectangle[],
): Phaser.GameObjects.Rectangle[] {
  const random = createSeededRandom(23);
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  // Lugares já ocupados (x, y, raio): não colocamos nada em cima.
  const taken: { x: number; y: number; r: number }[] = existing.map((o) => ({
    x: o.x,
    y: o.y,
    r: 55,
  }));

  const free = (x: number, y: number, r: number): boolean =>
    !taken.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.3) < t.r + r);

  /** Sorteia `count` lugares livres, longe da trilha (`minOffset` px do meio). */
  const scatter = (
    count: number,
    minOffset: number,
    radius: number,
    top: number,
    make: (x: number, y: number) => void,
  ): void => {
    let placed = 0;

    for (let tries = 0; tries < count * 60 && placed < count; tries++) {
      const x = 50 + random(RUINS_WIDTH - 100);
      const y = top + random(RUINS_HEIGHT - 60 - top);

      if (Math.abs(x - PATH_X) < minOffset || !free(x, y, radius)) continue;

      taken.push({ x, y, r: radius });
      make(x, y);
      placed++;
    }
  };

  // flat = tudo isto fica sempre ATRÁS do personagem (pedras, mato, montes e
  // colunas caídas), assim nada cobre o herói.
  const put = (key: string, frame: number, x: number, y: number, flat = false): void => {
    const image = scene.add
      .image(x, y, key, frame)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(flat ? 2 : y + FEET_DEPTH_OFFSET);

    // Cada coisa reage do seu jeito: entulho sacode, mato balança.
    const kind = key === "ruins-heaps" ? "heap" : key === "ruins-rubble" ? "rubble" : frame === 10 ? "mushrooms" : "fern";

    registerReactive(scene, image, kind);
  };

  // Colunas caídas e montes de entulho (grandes, bloqueiam a passagem).
  scatter(5, 190, 62, 200, (x, y) => {
    addShadow(scene, x, y - 4, 130, 3);
    put("ruins-heaps", 3 + Math.floor(random(2)), x, y, true);
    obstacles.push(addObstacle(scene, x, y - 14, 124, 28));
  });
  scatter(12, 170, 46, 190, (x, y) => {
    addShadow(scene, x, y - 3, 100, 3);
    put("ruins-heaps", Math.floor(random(3)), x, y, true);
    obstacles.push(addObstacle(scene, x, y - 16, 104, 32));
  });

  // Pedras soltas (algumas perto da beira da trilha) e plantas.
  scatter(44, 104, 22, 150, (x, y) => put("ruins-rubble", Math.floor(random(4)), x, y, true));
  scatter(30, 112, 26, 150, (x, y) => {
    put("forest-decor", PLANT_FRAMES[Math.floor(random(PLANT_FRAMES.length))], x, y, true);
  });

  return obstacles;
}

/** Golpe no braseiro: a chama escurece e a luz cai; depois volta. */
function dimBrazier(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  fire: { dimUntil: number },
  x: number,
  y: number,
): void {
  if (scene.time.now < fire.dimUntil) {
    return;
  }

  fire.dimUntil = scene.time.now + 750;
  // Apaga de verdade: troca pelo desenho sem chama (só a brasa).
  sprite.stop();
  sprite.setTexture("ruins-brazier-unlit", 0);
  createImpactEffect(scene, x, y - 60, 0xf77622, 6, 26);

  scene.time.delayedCall(750, () => {
    sprite.setTexture("ruins-brazier", 0);
    sprite.play({ key: animKey("ruins-brazier", "burn"), startFrame: Phaser.Math.Between(0, 3) });
  });
}

/** Força da luz do braseiro: apagadinha durante o golpe, clarão ao voltar, depois normal. */
function brazierLevel(dimUntil: number, now: number): number {
  if (now < dimUntil) {
    return 0.1;
  }

  const age = (now - dimUntil) / 1000;

  return age < 0.5 ? 1 + 0.5 * (1 - age / 0.5) : 1;
}

function createBraziers(scene: Phaser.Scene, lights: ForestLight[]): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const key = animKey("ruins-brazier", "burn");

  for (const y of BRAZIER_ROWS) {
    for (const side of [-1, 1]) {
      const x = PATH_X + side * BRAZIER_OFFSET;
      const depth = y + FEET_DEPTH_OFFSET;

      addShadow(scene, x, y - 4, 60, depth);

      const sprite = scene.add
        .sprite(x, y, "ruins-brazier", 0)
        .setOrigin(0.5, 1)
        .setScale(PIXEL_SCALE)
        .setDepth(depth)
        .play({ key, startFrame: Phaser.Math.Between(0, 3) });

      // Quando levam um golpe, o fogo quase apaga e volta com um clarão.
      const fire = { dimUntil: 0 };

      registerReactive(scene, sprite, "brazier", () => dimBrazier(scene, sprite, fire, x, y));

      lights.push({
        x,
        y: y - 50,
        color: FIRE_COLOR,
        radius: 200,
        alpha: 0.34,
        pulse: true,
        level: () => brazierLevel(fire.dimUntil, scene.time.now),
      });
      obstacles.push(addObstacle(scene, x, y - 6, 26, 14));
    }
  }

  return obstacles;
}

function createSconces(scene: Phaser.Scene, lights: ForestLight[]): void {
  const key = animKey("ruins-sconce", "burn");
  const y = SCONCE_BASE_Y * PIXEL_SCALE;

  SCONCE_X.forEach((sx, index) => {
    const x = sx * PIXEL_SCALE + 12;

    scene.add
      .sprite(x, y, "ruins-sconce", 0)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(5)
      .play({ key, startFrame: index % 4 });

    lights.push({ x, y: y - 30, color: FIRE_COLOR, radius: 140, alpha: 0.28, pulse: true });
  });
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(PATH_X, RUINS_HEIGHT - 60, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#d6d0e4",
      stroke: "#15131b",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}
