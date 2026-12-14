// Aparência do Espírito do Pântano, em pixel art: uma chama fantasma
// esverdeada que flutua (sobe e desce devagar) e solta uma cauda de fumaça.
//
// Animações (folha "wisp", ver wispAnims em scripts/pixel-art/swamp.ts):
// idle/walk (flutuando), windup (carrega o tiro), attack (atira), hurt e die.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";
import { AREA_SCENE_KEYS } from "../scenes/areas";

export function createWisp(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 22, 20, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  // Sombra no chão (fica parada enquanto o corpo flutua).
  container.add(scene.add.ellipse(0, 22, 26, 8, 0x0b100d, 0.45));

  // O centro do corpo (linha 14 da arte) fica um pouco acima do centro físico.
  const sprite = addPixelSprite(
    scene,
    container,
    scene.scene.key === AREA_SCENE_KEYS.citadel ? "wisp-cinder" : "wisp",
    16,
    -6,
  );

  playPixelAnim(sprite, "idle");
  container.setDepth(800);

  return { container, body };
}
