// Aparência do Cavaleiro Dracônico, guardião do quinto Fragmento Astral, em
// pixel art (scripts/pixel-art/dragonKnight.ts): armadura escura com detalhes
// vermelhos, elmo com chifres de dragão, ombreiras em forma de asa e capa
// rasgada. Adormecido, os olhos e a gema ficam apagados. Furioso, troca para
// a folha "dragon-knight-rage" (olhos e gema em brasa, rachaduras vermelhas).
// A espada é um desenho num "braço" que gira para onde ele olha. Na guarda,
// a espada fica atravessada e uma aura branca aparece.

import Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim, PIXEL_SCALE } from "../sprites/pixelSprites";

export interface DragonKnightSprite extends CharacterSprite {
  /** O corpo em pixel art (para trocar de animação e de folha). */
  art: Phaser.GameObjects.Sprite;
  /** Espada (gira conforme a direção e a pose). */
  swordArm: Phaser.GameObjects.Container;
  /** Brilho da lâmina (acende antes de cada golpe). */
  bladeGlow: Phaser.GameObjects.Rectangle;
  /** Aura da guarda (aparece quando ele está aparando). */
  guardAura: Phaser.GameObjects.Arc;
}

/** Pose da espada: parada, erguida (preparando o golpe) ou em guarda. */
export type DragonKnightPose = "idle" | "raised" | "guard";

export function createDragonKnight(
  scene: Phaser.Scene,
  x: number,
  y: number,
): DragonKnightSprite {
  const body = scene.add.rectangle(x, y, 32, 26, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;
  physicsBody.setCollideWorldBounds(true);
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);

  const guardAura = scene.add
    .circle(0, -26, 52, 0xe8f0ff, 0.25)
    .setStrokeStyle(2, 0xffffff, 0.8)
    .setVisible(false);

  container.add([
    scene.add.ellipse(0, 20, 58, 16, 0x000000, 0.5), // sombra
    guardAura,
  ]);

  // As botas (linha 44 da arte) pisam na sombra.
  const art = addPixelSprite(scene, container, "dragon-knight", 44, 20);

  playPixelAnim(art, "dormant");

  // Espada num container que gira (0 rad = apontando para a direita).
  const swordArm = scene.add.container(0, -30);
  const bladeGlow = scene.add.rectangle(44, 0, 66, 16, 0xffffff, 0);
  const sword = scene.add
    .sprite(-4, 0, "dragon-knight-sword", 0)
    .setOrigin(0, 0.5)
    .setScale(PIXEL_SCALE);

  swordArm.add([bladeGlow, sword]);
  container.add(swordArm);
  container.setDepth(y + 20);

  return { container, body, art, swordArm, bladeGlow, guardAura };
}

/** Acorda (ou adormece) o Cavaleiro: olhos e gema acendem. */
export function setDragonKnightAwake(
  sprite: DragonKnightSprite,
  awake: boolean,
): void {
  playPixelAnim(sprite.art, awake ? "idle" : "dormant");
}

/** Furioso: troca para a folha de olhos em brasa e rachaduras vermelhas. */
export function setDragonKnightRage(sprite: DragonKnightSprite): void {
  sprite.art.setTexture("dragon-knight-rage");
  playPixelAnim(sprite.art, "idle");
  sprite.guardAura.setFillStyle(0xff4a3a, 0.25);
}

/** Pisca ao ser atingido e volta a ficar parado. */
export function playDragonKnightHurt(sprite: DragonKnightSprite): void {
  playPixelAnim(sprite.art, "hurt");
  sprite.art.scene.time.delayedCall(180, () => {
    if (sprite.art.active && sprite.art.anims.currentAnim?.key.endsWith(":hurt")) {
      playPixelAnim(sprite.art, "idle");
    }
  });
}

/**
 * Vira a espada para `angle` (radianos) na pose dada:
 * - idle: espada apontada para a frente, um pouco abaixada;
 * - raised: erguida para trás (preparando o golpe) e brilhando;
 * - guard: atravessada na frente do corpo, com a aura da guarda.
 */
