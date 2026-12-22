// Cenário dos Picos Congelados, em pixel art:
// - o chão do mapa inteiro (neve, trilhas curvas, rio e lagos congelados de
//   formato irregular, pontes e o platô do chefe) é uma imagem só
//   (folha "peaks-ground", gerada em scripts/pixel-art/peaks.ts);
// - pinheiros, árvores congeladas, cristais, pedras, arbustos e tocos são
//   sprites em cima dela; a geometria (trilhas, lagos...) está em peaksLayout.ts;
// - o rio e os lagos são gelo: o herói escorrega (isOnIce);
// - neve caindo e uma nevasca que embranquece as bordas da tela.

import { isWorldAtPeace } from "../systems/peace";
import Phaser from "phaser";
import { PEAKS_HEIGHT, PEAKS_WIDTH } from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { registerOccluder } from "./seeThrough";
import { type ReactiveKind, registerReactive } from "./reactiveScenery";
import { createSeededRandom, isInEllipse } from "./geometry";
import {
  PEAKS_KEEP_CLEAR,
  PEAKS_SCALE,
  PEAKS_SECRET_CABIN,
  PEAKS_SUMMIT_AREA,
  distanceToTrails,
  isIce,
} from "./peaksLayout";

export interface PeaksWorld {
  /** Obstáculos (pinheiros e pedras), usados pela cena para as colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
  /** Neve e nevasca da tela (somem dentro das casas). */
  weather: Phaser.GameObjects.GameObject[];
}

const SNOWFLAKE_TEXTURE = "snowflake";
const VIGNETTE_TEXTURE = "blizzard-vignette";
const PINE_FRAMES = 8;
const PINE_HEIGHTS = [52, 46, 60, 40, 50, 64, 52, 46]; // altura da arte de cada pinheiro (px da arte)

