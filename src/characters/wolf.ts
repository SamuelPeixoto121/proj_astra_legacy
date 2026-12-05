// Aparência do Lobo Corrompido, em pixel art.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export function createWolf(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 30, 24, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 12, 54, 14, 0x10150f, 0.5));

  const sprite = addPixelSprite(scene, container, "wolf", 16, 13);

  // A arte olha para a esquerda; o jogo espera o lobo olhando para a
  // direita (ele é espelhado ao andar para a esquerda, ver ENEMY_TYPES).
  sprite.setFlipX(true);
  playPixelAnim(sprite, "idle");
  container.setDepth(800);

  return { container, body };
}
