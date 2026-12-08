// Lê a cor de um ponto do chão já pintado (imagem do mapa). Serve para saber
// "o que tem sob os pés" quando o chão é uma imagem só (ex.: poças das Ruínas).

import Phaser from "phaser";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

const cache = new Map<string, { data: Uint8ClampedArray; width: number; height: number }>();

/** Devolve [r, g, b] do pixel da arte sob (x, y) do mundo, ou null fora da imagem. */
export function sampleGround(scene: Phaser.Scene, key: string, x: number, y: number): [number, number, number] | null {
  let entry = cache.get(key);

  if (!entry) {
    const source = scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
    const canvas = document.createElement("canvas");

    canvas.width = source.width;
    canvas.height = source.height;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      return null;
    }

    context.drawImage(source, 0, 0);
    entry = { data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
    cache.set(key, entry);
  }

  const px = Math.floor(x / PIXEL_SCALE);
  const py = Math.floor(y / PIXEL_SCALE);

  if (px < 0 || py < 0 || px >= entry.width || py >= entry.height) {
    return null;
  }

  const i = (py * entry.width + px) * 4;

  return [entry.data[i], entry.data[i + 1], entry.data[i + 2]];
}
