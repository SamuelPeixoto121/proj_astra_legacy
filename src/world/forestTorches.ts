// Tochas ao longo da trilha principal da Floresta (prólogo).
// Cada tocha começa apagada; quando o herói chega perto, ela acende com um
// clarão e passa a tremular, soltar faíscas e iluminar o chão em volta.
// A luz de cada tocha vai para a lista de luzes de forestLighting.

import Phaser from "phaser";
import { NORTH_BARRIER, VILLAGE_PORTAL_POSITION } from "../config";
import { animKey, FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { distanceToLine } from "./geometry";
import { MAIN_TRAIL, MAIN_TRAIL_HALF_WIDTH, pondEdge } from "./forest";
import type { ForestLight } from "./forestLighting";
import { registerReactive } from "./reactiveScenery";
import { createImpactEffect } from "../effects/combatEffects";

/** Distância entre uma tocha e a próxima, ao longo da trilha. */
const SPACING = 150;
/** Distância da tocha até o meio da trilha (a trilha tem 40 de meia largura). */
const SIDE_OFFSET = 56;
/** O herói acende a tocha chegando a esta distância. */
const IGNITE_RANGE = 230;
const FIRE_COLOR = 0xffa24a;
const SPARK_COLORS = [0xfee761, 0xfeae34, 0xf77622];

/** Lugares onde não colocamos tocha: [x, y, raio]. */
const KEEP_CLEAR: readonly [number, number, number][] = [
  [850, 380, 70], // meio da clareira do chefe (Kael)
  [NORTH_BARRIER.x, NORTH_BARRIER.y, 110], // barreira de corrupção
  [740, 700, 90], // altar de checkpoint
  [650, 960, 90], // Ancião
  [VILLAGE_PORTAL_POSITION.x, VILLAGE_PORTAL_POSITION.y, 110],
];

interface TorchState {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  /** Quando acendeu (ms do jogo); null enquanto apagada. */
  litAt: number | null;
  /** A chama foi apagada por um golpe e volta a acender neste instante (ms). */
  snuffedUntil: number;
  nextSparkAt: number;
}

/** Pontos ao longo da trilha, com o vetor perpendicular (para sair do meio). */
function trailSamples(): { x: number; y: number; nx: number; ny: number }[] {
  const samples: { x: number; y: number; nx: number; ny: number }[] = [];
  let carry = 0;

  for (let i = 0; i < MAIN_TRAIL.length - 1; i++) {
    const a = MAIN_TRAIL[i];
    const b = MAIN_TRAIL[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / length;
    const ny = (b.x - a.x) / length;

    for (let d = carry; d < length; d += SPACING) {
      const t = d / length;

      samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx, ny });
      carry = d + SPACING - length;
    }
  }

  return samples;
}

function isBlocked(x: number, y: number, colliders: Phaser.GameObjects.Rectangle[]): boolean {
  if (pondEdge(x, y) < 1.4 || y < 40 || y > 1130) {
    return true;
  }

  if (KEEP_CLEAR.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r)) {
    return true;
  }

  // Não encosta em árvore nem em pedra (margem de 30 px em volta).
  return colliders.some((rect) => {
    const half = { w: rect.width / 2 + 30, h: rect.height / 2 + 30 };

    return Math.abs(rect.x - x) < half.w && Math.abs(rect.y - y) < half.h;
  });
}

/**
 * Coloca as tochas e devolve os obstáculos (o poste bloqueia a passagem).
 * `lights` recebe a luz de cada tocha; `hero` diz onde o herói está.
 */
