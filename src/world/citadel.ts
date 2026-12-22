// Cenário da Cidadela em Ruínas: a antiga capital de Astra, queimada por
// Ignis. Uma avenida torta sobe do portal (embaixo) até o pátio do castelo (em
// cima); dois becos saem dela e passam pela capela e pela forja; no meio fica a
// praça do chafariz quebrado. Casas queimadas, muros, escombros e estátuas
// sem cabeça ladeiam as ruas, e o fogo nos escombros queima ao pisar.
// O chão do mapa inteiro e todo o cenário são pixel art (scripts/pixel-art/citadel.ts).

import Phaser from "phaser";
import {
  CITADEL_ALLEY_EAST,
  CITADEL_ALLEY_RADIUS,
  CITADEL_ALLEY_WEST,
  CITADEL_COURTYARD,
  CITADEL_EMBER_SPAWNS,
  CITADEL_FIRES,
  CITADEL_FOUNTAIN,
  CITADEL_HEIGHT,
  CITADEL_PATH,
  CITADEL_PLAZA,
  CITADEL_RETURN_PORTAL_POSITION,
  CITADEL_SHRINE_POSITION,
  CITADEL_STREET_RADIUS,
  CITADEL_WISP_SPAWNS,
  CITADEL_WOLF_SPAWNS,
  CITADEL_WIDTH,
  CITADEL_YARDS,
} from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE, animKey } from "../sprites/pixelSprites";
import { createSeededRandom, distanceToLine, isInEllipse } from "./geometry";
import { type ReactiveKind, registerReactive } from "./reactiveScenery";
import { registerOccluder } from "./seeThrough";
import { createHeatVignette } from "./weather";
import { isWorldAtPeace } from "../systems/peace";

/** Algo para ler no cenário (placa, bilhete, diário). A cena abre o texto com a tecla E. */
export interface CitadelNote {
  /** Chave do texto em TEXTS.citadelStory.notes. */
  key: string;
  x: number;
  y: number;
  /** Altura (px) acima do chão onde aparece a dica "E • Ler". */
  hintHeight: number;
}

export interface CitadelWorld {
  /** Obstáculos (casas, escombros, muralhas, castelo), para as colisões. */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Escritos deixados na cidade (a cena abre o texto ao apertar E perto). */
  notes: CitadelNote[];
  /** Placa com o nome da área; a cena preenche o texto conforme o idioma. */
  sign: Phaser.GameObjects.Text;
}

/** Altura da faixa do castelo no topo do mapa (não dá para andar ali). */
const CASTLE_HEIGHT = 111;
/** Largura das muralhas nas laterais. */
const WALL_WIDTH = 42;

/** Ruas do mapa: avenida e os dois becos (centro e raio de cada uma). */
const STREETS = [
  { points: CITADEL_PATH, radius: CITADEL_STREET_RADIUS },
  { points: CITADEL_ALLEY_WEST, radius: CITADEL_ALLEY_RADIUS },
  { points: CITADEL_ALLEY_EAST, radius: CITADEL_ALLEY_RADIUS },
] as const;

/** Tamanho dos desenhos das casas (ver scripts/pixel-art/citadel.ts) e do corpo que bloqueia. */
const HOUSES = [
  { wallWidth: 30, bodyHeight: 28 }, // casinha
  { wallWidth: 28, bodyHeight: 36 }, // sobrado
  { wallWidth: 40, bodyHeight: 22 }, // parede em L
  { wallWidth: 46, bodyHeight: 28 }, // armazém
] as const;

/** true se o ponto está sobre o fogo dos escombros. */
export function isOnCitadelFire(x: number, y: number): boolean {
  // O fogo da Cidadela se apagou com a queda de Ignis.
  return !isWorldAtPeace() && CITADEL_FIRES.some((fire) => isInEllipse(x, y, fire));
}

/** Distância do ponto até a rua mais próxima, já descontando a largura dela (negativa = em cima da rua). */
function distanceToStreets(x: number, y: number): number {
  let best = Infinity;

  for (const street of STREETS) {
    best = Math.min(best, distanceToLine(x, y, street.points) - street.radius);
  }

  return best;
}