export function setDragonKnightPose(
  sprite: DragonKnightSprite,
  angle: number,
  pose: DragonKnightPose,
  wobble = 0,
): void {
  const offsets: Record<DragonKnightPose, number> = {
    idle: 0.5,
    raised: -1.6,
    guard: Math.PI / 2,
  };

  stopSwordSwing(sprite);
  sprite.swordArm.setRotation(angle + offsets[pose] + wobble);
  sprite.bladeGlow.setFillStyle(0xffffff, pose === "raised" ? 0.7 : 0);
  sprite.guardAura.setVisible(pose === "guard");
}

/** Toca uma animação do corpo (sem reiniciar se já estiver tocando). */
export function playDragonKnightAnim(
  sprite: DragonKnightSprite,
  name: "idle" | "walk" | "windup" | "strike" | "guard",
): void {
  playPixelAnim(sprite.art, name);
}

/**
 * Vida em volta do Cavaleiro: brasas que sobem da armadura (mais e mais claras
 * quando está furioso) e um brilho vermelho nos olhos que pulsa. `state` diz se
 * ele está desperto e furioso; a cena chama de novo a cada 160 ms.
 */
export function spawnDragonKnightEmber(
  scene: Phaser.Scene,
  sprite: DragonKnightSprite,
  rage: boolean,
): void {
  const { container } = sprite;
  const x = container.x + Phaser.Math.Between(-22, 22);
  const y = container.y - Phaser.Math.Between(20, 70);
  const colors = rage ? [0xfff0c0, 0xffb347, 0xff6a2a] : [0xff6a4a, 0xc9421a, 0x9a2a2a];
  const ember = scene.add
    .rectangle(x, y, PIXEL_SCALE, PIXEL_SCALE, Phaser.Utils.Array.GetRandom(colors))
    .setDepth(container.depth + 2);

  scene.tweens.add({
    targets: ember,
    y: y - Phaser.Math.Between(30, rage ? 90 : 60),
    x: x + Phaser.Math.Between(-12, 12),
    alpha: 0,
    duration: Phaser.Math.Between(700, 1200),
    ease: "Sine.Out",
    onComplete: () => ember.destroy(),
  });
}

function stopSwordSwing(sprite: DragonKnightSprite): void {
  (sprite.swordArm.getData("swing") as Phaser.Tweens.Tween | undefined)?.stop();
  sprite.swordArm.setData("swing", undefined);
}

/**
 * Faz a espada percorrer um arco de `from` até `to` (radianos) em `duration` ms.
 * Com `trail`, deixa cópias da espada que somem (o rastro do golpe). Com
 * `settle`, depois volta devagar para esse ângulo.
 */
export function swingDragonKnightSword(
  scene: Phaser.Scene,
  sprite: DragonKnightSprite,
  from: number,
  to: number,
  duration: number,
  options: { ease?: string; trail?: boolean; settle?: number; settleMs?: number } = {},
): void {
  const { ease = "Cubic.In", trail = false, settle, settleMs = 200 } = options;
  const arm = sprite.swordArm;
  const progress = { t: 0 };
  let lastGhost = 0;

  stopSwordSwing(sprite);
  arm.setRotation(from);

  const tween = scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    ease,
    onUpdate: () => {
      const rotation = Phaser.Math.Linear(from, to, progress.t);

      arm.setRotation(rotation);

      if (trail && scene.time.now - lastGhost > 18) {
        lastGhost = scene.time.now;

        const { container } = sprite;
        const ghost = scene.add
          .sprite(
            container.x - 4 * Math.cos(rotation),
            container.y + arm.y - 4 * Math.sin(rotation),
            "dragon-knight-sword",
            0,
          )
          .setOrigin(0, 0.5)
          .setScale(PIXEL_SCALE)
          .setRotation(rotation)
          .setTint(0xffb0a0)
          .setAlpha(0.55)
          .setDepth(container.depth + 3);

        scene.tweens.add({
          targets: ghost,
          alpha: 0,
          duration: 170,
          onComplete: () => ghost.destroy(),
        });
      }
    },
    onComplete: () => {
      if (settle !== undefined) {
        const end = { t: 0 };

        scene.tweens.add({
          targets: end,
          t: 1,
          duration: settleMs,
          ease: "Sine.Out",
          onUpdate: () => arm.setRotation(Phaser.Math.Linear(to, settle, end.t)),
        });
      }
    },
  });

  arm.setData("swing", tween);
}
