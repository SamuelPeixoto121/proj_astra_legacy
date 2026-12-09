// Aparência do Lobo Corrompido, em pixel art.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";
import { AREA_SCENE_KEYS } from "../scenes/areas";

/** Pelagem por região: cinza na floresta, branco na neve, marrom nos vulcões, sombrio na cidadela. */
function wolfSheet(scene: Phaser.Scene): "wolf" | "wolf-snow" | "wolf-wild" | "wolf-dark" {
  const key = scene.scene.key;

  if (key === AREA_SCENE_KEYS.peaks) return "wolf-snow";
  if (key === AREA_SCENE_KEYS.volcano) return "wolf-wild";
  if (key === AREA_SCENE_KEYS.citadel) return "wolf-dark";

  return "wolf";
}

export function createWolf(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 56, 24, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 13, 96, 18, 0x10150f, 0.5));

  const sprite = addPixelSprite(scene, container, wolfSheet(scene), 33, 13);

  // A arte olha para a esquerda; o jogo espera o lobo olhando para a
  // direita (ele é espelhado ao andar para a esquerda, ver ENEMY_TYPES).
  sprite.setFlipX(true);
  playPixelAnim(sprite, "idle");
  container.setDepth(800);

  return { container, body };
}