export function createCitadelWorld(scene: Phaser.Scene): CitadelWorld {
  // O chão do mapa inteiro é uma imagem só (folha "citadel-ground").
  scene.add
    .image(0, 0, "citadel-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  drawFires(scene);
  drawCastleLight(scene);

  const story = createStoryNotes(scene);
  const lamps = createLamps(scene, story.spots);
  const obstacles = [
    ...createCastle(scene),
    ...createCityWalls(scene),
    createFountain(scene),
    ...story.obstacles,
    ...lamps.obstacles,
    ...createScenery(scene, [...story.spots, ...lamps.spots]),
  ];

  const sign = createSign(scene);

  if (!isWorldAtPeace()) {
    createLightAsh(scene);
  }

  createHeatVignette(scene);

  return { obstacles, notes: story.notes, sign };
}

// ---------------------------------------------------------------------------
// Fogo (o chão queimado já está no desenho do chão)
// ---------------------------------------------------------------------------

/**
 * Cinza leve: poucos quadradinhos de pixel, pequenos e meio transparentes,
 * caindo devagar (bem mais discreta que a das Terras Vulcânicas, sem rajadas).
 * Vive no mundo (a câmera passa por ela), não colada na tela.
 */
export function createLightAsh(scene: Phaser.Scene, width: number = CITADEL_WIDTH): void {
  const key = "citadel-ash-pixel";

  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);

    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, PIXEL_SCALE, PIXEL_SCALE);
    g.generateTexture(key, PIXEL_SCALE, PIXEL_SCALE);
    g.destroy();
  }

  const ash = scene.add
    .particles(0, 0, key, {
      x: { min: -40, max: width + 40 },
      y: -10,
      lifespan: 40000,
      speedY: { min: 22, max: 42 },
      speedX: { min: -14, max: 8 },
      scale: { min: 0.7, max: 1.3 },
      alpha: { start: 0.55, end: 0.15 },
      tint: [0xb8aaa4, 0x9c8e8a, 0xcdbfb8],
      frequency: 170,
      quantity: 1,
    })
    .setDepth(2640);

  // Já começa com um pouco de cinza no ar (sem esperar ela cair).
  ash.fastForward(30000);
}

/** Brilho redondo e macio (poucos degraus de transparência), usado para toda a luz do fogo. */
export function ensureGlowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists("citadel-glow")) {
    return;
  }

  const size = 64;
  const canvas = scene.textures.createCanvas("citadel-glow", size, size);

  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext();
  const mid = (size - 1) / 2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const noise = (((px * 7 + py * 13) % 5) - 2) * 0.012;
      const dist = Math.hypot(px - mid, py - mid) / mid + noise;

      if (dist >= 1) {
        continue;
      }

      const alpha = Math.round(Math.pow(1 - dist, 1.7) * 10) / 10;

      if (alpha > 0) {
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  canvas.refresh();
}

