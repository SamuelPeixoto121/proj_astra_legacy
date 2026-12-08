// Cenário do Pântano Sombrio (Ato 3), em pixel art:
// - o chão do mapa inteiro (lagos, trilha de lama e a clareira da Feiticeira)
//   é uma imagem só (folha "swamp-ground", gerada em scripts/pixel-art/swamp.ts);
// - árvores mortas (14 diferentes), mato, pedras, tocos, caveiras, estátuas de
//   bruxa e tochas são sprites em cima dela;
// - os lagos deixam o herói lento (isInMud); olhos espiam de dentro deles;
// - a luz (tochas, cogumelos, orbes das estátuas, lagos) fica em `lights` e é
//   desenhada por createForestLighting (world/forestLighting.ts).

import Phaser from "phaser";
import {
  SWAMP_HEIGHT,
  SWAMP_MUD_POOLS,
  SWAMP_PATH,
  SWAMP_RETURN_PORTAL_POSITION,
  SWAMP_SHRINE_POSITION,
  SWAMP_SPIDER_SPAWNS,
  SWAMP_WIDTH,
  SWAMP_WISP_SPAWNS,
  WITCH_ITEM_POSITION,
  WITCH_POSITION,
} from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE, animKey } from "../sprites/pixelSprites";
import { registerOccluder } from "./seeThrough";
import { type ReactiveKind, registerReactive } from "./reactiveScenery";
import { createSeededRandom, distanceToLine, isInEllipse } from "./geometry";
import type { ForestLight } from "./forestLighting";
import type { GroundSurface } from "./footsteps";

export interface SwampWorld {
  /** Obstáculos (árvores, pedras, tocos, estátuas), usados pela cena para as colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
  /** Luzes fixas do cenário. */
  lights: ForestLight[];
}

/** Cor do filtro de noite do Pântano (verde-azulado escuro). */
export const SWAMP_TINT = 0x7d9a92;

const CLEARING = { x: 800, y: 200 } as const;
const TREE_FRAMES = 14;
const TREE_BASE_ROW = 59; // linha da arte (de 62) onde fica a base do tronco

