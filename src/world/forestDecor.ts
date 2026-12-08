// Mata baixa da Floresta: arbustos (com e sem flores), samambaias, pedras,
// tocos, cogumelos e juncos na beira do laguinho. Deixa a floresta "cheia".
// Sem colisão, exceto pedras e tocos (o herói passa por dentro do mato).

import type Phaser from "phaser";
import {
  ASTRAL_GATE_POSITION,
  FOREST_WEST_TRAIL,
  NORTH_BARRIER,
  SHRINE_POSITION,
  SPIDER_SPAWNS,
  VILLAGE_PORTAL_POSITION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "../config";
import { createSeededRandom, distanceToLine } from "./geometry";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { registerReactive, type ReactiveKind } from "./reactiveScenery";
import { MAIN_TRAIL, MAIN_TRAIL_HALF_WIDTH, POND, WEST_TRAIL_HALF_WIDTH, pondEdge } from "./forest";

/** Ordem dos quadros na folha "forest-decor" (scripts/pixel-art/build.ts). */
const DECOR_FRAMES = {
  bush: [0, 1],
  flowerBush: [2, 3],
  fern: [4, 5, 6],
  rock: [7, 8],
  stump: [9],
  mushrooms: [10],
  reeds: [11, 12],
} as const;

type DecorKind = keyof typeof DECOR_FRAMES;

/** Quanto de cada tipo aparece (soma não precisa dar 1). */
const DECOR_MIX: [DecorKind, number][] = [
  ["fern", 0.34],
  ["bush", 0.22],
  ["flowerBush", 0.16],
  ["rock", 0.1],
  ["mushrooms", 0.1],
  ["stump", 0.05],
];

const DECOR_COUNT = 260;

/** Lugares que precisam ficar livres (personagens, portais, clareira...). */
const KEEP_CLEAR: { x: number; y: number; radius: number }[] = [
  { x: 850, y: 380, radius: 140 }, // clareira de Kael
  { x: 850, y: 790, radius: 60 }, // lobo
  { x: 650, y: 960, radius: 60 }, // Ancião
  { x: SHRINE_POSITION.x, y: SHRINE_POSITION.y, radius: 70 },
  { x: VILLAGE_PORTAL_POSITION.x, y: VILLAGE_PORTAL_POSITION.y, radius: 100 },
  { x: ASTRAL_GATE_POSITION.x, y: ASTRAL_GATE_POSITION.y, radius: 130 },
  { x: NORTH_BARRIER.x, y: NORTH_BARRIER.y, radius: 140 },
  ...SPIDER_SPAWNS.map((spawn) => ({ ...spawn, radius: 40 })),
];

function isFree(x: number, y: number): boolean {
  return (
    distanceToLine(x, y, MAIN_TRAIL) > MAIN_TRAIL_HALF_WIDTH + 18 &&
    distanceToLine(x, y, FOREST_WEST_TRAIL) > WEST_TRAIL_HALF_WIDTH + 14 &&
    pondEdge(x, y) > 1.3 &&
    KEEP_CLEAR.every((spot) => Math.hypot(x - spot.x, y - spot.y) > spot.radius)
  );
}

function pickKind(roll: number): DecorKind {
  const total = DECOR_MIX.reduce((sum, [, weight]) => sum + weight, 0);
  let value = roll * total;

  for (const [kind, weight] of DECOR_MIX) {
    value -= weight;

    if (value <= 0) {
      return kind;
    }
  }

  return "fern";
}

function addDecor(
  scene: Phaser.Scene,
  kind: DecorKind,
  frameIndex: number,
  x: number,
  y: number,
): Phaser.GameObjects.Image {
  const frames = DECOR_FRAMES[kind];

  // A base do desenho fica no chão em (x, y); ordem de desenho pelos "pés".
  const image = scene.add
    .image(Math.round(x), Math.round(y), "forest-decor", frames[frameIndex % frames.length])
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  // Reage aos golpes (e o mato, também aos passos): cada tipo do seu jeito.
  registerReactive(scene, image, kind satisfies ReactiveKind);

  return image;
}

/**
 * Espalha a mata baixa pelo mapa (sempre igual: sorteio com semente fixa).
 * Devolve os obstáculos (pedras e tocos) para a cena criar as colisões.
 */
export function createForestDecor(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const random = createSeededRandom(5517);
  const colliders: Phaser.GameObjects.Rectangle[] = [];

  for (let i = 0; i < DECOR_COUNT; i++) {
    const x = 20 + random(WORLD_WIDTH - 40);
    const y = 30 + random(WORLD_HEIGHT - 40);
    const kind = pickKind(random(1));
    const frame = Math.floor(random(3));

    if (!isFree(x, y)) {
      continue;
    }

    addDecor(scene, kind, frame, x, y);

    if (kind === "rock" || kind === "stump") {
      const obstacle = scene.add.rectangle(x, y - 8, 30, 14, 0xffffff);

      obstacle.setVisible(false);
      scene.physics.add.existing(obstacle, true);
      colliders.push(obstacle);
    }
  }

  // Juncos em volta do laguinho (na margem, de vez em quando uma pedra).
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + random(0.2);
    const x = POND.x + Math.cos(angle) * POND.rx * 1.08;
    const y = POND.y + Math.sin(angle) * POND.ry * 1.08 + 6;

    addDecor(scene, i % 5 === 0 ? "rock" : "reeds", i, x, y);
  }

  return colliders;
}
