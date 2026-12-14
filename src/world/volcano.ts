// Cenário das Terras Vulcânicas, em pixel art:
// - o chão do mapa inteiro (basalto rachado com brilho de magma, trilha de
//   cinzas, rios e poças de lava, pontes da largura da estrada e a cratera do
//   chefe) é uma imagem só (folha "volcano-ground", feita em
//   scripts/pixel-art/volcano.ts com a geometria de volcanoLayout.ts);
// - pedras, cristais, árvores queimadas, colunas, tocos, ossos, cogumelos de
//   brasa, obsidiana e respiradouros são sprites em cima dela, com sombra,
//   colisão e reação ao herói;
// - vida: brasas subindo da lava, bolhas, faíscas, fumaça dos respiradouros e
//   cinza caindo. A luz (tom, brilho da lava, vinheta) fica na VolcanoScene.

import Phaser from "phaser";
import {
  VOLCANO_CRATER,
  VOLCANO_HEIGHT,
  VOLCANO_LAVA_POOLS,
  VOLCANO_LAVA_RIVERS,
  VOLCANO_PATH,
  VOLCANO_WIDTH,
} from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { createSeededRandom } from "./geometry";
import { type ReactiveKind, registerReactive } from "./reactiveScenery";
import { registerOccluder } from "./seeThrough";
import { inCrater, lavaAt, nearestOnLine, rawLavaAt } from "./volcanoLayout";

export interface VolcanoWorld {
  /** Obstáculos (pedras e árvores queimadas), usados pela cena nas colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
  /** Pontos de luz de lava (rios e poças) para a iluminação da cena. */
  lavaLights: { x: number; y: number; radius: number }[];
}

/** Espaços que devem ficar livres (portais, santuário, fragmento, Arauto, item). */
const KEEP_CLEAR = [
  { x: 110, y: 900, r: 120 },
  { x: 820, y: 780, r: 90 },
  { x: 1640, y: 350, r: 110 },
  { x: 1640, y: 470, r: 150 },
  { x: 1700, y: 480, r: 150 },
  { x: 1790, y: 590, r: 90 },
  { x: 300, y: 985, r: 80 },
] as const;

/** true se o ponto está sobre lava (rio ou poça). Pontes são seguras. */
export function isOnLava(x: number, y: number): boolean {
  return lavaAt(x, y);
}

export function createVolcanoWorld(scene: Phaser.Scene): VolcanoWorld {
  scene.add
    .image(0, 0, "volcano-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  const obstacles = createScenery(scene);
  const sign = createSign(scene);
  const lavaLights = createLavaLife(scene);

  createAsh(scene);


  return { obstacles, sign, lavaLights };
}

// ---------------------------------------------------------------------------
// Cenário
// ---------------------------------------------------------------------------

function addObstacle(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
  const obstacle = scene.add.rectangle(x, y, w, h, 0xffffff);

  obstacle.setVisible(false);
  scene.physics.add.existing(obstacle, true);

  return obstacle;
}

function addShadow(scene: Phaser.Scene, x: number, y: number, width: number): void {
  scene.add.ellipse(x, y, width, width * 0.3, 0x05020a, 0.45).setDepth(1);
}

function addProp(scene: Phaser.Scene, sheet: string, frame: number, x: number, y: number, kind?: ReactiveKind): Phaser.GameObjects.Image {
  const image = scene.add
    .image(x, y, sheet, frame)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  if (kind) registerReactive(scene, image, kind);

  return image;
}

/** Brilho que pulsa em cima de um sprite (cristais, cogumelos, respiradouros). */
function addGlow(scene: Phaser.Scene, x: number, y: number, color: number, size: number): void {
  const glow = scene.add.ellipse(x, y, size, size * 0.7, color, 0.22).setDepth(y + FEET_DEPTH_OFFSET - 1).setBlendMode(Phaser.BlendModes.ADD);

  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.1, to: 0.34 },
    duration: 900 + Math.random() * 900,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });
}

