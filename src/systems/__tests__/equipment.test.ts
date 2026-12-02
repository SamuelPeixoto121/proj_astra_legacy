// Testes do sistema de equipamento (systems/equipment.ts).

import { beforeEach, describe, expect, it } from "vitest";
import {
  ARMOR_STATS,
  POTION_STATS,
  UNARMED_STATS,
  UNARMORED_STATS,
  WEAPON_STATS,
} from "../../config";
import { resetProgress, progress } from "../progress";
import {
  equipItem,
  getEquippedItem,
  getHeroStats,
  getItemSlot,
  getOwnedItemsForSlot,
  grantItem,
  isAmulet,
  isArmor,
  isWeapon,
  ownsItem,
  unequipSlot,
} from "../equipment";

describe("equipment", () => {
  beforeEach(() => {
    resetProgress();
  });

  it("classifica cada item no espaço certo", () => {
    expect(isWeapon("ironSword")).toBe(true);
    expect(isArmor("stoneArmor")).toBe(true);
    expect(isAmulet("swampAmulet")).toBe(true);

    expect(getItemSlot("corruptedBlade")).toBe("weapon");
    expect(getItemSlot("emberMantle")).toBe("armor");
    expect(getItemSlot("dragonHeart")).toBe("amulet");
  });

  it("começa com a espada de ferro e a túnica de viajante equipadas", () => {
    expect(ownsItem("ironSword")).toBe(true);
    expect(ownsItem("travelerTunic")).toBe(true);
    expect(getEquippedItem("weapon")).toBe("ironSword");
    expect(getEquippedItem("armor")).toBe("travelerTunic");
    expect(getEquippedItem("amulet")).toBeNull();
  });

  it("grantItem dá o item e já o equipa", () => {
    grantItem("glacialBlade");
    expect(ownsItem("glacialBlade")).toBe(true);
    expect(getEquippedItem("weapon")).toBe("glacialBlade");
  });

  it("grantItem não duplica o item na lista ao chamar de novo", () => {
    grantItem("glacialBlade");
    grantItem("glacialBlade");
    const vezes = progress.ownedItems.filter((id) => id === "glacialBlade").length;
    expect(vezes).toBe(1);
  });

  it("equipItem só troca o item em uso, sem repetir na lista de posse", () => {
    grantItem("corruptedBlade");
    equipItem("ironSword");
    expect(getEquippedItem("weapon")).toBe("ironSword");
    expect(ownsItem("corruptedBlade")).toBe(true);
  });

  it("unequipSlot deixa o espaço vazio", () => {
    unequipSlot("weapon");
    expect(getEquippedItem("weapon")).toBeNull();
    unequipSlot("armor");
    expect(getEquippedItem("armor")).toBeNull();
  });

  it("getOwnedItemsForSlot só lista os itens daquele espaço", () => {
    grantItem("glacialBlade");
    grantItem("stoneArmor");
    const armas = getOwnedItemsForSlot("weapon");
    expect(armas).toContain("ironSword");
    expect(armas).toContain("glacialBlade");
    expect(armas).not.toContain("stoneArmor");
  });

  it("getHeroStats usa os números da arma e armadura equipadas", () => {
    const stats = getHeroStats();
    expect(stats.attackDamage).toBe(WEAPON_STATS.ironSword.attackDamage);
    expect(stats.attackCooldown).toBe(WEAPON_STATS.ironSword.attackCooldown);
    expect(stats.damageTaken).toBe(ARMOR_STATS.travelerTunic.damageTaken);
  });

  it("getHeroStats usa soco e sem armadura quando os espaços estão vazios", () => {
    unequipSlot("weapon");
    unequipSlot("armor");
    const stats = getHeroStats();
    expect(stats.attackDamage).toBe(UNARMED_STATS.attackDamage);
    expect(stats.attackCooldown).toBe(UNARMED_STATS.attackCooldown);
    expect(stats.damageTaken).toBe(UNARMORED_STATS.damageTaken);
  });

  it("getHeroStats sem amuleto usa a cura normal da poção", () => {
    const stats = getHeroStats();
    expect(stats.potionHeal).toBe(POTION_STATS.heal);
  });

  it("getHeroStats aceita um equipamento diferente do atual (comparação na tela)", () => {
    const comEspadaCorrompida = getHeroStats({
      weapon: "corruptedBlade",
      armor: "travelerTunic",
      amulet: null,
    });
    expect(comEspadaCorrompida.attackDamage).toBeGreaterThan(
      getHeroStats().attackDamage,
    );
  });
});