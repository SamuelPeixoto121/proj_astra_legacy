// Aparência da Brasa Viva, em pixel art (scripts/pixel-art/ember.ts): uma
// criaturinha de magma com casca de rocha escura, rachaduras brilhando e uma
// chama na cabeça. Quando acende o pavio, a cena toca a animação "fuse", faz
// ela piscar e crescer (ver AreaScene).

import Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";
import { ensureGlowTexture } from "../world/citadel";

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
  // Brilho macio (textura com degraus), em vez de um disco chapado.
  ensureGlowTexture(scene);

  const glow = scene.add
    .image(0, -2, "citadel-glow")
    .setScale(1.1)
    .setTint(MAGMA)
    .setAlpha(0.45)
    .setBlendMode(Phaser.BlendModes.ADD);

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
    scale: { from: 0.95, to: 1.25 },
    alpha: { from: 0.3, to: 0.6 },
    duration: 500,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  container.setDepth(900);

  return { container, body };
}
