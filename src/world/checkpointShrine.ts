// Pedra Astral: o checkpoint da trilha.
// Apagada até o herói encostar nela; depois o cristal brilha e pulsa.
// Desenho em pixel art (folha "shrine": quadro 0 = apagada, 1 = acesa).

import type Phaser from "phaser";
import { FEET_DEPTH_OFFSET, addPixelSprite } from "../sprites/pixelSprites";

export interface CheckpointShrine {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Arc;
  active: boolean;
}

const CRYSTAL_ON = 0x9fd8ff;
/** Altura do cristal no container (o brilho fica atrás dele). */
const CRYSTAL_Y = -42;

export function createCheckpointShrine(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CheckpointShrine {
  const container = scene.add.container(x, y);

  const glow = scene.add.circle(0, CRYSTAL_Y, 22, CRYSTAL_ON, 0);

  container.add([scene.add.ellipse(0, 11, 52, 14, 0x101810, 0.5), glow]);

  // Pés da arte (linha 25) no chão do container.
  const sprite = addPixelSprite(scene, container, "shrine", 25, 12);

  // Pela base da pedra (12 px abaixo), como os personagens.
  container.setDepth(y + 12 + FEET_DEPTH_OFFSET);

  return { container, sprite, glow, active: false };
}

/** Acende o cristal. Com animate = true, faz um brilho de ativação. */
export function activateShrine(
  scene: Phaser.Scene,
  shrine: CheckpointShrine,
  animate: boolean,
): void {
  if (shrine.active) {
    return;
  }

  shrine.active = true;
  shrine.sprite.setFrame(1);
  shrine.glow.setAlpha(0.3);

  // Pulsação contínua do brilho.
  scene.tweens.add({
    targets: shrine.glow,
    alpha: { from: 0.3, to: 0.12 },
    scale: { from: 1, to: 1.25 },
    duration: 900,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  if (!animate) {
    return;
  }

  const burst = scene.add.circle(
    shrine.container.x,
    shrine.container.y + CRYSTAL_Y,
    10,
    CRYSTAL_ON,
    0.7,
  );

  burst.setDepth(shrine.container.depth + 1);

  scene.tweens.add({
    targets: burst,
    scale: 5,
    alpha: 0,
    duration: 600,
    ease: "Cubic.Out",
    onComplete: () => burst.destroy(),
  });
}
