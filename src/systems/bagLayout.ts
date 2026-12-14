// Mochila em grade (tela de equipamento): onde cada item fica e quantos
// quadrados ocupa. É lógica pura (sem Phaser), por isso tem testes.
// A posição de cada item é guardada à parte do save principal; se algo
// faltar ou ficar inválido, o item é colocado no primeiro espaço livre.

import type { ItemId } from "../types";

export const BAG_COLUMNS = 10;
export const BAG_ROWS = 10;

export interface ItemSize {
  w: number;
  h: number;
}

export interface BagPosition {
  x: number;
  y: number;
}

/** Quantos quadrados cada item ocupa na grade (largura x altura). */
export const ITEM_SIZES: Record<ItemId, ItemSize> = {
  ironSword: { w: 2, h: 3 },
  corruptedBlade: { w: 2, h: 3 },
  glacialBlade: { w: 2, h: 3 },
  travelerTunic: { w: 2, h: 3 },
  stoneArmor: { w: 2, h: 3 },
  emberMantle: { w: 2, h: 3 },
  swampAmulet: { w: 1, h: 1 },
  dragonHeart: { w: 1, h: 1 },
};

export type BagLayout = Partial<Record<ItemId, BagPosition>>;

/** O item cabe dentro da grade nesta posição? */
export function insideBag(id: ItemId, pos: BagPosition): boolean {
  const { w, h } = ITEM_SIZES[id];

  return (
    Number.isInteger(pos.x) &&
    Number.isInteger(pos.y) &&
    pos.x >= 0 &&
    pos.y >= 0 &&
    pos.x + w <= BAG_COLUMNS &&
    pos.y + h <= BAG_ROWS
  );
}

/** Itens (do layout) que ocupam algum quadrado em comum com `id` em `pos`. */
export function overlappingItems(
  layout: BagLayout,
  id: ItemId,
  pos: BagPosition,
): ItemId[] {
  const size = ITEM_SIZES[id];
  const found: ItemId[] = [];

  for (const [otherId, other] of Object.entries(layout) as [ItemId, BagPosition][]) {
    if (otherId === id) continue;

    const otherSize = ITEM_SIZES[otherId];
    const apart =
      pos.x + size.w <= other.x ||
      other.x + otherSize.w <= pos.x ||
      pos.y + size.h <= other.y ||
      other.y + otherSize.h <= pos.y;

    if (!apart) {
      found.push(otherId);
    }
  }

  return found;
}

/** Primeiro espaço livre (de cima para baixo, da esquerda para a direita). */
export function findFreeSpot(layout: BagLayout, id: ItemId): BagPosition | null {
  for (let y = 0; y < BAG_ROWS; y++) {
    for (let x = 0; x < BAG_COLUMNS; x++) {
      const pos = { x, y };

      if (insideBag(id, pos) && overlappingItems(layout, id, pos).length === 0) {
        return pos;
      }
    }
  }

  return null;
}

/**
 * Deixa o layout coerente com os itens que estão mesmo na mochila: tira o
 * que saiu, descarta posições inválidas ou sobrepostas e põe os itens sem
 * lugar no primeiro espaço livre.
 */
export function normalizeLayout(layout: BagLayout, ids: readonly ItemId[]): BagLayout {
  const result: BagLayout = {};

  for (const id of ids) {
    const pos = layout[id];

    if (pos && insideBag(id, pos) && overlappingItems(result, id, pos).length === 0) {
      result[id] = { ...pos };
    }
  }

  for (const id of ids) {
    if (!result[id]) {
      const spot = findFreeSpot(result, id);

      if (spot) {
        result[id] = spot;
      }
    }
  }

  return result;
}

const STORAGE_KEY = "astra-legacy:bag";

export function loadBagLayout(): BagLayout {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const value: unknown = raw ? JSON.parse(raw) : {};

    return typeof value === "object" && value !== null ? (value as BagLayout) : {};
  } catch {
    return {};
  }
}

export function saveBagLayout(layout: BagLayout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Armazenamento bloqueado: o jogo segue, só não lembra a arrumação.
  }
}
