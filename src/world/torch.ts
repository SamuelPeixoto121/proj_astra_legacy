// Tocha do Cemitério de Dragões (pixel art): um poste de ferro num monte de
// pedras, com um cesto no alto. Apagada, só uma brasa fraca aparece; acesa (o
// herói aperta E perto dela), a chama balança, solta faíscas e um brilho
// alaranjado ilumina a escuridão em volta.

import Phaser from "phaser";
import { animKey, FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { createImpactEffect } from "../effects/combatEffects";

export interface Torch {
  x: number;
  y: number;
  lit: boolean;
  sprite: Phaser.GameObjects.Sprite;
  /** Brilho alaranjado por cima da escuridão (só com a tocha acesa). */
  glow: Phaser.GameObjects.Ellipse;
}

const SPARK_COLORS = [0xfee761, 0xfeae34, 0xf77622];

export function createTorch(scene: Phaser.Scene, x: number, y: number): Torch {
  scene.add.ellipse(x, y - 3, 44, 12, 0x000000, 0.5).setDepth(1);

  const sprite = scene.add
    .sprite(x, y, "graveyard-torch-unlit", 0)
    .setOrigin(0.5, 1)
    .setScale(PIXEL_SCALE)
    .setDepth(y + FEET_DEPTH_OFFSET);

  // O brilho fica acima da escuridão para ser visto de longe.
  const glow = scene.add
    .ellipse(x, y - 66, 130, 100, 0xffa04a, 0.16)
    .setDepth(2705)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setVisible(false);

  return { x, y, lit: false, sprite, glow };
}

/** Acende a tocha. Com animate = true, a chama cresce de repente. */
export function lightTorch(
  scene: Phaser.Scene,
  torch: Torch,
  animate: boolean,
): void {
  if (torch.lit) {
    return;
  }

  torch.lit = true;
  torch.sprite.setTexture("graveyard-torch");
  torch.sprite.play({ key: animKey("graveyard-torch", "burn"), startFrame: Phaser.Math.Between(0, 3) });
  torch.glow.setVisible(true);

  scene.tweens.add({
    targets: torch.glow,
    alpha: { from: 0.1, to: 0.2 },
    scale: { from: 0.95, to: 1.06 },
    duration: 380,
    yoyo: true,
    repeat: -1,
  });

  // Faíscas subindo, enquanto a cena existir.
  scene.time.addEvent({
    delay: 420,
    loop: true,
    callback: () => {
      const startX = torch.x + Phaser.Math.Between(-5, 5);
      const startY = torch.y - 76;
      const spark = scene.add
        .rectangle(startX, startY, PIXEL_SCALE, PIXEL_SCALE, Phaser.Utils.Array.GetRandom(SPARK_COLORS))
        .setDepth(torch.y + FEET_DEPTH_OFFSET + 1);

      scene.tweens.add({
        targets: spark,
        y: startY - Phaser.Math.Between(30, 64),
        x: startX + Phaser.Math.Between(-14, 14),
        alpha: 0,
        duration: Phaser.Math.Between(800, 1300),
        ease: "Sine.Out",
        onComplete: () => spark.destroy(),
      });
    },
  });

  if (animate) {
    createImpactEffect(scene, torch.x, torch.y - 70, 0xf77622, 8, 34);
    torch.glow.setScale(2.4);
    scene.tweens.add({
      targets: torch.glow,
      scale: 1,
      duration: 420,
      ease: "Quad.Out",
    });
  }
}
