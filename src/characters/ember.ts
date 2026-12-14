// Aparência da Brasa Viva, em pixel art (scripts/pixel-art/ember.ts): uma
// criaturinha de magma com casca de rocha escura, rachaduras brilhando e uma
// chama na cabeça. Quando acende o pavio, a cena toca a animação "fuse", faz
// ela piscar e crescer (ver AreaScene).

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

const MAGMA = 0xff6a2a;

export function createEmber(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 22, 18, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);
  const glow = scene.add.circle(0, -4, 20, MAGMA, 0.25);

  container.add([
    scene.add.ellipse(0, 12, 34, 10, 0x0c0908, 0.55), // sombra
    glow,
  ]);

  // Pés da arte (linha 26) ficam em y = 12, onde está a sombra.
  const sprite = addPixelSprite(scene, container, "ember", 26, 12);

  playPixelAnim(sprite, "idle");

  // O brilho pulsa sem parar.
  scene.tweens.add({
    targets: glow,
    scale: { from: 0.9, to: 1.25 },
    alpha: { from: 0.2, to: 0.45 },
    duration: 500,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  container.setDepth(900);

  return { container, body };
}
