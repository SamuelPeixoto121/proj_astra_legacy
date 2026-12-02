// Testes dos níveis do herói (systems/leveling.ts).
// Os números esperados vêm de LEVEL_STATS (config.ts): se a curva mudar,
// os testes que usam valores fixos mostram exatamente o que mudou.

import { beforeEach, describe, expect, it } from "vitest";
import { LEVEL_STATS, PLAYER_STATS } from "../../config";
import { progress, resetProgress } from "../progress";
import {
  MAX_LEVEL,
  gainXp,
  getDamageMultiplier,
  getLevel,
  getLevelProgress,
  getMaxHealth,
  levelForXp,
} from "../leveling";

const MAX_XP = LEVEL_STATS.totalXp[LEVEL_STATS.totalXp.length - 1];

beforeEach(() => {
  resetProgress();
});

describe("levelForXp", () => {
  it("começa no nível 1 com 0 de XP", () => {
    expect(levelForXp(0)).toBe(1);
  });

  it("sobe exatamente ao alcançar o XP do próximo nível", () => {
    const nextLevelXp = LEVEL_STATS.totalXp[1];

    expect(levelForXp(nextLevelXp - 1)).toBe(1);
    expect(levelForXp(nextLevelXp)).toBe(2);
  });

  it("cada valor de totalXp corresponde ao seu nível", () => {
    LEVEL_STATS.totalXp.forEach((xp, index) => {
      expect(levelForXp(xp)).toBe(index + 1);
    });
  });

  it("não passa do nível máximo (10)", () => {
    expect(MAX_LEVEL).toBe(10);
    expect(levelForXp(MAX_XP * 5)).toBe(MAX_LEVEL);
  });
});

describe("vida e dano por nível", () => {
  it("nível 1 tem a vida base e nenhum bônus de dano", () => {
    expect(getMaxHealth(1)).toBe(PLAYER_STATS.maxHealth);
    expect(getDamageMultiplier(1)).toBe(1);
  });

  it("nível 10 tem +90 de vida e +36% de dano", () => {
    expect(getMaxHealth(10)).toBe(PLAYER_STATS.maxHealth + 90);
    expect(getDamageMultiplier(10)).toBeCloseTo(1.36);
  });

  it("sem argumento, usa o nível atual do progresso", () => {
    progress.xp = LEVEL_STATS.totalXp[2];

    expect(getLevel()).toBe(3);
    expect(getMaxHealth()).toBe(getMaxHealth(3));
  });
});

describe("gainXp", () => {
  it("devolve 0 quando não sobe de nível", () => {
    expect(gainXp(1)).toBe(0);
    expect(progress.xp).toBe(1);
  });

  it("devolve quantos níveis subiu de uma vez", () => {
    expect(gainXp(LEVEL_STATS.totalXp[2])).toBe(2);
    expect(getLevel()).toBe(3);
  });

  it("o XP para no máximo, mesmo ganhando muito", () => {
    gainXp(MAX_XP * 3);

    expect(progress.xp).toBe(MAX_XP);
    expect(gainXp(100)).toBe(0);
  });
});

describe("getLevelProgress", () => {
  it("mostra quanto falta no nível atual", () => {
    const [, level2, level3] = LEVEL_STATS.totalXp;
    progress.xp = level2 + 5;

    expect(getLevelProgress()).toEqual({
      level: 2,
      current: 5,
      needed: level3 - level2,
    });
  });

  it("no nível máximo, needed é 0 (barra cheia)", () => {
    progress.xp = MAX_XP;

    expect(getLevelProgress()).toEqual({
      level: MAX_LEVEL,
      current: 0,
      needed: 0,
    });
  });
});
