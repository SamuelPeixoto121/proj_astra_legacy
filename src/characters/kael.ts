// Aparência de Kael, o chefe do prólogo, em pixel art.
// Ele começa escondido e com a física desligada até ser desbloqueado.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export function createKael(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 38, 32, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;

  physicsBody.setCollideWorldBounds(true);
  physicsBody.enable = false;

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 22, 76, 20, 0x080a10, 0.6));

  // Flutua com o núcleo de corrupção pulsando; ForestScene toca "attack"
  // quando ele prepara a investida.
  const sprite = addPixelSprite(scene, container, "kael", 39, 24);

  playPixelAnim(sprite, "idle");

  // Depois do ataque (que não se repete), volta a flutuar.
  sprite.on("animationcomplete", () => playPixelAnim(sprite, "idle"));

  container.setDepth(900);
  container.setVisible(false);

  return { container, body };
}
