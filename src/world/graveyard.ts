// Cenário do Cemitério de Dragões: chão escuro e frio, trilha gasta até a
// arena do guardião (a oeste), esqueletos de dragões gigantes, ossos e
// túmulos espalhados e uma névoa roxa passando por cima de tudo.
// A escuridão e as tochas ficam em darkness.ts e torch.ts.

import Phaser from "phaser";
import {
  GRAVEYARD_ARENA,
  GRAVEYARD_HEIGHT,
  GRAVEYARD_PATH,
  GRAVEYARD_SHRINE_POSITION,
  GRAVEYARD_TORCHES,
  GRAVEYARD_WIDTH,
} from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { createSeededRandom, distanceToLine, isInEllipse } from "./geometry";
import { type ReactiveKind, registerReactive } from "./reactiveScenery";
import { registerOccluder } from "./seeThrough";

export interface GraveyardWorld {
  /** Obstáculos (ossos, crânios e túmulos), usados pela cena nas colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
  /** Anéis e runas da arena (ficam vermelhos quando o chefe enfurece). */
  arenaGlow: Phaser.GameObjects.Ellipse[];
}

/** Esqueletos de dragão gigantes (posição do crânio e para onde olha). */
const DRAGON_SKELETONS = [
  { x: 1400, y: 330, facing: -1 },
  { x: 880, y: 960, facing: 1 },
  { x: 260, y: 1000, facing: 1 },
] as const;

/** Onde o crânio fica no desenho do esqueleto (ver scripts/pixel-art/graveyard.ts). */
const DRAGON_ORIGIN = { x: 132 / 164, y: 42 / 70 } as const;

export function createGraveyardWorld(scene: Phaser.Scene): GraveyardWorld {
  // O chão do mapa inteiro é uma imagem só (folha "graveyard-ground").
  scene.add
    .image(0, 0, "graveyard-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  const obstacles = [
    ...DRAGON_SKELETONS.map((skeleton) =>
      createDragonSkeleton(scene, skeleton.x, skeleton.y, skeleton.facing),
    ),
    ...createScenery(scene),
  ];

  const sign = createSign(scene);

  createFog(scene);
  const arenaGlow = createArenaGlow(scene);
  createMotes(scene);

  return { obstacles, sign, arenaGlow };
}

// ---------------------------------------------------------------------------
// Cenário
// ---------------------------------------------------------------------------

function createStaticObstacle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.Rectangle {
  const obstacle = scene.add.rectangle(x, y, width, height, 0xffffff);
  obstacle.setVisible(false);
  scene.physics.add.existing(obstacle, true);
  return obstacle;
}

function addShadow(scene: Phaser.Scene, x: number, y: number, width: number, alpha = 0.5): void {
  scene.add.ellipse(x, y, width, width * 0.3, 0x000000, alpha).setDepth(1);
}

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

/** Brilho roxo que pulsa em cima de um sprite (flores espectrais). */
function addGlow(scene: Phaser.Scene, x: number, y: number, size: number): void {
  const glow = scene.add
    .ellipse(x, y, size, size * 0.7, 0x8a6fd8, 0.2)
    .setDepth(y + FEET_DEPTH_OFFSET - 1)
    .setBlendMode(Phaser.BlendModes.ADD);

  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.08, to: 0.3 },
    duration: 1100 + Math.random() * 1000,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });
}

/**
 * Esqueleto de dragão gigante (sprite de pixel art). Só o crânio bloqueia a
 * passagem; dá para andar entre as costelas.
 */
function createDragonSkeleton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  facing: number,
): Phaser.GameObjects.Rectangle {
  scene.add
    .image(x, y, "graveyard-dragon", 0)
    .setOrigin(DRAGON_ORIGIN.x, DRAGON_ORIGIN.y)
    // Escala negativa espelha o desenho em volta do crânio.
    .setScale(PIXEL_SCALE * facing, PIXEL_SCALE)
    .setDepth(y + 20);

  addShadow(scene, x - facing * 150, y + 40, 300, 0.28);

  return createStaticObstacle(scene, x + facing * 20, y + 8, 100, 36);
}

