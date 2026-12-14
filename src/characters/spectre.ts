// Aparência do Espectro, em pixel art (scripts/pixel-art/spectre.ts): um
// fantasma encapuzado de manto pálido com a barra rasgada, rosto escuro e
// olhos acesos. Flutua sem tocar o chão (a sombra fica embaixo). Animações:
// idle, walk, charge (prepara o golpe, olhos vermelhos), attack e hurt.
// A cena deixa ele translúcido no escuro.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export function createSpectre(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 24, 20, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);
  const shadow = scene.add.ellipse(0, 12, 20, 6, 0x000000, 0.35);

  container.add(shadow);

  // A barra do manto (linha 29 da arte) fica um pouco acima da sombra.
  const sprite = addPixelSprite(scene, container, "spectre", 29, 2);

  // Menor que os outros seres: a arte é escalada 2x em vez de 3x.
  sprite.setScale(2);

  playPixelAnim(sprite, "idle");

  // Flutua subindo e descendo (a sombra encolhe quando ele sobe).
  scene.tweens.add({
    targets: sprite,
    y: -3,
    duration: 1100,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });
  scene.tweens.add({
    targets: shadow,
    scaleX: 0.8,
    alpha: 0.25,
    duration: 1100,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  container.setDepth(900);

  return { container, body };
}
