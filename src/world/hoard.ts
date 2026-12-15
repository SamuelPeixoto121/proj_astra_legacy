// Cenário do Salão do Tesouro: o interior do castelo, onde Ignis guarda o
// ouro roubado de Astra, em pixel art (arte em scripts/pixel-art/hoard.ts).
// Chão de lajes com o símbolo de Astra rachado no centro e o tapete real
// rasgado; paredes com pilastras, estandartes e tochas; montanhas de ouro
// encostadas nas paredes; o trono do rei, destruído, ao fundo; pilares, cacos
// do teto e os pedaços do Fragmento Central brilhando no chão; e a luz
// avermelhada que entra pelo buraco no teto (por onde Ignis desce).

import Phaser from "phaser";
import {
  HOARD_GOLD_PILES,
  HOARD_HEIGHT,
  HOARD_WIDTH,
  IGNIS_LANDING,
} from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE, animKey } from "../sprites/pixelSprites";
import { createSeededRandom } from "./geometry";
import { createLightAsh, ensureGlowTexture } from "./citadel";
import { registerOccluder } from "./seeThrough";

const GOLD_DARK = 0x9a6a14;
const GOLD = 0xd4a22a;
const GOLD_LIGHT = 0xf2cc5a;

/** Espessura das paredes do salão. */
const WALL = 50;
/** Tamanho dos cristais (o mesmo da cena dos fragmentos). */
const CRYSTAL_SCALE = 2;
/** Largura da porta (embaixo, no meio). */
const DOOR_WIDTH = 140;
/** A montanha de ouro do meio, no alto, dá lugar ao trono. */
const THRONE_PILE = 8;
const THRONE = { x: HOARD_WIDTH / 2, y: 235 } as const;

/** Os cinco cristais no chão (os mesmos da cena em que se unem), um por região. */
export const HOARD_SHARDS = [
  { x: 560, y: 262, color: 0xfee761, name: "ruins" },
  { x: 840, y: 262, color: 0x8ff8e2, name: "swamp" },
  { x: 470, y: 640, color: 0xbfe6ff, name: "peaks" },
  { x: 930, y: 640, color: 0xd4b8ff, name: "graveyard" },
  { x: 700, y: 880, color: 0xffb347, name: "volcano" },
] as const;

/** Pilares perto da borda da arena (decoração com colisão, ficam transparentes quando o herói passa atrás). */
const PILLARS = [
  { x: 330, y: 340 },
  { x: 1070, y: 340 },
  { x: 330, y: 740 },
  { x: 1070, y: 740 },
] as const;

/** Peças do cenário que a luta mexe: pilares, montanhas de ouro e fragmentos. */
interface PillarHandle {
  x: number;
  y: number;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  collider: Phaser.GameObjects.Rectangle;
  fallen: boolean;
}

interface PileHandle {
  index: number;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  collider: Phaser.GameObjects.Rectangle;
  collapsed: boolean;
}

interface ShardGlow {
  x: number;
  y: number;
  name: string;
  glow: Phaser.GameObjects.Image;
  parts: Phaser.GameObjects.GameObject[];
}

interface HoardHandles {
  pillars: PillarHandle[];
  piles: PileHandle[];
  shards: ShardGlow[];
}

const handlesByScene = new WeakMap<Phaser.Scene, HoardHandles>();

function handles(scene: Phaser.Scene): HoardHandles {
  let found = handlesByScene.get(scene);

  if (!found) {
    found = { pillars: [], piles: [], shards: [] };
    handlesByScene.set(scene, found);
  }

  return found;
}

