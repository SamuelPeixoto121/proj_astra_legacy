// Aparência da Sentinela de Pedra, guardiã do Fragmento Astral, em pixel art:
// um golem de pedra com musgo e um núcleo roxo no peito.
// Adormecida, olhos e núcleo ficam apagados; ao acordar, brilham.
//
// Animações (folha "sentinel", ver sentinelAnims em scripts/pixel-art/ruins.ts):
// dormant, wake, idle, walk, windup (ergue os punhos), smash (esmaga o chão),
// hurt e die.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import {
  addPixelSprite,
  animateMovement,
  playPixelAnim,
} from "../sprites/pixelSprites";

export interface SentinelSprite extends CharacterSprite {
  sprite: Phaser.GameObjects.Sprite;
}

/** Altura do corpo físico (px): o centro fica a metade disso acima dos pés. */
const BODY_HEIGHT = 40;

export function createSentinel(
  scene: Phaser.Scene,
  x: number,
  y: number,
): SentinelSprite {
  const body = scene.add.rectangle(x, y, 84, BODY_HEIGHT, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;

  physicsBody.setCollideWorldBounds(true);
  // Pesada demais para o herói empurrar.
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, BODY_HEIGHT / 2 + 2, 170, 36, 0x080a10, 0.6));

  // Pés do desenho (linha 96 da arte) na base do corpo físico.
  const sprite = addPixelSprite(scene, container, "sentinel", 96, BODY_HEIGHT / 2);

  playPixelAnim(sprite, "dormant");

  // Mesma conta de profundidade do herói (pés ~ corpo + metade da altura).
  container.setDepth(y + BODY_HEIGHT / 2 + 36);

  return { container, body, sprite };
}

/** Profundidade extra usada com chasePlayer (pés + conta do herói). */
export const SENTINEL_DEPTH_OFFSET = BODY_HEIGHT / 2 + 36;

/** Toca uma animação que não se repete e volta ao normal quando acaba. */
export function playSentinelOnce(
  sprite: SentinelSprite,
  name: "wake" | "windup" | "smash" | "hurt" | "die",
  onComplete?: () => void,
): void {
  const pixel = sprite.sprite;

  playPixelAnim(pixel, name);
  pixel.once("animationcomplete", () => onComplete?.());
}

/** Anda ou fica parada, sem cortar um golpe/dano que ainda está tocando. */
export function animateSentinelMovement(
  sprite: SentinelSprite,
  moving: boolean,
): void {
  animateMovement(sprite.sprite, moving);
}

/** Volta ao quadro adormecido (olhos e núcleo apagados). */
export function setSentinelDormant(sprite: SentinelSprite): void {
  playPixelAnim(sprite.sprite, "dormant");
}
