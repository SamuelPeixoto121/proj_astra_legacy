// Aparência do chefe dos Picos Congelados (pixel art), que tem duas formas:
// - Colosso de Gelo: um gigante de armadura de gelo, com cristais nos ombros;
// - Espírito do Inverno: o que sobra quando a armadura se parte, um núcleo
//   de luz gelada que flutua, cercado por estilhaços.
// Adormecido, os olhos e o núcleo ficam apagados; desperto, brilham.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { PIXEL_SCALE, addPixelSprite, isPlayingOneShot, playPixelAnim } from "../sprites/pixelSprites";

export interface FrostColossusSprite extends CharacterSprite {
  /** Desenho da primeira fase (a armadura). */
  armorForm: Phaser.GameObjects.Container;
  /** Desenho da segunda fase (começa escondido). */
  spiritForm: Phaser.GameObjects.Container;
  /** Sprite em pixel art da armadura (dormant / idle / walk / slam). */
  armor: Phaser.GameObjects.Sprite;
  /** Sprite em pixel art do núcleo do espírito (idle / hurt). */
  spirit: Phaser.GameObjects.Sprite;
  /** Brilho do núcleo do espírito (cresce quando ele prepara um ataque). */
  spiritGlow: Phaser.GameObjects.Arc;
  /** Já despertou? (sem isso ele fica parado e apagado) */
  awake: boolean;
}

/** Tamanho do pixel do chefe na tela (o resto do jogo usa 3). */
const BOSS_SCALE = 2;
const ICE_LIGHT = 0xbfe6ff;
const GLOW_ON = 0x7fffff;
const SPIRIT_SCALE = 1.5;

export function createFrostColossus(
  scene: Phaser.Scene,
  x: number,
  y: number,
): FrostColossusSprite {
  const body = scene.add.rectangle(x, y, 44, 30, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;
  physicsBody.setCollideWorldBounds(true);
  // Pesado demais para o herói empurrar.
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);

  const armorForm = scene.add.container(0, 0);

  armorForm.add(scene.add.ellipse(0, 18, 104, 22, 0x5f6f80, 0.5)); // sombra

  // Pés na linha 102 da arte, 20 px abaixo do centro do corpo. O chefe é desenhado com pixels de 2x2 (menor que o resto).
  const armor = addPixelSprite(scene, armorForm, "frost-colossus", 142, 20).setScale(BOSS_SCALE);

  playPixelAnim(armor, "dormant");

  // Segunda forma: núcleo flutuante cercado por estilhaços que giram.
  const spiritForm = scene.add.container(0, 0);
  const spiritGlow = scene.add.circle(0, -18, 26, GLOW_ON, 0.25);
  const shards = scene.add.container(0, -18);

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6;

    shards.add(
      scene.add
        .sprite(Math.cos(angle) * 30, Math.sin(angle) * 30, "frost-shard", 0)
        .setScale(PIXEL_SCALE)
        .setRotation(angle)
        .setTint(i % 2 === 0 ? 0xffffff : ICE_LIGHT),
    );
  }

  spiritForm.add([
    scene.add.ellipse(0, 22, 44, 12, 0x5f6f80, 0.45), // sombra
    spiritGlow,
    shards,
  ]);

  // O centro da bolinha (linha 12 da arte) fica 18 px acima do centro do corpo.
  const spirit = addPixelSprite(scene, spiritForm, "frost-spirit", 12, -18);

  playPixelAnim(spirit, "idle");

  // O espírito é maior que a bolinha original e flutua para cima e para baixo.
  spiritForm.setScale(SPIRIT_SCALE);
  spiritForm.setVisible(false);
  scene.tweens.add({
    targets: spiritForm,
    y: { from: -4, to: 5 },
    duration: 900,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  // Os estilhaços giram sem parar (só aparecem na segunda forma).
  scene.tweens.add({
    targets: shards,
    angle: 360,
    duration: 2400,
    repeat: -1,
  });

  container.add([armorForm, spiritForm]);
  container.setDepth(y + 20);

  return { container, body, armorForm, spiritForm, armor, spirit, spiritGlow, awake: false };
}

/** Acende (desperta) ou apaga os olhos e o núcleo do Colosso. */
export function setFrostColossusAwake(
  sprite: FrostColossusSprite,
  awake: boolean,
): void {
  sprite.awake = awake;
  playPixelAnim(sprite.armor, awake ? "idle" : "dormant");
}

/** Anda quando está perseguindo; senão fica respirando parado (sem cortar um golpe que ainda toca). */
export function setFrostColossusMoving(
  sprite: FrostColossusSprite,
  moving: boolean,
): void {
  if (!sprite.awake || isPlayingOneShot(sprite.armor)) return;

  playPixelAnim(sprite.armor, moving ? "walk" : "idle");
}

/**
 * Toca um movimento do Colosso: "slam-wind" (ergue os punhos, fica parado no alto), "slam-hit" (bate no chão),
 * "spike-wind" / "spike-hit" (prepara e finca os espinhos), "hurt", "wake" (acorda) e "roar" (ruge, na transformação).
 */
export function playFrostColossusMove(
  sprite: FrostColossusSprite,
  name: "slam-wind" | "slam-hit" | "spike-wind" | "spike-hit" | "hurt" | "wake" | "roar",
): void {
  playPixelAnim(sprite.armor, name);
}

/** Troca o desenho para a segunda forma (Espírito do Inverno). */
export function showFrostSpiritForm(sprite: FrostColossusSprite): void {
  sprite.armorForm.setVisible(false);
  sprite.spiritForm.setVisible(true);
}

/** O chefe pisca de branco ao levar um golpe (só quando não está no meio de um aviso de ataque). */
export function playFrostColossusHurt(sprite: FrostColossusSprite, scene: Phaser.Scene): void {
  if (sprite.spiritForm.visible) {
    playPixelAnim(sprite.spirit, "hurt");
    scene.time.delayedCall(220, () => {
      if (sprite.spirit.active) playPixelAnim(sprite.spirit, "idle");
    });
    return;
  }

  playPixelAnim(sprite.armor, "hurt");
}