/** Luz que pulsa de leve, como o fogo. Fica acima de tudo, por isso ilumina também o cenário. */
function addFireLight(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  color: number,
  alpha: [number, number],
  duration = 420,
): Phaser.GameObjects.Image {
  const light = scene.add
    .image(x, y, "citadel-glow")
    .setScale(size / 64)
    .setTint(color)
    .setAlpha(alpha[0])
    .setDepth(2450)
    .setBlendMode(Phaser.BlendModes.ADD);

  scene.tweens.add({
    targets: light,
    alpha: { from: alpha[0], to: alpha[1] },
    scale: { from: (size / 64) * 0.94, to: (size / 64) * 1.06 },
    duration: duration + Math.random() * 260,
    delay: Math.random() * 400,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  return light;
}

/** Fogo nos escombros: chamas em pixel art, luz laranja, brasas subindo e fumaça. */
function drawFires(scene: Phaser.Scene): void {
  ensureGlowTexture(scene);

  if (isWorldAtPeace()) {
    return;
  }

  CITADEL_FIRES.forEach((fire, index) => {
    const flames = scene.add
      .sprite(fire.x, fire.y + 12, "citadel-fire", 0)
      .setOrigin(0.5, 36 / 40)
      .setScale(PIXEL_SCALE)
      .setFlipX(index % 2 === 0)
      .setDepth(fire.y + 12);

    flames.play({ key: animKey("citadel-fire", "burn"), startFrame: index % 6 });

    // A luz: um halo largo e laranja e um miolo amarelo, bem mais forte no centro.
    addFireLight(scene, fire.x, fire.y - 10, fire.rx * 5.2, 0xff7a2a, [0.2, 0.32]);
    addFireLight(scene, fire.x, fire.y - 24, fire.rx * 2.4, 0xffc15a, [0.16, 0.28], 300);

    // Brasas que sobem e somem.
    scene.time.addEvent({
      delay: 150,
      loop: true,
      callback: () => {
        const startX = fire.x + (Math.random() - 0.5) * fire.rx * 1.3;
        const ember = scene.add
          .rectangle(startX, fire.y - 10, PIXEL_SCALE, PIXEL_SCALE, Math.random() < 0.3 ? 0xffe9a0 : 0xff8a2a)
          .setDepth(2455);

        scene.tweens.add({
          targets: ember,
          x: startX + (Math.random() - 0.4) * 50,
          y: fire.y - 60 - Math.random() * 90,
          alpha: 0,
          duration: 900 + Math.random() * 900,
          ease: "Sine.Out",
          onComplete: () => ember.destroy(),
        });
      },
    });

    // Fumaça escura subindo devagar.
    scene.time.addEvent({
      delay: 650,
      loop: true,
      startAt: (index * 130) % 650,
      callback: () => {
        const smoke = scene.add
          .image(fire.x + (Math.random() - 0.5) * 24, fire.y - 40, "citadel-glow")
          .setTint(0x1a1412)
          .setScale(0.5)
          .setAlpha(0.32)
          .setDepth(2452);

        scene.tweens.add({
          targets: smoke,
          x: smoke.x + 20 + Math.random() * 30,
          y: fire.y - 150 - Math.random() * 50,
          scale: 1.5 + Math.random() * 0.5,
          alpha: 0,
          duration: 2200 + Math.random() * 800,
          ease: "Sine.Out",
          onComplete: () => smoke.destroy(),
        });
      },
    });
  });
}

/** Luz do portão, das janelas das torres e das rachaduras do pátio (a cidade ainda arde por baixo). */
function drawCastleLight(scene: Phaser.Scene): void {
  ensureGlowTexture(scene);

  addFireLight(scene, CITADEL_WIDTH / 2, 100, 300, 0xff6a2a, [0.2, 0.34], 520);

  for (const towerX of [CITADEL_WIDTH / 2 - 261, CITADEL_WIDTH / 2 + 261]) {
    addFireLight(scene, towerX, 48, 120, 0xff7a2a, [0.14, 0.26], 380);
  }

  for (const [x, y] of [
    [700, 270],
    [840, 285],
    [900, 335],
    [745, 380],
  ] as const) {
    addFireLight(scene, x, y, 150, 0xff6a2a, [0.06, 0.16], 900);
  }
}

/**
 * Lanternas de rua acesas, nas bordas das ruas. Devolve os pontos usados,
 * para o resto do cenário não ficar em cima.
 */
function createLamps(
  scene: Phaser.Scene,
  reserved: readonly { x: number; y: number }[],
): {
  obstacles: Phaser.GameObjects.Rectangle[];
  spots: { x: number; y: number }[];
} {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const spots: { x: number; y: number }[] = [];
  let side = 1;

  for (const street of STREETS) {
    const gap = street.radius > CITADEL_ALLEY_RADIUS ? 230 : 280;
    let walked = gap * 0.5;

    for (let i = 0; i < street.points.length - 1; i++) {
      const a = street.points[i];
      const b = street.points[i + 1];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / length;
      const ny = (b.x - a.x) / length;

      for (let d = walked; d < length; d += gap) {
        const x = Math.round(a.x + ((b.x - a.x) * d) / length + nx * side * (street.radius + 10));
        const y = Math.round(a.y + ((b.y - a.y) * d) / length + ny * side * (street.radius + 10));

        side = -side;

        const clear =
          x > 90 &&
          x < CITADEL_WIDTH - 90 &&
          y > CASTLE_HEIGHT + 90 &&
          y < CITADEL_HEIGHT - 60 &&
          !isInEllipse(x, y, CITADEL_COURTYARD, 30) &&
          distanceToStreets(x, y) > 0 &&
          !CITADEL_FIRES.some((fire) => isInEllipse(x, y, fire, 60)) &&
          Math.hypot(x - CITADEL_SHRINE_POSITION.x, y - CITADEL_SHRINE_POSITION.y) > 80 &&
          Math.hypot(x - CITADEL_RETURN_PORTAL_POSITION.x, y - CITADEL_RETURN_PORTAL_POSITION.y) > 90 &&
          !reserved.some((spot) => Math.hypot(x - spot.x, y - spot.y) < 70) &&
          !spots.some((spot) => Math.hypot(x - spot.x, y - spot.y) < 150);

        if (!clear) {
          continue;
        }

        spots.push({ x, y });
        addShadow(scene, x + 3, y - 2, 34);

        const lamp = scene.add
          .sprite(x, y, "citadel-lamp", 0)
          .setOrigin(0.5, 1)
          .setScale(PIXEL_SCALE)
          .setDepth(y + FEET_DEPTH_OFFSET);

        lamp.play({ key: animKey("citadel-lamp", "burn"), startFrame: spots.length % 4 });
        addFireLight(scene, x, y - 98, 190, 0xff9a3a, [0.14, 0.24], 360);
        obstacles.push(createStaticObstacle(scene, x, y - 6, 16, 12));
      }

      walked = (walked + length) % gap;
    }
  }

  return { obstacles, spots };
}

// ---------------------------------------------------------------------------
// Castelo, muralhas e chafariz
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

/** Fachada do castelo no topo: muralha com ameias, torres, bandeiras e o portão. */
function createCastle(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  scene.add
    .image(0, 0, "citadel-castle", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(CASTLE_HEIGHT);

  return [
    createStaticObstacle(scene, CITADEL_WIDTH / 2, CASTLE_HEIGHT / 2, CITADEL_WIDTH, CASTLE_HEIGHT),
  ];
}

/** Muralhas da cidade nas laterais do mapa (a da direita é a da esquerda espelhada). */
function createCityWalls(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];

  scene.add
    .image(0, 0, "citadel-wall", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(CITADEL_HEIGHT);
  scene.add
    .image(CITADEL_WIDTH, 0, "citadel-wall", 0)
    .setOrigin(1, 0)
    .setScale(PIXEL_SCALE)
    .setFlipX(true)
    .setDepth(CITADEL_HEIGHT);

  for (const wallX of [WALL_WIDTH / 2, CITADEL_WIDTH - WALL_WIDTH / 2]) {
    obstacles.push(
      createStaticObstacle(scene, wallX, CITADEL_HEIGHT / 2, WALL_WIDTH, CITADEL_HEIGHT),
    );
  }

  return obstacles;
}

/** Chafariz quebrado no meio da praça. */
function createFountain(scene: Phaser.Scene): Phaser.GameObjects.Rectangle {
  const { x, y } = CITADEL_FOUNTAIN;
  // O centro da bacia (pixel 30, 23 do desenho de 60x44) fica em (x, y + 9).
  const image = scene.add
    .image(x, y + 9, "citadel-fountain", 0)
    .setOrigin(0.5, 23 / 44)
    .setScale(PIXEL_SCALE)
    .setDepth(y + 9 + 40);

  registerOccluder(scene, image);

  return createStaticObstacle(scene, x, y + 14, 150, 52);
}

// ---------------------------------------------------------------------------
// História no cenário: placas, bilhetes e diários que o herói pode ler
// ---------------------------------------------------------------------------

/** Os escritos da cidade e o desenho que cada um usa (folha "citadel-notes"). */
const STORY_NOTES = [
  { key: "welcome", x: 885, y: 1475, frame: 2, hint: 112, solid: { w: 40, h: 16 } },
  { key: "fountain", x: 690, y: 1058, frame: 2, hint: 112, solid: { w: 40, h: 16 } },
  { key: "chapel", x: 312, y: 1035, frame: 1, hint: 46, solid: null },
  { key: "forge", x: 1345, y: 855, frame: 0, hint: 100, solid: { w: 14, h: 12 } },
  { key: "soldier", x: 520, y: 712, frame: 0, hint: 100, solid: { w: 14, h: 12 } },
  { key: "captain", x: 735, y: 478, frame: 0, hint: 100, solid: { w: 14, h: 12 } },
  { key: "child", x: 1190, y: 700, frame: 3, hint: 82, solid: { w: 84, h: 26 } },
] as const;

/** Estátua do guardião caída (também se lê): fica ao lado do pátio. */
const FALLEN_STATUE = { key: "statue", x: 1015, y: 525 } as const;

function createStoryNotes(scene: Phaser.Scene): {
  obstacles: Phaser.GameObjects.Rectangle[];
  notes: CitadelNote[];
  spots: { x: number; y: number }[];
} {
  ensureGlowTexture(scene);

  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const notes: CitadelNote[] = [];
  const spots: { x: number; y: number }[] = [];

  /** Um brilhinho dourado que sobe e desce em cima do que dá para ler. */
  const addMote = (x: number, y: number): void => {
    const glow = scene.add
      .image(x, y, "citadel-glow")
      .setScale(0.5)
      .setTint(0xffd76a)
      .setAlpha(0.35)
      .setDepth(2456)
      .setBlendMode(Phaser.BlendModes.ADD);
    const spark = scene.add.rectangle(x, y, PIXEL_SCALE * 2, PIXEL_SCALE * 2, 0xfff0b0).setAngle(45).setDepth(2457);

    scene.tweens.add({
      targets: [glow, spark],
      y: y - 8,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
    scene.tweens.add({ targets: glow, alpha: 0.18, duration: 700, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  };

  for (const entry of STORY_NOTES) {
    addShadow(scene, entry.x + 2, entry.y - 2, 40, 0.4);
    registerOccluder(scene, addProp(scene, "citadel-notes", entry.frame, entry.x, entry.y));
    addMote(entry.x, entry.y - entry.hint - 14);
    notes.push({ key: entry.key, x: entry.x, y: entry.y - 4, hintHeight: entry.hint + 26 });
    spots.push({ x: entry.x, y: entry.y });

    if (entry.solid) {
      obstacles.push(createStaticObstacle(scene, entry.x, entry.y - entry.solid.h / 2, entry.solid.w, entry.solid.h));
    }
  }

  // Estátua caída: a cabeça rolou para longe.
  const { x, y } = FALLEN_STATUE;

  addShadow(scene, x, y - 2, 150, 0.4);
  addProp(scene, "citadel-fallen-statue", 0, x, y);
  addMote(x, y - 80);
  notes.push({ key: FALLEN_STATUE.key, x, y: y - 6, hintHeight: 90 });
  spots.push({ x, y });
  obstacles.push(createStaticObstacle(scene, x - 10, y - 20, 130, 34));

  // Soldado caído ao lado da carta, para ela fazer sentido.
  addProp(scene, "citadel-remains", 0, 478, 722);
  obstacles.push(createStaticObstacle(scene, 478, 714, 88, 22));
  spots.push({ x: 478, y: 722 });

  return { obstacles, notes, spots };
}

// ---------------------------------------------------------------------------
// Casas, muros, escombros e objetos
// ---------------------------------------------------------------------------

function createScenery(
  scene: Phaser.Scene,
  reserved: readonly { x: number; y: number }[],
): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const taken: { x: number; y: number; w: number; h: number }[] = reserved.map((spot) => ({ x: spot.x, y: spot.y, w: 60, h: 36 }));
  const random = createSeededRandom(5381);

  /** Pontos que precisam ficar livres: fogo, santuário, portal, inimigos, chafariz. */
  const keepClear = [
    ...CITADEL_FIRES.map((fire) => ({ x: fire.x, y: fire.y, r: Math.max(fire.rx, fire.ry) + 40 })),
    { x: CITADEL_SHRINE_POSITION.x, y: CITADEL_SHRINE_POSITION.y, r: 90 },
    { x: CITADEL_RETURN_PORTAL_POSITION.x, y: CITADEL_RETURN_PORTAL_POSITION.y, r: 120 },
    { x: CITADEL_FOUNTAIN.x, y: CITADEL_FOUNTAIN.y + 10, r: 110 },
    ...[...CITADEL_EMBER_SPAWNS, ...CITADEL_WISP_SPAWNS, ...CITADEL_WOLF_SPAWNS].map((spawn) => ({
      x: spawn.x,
      y: spawn.y,
      r: 60,
    })),
  ];

  /**
   * Cabe um retângulo (x, y é o meio da base; w e h sobem a partir dali)?
   * Fora das ruas, da praça e do pátio, longe do que precisa ficar livre, sem
   * encostar no que já foi posto e dentro do mapa.
   */
  const fits = (x: number, y: number, w: number, h: number, onYards: boolean, gap = 14): boolean => {
    const left = x - w / 2;
    const right = x + w / 2;
    const top = y - h;

    if (left < 62 || right > CITADEL_WIDTH - 62 || top < CASTLE_HEIGHT + 20 || y > CITADEL_HEIGHT - 20) {
      return false;
    }

    // Amostra a borda e o meio do retângulo contra as ruas, a praça e o pátio.
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 3; j++) {
        const px = left + (w * i) / 4;
        const py = top + (h * j) / 3;

        if (
          distanceToStreets(px, py) < 22 ||
          isInEllipse(px, py, CITADEL_COURTYARD, 40) ||
          isInEllipse(px, py, CITADEL_PLAZA, 28) ||
          (!onYards && CITADEL_YARDS.some((yard) => isInEllipse(px, py, yard, 20)))
        ) {
          return false;
        }
      }
    }

    if (keepClear.some((spot) => Math.hypot(x - spot.x, y - h / 2 - spot.y) < spot.r + Math.min(w, h) / 2)) {
      return false;
    }

    return !taken.some(
      (other) =>
        Math.abs(other.x - x) < (other.w + w) / 2 + gap && Math.abs(other.y - other.h / 2 - (y - h / 2)) < (other.h + h) / 2 + gap,
    );
  };

  const place = (x: number, y: number, w: number, h: number): void => {
    taken.push({ x, y, w, h });
  };

  // 1) Casas e muros enfileirados nas bordas das ruas: é isso que desenha as quebradas.
  let houses = 0;

  for (let attempt = 0; attempt < 700 && houses < 30; attempt++) {
    const street = STREETS[Math.floor(random(3))];
    const index = Math.floor(random(street.points.length - 1));
    const a = street.points[index];
    const b = street.points[index + 1];
    const t = random(1);
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / length;
    const ny = (b.x - a.x) / length;
    const side = random(1) < 0.5 ? -1 : 1;
    const kind = Math.floor(random(4));
    const house = HOUSES[kind];
    const w = house.wallWidth * PIXEL_SCALE;
    const h = house.bodyHeight * PIXEL_SCALE;
    const offset = street.radius + 30 + random(70);
    // O desenho é de frente: o que está mais ao norte da rua mostra a fachada para ela.
    const x = Math.round(px + nx * side * (offset + w * Math.abs(nx) * 0.5));
    const y = Math.round(py + ny * side * (offset + h * Math.abs(ny) * 0.5));

    if (!fits(x, y, w, h, false, 18)) {
      continue;
    }

    place(x, y, w, h);
    houses++;

    addShadow(scene, x + 6, y - 2, w + 14);
    registerOccluder(scene, addProp(scene, "citadel-houses", kind, x, y));
    obstacles.push(createStaticObstacle(scene, x, y - h / 2 + 4, w - 4, h - 8));
  }

  // 2) Muros baixos, colunas quebradas e estátuas, perto das ruas.
  const wallSizes = [
    { w: 34, h: 16 },
    { w: 20, h: 16 },
    { w: 36, h: 22 },
    { w: 26, h: 18 },
  ] as const;
  let pieces = 0;

  for (let attempt = 0; attempt < 600 && pieces < 34; attempt++) {
    const x = Math.round(80 + random(CITADEL_WIDTH - 160));
    const y = Math.round(CASTLE_HEIGHT + 90 + random(CITADEL_HEIGHT - CASTLE_HEIGHT - 130));
    const nearStreet = distanceToStreets(x, y);

    if (nearStreet > 150) {
      continue;
    }

    const roll = random(1);

    if (roll < 0.4) {
      const kind = Math.floor(random(4));
      const w = wallSizes[kind].w * PIXEL_SCALE;
      const h = 14 * PIXEL_SCALE;

      if (!fits(x, y, w, h, false)) continue;

      place(x, y, w, h);
      addShadow(scene, x + 4, y - 2, w);
      registerOccluder(scene, addProp(scene, "citadel-walls", kind, x, y, "rubble"));
      obstacles.push(createStaticObstacle(scene, x, y - 18, w - 6, 30));
    } else if (roll < 0.7) {
      const kind = random(1) < 0.55 ? 0 : 1;

      if (!fits(x, y, 42, 20, false)) continue;

      place(x, y, 42, 20);
      addShadow(scene, x + 3, y - 2, 56);
      registerOccluder(scene, addProp(scene, "citadel-pillars", kind, x, y, "column"));
      obstacles.push(createStaticObstacle(scene, x, y - 7, 34, 14));
    } else if (roll < 0.8) {
      if (!fits(x, y, 46, 26, false)) continue;

      place(x, y, 46, 26);
      addShadow(scene, x + 3, y - 2, 56);
      registerOccluder(scene, addProp(scene, "citadel-statue", 0, x, y, "column"));
      obstacles.push(createStaticObstacle(scene, x, y - 10, 36, 18));
    } else {
      const kind = Math.floor(random(3));
      const sizes = [
        { w: 100, h: 44 },
        { w: 76, h: 40 },
        { w: 64, h: 44 },
      ] as const;
      const { w, h } = sizes[kind];

      if (!fits(x, y, w, h, true)) continue;

      place(x, y, w, h);
      addShadow(scene, x + 3, y - 2, w);
      registerOccluder(scene, addProp(scene, "citadel-props", kind, x, y));
      obstacles.push(createStaticObstacle(scene, x, y - h / 2 + 4, w - 10, h - 16));
    }

    pieces++;
  }

  // 2b) Estandartes rasgados, restos de soldados e barricadas queimadas: a defesa da cidade.
  const decor: { kind: "banner" | "remains" | "barricade"; count: number }[] = [
    { kind: "banner", count: 9 },
    { kind: "remains", count: 7 },
    { kind: "barricade", count: 3 },
  ];

  for (const item of decor) {
    let placed = 0;

    for (let attempt = 0; attempt < 500 && placed < item.count; attempt++) {
      const x = Math.round(80 + random(CITADEL_WIDTH - 160));
      const y = Math.round(CASTLE_HEIGHT + 90 + random(CITADEL_HEIGHT - CASTLE_HEIGHT - 130));
      const d = distanceToStreets(x, y);

      if (d < 6 || d > (item.kind === "remains" ? 90 : 55)) continue;

      if (item.kind === "banner") {
        if (!fits(x, y, 36, 24, true, 40)) continue;

        place(x, y, 36, 24);
        addShadow(scene, x + 3, y - 2, 30);

        const banner = scene.add
          .sprite(x, y, "citadel-banner", 0)
          .setOrigin(0.5, 1)
          .setScale(PIXEL_SCALE)
          .setDepth(y + FEET_DEPTH_OFFSET);

        banner.play({ key: animKey("citadel-banner", "idle"), startFrame: placed % 4 });
        registerOccluder(scene, banner);
        obstacles.push(createStaticObstacle(scene, x, y - 5, 14, 10));
      } else if (item.kind === "remains") {
        const kind = Math.floor(random(3));
        const w = [100, 50, 76][kind];

        if (!fits(x, y, w, 36, true, 20)) continue;

        place(x, y, w, 36);
        addShadow(scene, x + 2, y - 2, w * 0.8, 0.35);
        registerOccluder(scene, addProp(scene, "citadel-remains", kind, x, y, "rubble"));
        obstacles.push(createStaticObstacle(scene, x, y - (kind === 1 ? 16 : 8), kind === 1 ? 26 : w - 20, kind === 1 ? 20 : 20));
      } else {
        if (!fits(x, y, 112, 56, true, 30)) continue;

        place(x, y, 112, 56);
        addShadow(scene, x + 3, y - 2, 120, 0.4);
        registerOccluder(scene, addProp(scene, "citadel-barricade", 0, x, y, "rubble"));
        obstacles.push(createStaticObstacle(scene, x, y - 14, 100, 26));
      }

      placed++;
    }
  }

  // 3) Escombros espalhados (com uma colisão leve) 
  let heaps = 0;

  for (let attempt = 0; attempt < 700 && heaps < 70; attempt++) {
    const x = Math.round(70 + random(CITADEL_WIDTH - 140));
    const y = Math.round(CASTLE_HEIGHT + 60 + random(CITADEL_HEIGHT - CASTLE_HEIGHT - 100));

    if (!fits(x, y, 60, 24, true, 6)) continue;

    place(x, y, 60, 24);
    heaps++;

    const kind = Math.floor(random(4));

    registerOccluder(scene, addProp(scene, "citadel-rubble", kind, x, y, "rubble"));
    obstacles.push(createStaticObstacle(scene, x, y - 7, 48, 12));
  }

  return obstacles;
}

function createSign(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(800, 1400, "", {
      fontFamily: "Georgia, serif",
      fontSize: "17px",
      color: "#ffd9b0",
      stroke: "#140c0a",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);
}
