// Aparência da Aranha Corrompida (vista de cima), em pixel art.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export function createSpider(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 24, 18, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 9, 40, 14, 0x10150f, 0.5));

  // Vista de cima: o centro da arte (linha 9) fica no centro do corpo.
  const sprite = addPixelSprite(scene, container, "spider", 9, 0);

  playPixelAnim(sprite, "idle");
  container.setDepth(800);

  return { container, body };
}
