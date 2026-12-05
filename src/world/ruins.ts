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

/** Entulho solto pelo chão (só decoração). */
const RUBBLE: [number, number][] = [
  [260, 760], [330, 300], [1080, 560], [1150, 840], [1000, 220],
  [420, 520], [180, 440], [1240, 400], [520, 900], [880, 760],
];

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
  createRubble(scene);
  obstacles.push(...createBraziers(scene, lights));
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

      obstacles.push(addObstacle(scene, x, row.y - 2, 34, 18));
    });
  }

  return obstacles;
}

function createRubble(scene: Phaser.Scene): void {
  const random = createSeededRandom(17);

  for (const [x, y] of RUBBLE) {
    scene.add
      .image(x, y, "ruins-rubble", Math.floor(random(4)))
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(y + FEET_DEPTH_OFFSET);
  }
}

function createBraziers(scene: Phaser.Scene, lights: ForestLight[]): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const key = animKey("ruins-brazier", "burn");

  for (const y of BRAZIER_ROWS) {
    for (const side of [-1, 1]) {
      const x = PATH_X + side * BRAZIER_OFFSET;
      const depth = y + FEET_DEPTH_OFFSET;

      addShadow(scene, x, y - 4, 60, depth);

      scene.add
        .sprite(x, y, "ruins-brazier", 0)
        .setOrigin(0.5, 1)
        .setScale(PIXEL_SCALE)
        .setDepth(depth)
        .play({ key, startFrame: Phaser.Math.Between(0, 3) });

      lights.push({ x, y: y - 50, color: FIRE_COLOR, radius: 200, alpha: 0.34, pulse: true });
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