function createScenery(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const taken: { x: number; y: number; r: number }[] = [];
  const random = createSeededRandom(6271);

  const isFree = (x: number, y: number, r: number): boolean =>
    distanceToLine(x, y, GRAVEYARD_PATH) >= 95 + r * 0.2 && // trilha livre
    !isInEllipse(x, y, GRAVEYARD_ARENA, 60) && // arena livre
    !GRAVEYARD_TORCHES.some((torch) => Math.hypot(x - torch.x, y - torch.y) < 70 + r * 0.3) &&
    Math.hypot(x - GRAVEYARD_SHRINE_POSITION.x, y - GRAVEYARD_SHRINE_POSITION.y) >= 90 + r * 0.3 &&
    !DRAGON_SKELETONS.some((skeleton) => Math.hypot(x - skeleton.x, y - skeleton.y) < 300) &&
    !taken.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + r);

  const place = (count: number, r: number, build: (x: number, y: number, i: number) => void): void => {
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = 40 + random(GRAVEYARD_WIDTH - 80);
        const y = 70 + random(GRAVEYARD_HEIGHT - 100);

        if (isFree(x, y, r)) {
          taken.push({ x, y, r });
          build(x, y, i);
          break;
        }
      }
    }
  };

  // Pilares quebrados, de uma construção antiga.
  place(8, 56, (x, y, i) => {
    addShadow(scene, x + 3, y - 2, 56);
    registerOccluder(scene, addProp(scene, "graveyard-pillars", i % 2, x, y, "column"));
    obstacles.push(createStaticObstacle(scene, x, y - 7, 38, 14));
  });

  // Árvores mortas.
  place(14, 60, (x, y, i) => {
    addShadow(scene, x + 3, y - 1, 50);
    registerOccluder(scene, addProp(scene, "graveyard-trees", i % 4, x, y, "deadTree"));
    obstacles.push(createStaticObstacle(scene, x, y - 6, 18, 12));
  });

  // Túmulos.
  place(46, 44, (x, y, i) => {
    addShadow(scene, x + 2, y - 2, 44);
    addProp(scene, "graveyard-tombs", i % 5, x, y, "rock");
    obstacles.push(createStaticObstacle(scene, x, y - 6, 28, 12));
  });

  // Ossos (com colisão leve) e flores espectrais (sem colisão).
  place(26, 36, (x, y, i) => {
    addProp(scene, "graveyard-bones", i % 3, x, y, "rubble");
    obstacles.push(createStaticObstacle(scene, x, y - 4, 40, 10));
  });

  place(18, 34, (x, y, i) => {
    addProp(scene, "graveyard-blooms", i % 3, x, y, "mushrooms");
    addGlow(scene, x, y - 12, 56);
  });

  return obstacles;
}

// ---------------------------------------------------------------------------
// Vida: runas da arena e pontinhos espectrais
// ---------------------------------------------------------------------------

/** Os anéis e as runas da arena brilham em roxo, devagar, como se respirassem. */
function createArenaGlow(scene: Phaser.Scene): Phaser.GameObjects.Ellipse[] {
  const { x, y, rx, ry } = GRAVEYARD_ARENA;
  const shapes: Phaser.GameObjects.Ellipse[] = [];
  const pulse = (target: Phaser.GameObjects.Ellipse, from: number, to: number, duration: number, delay = 0): void => {
    scene.tweens.add({ targets: target, alpha: { from, to }, duration, delay, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  };

  for (const frac of [0.93, 0.7]) {
    const ring = scene.add
      .ellipse(x, y, rx * 2 * frac, ry * 2 * frac)
      .setStrokeStyle(PIXEL_SCALE, 0x8a6fd8, 1)
      .setDepth(-990)
      .setBlendMode(Phaser.BlendModes.ADD);

    shapes.push(ring);
    pulse(ring, 0.08, 0.4, 2400 + frac * 800);
  }

  for (let g = 0; g < 12; g++) {
    const angle = (g / 12) * Math.PI * 2;
    const glow = scene.add
      .ellipse(x + Math.cos(angle) * rx * 0.82, y + Math.sin(angle) * ry * 0.82, 26, 20, 0xa88cf0, 0.3)
      .setDepth(-989)
      .setBlendMode(Phaser.BlendModes.ADD);

    shapes.push(glow);
    pulse(glow, 0.06, 0.38, 1600, g * 140);
  }

  return shapes;
}

/** Pontinhos de luz roxa que sobem devagar pelo cemitério (almas). */
function createMotes(scene: Phaser.Scene): void {
  const random = createSeededRandom(1337);

  for (let i = 0; i < 46; i++) {
    const x = random(GRAVEYARD_WIDTH);
    const y = 60 + random(GRAVEYARD_HEIGHT - 120);
    const mote = scene.add
      .rectangle(x, y, PIXEL_SCALE, PIXEL_SCALE, i % 4 === 0 ? 0xece4ff : 0xb49cff)
      .setDepth(2600)
      .setAlpha(0);

    scene.tweens.add({
      targets: mote,
      y: y - 60 - random(60),
      x: x + (random(40) - 20),
      alpha: { from: 0, to: 0.7 },
      duration: 3200 + random(3000),
      delay: random(4000),
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  }
}

// ---------------------------------------------------------------------------
// Névoa e placa
// ---------------------------------------------------------------------------

/** Névoa roxa passando devagar por cima de tudo. */
function createFog(scene: Phaser.Scene): void {
  for (let i = 0; i < 10; i++) {
    const x = (i * 211) % GRAVEYARD_WIDTH;
    const y = 120 + ((i * 337) % (GRAVEYARD_HEIGHT - 200));
    const fog = scene.add
      .ellipse(x, y, 440, 160, 0x8a6fb0, 0.07)
      .setDepth(2600);

    scene.tweens.add({
      targets: fog,
      x: x + 180,
      alpha: { from: 0.05, to: 0.11 },
      duration: 9000 + i * 800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  }
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(1580, 800, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#d6c8f0",
      stroke: "#0a090c",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}