export function createSwampWorld(scene: Phaser.Scene): SwampWorld {
  scene.add
    .image(0, 0, "swamp-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const lights: ForestLight[] = [];
  const taken: { x: number; y: number; r: number }[] = [];

  // Lugares que ficam livres de árvores e mato.
  const keepClear = [
    { x: SWAMP_RETURN_PORTAL_POSITION.x, y: SWAMP_RETURN_PORTAL_POSITION.y, r: 130 },
    { x: SWAMP_SHRINE_POSITION.x, y: SWAMP_SHRINE_POSITION.y, r: 90 },
    { x: WITCH_POSITION.x, y: WITCH_POSITION.y, r: 60 },
    { x: WITCH_ITEM_POSITION.x, y: WITCH_ITEM_POSITION.y, r: 50 },
    ...SWAMP_SPIDER_SPAWNS.map(({ x, y }) => ({ x, y, r: 70 })),
    ...SWAMP_WISP_SPAWNS.map(({ x, y }) => ({ x, y, r: 70 })),
  ];

  const isFree = (x: number, y: number, trailMargin: number, poolMargin: number): boolean =>
    x > 30 &&
    x < SWAMP_WIDTH - 30 &&
    y > 50 &&
    y < SWAMP_HEIGHT - 20 &&
    distanceToLine(x, y, SWAMP_PATH) >= trailMargin &&
    !SWAMP_MUD_POOLS.some((pool) => isInEllipse(x, y, pool, poolMargin)) &&
    Phaser.Math.Distance.Between(x, y, CLEARING.x, CLEARING.y) >= 250 &&
    !keepClear.some((spot) => Phaser.Math.Distance.Between(x, y, spot.x, spot.y) < spot.r);

  // Sorteio com semente fixa: o pântano é sempre igual.
  const random = createSeededRandom(9173);

  createDeadTrees(scene, random, isFree, taken, obstacles);
  createBushes(scene, random, isFree, taken);
  createRocksAndStumps(scene, random, isFree, taken, obstacles);
  createReeds(scene, random, isFree);
  createMushrooms(scene, random, isFree, lights);
  createClearing(scene, obstacles, lights);
  createLurkers(scene, lights);
  createSkulls(scene);

  createFog(scene);

  return { obstacles, sign: createSign(scene), lights };
}

/** true se o ponto está dentro de algum lago (devagar, como na lama). */
export function isInMud(x: number, y: number): boolean {
  return SWAMP_MUD_POOLS.some((pool) => isInEllipse(x, y, pool));
}

type FreeCheck = (x: number, y: number, trailMargin: number, poolMargin: number) => boolean;

function addObstacle(scene: Phaser.Scene, x: number, y: number, width: number, height: number): Phaser.GameObjects.Rectangle {
  const obstacle = scene.add.rectangle(x, y, width, height, 0xffffff);

  obstacle.setVisible(false);
  scene.physics.add.existing(obstacle, true);

  return obstacle;
}

/** Sombra escura e achatada no chão, embaixo de um objeto. */
function addShadow(scene: Phaser.Scene, x: number, y: number, width: number): void {
  scene.add.ellipse(x, y, width, width * 0.28, 0x05080a, 0.4).setDepth(1);
}

/** Põe um sprite com os pés em (x, y); a profundidade segue a base. */
function addProp(
  scene: Phaser.Scene,
  sheet: string,
  frame: number,
  x: number,
  y: number,
  kind?: ReactiveKind,
): Phaser.GameObjects.Image {
  const image = scene.add
    .image(x, y, sheet, frame)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  if (kind) registerReactive(scene, image, kind);

  return image;
}

/** Árvores mortas, todas diferentes: tipo, tamanho dos galhos e lado variam. */
function createDeadTrees(
  scene: Phaser.Scene,
  random: (max: number) => number,
  isFree: FreeCheck,
  taken: { x: number; y: number; r: number }[],
  obstacles: Phaser.GameObjects.Rectangle[],
): void {
  let placed = 0;

  for (let attempt = 0; attempt < 900 && placed < 72; attempt++) {
    const x = 40 + random(SWAMP_WIDTH - 80);
    const y = 60 + random(SWAMP_HEIGHT - 80);

    if (!isFree(x, y, 92, 40) || taken.some((t) => Phaser.Math.Distance.Between(x, y, t.x, t.y) < 82)) {
      continue;
    }

    const frame = (placed * 5) % TREE_FRAMES; // 5 e 14 não têm divisor comum: nenhuma se repete antes das 14
    const trunkBase = y + 21;
    const image = scene.add
      .image(x, trunkBase, "swamp-trees", frame)
      .setOrigin(0.5, TREE_BASE_ROW / 62)
      .setScale(PIXEL_SCALE)
      .setFlipX(random(1) < 0.5)
      .setDepth(trunkBase + FEET_DEPTH_OFFSET);

    addShadow(scene, x + 6, trunkBase - 2, 64);
    registerOccluder(scene, image);
    registerReactive(scene, image, "deadTree");
    obstacles.push(addObstacle(scene, x, trunkBase - 6, 24, 14));
    taken.push({ x, y, r: 82 });
    placed++;
  }
}

function createBushes(
  scene: Phaser.Scene,
  random: (max: number) => number,
  isFree: FreeCheck,
  taken: { x: number; y: number; r: number }[],
): void {
  for (let i = 0, placed = 0; i < 400 && placed < 34; i++) {
    const x = 40 + random(SWAMP_WIDTH - 80);
    const y = 60 + random(SWAMP_HEIGHT - 80);

    if (!isFree(x, y, 70, 20) || taken.some((t) => Phaser.Math.Distance.Between(x, y, t.x, t.y) < 44)) continue;

    addProp(scene, "swamp-bushes", Math.floor(random(3)), x, y, "bush");
    taken.push({ x, y, r: 44 });
    placed++;
  }
}

function createRocksAndStumps(
  scene: Phaser.Scene,
  random: (max: number) => number,
  isFree: FreeCheck,
  taken: { x: number; y: number; r: number }[],
  obstacles: Phaser.GameObjects.Rectangle[],
): void {
  for (let i = 0, placed = 0; i < 500 && placed < 30; i++) {
    const x = 40 + random(SWAMP_WIDTH - 80);
    const y = 60 + random(SWAMP_HEIGHT - 80);

    if (!isFree(x, y, 60, 30) || taken.some((t) => Phaser.Math.Distance.Between(x, y, t.x, t.y) < 50)) continue;

    const stump = placed % 4 === 3;

    addShadow(scene, x + 2, y - 2, stump ? 40 : 46);
    addProp(scene, stump ? "swamp-stump" : "swamp-rocks", stump ? 0 : Math.floor(random(3)), x, y, stump ? "stump" : "rock");
    obstacles.push(addObstacle(scene, x, y - 8, stump ? 30 : 36, 14));
    taken.push({ x, y, r: 50 });
    placed++;
  }
}

/** Juncos nas margens dos lagos e espalhados pelo mato (andar por dentro os mexe). */
function createReeds(scene: Phaser.Scene, random: (max: number) => number, isFree: FreeCheck): void {
  for (let i = 0; i < 80; i++) {
    const pool = SWAMP_MUD_POOLS[i % SWAMP_MUD_POOLS.length];
    const angle = random(Math.PI * 2);
    const near = i < 48;
    const x = near ? pool.x + Math.cos(angle) * pool.rx * 1.1 : 40 + random(SWAMP_WIDTH - 80);
    const y = near ? pool.y + Math.sin(angle) * pool.ry * 1.1 : 60 + random(SWAMP_HEIGHT - 80);

    if (!isFree(x, y, 52, near ? -6 : 10)) continue;

    addProp(scene, "swamp-reeds", Math.floor(random(4)), x, y, "reeds");
  }
}

/** Cogumelos que brilham em verde. */
function createMushrooms(
  scene: Phaser.Scene,
  random: (max: number) => number,
  isFree: FreeCheck,
  lights: ForestLight[],
): void {
  for (let i = 0, placed = 0; i < 300 && placed < 22; i++) {
    const x = 40 + random(SWAMP_WIDTH - 80);
    const y = 60 + random(SWAMP_HEIGHT - 80);

    if (!isFree(x, y, 50, 14)) continue;

    addProp(scene, "swamp-mushroom", 0, x, y, "mushrooms");

    if (placed < 12) {
      lights.push({ x, y: y - 10, color: 0x6fe08a, radius: 64, alpha: 0.4, pulse: true });
    }

    placed++;
  }
}

/** Clareira da Feiticeira: estátuas de bruxa com o orbe aceso e tochas. */
function createClearing(
  scene: Phaser.Scene,
  obstacles: Phaser.GameObjects.Rectangle[],
  lights: ForestLight[],
): void {
  for (const side of [-1, 1]) {
    const x = CLEARING.x + side * 130;
    const y = 150;
    const statue = addProp(scene, "swamp-statue", 0, x, y, "column").setFlipX(side > 0);

    addShadow(scene, x, y - 4, 70);
    registerOccluder(scene, statue);
    obstacles.push(addObstacle(scene, x, y - 12, 34, 16));
    // Brilho verde do orbe do cajado.
    lights.push({ x: x + (side > 0 ? -18 : 18), y: y - 88, color: 0x6fe08a, radius: 120, alpha: 0.4, pulse: true });
  }

  const torches = [
    { x: CLEARING.x - 60, y: 150 },
    { x: CLEARING.x + 60, y: 150 },
    { x: CLEARING.x - 70, y: 340 },
    { x: CLEARING.x + 70, y: 340 },
    { x: CLEARING.x - 190, y: 240 },
    { x: CLEARING.x + 190, y: 240 },
  ];

  for (const { x, y } of torches) {
    const depth = y + FEET_DEPTH_OFFSET;
    const torch = scene.add
      .sprite(x, y, "swamp-torch", 0)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(depth);

    torch.play(animKey("swamp-torch", "burn"));
    addShadow(scene, x, y - 2, 28);
    obstacles.push(addObstacle(scene, x, y - 6, 14, 10));
    lights.push({ x, y: y - 62, color: 0xff9a3c, radius: 165, alpha: 0.36, flicker: true });
  }
}

/** Olhos que espiam de dentro dos lagos e piscam de vez em quando. */
function createLurkers(scene: Phaser.Scene, lights: ForestLight[]): void {
  SWAMP_MUD_POOLS.forEach((pool, index) => {
    const spots = index % 2 === 0 ? [[-0.35, -0.1], [0.4, 0.2]] : [[0.1, -0.2]];

    for (const [fx, fy] of spots) {
      const x = pool.x + pool.rx * fx;
      const y = pool.y + pool.ry * fy;
      const eyes = scene.add.image(x, y, "swamp-lurker", 0).setOrigin(0.5, 1).setScale(PIXEL_SCALE).setDepth(y + FEET_DEPTH_OFFSET - 20);

      lights.push({ x, y: y - 12, color: 0xd8ff6a, radius: 34, alpha: 0.28 });

      const blink = (): void => {
        scene.time.delayedCall(Phaser.Math.Between(2500, 7000), () => {
          if (!eyes.active) return;

          eyes.setFrame(1);
          scene.time.delayedCall(160, () => {
            if (eyes.active) eyes.setFrame(0);
            blink();
          });
        });
      };

      blink();
    }
  });
}

/** Caveiras em estacas na beira da trilha e da clareira. */
function createSkulls(scene: Phaser.Scene): void {
  for (const [x, y] of [[700, 360], [905, 400], [690, 215], [915, 215], [1015, 625], [720, 820], [900, 1040]]) {
    addProp(scene, "swamp-skull", 0, x, y);
  }
}

/** Névoa: manchas claras e transparentes passando por cima de tudo. */
function createFog(scene: Phaser.Scene): void {
  for (let i = 0; i < 12; i++) {
    const x = (i * 211) % SWAMP_WIDTH;
    const y = 120 + ((i * 337) % (SWAMP_HEIGHT - 200));
    const fog = scene.add
      .ellipse(x, y, 460, 160, 0xa8c4bc, 0.07)
      .setDepth(2600);

    scene.tweens.add({
      targets: fog,
      x: x + 160,
      alpha: { from: 0.04, to: 0.1 },
      duration: 9000 + i * 900,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  }
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(800, 985, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#c8d6b0",
      stroke: "#0d140f",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}

/**
 * Chão sob um ponto do Pântano (para os passos): água nos lagos, pedra nas
 * pedras de apoio onde a trilha cruza um lago, terra batida na clareira,
 * lama na trilha e mato no resto.
 */
export function swampSurfaceAt(x: number, y: number): GroundSurface {
  const onTrail = distanceToLine(x, y, SWAMP_PATH) <= 34;

  for (const pool of SWAMP_MUD_POOLS) {
    if (!isInEllipse(x, y, pool)) {
      continue;
    }

    // Pedras de apoio: faixas de 3 pixels da arte a cada 6, a partir de 3 abaixo do topo do lago.
    const row = y / PIXEL_SCALE - (pool.y - pool.ry) / PIXEL_SCALE - 3;

    if (distanceToLine(x, y, SWAMP_PATH) <= 8 && row >= 0 && row % 6 < 3) {
      return "stone";
    }

    return "water";
  }

  if (isInEllipse(x, y, { x: CLEARING.x, y: CLEARING.y, rx: 210, ry: 115 })) {
    return "dirt";
  }

  return onTrail ? "mud" : "grass";
}
