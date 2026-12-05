// Ícones dos itens no inventário, em pixel art (folha "items").
// Sem item, mostra a "silhueta" apagada do espaço (ex.: amuleto vazio).
// Os desenhos cabem num quadrado de 40 x 40, centrado em (0, 0).

import Phaser from "phaser";
import { getItemSlot } from "../systems/equipment";
import { ITEM_ICON_FRAMES } from "../sprites/pixelSprites";
import type { EquipmentSlot, ItemId } from "../types";

/** 16 px da arte x 2 = 32 px na tela. */
const ICON_SCALE = 2;
const SILHOUETTE = 0x5a5040;

/** Item mostrado como silhueta em cada espaço vazio. */
const SLOT_SILHOUETTES: Record<EquipmentSlot, ItemId> = {
  weapon: "ironSword",
  armor: "travelerTunic",
  amulet: "swampAmulet",
};

/** Cria o ícone de um item (ou a silhueta do espaço, se `id` for null). */
export function createItemIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  slot: EquipmentSlot,
  id: ItemId | null,
): Phaser.GameObjects.Container {
  const icon = scene.add.container(x, y);
  const image = scene.add
    .image(0, 0, "items", ITEM_ICON_FRAMES[id ?? SLOT_SILHOUETTES[slot]])
    .setScale(ICON_SCALE);

  icon.add(image);

  if (!id) {
    image.setTint(SILHOUETTE).setTintMode(Phaser.TintModes.FILL);
    icon.setAlpha(0.45);
  }

  return icon;
}

/** Cria o ícone de um item que o herói tem. */
export function createOwnedItemIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  id: ItemId,
): Phaser.GameObjects.Container {
  return createItemIcon(scene, x, y, getItemSlot(id), id);
}
