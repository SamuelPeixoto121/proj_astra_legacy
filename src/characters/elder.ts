// Aparência do Ancião da Alvorada, em pixel art: velho sábio da vila, com
// barba branca, manto verde-musgo e cajado de madeira com um cristal azul.

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import {
  FEET_DEPTH_OFFSET,
  PIXEL_SCALE,
  addPixelSprite,
  playPixelAnim,
} from "../sprites/pixelSprites";

export interface ElderSprite extends CharacterSprite {
  /** Nome acima da cabeça; a cena preenche o texto conforme o idioma. */
  label: Phaser.GameObjects.Text;
}

export function createElder(
  scene: Phaser.Scene,
  x: number,
  y: number,
): ElderSprite {
  const body = scene.add.rectangle(x, y, 24, 20, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body, true);

  const container = scene.add.container(x, y);

  container.add(scene.add.ellipse(0, 15, 40, 12, 0x101810, 0.45));

  // Cajado com o cristal piscando devagar.
  const sprite = addPixelSprite(scene, container, "elder", 26, 16);

  // O corpo fica 2 pixels à direita do centro da arte (o cajado ocupa a
  // esquerda): puxa o desenho para o corpo ficar no centro.
  sprite.setX(-2 * PIXEL_SCALE);

  playPixelAnim(sprite, "idle");

  // Pés 16 px abaixo do centro (ver FEET_DEPTH_OFFSET).
  container.setDepth(y + 16 + FEET_DEPTH_OFFSET);

  const label = scene.add
    .text(x, y - 46, "", {
      fontFamily: "Georgia, serif",
      fontSize: "13px",
      color: "#f0dfac",
      stroke: "#17251b",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(2500)
    // Sem nome flutuando no mapa: o nome aparece no diálogo.
    .setVisible(false);

  return { container, body, label };
}
