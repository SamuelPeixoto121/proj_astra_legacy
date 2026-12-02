// Testes dos equipamentos (systems/equipment.ts): atributos finais do
// herói, espaços vazios, bônus de nível e como os itens são dados/equipados.

import { beforeEach, describe, expect, it } from "vitest";
import {
  AMULET_STATS,
  ARMOR_STATS,
  LEVEL_STATS,
  PLAYER_STATS,
  POTION_STATS,
  UNARMED_STATS,
  UNARMORED_STATS,
  WEAPON_STATS,
} from "../../config";
import { ITEM_IDS } from "../../types";
import { progress, resetProgress } from "../progress";
import {
  equipItem,
  getHeroStats,
  getItemSlot,
  getOwnedItemsForSlot,
  grantItem,
  ownsItem,
  unequipSlot,
} from "../equipment";

beforeEach(() => {
  resetProgress();
});

describe("getHeroStats", () => {
  it("jogo novo: espada de ferro, túnica e vida base", () => {
    const stats = getHeroStats();

    expect(stats.attackDamage).toBe(WEAPON_STATS.ironSword.attackDamage);
    expect(stats.attackCooldown).toBe(WEAPON_STATS.ironSword.attackCooldown);
    expect(stats.damageTaken).toBe(ARMOR_STATS.travelerTunic.damageTaken);
    expect(stats.maxHealth).toBe(PLAYER_STATS.maxHealth);
  });

  it("sem arma, o herói luta no soco", () => {
    unequipSlot("weapon");
    const stats = getHeroStats();

    expect(stats.attackDamage).toBe(UNARMED_STATS.attackDamage);
    expect(stats.attackCooldown).toBe(UNARMED_STATS.attackCooldown);
  });

  it("sem armadura, recebe mais dano e anda mais rápido", () => {
    unequipSlot("armor");
    const stats = getHeroStats();

    expect(stats.damageTaken).toBe(UNARMORED_STATS.damageTaken);
    expect(stats.speed).toBeCloseTo(PLAYER_STATS.speed * UNARMORED_STATS.speed);
  });

  it("o nível aumenta o dano da arma (arredondado)", () => {
    progress.xp = LEVEL_STATS.totalXp[9]; // nível 10: +36%

    expect(getHeroStats().attackDamage).toBe(
      Math.round(WEAPON_STATS.ironSword.attackDamage * 1.36),
    );
  });

  it("o amuleto melhora a poção e a recarga do rolamento", () => {
    grantItem("swampAmulet");
    const stats = getHeroStats();
    const amulet = AMULET_STATS.swampAmulet;

    expect(stats.potionHeal).toBe(Math.round(POTION_STATS.heal * amulet.potionHeal));
    expect(stats.rollCooldown).toBeCloseTo(PLAYER_STATS.rollCooldown * amulet.rollCooldown);
  });

  it("calcular com outro equipamento (comparação) não muda o progresso", () => {
    const before = { ...progress.equipped };
    const stats = getHeroStats({ weapon: "glacialBlade", armor: null, amulet: null });

    expect(stats.attackDamage).toBe(WEAPON_STATS.glacialBlade.attackDamage);
    expect(progress.equipped).toEqual(before);
  });
});

describe("espaços dos itens", () => {
  it("cada item vai para o espaço certo", () => {
    expect(getItemSlot("ironSword")).toBe("weapon");
    expect(getItemSlot("glacialBlade")).toBe("weapon");
    expect(getItemSlot("stoneArmor")).toBe("armor");
    expect(getItemSlot("emberMantle")).toBe("armor");
    expect(getItemSlot("swampAmulet")).toBe("amulet");
    expect(getItemSlot("dragonHeart")).toBe("amulet");
  });

  it("todos os itens têm um espaço", () => {
    for (const id of ITEM_IDS) {
      expect(["weapon", "armor", "amulet"]).toContain(getItemSlot(id));
    }
  });
});

describe("dar e equipar itens", () => {
  it("grantItem dá o item e já o equipa", () => {
    grantItem("stoneArmor");

    expect(ownsItem("stoneArmor")).toBe(true);
    expect(progress.equipped.armor).toBe("stoneArmor");
  });

  it("grantItem não duplica um item que o herói já tem", () => {
    grantItem("ironSword");
    grantItem("ironSword");

    expect(progress.ownedItems.filter((id) => id === "ironSword")).toHaveLength(1);
  });

  it("equipItem troca só o espaço do item", () => {
    grantItem("corruptedBlade");
    equipItem("ironSword");

    expect(progress.equipped.weapon).toBe("ironSword");
    expect(progress.equipped.armor).toBe("travelerTunic");
  });

  it("getOwnedItemsForSlot lista só os itens daquele espaço", () => {
    grantItem("corruptedBlade");
    grantItem("stoneArmor");

    expect(getOwnedItemsForSlot("weapon")).toEqual(["ironSword", "corruptedBlade"]);
    expect(getOwnedItemsForSlot("amulet")).toEqual([]);
  });
});
