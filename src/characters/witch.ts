// Aparência da Feiticeira do Pântano, guardiã do segundo Fragmento Astral, em
// pixel art: uma bruxa de chapéu pontudo e manto roxo que flutua sobre a
// clareira, com um cajado cujo orbe brilha. Adormecida, o orbe e os olhos
// ficam apagados; ao acordar, acendem em verde-água.
//
// Animações (folha "witch", ver witchAnims em scripts/pixel-art/swamp.ts):
// dormant, wake, idle, cast (prepara a rajada), fire (rajada), mark (marcas
// no chão), tpOut / tpIn (teleporte), hurt e die.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

export interface WitchSprite extends CharacterSprite {
  sprite: Phaser.GameObjects.Sprite;
}

export type WitchAnim =
  | "wake"
  | "cast"
  | "fire"
  | "mark"
  | "tpOut"
  | "tpIn"
  | "hurt"
  | "die";

/** Cor que "enraivece" a feiticeira (mistura com o roxo e o verde da arte). */
const RAGE_TINT = 0xf0b8ff;

/** Linha da arte (de 68) onde fica a barra do manto, que paira sobre a sombra. */
const HEM_ROW = 58;

export function createWitch(
  scene: Phaser.Scene,
  x: number,
  y: number,
): WitchSprite {
  const body = scene.add.rectangle(x, y, 34, 28, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;
  physicsBody.setCollideWorldBounds(true);
  // O herói não consegue empurrá-la.
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);

  // Sombra no chão (fica parada enquanto o corpo flutua).
  container.add(scene.add.ellipse(0, 24, 56, 14, 0x0b100d, 0.5));

  const sprite = addPixelSprite(scene, container, "witch", HEM_ROW, 10);

  playPixelAnim(sprite, "dormant");
  container.setDepth(y + 30);

  return { container, body, sprite };
}

/** Acende (ou apaga) o orbe e os olhos da feiticeira. */
export function setWitchAwake(witch: WitchSprite, awake: boolean): void {
  if (!awake) {
    playPixelAnim(witch.sprite, "dormant");

    return;
  }

  playWitchOnce(witch, "wake");
}

/** Toca uma animação que não se repete; depois volta a flutuar (menos a de morte). */
export function playWitchOnce(
  witch: WitchSprite,
  name: WitchAnim,
  onComplete?: () => void,
  /** Duração (ms) desejada; sem isto, a da animação. */
  duration?: number,
): void {
  const { sprite } = witch;

  playPixelAnim(sprite, name);

  const length = sprite.anims.currentAnim?.duration ?? 0;

  sprite.anims.timeScale = duration && length > 0 ? length / duration : 1;

  sprite.once("animationcomplete", () => {
    sprite.anims.timeScale = 1;

    if (name !== "die" && sprite.active) {
      playPixelAnim(sprite, "idle");
    }

    onComplete?.();
  });
}

/** Furiosa: o desenho ganha um tom arroxeado mais forte. */
export function setWitchEnraged(witch: WitchSprite): void {
  witch.sprite.setTint(RAGE_TINT);
}