function createScenery(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const taken: { x: number; y: number; r: number }[] = [];
  const random = createSeededRandom(7919);

  const isFree = (x: number, y: number, r: number): boolean => {
    if (nearestOnLine(x, y, VOLCANO_PATH).distance < 95 + r * 0.3) return false;
    if (inCrater(x, y, 1.12)) return false;
    // Lava e uma margem em volta.
    for (let dx = -r; dx <= r; dx += r / 2) {
      for (let dy = -r; dy <= r; dy += r / 2) {
        if (rawLavaAt(x + dx, y + dy)) return false;
      }
    }
    if (KEEP_CLEAR.some((k) => Math.hypot(x - k.x, y - k.y) < k.r + r * 0.5)) return false;
    return !taken.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + r);
  };

  const spot = (r: number): { x: number; y: number } | null => {
    for (let i = 0; i < 40; i++) {
      const x = 40 + random(VOLCANO_WIDTH - 80);
      const y = 60 + random(VOLCANO_HEIGHT - 90);

      if (isFree(x, y, r)) return { x, y };
    }

    return null;
  };

  const place = (count: number, r: number, build: (x: number, y: number, i: number) => void): void => {
    for (let i = 0; i < count; i++) {
      const p = spot(r);

      if (!p) continue;
      taken.push({ x: p.x, y: p.y, r });
      build(p.x, p.y, i);
    }
  };

  // Cristais vermelhos: brilham e têm colisão.
  place(14, 48, (x, y, i) => {
    const kind = i % 4;

    addShadow(scene, x + 2, y - 2, 46);
    registerOccluder(scene, addProp(scene, "volcano-crystals", kind, x, y, "rock"));
    addGlow(scene, x, y - 18, 0xff2a3a, 70);
    obstacles.push(addObstacle(scene, x, y - 6, 28, 12));
  });

  // Colunas de basalto.
  place(10, 52, (x, y, i) => {
    addShadow(scene, x + 3, y - 2, 56);
    registerOccluder(scene, addProp(scene, "volcano-columns", i % 3, x, y, "column"));
    obstacles.push(addObstacle(scene, x, y - 7, 40, 14));
  });

  // Árvores queimadas, com brasas.
  place(22, 56, (x, y, i) => {
    addShadow(scene, x + 4, y - 1, 52);
    registerOccluder(scene, addProp(scene, "volcano-trees", i % 4, x, y, "deadTree"));
    obstacles.push(addObstacle(scene, x, y - 6, 18, 12));
  });

  // Pedras de vários tamanhos.
  place(46, 44, (x, y, i) => {
    const frame = i % 6;
    const big = frame === 5;
    const mid = frame === 3 || frame === 4;

    addShadow(scene, x + 2, y - 2, big ? 80 : mid ? 54 : 36);
    addProp(scene, "volcano-rocks", frame, x, y, "rock");
    obstacles.push(addObstacle(scene, x, y - 7, big ? 66 : mid ? 40 : 26, big ? 22 : 14));
  });

  // Tocos queimados.
  place(14, 40, (x, y, i) => {
    addShadow(scene, x + 1, y - 1, 34);
    addProp(scene, "volcano-stumps", i % 2, x, y, "stump");
    obstacles.push(addObstacle(scene, x, y - 5, 26, 12));
  });

  // Obsidiana pontuda.
  place(12, 40, (x, y, i) => {
    addShadow(scene, x + 1, y - 1, 34);
    addProp(scene, "volcano-obsidian", i % 3, x, y, "rock");
    obstacles.push(addObstacle(scene, x, y - 5, 22, 10));
  });

  // Detalhes sem colisão: montes de cinza, ossos, cogumelos de brasa, respiradouros.
  place(30, 30, (x, y, i) => {
    addProp(scene, "volcano-mounds", i % 3, x, y, "heap");
  });
  place(8, 34, (x, y, i) => {
    addProp(scene, "volcano-bones", i % 2, x, y);
  });
  place(7, 50, (x, y) => {
    addProp(scene, "volcano-vent", 0, x, y);
    addGlow(scene, x, y - 6, 0xff7a2a, 70);
    createSmoke(scene, x, y - 10);
  });

  return obstacles;
}

// ---------------------------------------------------------------------------
// Vida: lava viva, brasas, fumaça
// ---------------------------------------------------------------------------

function createSmoke(scene: Phaser.Scene, x: number, y: number): void {
  scene.time.addEvent({
    delay: 380,
    loop: true,
    callback: () => {
      const puff = scene.add
        .rectangle(x + (Math.random() - 0.5) * 8, y, PIXEL_SCALE * 2, PIXEL_SCALE * 2, 0x6a5a66, 0.55)
        .setDepth(y + 200);

      scene.tweens.add({
        targets: puff,
        y: y - 50 - Math.random() * 30,
        x: puff.x + (Math.random() - 0.3) * 24,
        scale: 2.4,
        alpha: 0,
        duration: 1800 + Math.random() * 800,
        onComplete: () => puff.destroy(),
      });
    },
  });
}

/** Ponto aleatório em cima da lava (rio ou poça). */
function randomLavaPoint(): { x: number; y: number } | null {
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * VOLCANO_WIDTH;
    const y = Math.random() * VOLCANO_HEIGHT;

    if (lavaAt(x, y)) return { x, y };
  }

  return null;
}

