// Testes do Novo Jogo+ (systems/difficulty.ts e startNewGamePlus em
// systems/progress.ts): multiplicadores por volta e o que é mantido.

import { beforeEach, describe, expect, it } from "vitest";
import { NEW_GAME_PLUS, createStartingEquipment } from "../../config";
import { progress, resetProgress, startNewGamePlus } from "../progress";
import {
  getEnemyDamageMultiplier,
  getEnemyHealthMultiplier,
  scaleEnemyHealth,
} from "../difficulty";

beforeEach(() => {
  resetProgress();
});

describe("multiplicadores do Novo Jogo+", () => {
  it("na primeira jogada, nada muda", () => {
    expect(getEnemyHealthMultiplier()).toBe(1);
    expect(getEnemyDamageMultiplier()).toBe(1);
    expect(scaleEnemyHealth(250)).toBe(250);
  });

  it("cada volta soma o bônus de NEW_GAME_PLUS (+50%)", () => {
    progress.newGamePlus = 1;

    expect(getEnemyHealthMultiplier()).toBe(1 + NEW_GAME_PLUS.healthPerCycle);
    expect(getEnemyDamageMultiplier()).toBe(1 + NEW_GAME_PLUS.damagePerCycle);
  });

  it("no NG+2, vida e dano dobram", () => {
    progress.newGamePlus = 2;

    expect(getEnemyHealthMultiplier()).toBe(2);
    expect(getEnemyDamageMultiplier()).toBe(2);
  });

  it("scaleEnemyHealth arredonda a vida", () => {
    progress.newGamePlus = 1;

    expect(scaleEnemyHealth(75)).toBe(113); // 112,5 → 113
    expect(scaleEnemyHealth(900)).toBe(1350);
  });
});

describe("startNewGamePlus", () => {
  it("mantém XP, itens e equipamento e recomeça a história", () => {
    progress.questStage = "complete";
    progress.xp = 700;
    progress.ownedItems = ["ironSword", "travelerTunic", "glacialBlade"];
    progress.equipped = { weapon: "glacialBlade", armor: null, amulet: null };
    progress.kaelDefeated = true;

    startNewGamePlus();

    expect(progress.xp).toBe(700);
    expect(progress.ownedItems).toContain("glacialBlade");
    expect(progress.equipped).toEqual({ weapon: "glacialBlade", armor: null, amulet: null });
    expect(progress.questStage).toBe("talk");
    expect(progress.kaelDefeated).toBe(false);
  });

  it("aumenta a volta em 1 a cada vez", () => {
    startNewGamePlus();
    expect(progress.newGamePlus).toBe(1);

    startNewGamePlus();
    expect(progress.newGamePlus).toBe(2);
  });

  it("os itens mantidos são cópias (não ficam ligados ao progresso antigo)", () => {
    const items = progress.ownedItems;

    startNewGamePlus();
    items.push("dragonHeart");

    expect(progress.ownedItems).not.toContain("dragonHeart");
    expect(progress.equipped).toEqual(createStartingEquipment());
  });
});
