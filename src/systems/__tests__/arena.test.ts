// Testes do Modo Arena (systems/arena.ts): ordem dos chefes, cura entre
// lutas, progresso montado para cada luta e fim da tentativa.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ARENA, POTION_STATS } from "../../config";
import { progress, resetProgress } from "../progress";
import {
  ARENA_BOSSES,
  addArenaTime,
  advanceArena,
  countArenaPotion,
  endArenaRun,
  getArenaBoss,
  getArenaDefeatedCount,
  getArenaPlayerHealth,
  getArenaPotionsUsed,
  getArenaTime,
  healBetweenBosses,
  isArenaActive,
  startArenaRun,
} from "../arena";

describe("arena", () => {
  beforeEach(() => {
    resetProgress();
  });

  afterEach(() => {
    endArenaRun();
  });

  it("tem os 7 chefes, cada um com um lugar para o herói aparecer", () => {
    expect(ARENA_BOSSES).toHaveLength(7);

    for (const boss of ARENA_BOSSES) {
      expect(ARENA.spawns).toHaveProperty(boss.area);
    }
  });

  it("healBetweenBosses recupera healBetween da vida máxima", () => {
    const max = 200;
    const cura = Math.round(max * ARENA.healBetween);

    expect(healBetweenBosses(50, max)).toBe(50 + cura);
  });

  it("healBetweenBosses não passa da vida máxima", () => {
    expect(healBetweenBosses(190, 200)).toBe(200);
  });

  it("startArenaRun começa no primeiro chefe, com poções cheias e dificuldade normal", () => {
    progress.newGamePlus = 2;
    progress.potions = 0;

    startArenaRun(150);

    expect(isArenaActive()).toBe(true);
    expect(getArenaDefeatedCount()).toBe(0);
    expect(getArenaBoss().id).toBe("kael");
    expect(progress.questStage).toBe(ARENA_BOSSES[0].stage);
    expect(progress.newGamePlus).toBe(0);
    expect(progress.potions).toBe(POTION_STATS.max);
    expect(getArenaPlayerHealth(150)).toBe(150);
  });

  it("a primeira luta deixa Kael pronto para aparecer", () => {
    startArenaRun(100);

    expect(progress.kaelUnlocked).toBe(true);
    expect(progress.kaelDefeated).toBe(false);
  });

  it("advanceArena passa ao próximo chefe e leva a vida com a cura", () => {
    startArenaRun(100);

    expect(advanceArena(40, 100)).toBe(true);
    expect(getArenaDefeatedCount()).toBe(1);
    expect(getArenaBoss()).toEqual(ARENA_BOSSES[1]);
    expect(progress.questStage).toBe(ARENA_BOSSES[1].stage);
    expect(getArenaPlayerHealth(100)).toBe(healBetweenBosses(40, 100));
  });

  it("advanceArena devolve false depois do último chefe (Arena vencida)", () => {
    startArenaRun(100);

    for (let i = 0; i < ARENA_BOSSES.length - 1; i++) {
      expect(advanceArena(100, 100)).toBe(true);
    }

    expect(advanceArena(100, 100)).toBe(false);
    expect(getArenaDefeatedCount()).toBe(ARENA_BOSSES.length);
  });

  it("o cronômetro começa em zero e soma o tempo de cada quadro", () => {
    startArenaRun(100);
    expect(getArenaTime()).toBe(0);

    addArenaTime(16);
    addArenaTime(17);
    expect(getArenaTime()).toBe(33);
  });

  it("o cronômetro ignora tempo negativo e zera numa tentativa nova", () => {
    startArenaRun(100);
    addArenaTime(500);
    addArenaTime(-100);
    expect(getArenaTime()).toBe(500);

    startArenaRun(100);
    expect(getArenaTime()).toBe(0);
  });

  it("conta as poções bebidas e zera numa tentativa nova", () => {
    startArenaRun(100);
    expect(getArenaPotionsUsed()).toBe(0);

    countArenaPotion();
    countArenaPotion();
    expect(getArenaPotionsUsed()).toBe(2);

    startArenaRun(100);
    expect(getArenaPotionsUsed()).toBe(0);
  });

  it("fora da Arena, beber poção não conta", () => {
    startArenaRun(100);
    endArenaRun();

    countArenaPotion();
    expect(getArenaPotionsUsed()).toBe(0);
  });

  it("endArenaRun encerra a tentativa", () => {
    startArenaRun(100);
    endArenaRun();

    expect(isArenaActive()).toBe(false);
  });
});