export function createHoardWorld(
  scene: Phaser.Scene,
): Phaser.GameObjects.Rectangle[] {
  ensureGlowTexture(scene);

  scene.add
    .image(0, 0, "hoard-ground", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(-1000);

  drawRoofLight(scene);

  handlesByScene.set(scene, { pillars: [], piles: [], shards: [] });

  const obstacles = [
    ...createWalls(scene),
    ...createGoldPiles(scene),
    createThrone(scene),
    ...createPillars(scene),
  ];

  createShards(scene);
  createLightAsh(scene, HOARD_WIDTH);

  return obstacles;
}

// ---------------------------------------------------------------------------
// Luz do teto e cacos caídos
// ---------------------------------------------------------------------------

/** Luz avermelhada que entra pelo buraco no teto (brilho macio em degraus). */
function drawRoofLight(scene: Phaser.Scene): void {
  const { x, y } = IGNIS_LANDING;
  const outer = scene.add
    .image(x, y, "citadel-glow")
    .setDisplaySize(660, 430)
    .setTint(0xff9a55)
    .setAlpha(0.3)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(5);
  const inner = scene.add
    .image(x, y, "citadel-glow")
    .setDisplaySize(330, 215)
    .setTint(0xffd9a0)
    .setAlpha(0.22)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(5);

  scene.tweens.add({
    targets: [outer, inner],
    alpha: { from: 0.2, to: 0.42 },
    duration: 2200,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  // Telhas e pedras caídas do teto, em volta da luz.
  const random = createSeededRandom(911);

  for (let i = 0; i < 12; i++) {
    const angle = random(Math.PI * 2);
    const distance = 175 + random(85);
    const dx = x + Math.cos(angle) * distance * 1.4;
    const dy = y + Math.sin(angle) * distance;

    scene.add
      .image(dx, dy, "hoard-debris", Math.floor(random(3)))
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(2);
  }
}

/** Pedaços do Fragmento Central partido, brilhando no chão. */
function createShards(scene: Phaser.Scene): void {
  HOARD_SHARDS.forEach((shard, index) => {
    const centerY = shard.y - 22;
    const shadow = scene.add
      .ellipse(shard.x, shard.y - 2, 40, 12, 0x000000, 0.4)
      .setDepth(1);

    const glow = scene.add
      .image(shard.x, centerY, "citadel-glow")
      .setScale(1.5)
      .setTint(shard.color)
      .setAlpha(0.4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(shard.y + FEET_DEPTH_OFFSET - 1);

    // O mesmo cristal da cena em que os cinco se unem.
    const image = scene.add
      .sprite(shard.x, centerY, "ceremony-crystals", 0)
      .setScale(CRYSTAL_SCALE)
      .setDepth(shard.y + FEET_DEPTH_OFFSET);

    image.play(animKey("ceremony-crystals", `shine-${shard.name}`));

    // Brilho extra que a luta controla (acende quando Ignis apanha).
    const surge = scene.add
      .image(shard.x, centerY, "citadel-glow")
      .setScale(2)
      .setTint(0xffffff)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(shard.y + FEET_DEPTH_OFFSET + 1);

    handles(scene).shards.push({
      x: shard.x,
      y: centerY,
      name: shard.name,
      glow: surge,
      parts: [shadow, glow, image, surge],
    });

    scene.tweens.add({
      targets: glow,
      alpha: { from: 0.22, to: 0.55 },
      scale: { from: 1.3, to: 1.7 },
      duration: 1300 + index * 170,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
    scene.tweens.add({
      targets: [image, glow, surge],
      y: centerY - 4,
      duration: 1700 + index * 130,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  });
}

/**
 * Tira os cristais do chão (a cena dos fragmentos os coloca no ar no mesmo
 * lugar) e devolve onde estavam, na ordem da cena: Ruínas, Pântano, Picos,
 * Vulcão e Cemitério.
 */
export function takeShardsForCeremony(
  scene: Phaser.Scene,
): Array<{ x: number; y: number }> {
  const order = ["ruins", "swamp", "peaks", "volcano", "graveyard"];
  const list = handles(scene).shards;
  const points = order.map((name) => {
    const found = list.find((shard) => shard.name === name);

    return { x: found?.x ?? HOARD_WIDTH / 2, y: found?.y ?? 500 };
  });

  for (const shard of list) {
    shard.parts.forEach((part) => {
      scene.tweens.killTweensOf(part);
      part.destroy();
    });
  }

  list.length = 0;

  return points;
}

// ---------------------------------------------------------------------------
// Paredes e tochas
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

/** Paredes de pedra com pilastras e estandartes (uma imagem só, por cima de tudo); porta embaixo. */
function createWalls(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const doorLeft = HOARD_WIDTH / 2 - DOOR_WIDTH / 2;
  const doorRight = HOARD_WIDTH / 2 + DOOR_WIDTH / 2;

  scene.add
    .image(0, 0, "hoard-walls", 0)
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(HOARD_HEIGHT + 100);

  for (let x = 150; x < HOARD_WIDTH - 100; x += 220) {
    addTorch(scene, x + 55, WALL + 6);
  }

  for (let y = 180; y < HOARD_HEIGHT - 120; y += 220) {
    addTorch(scene, WALL + 12, y);
    addTorch(scene, HOARD_WIDTH - WALL - 12, y);
  }

  return [
    createStaticObstacle(scene, HOARD_WIDTH / 2, WALL / 2, HOARD_WIDTH, WALL),
    createStaticObstacle(scene, WALL / 2, HOARD_HEIGHT / 2, WALL, HOARD_HEIGHT),
    createStaticObstacle(scene, HOARD_WIDTH - WALL / 2, HOARD_HEIGHT / 2, WALL, HOARD_HEIGHT),
    createStaticObstacle(scene, doorLeft / 2, HOARD_HEIGHT - WALL / 2, doorLeft, WALL),
    createStaticObstacle(
      scene,
      (doorRight + HOARD_WIDTH) / 2,
      HOARD_HEIGHT - WALL / 2,
      HOARD_WIDTH - doorRight,
      WALL,
    ),
  ];
}

/** Tocha presa na parede, com chama em pixel art e brilho macio no chão. */
function addTorch(scene: Phaser.Scene, x: number, y: number): void {
  const glow = scene.add
    .image(x, y + 20, "citadel-glow")
    .setDisplaySize(170, 120)
    .setTint(0xff8a3a)
    .setAlpha(0.3)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(6);

  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.2, to: 0.38 },
    duration: 260 + (x % 7) * 30,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  const torch = scene.add
    .sprite(x, y + 26, "hoard-torch", 0)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(HOARD_HEIGHT + 110);

  torch.play({ key: animKey("hoard-torch", "burn"), startFrame: Math.floor(x) % 4 });
}

// ---------------------------------------------------------------------------
// Ouro, trono e pilares
// ---------------------------------------------------------------------------

/** Montanhas de ouro em pixel art (cada uma tem um desenho próprio) e o brilho que pisca nelas. */
function createGoldPiles(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const random = createSeededRandom(2718);
  const obstacles: Phaser.GameObjects.Rectangle[] = [];

  HOARD_GOLD_PILES.forEach((pile, index) => {
    if (index === THRONE_PILE) {
      return;
    }

    const { rx, ry } = pile;

    const shadow = scene.add
      .ellipse(pile.x + 6, pile.y + ry * 0.55, rx * 2.1, ry * 0.9, 0x000000, 0.35)
      .setDepth(1);

    // As montanhas são baixas e ficam nas paredes: a profundidade vem da
    // borda de cima. Assim Ignis (enorme) passa por cima delas, e não por baixo.
    const image = scene.add
      .image(pile.x, pile.y + ry * 0.7, "hoard-gold", index)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(pile.y - ry);

    addSparkles(scene, pile, random);

    const collider = createStaticObstacle(scene, pile.x, pile.y, rx * 1.5, ry * 0.9);

    handles(scene).piles.push({ index, image, shadow, collider, collapsed: false });
    obstacles.push(collider);
  });

  return obstacles;
}

/** O trono do rei, quebrado, no fundo do salão. */
function createThrone(scene: Phaser.Scene): Phaser.GameObjects.Rectangle {
  const { x, y } = THRONE;

  scene.add.ellipse(x + 4, y - 6, 170, 30, 0x000000, 0.4).setDepth(1);

  const image = scene.add
    .image(x, y, "hoard-throne", 0)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  registerOccluder(scene, image);

  return createStaticObstacle(scene, x, y - 36, 130, 60);
}

function createPillars(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  return PILLARS.map(({ x, y }) => {
    const shadow = scene.add.ellipse(x + 3, y - 3, 64, 18, 0x000000, 0.4).setDepth(1);

    const image = scene.add
      .image(x, y, "citadel-pillars", 0)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(y + FEET_DEPTH_OFFSET);

    registerOccluder(scene, image);

    const collider = createStaticObstacle(scene, x, y - 12, 40, 24);

    handles(scene).pillars.push({ x, y, image, shadow, collider, fallen: false });

    return collider;
  });
}

/** Brilhos (quadradinhos em cruz) que piscam sobre o ouro, cada um no seu ritmo. */
function addSparkles(
  scene: Phaser.Scene,
  pile: { x: number; y: number; rx: number; ry: number },
  random: (max: number) => number,
): void {
  for (let i = 0; i < 5; i++) {
    const angle = random(Math.PI * 2);
    const distance = random(0.8);
    const sparkle = scene.add
      .container(
        pile.x + Math.cos(angle) * pile.rx * distance,
        pile.y + Math.sin(angle) * pile.ry * 0.6 * distance - 10,
      )
      .setDepth(pile.y - pile.ry + 1)
      .setAlpha(0);

    sparkle.add([
      scene.add.rectangle(0, 0, PIXEL_SCALE * 3, PIXEL_SCALE, 0xfff6c0),
      scene.add.rectangle(0, 0, PIXEL_SCALE, PIXEL_SCALE * 3, 0xfff6c0),
    ]);

    scene.tweens.add({
      targets: sparkle,
      alpha: { from: 0, to: 1 },
      scale: { from: 0.4, to: 1.1 },
      duration: 350,
      yoyo: true,
      repeat: -1,
      delay: random(3000),
      repeatDelay: 1500 + random(3000),
    });
  }
}

/** Faixa da porta (embaixo, no meio), para a cena criar a saída. */
export const HOARD_DOOR = {
  x: HOARD_WIDTH / 2 - DOOR_WIDTH / 2,
  y: HOARD_HEIGHT - 30,
  width: DOOR_WIDTH,
  height: 30,
} as const;

/**
 * Moedas pulando do chão e caindo de volta (quando Ignis pousa ou bate no
 * chão). `count` moedas se espalham até `radius` pixels de (x, y).
 */
export function createCoinBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count: number,
  radius: number,
): void {
  for (let i = 0; i < count; i++) {
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const distance = Phaser.Math.FloatBetween(radius * 0.3, radius);
    const coin = scene.add
      .rectangle(x, y, 6, 3, i % 2 ? GOLD : GOLD_LIGHT)
      .setDepth(y + 200);
    const duration = Phaser.Math.Between(500, 800);

    // Anda para fora...
    scene.tweens.add({
      targets: coin,
      x: x + Math.cos(angle) * distance,
      duration,
      ease: "Quad.Out",
    });

    // ...subindo e caindo (um arco).
    scene.tweens.add({
      targets: coin,
      y: y + Math.sin(angle) * distance * 0.6 - 60,
      duration: duration / 2,
      ease: "Quad.Out",
      yoyo: true,
      onComplete: () => {
        scene.tweens.add({
          targets: coin,
          alpha: 0,
          delay: 400,
          duration: 300,
          onComplete: () => coin.destroy(),
        });
      },
    });
  }
}

// ---------------------------------------------------------------------------
// O salão participa da luta
// ---------------------------------------------------------------------------

/** Derruba o pilar de pé mais perto do ponto; devolve o retângulo caído (ou nada). */
export function knockDownPillar(
  scene: Phaser.Scene,
  x: number,
  y: number,
  maxDistance: number,
): Phaser.Geom.Rectangle | undefined {
  let best: PillarHandle | undefined;
  let bestDistance = maxDistance;

  for (const pillar of handles(scene).pillars) {
    const distance = Phaser.Math.Distance.Between(x, y, pillar.x, pillar.y);

    if (!pillar.fallen && distance <= bestDistance) {
      best = pillar;
      bestDistance = distance;
    }
  }

  if (!best) {
    return undefined;
  }

  const pillar = best;
  const dir = pillar.x < HOARD_WIDTH / 2 ? 1 : -1;
  const lying = new Phaser.Geom.Rectangle(
    pillar.x + (dir > 0 ? 6 : -106),
    pillar.y - 28,
    100,
    26,
  );

  pillar.fallen = true;
  pillar.image.setOrigin(0.5, 1);
  scene.tweens.add({
    targets: pillar.image,
    angle: 90 * dir,
    duration: 650,
    ease: "Quad.In",
    onComplete: () => {
      scene.cameras.main.shake(260, 0.009);
      createCoinBurst(scene, pillar.x + dir * 55, pillar.y - 10, 14, 130);

      // Nuvem de poeira e pedras soltas onde ele bateu.
      for (let i = 0; i < 6; i++) {
        const dust = scene.add
          .circle(
            pillar.x + dir * (20 + i * 16),
            pillar.y - 14,
            10 + (i % 3) * 3,
            0xb8a98a,
            0.6,
          )
          .setDepth(pillar.y + 90);

        scene.tweens.add({
          targets: dust,
          y: dust.y - 30,
          scale: 2.2,
          alpha: 0,
          duration: 700 + i * 60,
          onComplete: () => dust.destroy(),
        });
      }

      // Agora ele é um muro baixo: atrapalha o caminho e protege do fogo.
      pillar.collider.setPosition(lying.centerX, lying.centerY);
      pillar.collider.setSize(lying.width, lying.height);
      (pillar.collider.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    },
  });
  pillar.shadow.setPosition(pillar.x + dir * 50, pillar.y - 6).setSize(120, 20);

  return lying;
}

/** Faz uma montanha de ouro desabar (fica baixa e abre espaço). Devolve o ponto, se houve. */
export function collapseGoldPile(
  scene: Phaser.Scene,
): { x: number; y: number } | undefined {
  const { piles } = handles(scene);
  let best: PileHandle | undefined;
  let bestDistance = Infinity;

  for (const pile of piles) {
    const data = HOARD_GOLD_PILES[pile.index];
    const distance = Phaser.Math.Distance.Between(data.x, data.y, HOARD_WIDTH / 2, 520);

    if (!pile.collapsed && distance < bestDistance) {
      best = pile;
      bestDistance = distance;
    }
  }

  if (!best) {
    return undefined;
  }

  const pile = best;
  const data = HOARD_GOLD_PILES[pile.index];

  pile.collapsed = true;
  scene.cameras.main.shake(500, 0.006);

  scene.tweens.add({
    targets: pile.image,
    scaleY: PIXEL_SCALE * 0.45,
    scaleX: PIXEL_SCALE * 1.15,
    duration: 900,
    ease: "Quad.In",
    onUpdate: () => {
      if (Math.random() < 0.5) {
        createCoinBurst(scene, data.x, data.y, 2, data.rx);
      }
    },
    onComplete: () => {
      createCoinBurst(scene, data.x, data.y, 18, data.rx * 1.4);
      pile.collider.setSize(data.rx * 0.9, data.ry * 0.4);
      (pile.collider.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    },
  });
  pile.shadow.setScale(1.05, 0.7);

  return { x: data.x, y: data.y };
}

/** Os fragmentos no chão brilham mais a cada golpe; quanto menos vida Ignis tem, mais forte. */
export function pulseShards(scene: Phaser.Scene, damageFraction: number): void {
  for (const shard of handles(scene).shards) {
    scene.tweens.killTweensOf(shard.glow);
    shard.glow.setAlpha(0.35 + damageFraction * 0.5);
    scene.tweens.add({
      targets: shard.glow,
      alpha: damageFraction * 0.35,
      duration: 650,
      ease: "Quad.Out",
    });
  }
}