export function createForestTorches(
  scene: Phaser.Scene,
  colliders: Phaser.GameObjects.Rectangle[],
  hero: () => { x: number; y: number } | undefined,
  lights: ForestLight[],
): Phaser.GameObjects.Rectangle[] {
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const torches: TorchState[] = [];
  const burn = animKey("forest-torch", "burn");
  let side = 1;

  for (const sample of trailSamples()) {
    // Tenta o lado da vez e, se estiver ocupado, o outro lado e pontos um
    // pouco antes ou depois ao longo da trilha (a mata é cheia de árvores).
    const candidates = [0, -40, 40, -80, 80].flatMap((along) =>
      [side, -side].flatMap((s) =>
        [SIDE_OFFSET, SIDE_OFFSET + 16].map((offset) => ({
          x: sample.x + sample.ny * along + sample.nx * offset * s,
          y: sample.y - sample.nx * along + sample.ny * offset * s,
        })),
      ),
    );
    const spot = candidates.find(({ x, y }) => !isBlocked(x, y, [...colliders, ...obstacles]) && distanceToLine(x, y, MAIN_TRAIL) > MAIN_TRAIL_HALF_WIDTH + 6);

    side = -side;

    if (!spot) {
      continue;
    }

    const x = Math.round(spot.x);
    const y = Math.round(spot.y);
    const depth = y + FEET_DEPTH_OFFSET;

    scene.add.ellipse(x, y - 4, 40, 11, 0x05080a, 0.4).setDepth(depth - 1);

    const sprite = scene.add
      .sprite(x, y, "forest-torch-unlit", 0)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(depth);

    const state: TorchState = { x, y, sprite, litAt: null, snuffedUntil: 0, nextSparkAt: 0 };

    torches.push(state);

    // Um golpe apaga a chama por um instante (só a brasa); depois acende de novo.
    registerReactive(scene, sprite, "torch", () => snuff(scene, state, burn));

    const body = scene.add.rectangle(x, y - 6, 22, 12, 0xffffff);

    body.setVisible(false);
    scene.physics.add.existing(body, true);
    obstacles.push(body);

    lights.push({
      x,
      y: y - 66,
      color: FIRE_COLOR,
      radius: 180,
      alpha: 0.3,
      flicker: true,
      level: () => lightLevel(state, scene.time.now),
    });
  }

  const update = (): void => {
    const time = scene.time.now;
    const position = hero();

    for (const torch of torches) {
      if (torch.litAt === null) {
        if (position && Math.hypot(position.x - torch.x, position.y - torch.y) < IGNITE_RANGE) {
          ignite(torch, time, burn);
        }

        continue;
      }

      // Faíscas subindo, só nas tochas acesas e perto do herói (para não gastar à toa).
      if (time < torch.snuffedUntil) {
        continue;
      }

      if (position && time > torch.nextSparkAt && Math.hypot(position.x - torch.x, position.y - torch.y) < 650) {
        torch.nextSparkAt = time + 280 + Math.random() * 520;
        spawnSpark(scene, torch);
      }
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });

  return obstacles;
}

/** Golpe na tocha: a chama some, só fica a brasa, e logo acende de novo com um clarão. */
function snuff(scene: Phaser.Scene, torch: TorchState, burn: string): void {
  if (torch.litAt === null || scene.time.now < torch.snuffedUntil) {
    return;
  }

  const now = scene.time.now;

  torch.snuffedUntil = now + 800;
  torch.sprite.stop();
  torch.sprite.setTexture("forest-torch-unlit");
  createImpactEffect(scene, torch.x, torch.y - 72, 0xf77622, 5, 22);

  // O poste também balança com a pancada.
  scene.tweens.add({
    targets: torch.sprite,
    angle: { from: -3, to: 0 },
    duration: 240,
    ease: "Elastic.Out",
  });

  scene.time.delayedCall(800, () => {
    torch.litAt = scene.time.now;
    torch.sprite.setTexture("forest-torch");
    torch.sprite.play({ key: burn, startFrame: Phaser.Math.Between(0, 3) });
  });
}

function ignite(torch: TorchState, time: number, burn: string): void {
  torch.litAt = time;
  torch.nextSparkAt = time;
  torch.sprite.setTexture("forest-torch");
  torch.sprite.play({ key: burn, startFrame: Phaser.Math.Between(0, 3) });
}

/**
 * Força da luz: sobe num clarão logo depois de acender (passa de 1), depois
 * assenta em 1. Apagada = 0.
 */
function lightLevel(torch: TorchState, now: number): number {
  if (torch.litAt === null) {
    return 0;
  }

  // Apagada por um golpe: só um restinho de brasa.
  if (now < torch.snuffedUntil) {
    return 0.08;
  }

  const age = (now - torch.litAt) / 1000;

  if (age < 0.25) {
    return (age / 0.25) * 1.5;
  }

  return age < 0.9 ? 1.5 - ((age - 0.25) / 0.65) * 0.5 : 1;
}

/** Uma faísca (pixel) que sobe, balança de lado e some. */
function spawnSpark(scene: Phaser.Scene, torch: TorchState): void {
  const startX = torch.x + Phaser.Math.Between(-6, 6);
  const startY = torch.y - 78;
  const spark = scene.add
    .rectangle(startX, startY, PIXEL_SCALE, PIXEL_SCALE, Phaser.Utils.Array.GetRandom(SPARK_COLORS))
    .setDepth(torch.y + FEET_DEPTH_OFFSET + 1);

  scene.tweens.add({
    targets: spark,
    y: startY - Phaser.Math.Between(34, 70),
    x: startX + Phaser.Math.Between(-14, 14),
    alpha: 0,
    duration: Phaser.Math.Between(800, 1300),
    ease: "Sine.Out",
    onComplete: () => spark.destroy(),
  });
}
