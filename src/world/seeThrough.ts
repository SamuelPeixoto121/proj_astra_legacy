// Objetos altos (copas de árvores) ficam meio transparentes quando o herói
// passa atrás deles, para o jogador não perder o herói de vista.

import type Phaser from "phaser";

const SEE_THROUGH_ALPHA = 0.55;

const occluders = new WeakMap<Phaser.Scene, Phaser.GameObjects.Image[]>();

/** Marca uma imagem como algo que pode esconder o herói. */
export function registerOccluder(
  scene: Phaser.Scene,
  image: Phaser.GameObjects.Image,
): void {
  const list = occluders.get(scene) ?? [];

  list.push(image);
  occluders.set(scene, list);
}

/**
 * Deixa transparente o que está na frente do herói e o cobre
 * (desenhado por cima dele e com o desenho em cima do ponto x, y).
 */
export function fadeOccluders(
  scene: Phaser.Scene,
  x: number,
  y: number,
  depth: number,
): void {
  for (const image of occluders.get(scene) ?? []) {
    if (!image.active) {
      continue;
    }

    const covers = image.depth > depth && image.getBounds().contains(x, y);

    image.setAlpha(covers ? SEE_THROUGH_ALPHA : 1);
  }
}
