// Aparência do Cavaleiro de Gelo (pixel art, a partir da imagem de referência): armadura azul com pluma,
// espada e escudo com floco de neve. Um arco de gelo mostra de onde o escudo protege.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

/** Nome do dado (no container) que guarda o arco do escudo. */
const SHIELD_DATA = "shieldArm";

export function createIceKnight(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 26, 22, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 16, 46, 14, 0x5f6f80, 0.45)); // sombra

  // Pés na linha 29 da arte, 18 px abaixo do centro do corpo.
  const sprite = addPixelSprite(scene, container, "ice-knight", 29, 18);

  playPixelAnim(sprite, "idle");

  // O escudo já está no desenho; este arco mostra de onde ele protege (ver setIceKnightGuard).
  const shieldArm = scene.add.graphics();

  container.add(shieldArm);

  container.setData(SHIELD_DATA, shieldArm);
  container.setDepth(900);

  return { container, body };
}

/**
 * Vira o escudo para `angle` (radianos). Com a guarda baixa, o escudo vai
 * para o lado e fica mais apagado: é a hora de atacar.
 */
export function setIceKnightGuard(
  sprite: CharacterSprite,
  angle: number,
  guarding: boolean,
): void {
  const arc = sprite.container.getData(SHIELD_DATA) as
    | Phaser.GameObjects.Graphics
    | undefined;

  if (!arc) {
    return;
  }

  // O container é espelhado quando ele anda para a esquerda; desfaz isso no arco.
  const flip = sprite.container.scaleX < 0 ? -1 : 1;
  const a = guarding ? angle : angle + Math.PI * 0.6;

  arc.clear();
  arc.lineStyle(3, 0x9ff6ff, guarding ? 0.85 : 0.25);
  arc.beginPath();

  for (let i = 0; i <= 8; i++) {
    const t = a - 0.7 + (1.4 * i) / 8;
    const x = Math.cos(t) * 38 * flip;
    const y = -12 + Math.sin(t) * 22;

    if (i === 0) arc.moveTo(x, y);
    else arc.lineTo(x, y);
  }

  arc.strokePath();
}
