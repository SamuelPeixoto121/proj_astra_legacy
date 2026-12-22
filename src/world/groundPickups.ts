// O que está caído no chão da área: poções e itens de equipamento.
// Some ao sair da área; os itens dos chefes voltam enquanto não forem pegos.

import type Phaser from "phaser";
import { audio } from "../audio/engine";
import { ITEM_PICKUP_RANGE, POTION_STATS } from "../config";
import { createImpactEffect } from "../effects/combatEffects";
import { TEXTS, type Localized } from "../i18n/texts";
import { ITEM_LOOKS, grantItem } from "../systems/equipment";
import { progress, saveProgress } from "../systems/progress";
import type { ItemId } from "../types";
import { createItemPickup, type ItemPickup } from "./itemPickup";
import { createPotionPickup, type PotionPickup } from "./potion";

interface PickupHost {
  distanceToPlayer: (x: number, y: number) => number;
  notify: (text: Localized) => void;
  /** O herói acabou de pegar um item de equipamento. */
  onItemTaken: () => void;
}

export class GroundPickups {
  private potions: PotionPickup[] = [];
  private items: ItemPickup[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: PickupHost,
  ) {}

  addPotion(x: number, y: number): void {
    this.potions.push(createPotionPickup(this.scene, x, y));
  }

  addItem(itemId: ItemId, x: number, y: number): void {
    this.items.push(createItemPickup(this.scene, itemId, x, y, ITEM_LOOKS[itemId].icon));
  }

  /** Pega o que estiver ao alcance do herói. */
  update(): void {
    this.updatePotions();
    this.updateItems();
  }

  private updatePotions(): void {
    this.potions = this.potions.filter((pickup) => {
      const { x, y } = pickup.container;

      if (this.host.distanceToPlayer(x, y) > POTION_STATS.pickupRange) {
        pickup.fullHintShown = false;
        return true;
      }

      // Bolsa cheia: a poção fica no chão para depois.
      if (progress.potions >= POTION_STATS.max) {
        if (!pickup.fullHintShown) {
          pickup.fullHintShown = true;
          this.host.notify(TEXTS.potions.bagFull);
        }
        return true;
      }

      progress.potions += 1;
      saveProgress();

      audio.play("pickup");
      createImpactEffect(this.scene, x, y - 10, 0xff8a96, 8, 22);
      // Para as animações do frasco e do brilho antes de apagar.
      this.scene.tweens.killTweensOf([pickup.container, ...pickup.container.list]);
      pickup.container.destroy();

      this.host.notify(TEXTS.potions.picked(progress.potions, POTION_STATS.max));
      return false;
    });
  }

  private updateItems(): void {
    this.items = this.items.filter((pickup) => {
      const { x, y } = pickup.container;

      if (this.host.distanceToPlayer(x, y) > ITEM_PICKUP_RANGE) {
        return true;
      }

      grantItem(pickup.itemId);
      saveProgress();

      audio.play("fragment");
      createImpactEffect(this.scene, x, y - 14, ITEM_LOOKS[pickup.itemId].icon, 12, 36);
      this.scene.tweens.killTweensOf([pickup.container, ...pickup.container.list]);
      pickup.container.destroy();

      this.host.notify(TEXTS.equipment.obtained(TEXTS.items[pickup.itemId].name));
      this.host.onItemTaken();
      return false;
    });
  }
}