/** Quadradinho de pixel que sobe e some (brasa/faísca) ou estoura (bolha). */
function createLavaLife(scene: Phaser.Scene): { x: number; y: number; radius: number }[] {
  const lights: { x: number; y: number; radius: number }[] = [];
  const px = PIXEL_SCALE;

  for (const river of VOLCANO_LAVA_RIVERS) {
    for (let i = 0; i < river.points.length; i++) {
      const a = river.points[i];
      const b = river.points[i + 1] ?? a;
      const length = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const steps = Math.max(1, Math.round(length / 150));

      for (let s = 0; s < steps; s++) {
        const t = s / steps;

        lights.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, radius: 190 + river.width });
      }
    }
  }

  for (const pool of VOLCANO_LAVA_POOLS) {
    lights.push({ x: pool.x, y: pool.y, radius: Math.max(pool.rx, pool.ry) + 150 });
  }

  // Brasas subindo da lava.
  scene.time.addEvent({
    delay: 140,
    loop: true,
    callback: () => {
      const p = randomLavaPoint();

      if (!p) return;
      const color = [0xff5a1f, 0xff8a2a, 0xffb347, 0xffd36b][Math.floor(Math.random() * 4)];
      const ember = scene.add.rectangle(p.x, p.y, px, px, color).setDepth(p.y + 300);

      scene.tweens.add({
        targets: ember,
        y: p.y - 60 - Math.random() * 90,
        x: p.x + (Math.random() - 0.5) * 50,
        alpha: 0,
        duration: 1400 + Math.random() * 1200,
        ease: "Sine.Out",
        onComplete: () => ember.destroy(),
      });
    },
  });

  // Bolhas que estouram, com respingo de pixels.
  scene.time.addEvent({
    delay: 260,
    loop: true,
    callback: () => {
      const p = randomLavaPoint();

      if (!p) return;
      const bubble = scene.add.rectangle(p.x, p.y, px * 2, px * 2, 0xffd36b, 0.95).setDepth(p.y - 1);

      scene.tweens.add({
        targets: bubble,
        scale: 2.2,
        alpha: 0,
        duration: 420,
        ease: "Quad.Out",
        onComplete: () => {
          bubble.destroy();

          for (let k = 0; k < 3; k++) {
            const drop = scene.add.rectangle(p.x, p.y, px, px, 0xff9a30).setDepth(p.y);

            scene.tweens.add({
              targets: drop,
              x: p.x + (Math.random() - 0.5) * 36,
              y: p.y - 14 - Math.random() * 18,
              alpha: 0,
              duration: 400,
              ease: "Quad.Out",
              onComplete: () => drop.destroy(),
            });
          }
        },
      });
    },
  });

  // Brasas rolando pelo chão da cratera (fogo do chefe).
  scene.time.addEvent({
    delay: 320,
    loop: true,
    callback: () => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      const x = VOLCANO_CRATER.x + Math.cos(a) * VOLCANO_CRATER.rx * r;
      const y = VOLCANO_CRATER.y + Math.sin(a) * VOLCANO_CRATER.ry * r;
      const spark = scene.add.rectangle(x, y, px, px, 0xff7a2a).setDepth(y + 300);

      scene.tweens.add({
        targets: spark,
        y: y - 30 - Math.random() * 30,
        alpha: 0,
        duration: 1200 + Math.random() * 800,
        onComplete: () => spark.destroy(),
      });
    },
  });

  return lights;
}

/**
 * Cinza caindo em quadradinhos de pixel (cinza e cinza-arroxeado, sem brasas
 * laranja), com rajadas de vento que empurram tudo para o lado de tempos em tempos.
 */
function createAsh(scene: Phaser.Scene): void {
  const key = "volcano-ash-pixel";

  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);

    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, PIXEL_SCALE, PIXEL_SCALE);
    g.generateTexture(key, PIXEL_SCALE, PIXEL_SCALE);
    g.destroy();
  }

  // A cinza vive no mundo (não na tela): cai de cima do mapa até embaixo, e a
  // câmera passa por ela, como a neve e a chuva das outras fases.
  const ash = scene.add
    .particles(0, 0, key, {
      x: { min: -40, max: VOLCANO_WIDTH + 40 },
      y: -10,
      lifespan: 32000,
      speedY: { min: 32, max: 62 },
      speedX: { min: -24, max: 14 },
      scale: { min: 1, max: 2.2 },
      alpha: { start: 0.95, end: 0.35 },
      tint: [0xc2b6c0, 0xa89ca8, 0xd6cad2, 0x8e8290],
      frequency: 38,
      quantity: 1,
    })
    .setDepth(2640);

  // Já começa com o mapa cheio de cinza (sem esperar ela cair).
  ash.fastForward(30000);

  // Rajadas de vento: a cinza acelera para o lado e depois se acalma.
  scene.time.addEvent({
    delay: 6000,
    loop: true,
    callback: () => {
      const gust = 90 + Math.random() * 90;

      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 2600,
        yoyo: true,
        onUpdate: (tween) => {
          const k = tween.getValue() ?? 0;

          ash.setConfig({ speedX: { min: -22 - gust * k, max: 14 - gust * 0.4 * k } });
        },
      });
    },
  });
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(300, 985, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#ffd9b0",
      stroke: "#1a0f0c",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}
