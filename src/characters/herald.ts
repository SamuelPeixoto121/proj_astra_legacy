// Aparência do Arauto de Ignis, servo do dragão e guardião do quarto
// Fragmento Astral, em pixel art (scripts/pixel-art/herald.ts): sacerdote de
// manto carmesim que flutua, com máscara de chifres, olhos de brasa e coroa
// de chamas. Adormecido, tudo fica apagado. Furioso, troca para a folha
// "herald-rage" (manto escuro, chamas altas, olhos brancos).
// As animações são tocadas pela cena: dormant, idle, cast, nova, summon, fan, hurt.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export interface HeraldSprite extends CharacterSprite {
  /** O desenho em pixel art (para trocar de animação e de folha). */
  art: Phaser.GameObjects.Sprite;
  /** Brilho entre as mãos (cresce quando ele conjura um ataque). */
  handGlow: Phaser.GameObjects.Arc;
}

const GLOW_ON = 0xffa04a;

export function createHerald(
  scene: Phaser.Scene,
  x: number,
  y: number,
): HeraldSprite {
  const body = scene.add.rectangle(x, y, 34, 30, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;
  physicsBody.setCollideWorldBounds(true);
  // O herói não consegue empurrá-lo.
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);

  // Sombra no chão (fica parada enquanto o corpo flutua).
  container.add(scene.add.ellipse(0, 24, 52, 14, 0x0c0908, 0.55));

  const handGlow = scene.add.circle(0, -6, 16, GLOW_ON, 0);

  container.add(handGlow);

  // A barra do manto (linha 35 da arte) flutua um pouco acima da sombra.
  const art = addPixelSprite(scene, container, "herald", 35, 17);

  playPixelAnim(art, "dormant");
  container.setDepth(y + 30);

  scene.tweens.add({
    targets: [art, handGlow],
    y: "-=6",
    duration: 1400,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  return { container, body, art, handGlow };
}

/** Acorda (ou adormece) o Arauto: olhos, mãos e coroa acendem. */
export function setHeraldAwake(herald: HeraldSprite, awake: boolean): void {
  playPixelAnim(herald.art, awake ? "idle" : "dormant");
  herald.handGlow.setFillStyle(GLOW_ON, awake ? 0.25 : 0);
}

/** Toca uma animação do Arauto e, quando acaba, volta para a parada. */
export function playHeraldAnim(
  herald: HeraldSprite,
  name: "cast" | "nova" | "summon" | "fan" | "hurt",
  holdMs: number,
): void {
  playPixelAnim(herald.art, name);
  herald.art.scene.time.delayedCall(holdMs, () => {
    if (herald.art.active && herald.art.anims.currentAnim?.key.endsWith(`:${name}`)) {
      playPixelAnim(herald.art, "idle");
    }
  });
}

/** Furioso: troca para a folha escura de chamas altas. */
export function setHeraldRage(herald: HeraldSprite): void {
  herald.art.setTexture("herald-rage");
  playPixelAnim(herald.art, "idle");
}
