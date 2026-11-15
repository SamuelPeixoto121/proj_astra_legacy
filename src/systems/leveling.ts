// Níveis do herói. O save guarda só o XP total (progress.xp); o nível, a
// vida máxima e o bônus de dano são calculados a partir dele.
// Números em LEVEL_STATS (config.ts); o XP de cada inimigo/chefe fica nos
// atributos dele (campo `xp`).

import { LEVEL_STATS, PLAYER_STATS } from "../config";
import { progress } from "./progress";

const { totalXp, healthPerLevel, damagePerLevel } = LEVEL_STATS;

export const MAX_LEVEL = totalXp.length;

/** XP que basta para o nível máximo (o XP não passa disso). */
const MAX_XP = totalXp[MAX_LEVEL - 1];

/** Nível correspondente a um XP total. */
export function levelForXp(xp: number): number {
  let level = 1;

  while (level < MAX_LEVEL && xp >= totalXp[level]) {
    level += 1;
  }

  return level;
}

export function getLevel(): number {
  return levelForXp(progress.xp);
}

/** Vida máxima do herói num nível. */
export function getMaxHealth(level: number = getLevel()): number {
  return PLAYER_STATS.maxHealth + healthPerLevel * (level - 1);
}

/** Multiplicador do dano num nível (1.08 = 8% a mais). */
export function getDamageMultiplier(level: number = getLevel()): number {
  return 1 + damagePerLevel * (level - 1);
}

/**
 * Quanto falta no nível atual, para a barra de XP:
 * `current` de `needed` (needed = 0 no nível máximo).
 */
export function getLevelProgress(): {
  level: number;
  current: number;
  needed: number;
} {
  const level = getLevel();

  if (level >= MAX_LEVEL) {
    return { level, current: 0, needed: 0 };
  }

  const start = totalXp[level - 1];

  return {
    level,
    current: progress.xp - start,
    needed: totalXp[level] - start,
  };
}

/** Soma XP ao herói. Devolve quantos níveis ele subiu (0 se nenhum). */
export function gainXp(amount: number): number {
  const before = getLevel();

  progress.xp = Math.min(MAX_XP, progress.xp + amount);

  return getLevel() - before;
}