export function createPeaksWorld(scene: Phaser.Scene): PeaksWorld {
  scene.add
    .image(0, 0, "peaks-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  const obstacles = createScenery(scene);
  obstacles.push(...createSummitCliff(scene));
  const sign = createSign(scene);

  // Com o mundo em paz a nevasca acabou: só cai uma neve leve.
  const weather = isWorldAtPeace() ? [] : [createSnowfall(scene), createBlizzard(scene)];

  return { obstacles, sign, weather };
}

/** true se o ponto está sobre gelo (rio ou lago; as pontes de madeira não escorregam). */
export function isOnIce(x: number, y: number): boolean {
  return isIce(x, y);
}

type Spot = { x: number; y: number; r: number };

function addObstacle(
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

/** Sombra azulada e achatada no chão, embaixo de um objeto. */
function addShadow(scene: Phaser.Scene, x: number, y: number, width: number): void {
  scene.add.ellipse(x, y, width, width * 0.3, 0x5a6f8e, 0.32).setDepth(1);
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

/** Margem em volta do ponto livre de gelo (testa quatro lados). */
function clearOfIce(x: number, y: number, margin: number): boolean {
  return (
    !isIce(x, y) &&
    !isIce(x - margin, y) &&
    !isIce(x + margin, y) &&
    !isIce(x, y - margin) &&
    !isIce(x, y + margin)
  );
}

function createScenery(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const taken: Spot[] = [];
  const random = createSeededRandom(4421);

  const isFree = (x: number, y: number, trailMargin: number, iceMargin: number): boolean =>
    x > 30 &&
    x < PEAKS_WIDTH - 30 &&
    y > 40 &&
    y < PEAKS_HEIGHT - 20 &&
    distanceToTrails(x, y) >= trailMargin &&
    clearOfIce(x, y, iceMargin) &&
    !isInEllipse(x, y, PEAKS_SUMMIT_AREA, 50) &&
    !PEAKS_KEEP_CLEAR.some((spot) => Phaser.Math.Distance.Between(x, y, spot.x, spot.y) < spot.r);

  const isOpen = (x: number, y: number, gap: number): boolean =>
    !taken.some((t) => Phaser.Math.Distance.Between(x, y, t.x, t.y) < gap);

  // Cabana secreta: um anel fechado de pinheiros, sem trilha até ela.
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const x = PEAKS_SECRET_CABIN.x + Math.cos(angle) * 118;
    const y = PEAKS_SECRET_CABIN.y + Math.sin(angle) * 82;

    if (x > 40 && x < PEAKS_WIDTH - 40 && y < PEAKS_HEIGHT - 10) {
      placePine(scene, x, y, i, obstacles, random);
      taken.push({ x, y, r: 50 });
    }
  }

  // Pinheiral: densidade maior nas bordas e em manchas, clareiras no meio.
  for (let attempt = 0, placed = 0; attempt < 9000 && placed < 430; attempt++) {
    const x = 40 + random(PEAKS_WIDTH - 80);
    const y = 60 + random(PEAKS_HEIGHT - 80);
    const edge = Math.min(x, PEAKS_WIDTH - x, y, PEAKS_HEIGHT - y);
    const dense = edge < 320;
    const patch = (Math.sin(x / 130) + Math.sin(y / 170 + 1.3) + Math.sin((x + y) / 210)) / 3;
    const density = dense ? 0.9 : 0.3 + patch * 0.45;

    if (random(1) > density) continue;
    if (!isFree(x, y, 52, 46) || !isOpen(x, y, 66)) continue;

    if (random(1) < 0.12) {
      placeFrozenTree(scene, x, y, placed, obstacles);
    } else {
      placePine(scene, x, y, placed, obstacles, random);
    }

    taken.push({ x, y, r: 66 });
    placed++;
  }

  // Cristais espalhados (brilham de leve à noite; ver heroAmbience/luzes).
  for (const [x, y, kind] of [
    [130, 640, 2], [120, 860, 1], [1500, 640, 2], [1500, 1010, 1], [1160, 300, 2],
    [560, 420, 1], [1450, 260, 3], [120, 300, 3], [460, 1300, 1], [1200, 1280, 2],
    [95, 1130, 0], [1540, 800, 0], [380, 600, 0], [1300, 760, 3],
  ] as const) {
    if (!isFree(x * PEAKS_SCALE, y * PEAKS_SCALE, 30, 30)) continue;

    const cx = x * PEAKS_SCALE;
    const cy = y * PEAKS_SCALE;

    addShadow(scene, cx, cy - 2, 40);
    registerOccluder(scene, addProp(scene, "peaks-crystals", kind, cx, cy));
    obstacles.push(addObstacle(scene, cx, cy - 6, kind === 2 ? 34 : 22, 12));
    taken.push({ x: cx, y: cy, r: 50 });
  }

  // Pedras com neve e tocos.
  for (let attempt = 0, placed = 0; attempt < 2500 && placed < 100; attempt++) {
    const x = 40 + random(PEAKS_WIDTH - 80);
    const y = 60 + random(PEAKS_HEIGHT - 80);

    if (!isFree(x, y, 44, 40) || !isOpen(x, y, 52)) continue;

    const stump = placed % 5 === 4;

    addShadow(scene, x + 2, y - 2, stump ? 34 : 50);
    addProp(scene, stump ? "peaks-stump" : "peaks-rocks", stump ? 0 : Math.floor(random(4)), x, y, stump ? "stump" : "rock");
    obstacles.push(addObstacle(scene, x, y - 7, stump ? 26 : 38, 14));
    taken.push({ x, y, r: 52 });
    placed++;
  }

  // Arbustos de geada (mexem quando o herói passa ou bate) e montinhos de neve.
  for (let attempt = 0, placed = 0; attempt < 2500 && placed < 140; attempt++) {
    const x = 40 + random(PEAKS_WIDTH - 80);
    const y = 60 + random(PEAKS_HEIGHT - 80);

    if (!isFree(x, y, 40, 22) || !isOpen(x, y, 40)) continue;

    addProp(scene, "peaks-bushes", Math.floor(random(3)), x, y, "bush");
    taken.push({ x, y, r: 40 });
    placed++;
  }

  for (let i = 0; i < 240; i++) {
    const x = 20 + random(PEAKS_WIDTH - 40);
    const y = 40 + random(PEAKS_HEIGHT - 60);

    if (!isIce(x, y)) {
      scene.add
        .image(x, y, "peaks-mounds", Math.floor(random(3)))
        .setOrigin(0.5, 1)
        .setScale(PIXEL_SCALE)
        .setDepth(2);
    }
  }

  return obstacles;
}

function placePine(
  scene: Phaser.Scene,
  x: number,
  y: number,
  index: number,
  obstacles: Phaser.GameObjects.Rectangle[],
  random: (max: number) => number,
): void {
  const frame = (index * 3) % PINE_FRAMES;
  const trunkBase = y + 6;
  const image = scene.add
    .image(x, trunkBase, "peaks-pines", frame)
    .setOrigin(0.5, (PINE_HEIGHTS[frame] - 2) / PINE_HEIGHTS[frame])
    .setScale(PIXEL_SCALE)
    .setFlipX(random(1) < 0.5)
    .setDepth(trunkBase + FEET_DEPTH_OFFSET);

  addShadow(scene, x + 8, trunkBase - 1, 60);
  registerOccluder(scene, image);
  registerReactive(scene, image, "snowTree");
  obstacles.push(addObstacle(scene, x, trunkBase - 6, 20, 12));
}

function placeFrozenTree(
  scene: Phaser.Scene,
  x: number,
  y: number,
  index: number,
  obstacles: Phaser.GameObjects.Rectangle[],
): void {
  const image = scene.add
    .image(x, y, "peaks-frozen", index % 3)
    .setOrigin(0.5, 54 / 58)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  addShadow(scene, x + 4, y - 1, 56);
  registerOccluder(scene, image);
  registerReactive(scene, image, "deadTree");
  obstacles.push(addObstacle(scene, x, y - 6, 22, 12));
}

/** Flocos de neve caindo na frente da câmera (seguem a tela, não o mapa). */
function createSnowfall(scene: Phaser.Scene): Phaser.GameObjects.GameObject {
  if (!scene.textures.exists(SNOWFLAKE_TEXTURE)) {
    const graphics = scene.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(0xffffff, 1);
    graphics.fillCircle(3, 3, 3);
    graphics.generateTexture(SNOWFLAKE_TEXTURE, 6, 6);
    graphics.destroy();
  }

  return scene.add
    .particles(0, 0, SNOWFLAKE_TEXTURE, {
      x: { min: -200, max: 2400 },
      y: -10,
      lifespan: 9000,
      speedY: { min: 50, max: 120 },
      speedX: { min: -80, max: -20 },
      scale: { min: 0.35, max: 1.1 },
      alpha: { min: 0.4, max: 0.9 },
      frequency: 30,
      quantity: 2,
    })
    .setScrollFactor(0)
    .setDepth(2650);
}

/**
 * Nevasca: as bordas da tela ficam esbranquiçadas (limitando a visão) e a
 * intensidade varia, como rajadas de vento.
 */
function createBlizzard(scene: Phaser.Scene): Phaser.GameObjects.GameObject {
  if (!scene.textures.exists(VIGNETTE_TEXTURE)) {
    const size = 512;
    const texture = scene.textures.createCanvas(VIGNETTE_TEXTURE, size, size);

    if (texture) {
      const context = texture.getContext();
      const gradient = context.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.18,
        size / 2,
        size / 2,
        size / 2,
      );

      gradient.addColorStop(0, "rgba(225, 236, 248, 0)");
      gradient.addColorStop(0.6, "rgba(225, 236, 248, 0.35)");
      gradient.addColorStop(1, "rgba(225, 236, 248, 0.85)");

      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
      texture.refresh();
    }
  }

  const vignette = scene.add
    .image(0, 0, VIGNETTE_TEXTURE)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(2700)
    .setDisplaySize(scene.scale.width, scene.scale.height);

  const resize = (gameSize: Phaser.Structs.Size): void => {
    vignette.setDisplaySize(gameSize.width, gameSize.height);
  };

  scene.scale.on("resize", resize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off("resize", resize);
  });

  // Rajadas: a nevasca fica mais forte e mais fraca.
  scene.tweens.add({
    targets: vignette,
    alpha: { from: 0.75, to: 1 },
    duration: 3200,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  return vignette;
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(850 * PEAKS_SCALE, 1290 * PEAKS_SCALE, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#1d2a36",
      stroke: "#eef4f8",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}

/**
 * Paredão do platô do chefe: uma parede invisível em volta da elipse do cume,
 * com uma abertura (a rampa de degraus) onde a trilha principal sobe.
 */
function createSummitCliff(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const { x: cx, y: cy, rx, ry } = PEAKS_SUMMIT_AREA;
  const walls: Phaser.GameObjects.Rectangle[] = [];
  const steps = 96;

  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx * 1.03;
    const y = cy + Math.sin(a) * ry * 1.03 + 8;

    // abertura da rampa (lado sul, na linha da trilha principal)
    if (Math.sin(a) > 0 && Math.abs(x - cx) < 78) {
      continue;
    }

    walls.push(addObstacle(scene, x, y, 44, 30));
  }

  return walls;
}
