// Testes do sistema de níveis (systems/leveling.ts).
// Cada teste chama resetProgress() antes, para começar sempre do zero
// (o XP fica em `progress`, que é compartilhado entre os testes).

import { beforeEach, describe, expect, it } from "vitest";
import { LEVEL_STATS, PLAYER_STATS } from "../../config";
import { resetProgress, progress } from "../progress";
import {
  gainXp,
  getDamageMultiplier,
  getLevel,
  getLevelProgress,
  getMaxHealth,
  levelForXp,
  MAX_LEVEL,
} from "../leveling";

describe("leveling", () => {
  beforeEach(() => {
    resetProgress();
  });

  it("começa no nível 1 com 0 de XP", () => {
    expect(getLevel()).toBe(1);
  });

  it("MAX_LEVEL bate com o tamanho de LEVEL_STATS.totalXp", () => {
    expect(MAX_LEVEL).toBe(LEVEL_STATS.totalXp.length);
  });

  it("levelForXp devolve o nível exato em cada degrau de totalXp", () => {
    LEVEL_STATS.totalXp.forEach((xpNecessario, indice) => {
      const nivelEsperado = indice + 1;
      expect(levelForXp(xpNecessario)).toBe(nivelEsperado);
    });
  });

  it("levelForXp não sobe de nível com 1 de XP a menos que o necessário", () => {
    const segundoDegrau = LEVEL_STATS.totalXp[1];
    expect(levelForXp(segundoDegrau - 1)).toBe(1);
  });

  it("gainXp soma o XP e devolve quantos níveis subiu", () => {
    const subiu = gainXp(LEVEL_STATS.totalXp[1]);
    expect(subiu).toBe(1);
    expect(getLevel()).toBe(2);
  });

  it("gainXp devolve 0 quando não é o bastante para subir de nível", () => {
    const subiu = gainXp(1);
    expect(subiu).toBe(0);
    expect(getLevel()).toBe(1);
  });

  it("gainXp soma vários níveis de uma vez quando o XP é alto", () => {
    const subiu = gainXp(LEVEL_STATS.totalXp[3]);
    expect(subiu).toBe(3);
    expect(getLevel()).toBe(4);
  });

  it("não ultrapassa o XP do nível máximo", () => {
    gainXp(999999);
    expect(getLevel()).toBe(MAX_LEVEL);

    const xpNoMaximo = progress.xp;
    gainXp(100);
    expect(progress.xp).toBe(xpNoMaximo);
  });

  it("getMaxHealth cresce healthPerLevel a cada nível", () => {
    expect(getMaxHealth(1)).toBe(PLAYER_STATS.maxHealth);
    expect(getMaxHealth(2)).toBe(
      PLAYER_STATS.maxHealth + LEVEL_STATS.healthPerLevel,
    );
  });

  it("getDamageMultiplier é 1 no nível 1 e cresce com o nível", () => {
    expect(getDamageMultiplier(1)).toBe(1);
    expect(getDamageMultiplier(2)).toBeCloseTo(
      1 + LEVEL_STATS.damagePerLevel,
    );
  });

  it("getLevelProgress mostra o que falta para o próximo nível", () => {
    gainXp(5);
    const prog = getLevelProgress();
    expect(prog.level).toBe(1);
    expect(prog.current).toBe(5);
    expect(prog.needed).toBe(LEVEL_STATS.totalXp[1]);
  });

  it("getLevelProgress mostra 0/0 no nível máximo", () => {
    gainXp(999999);
    const prog = getLevelProgress();
    expect(prog.level).toBe(MAX_LEVEL);
    expect(prog.current).toBe(0);
    expect(prog.needed).toBe(0);
  });
});