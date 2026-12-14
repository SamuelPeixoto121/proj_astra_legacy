// Aparência do Guarda Calcinado: cavaleiro da guarda real com a armadura queimada pelo dragão.
// Mesmos movimentos do Cavaleiro de Gelo. Um arco em brasa mostra de onde o escudo protege.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { addPixelSprite, playPixelAnim } from "../sprites/pixelSprites";

/** Nome do dado (no container) que guarda o arco do escudo. */
const SHIELD_DATA = "shieldArm";

export function createEmberGuard(
  scene: Phaser.Scene,
  x: number,
  y: number,
): CharacterSprite {
  const body = scene.add.rectangle(x, y, 24, 22, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  (body.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 13, 40, 12, 0x2a1a14, 0.45)); // sombra

  // Pés na linha 20 da arte, 13 px abaixo do centro do corpo.
  const sprite = addPixelSprite(scene, container, "ember-guard", 20, 13);

  playPixelAnim(sprite, "idle");

  // O escudo já está no desenho; este arco mostra de onde ele protege (ver setEmberGuardGuard).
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
export function setEmberGuardGuard(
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
  arc.lineStyle(3, 0xffa040, guarding ? 0.85 : 0.25);
  arc.beginPath();

  for (let i = 0; i <= 8; i++) {
    const t = a - 0.7 + (1.4 * i) / 8;
    const x = Math.cos(t) * 28 * flip;
    const y = -8 + Math.sin(t) * 17;

    if (i === 0) arc.moveTo(x, y);
    else arc.lineTo(x, y);
  }

  arc.strokePath();
}
