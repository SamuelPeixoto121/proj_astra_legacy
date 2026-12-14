// Linhas de atributos de um item (para o tooltip da tela de equipamento).
// Cada linha tem o valor numérico (para comparar com o item em uso) e o texto.

import {
  AMULET_STATS,
  ARMOR_STATS,
  PLAYER_STATS,
  POTION_STATS,
  UNARMED_STATS,
  UNARMORED_STATS,
  WEAPON_STATS,
} from "../config";
import { isArmor, isWeapon } from "./equipment";
import type { EquipmentSlot, ItemId } from "../types";

export type StatKey =
  | "damage"
  | "attackInterval"
  | "defense"
  | "speed"
  | "potionHeal"
  | "rollCooldown";

export interface ItemStatLine {
  key: StatKey;
  value: number;
  /** Valores maiores são melhores? (intervalo e recarga: menor é melhor) */
  higherIsBetter: boolean;
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2).replace(/\.?0+$/, "")} s`;
}

export function formatStat(key: StatKey, value: number): string {
  switch (key) {
    case "damage":
      return `${value}`;
    case "attackInterval":
    case "rollCooldown":
      return formatSeconds(value);
    case "potionHeal":
      return `+${value}`;
    default:
      return `${value}%`;
  }
}

/** Atributos de um item (id) ou do espaço vazio (null) do tipo `slot`. */
export function getStatLines(slot: EquipmentSlot, id: ItemId | null): ItemStatLine[] {
  if (slot === "weapon") {
    const weapon = id && isWeapon(id) ? WEAPON_STATS[id] : UNARMED_STATS;

    return [
      { key: "damage", value: weapon.attackDamage, higherIsBetter: true },
      { key: "attackInterval", value: weapon.attackCooldown, higherIsBetter: false },
    ];
  }

  if (slot === "armor") {
    const armor = id && isArmor(id) ? ARMOR_STATS[id as keyof typeof ARMOR_STATS] : UNARMORED_STATS;

    return [
      { key: "defense", value: Math.round((1 - armor.damageTaken) * 100), higherIsBetter: true },
      { key: "speed", value: Math.round(armor.speed * 100), higherIsBetter: true },
    ];
  }

  const amulet =
    id && !isWeapon(id) && !isArmor(id)
      ? AMULET_STATS[id as keyof typeof AMULET_STATS]
      : { potionHeal: 1, rollCooldown: 1 };

  return [
    { key: "potionHeal", value: Math.round(POTION_STATS.heal * amulet.potionHeal), higherIsBetter: true },
    {
      key: "rollCooldown",
      value: Math.round(PLAYER_STATS.rollCooldown * amulet.rollCooldown),
      higherIsBetter: false,
    },
  ];
}
