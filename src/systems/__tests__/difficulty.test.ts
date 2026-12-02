// Testes da dificuldade do Novo Jogo+ (systems/difficulty.ts).

import { beforeEach, describe, expect, it } from "vitest";
import { NEW_GAME_PLUS } from "../../config";
import { resetProgress, progress, startNewGamePlus } from "../progress";
import {
  getEnemyDamageMultiplier,
  getEnemyHealthMultiplier,
  scaleEnemyHealth,
} from "../difficulty";

describe("difficulty (Novo Jogo+)", () => {
  beforeEach(() => {
    resetProgress();
  });

  it("na primeira jogada os multiplicadores são 1 (sem alteração)", () => {
    expect(progress.newGamePlus).toBe(0);
    expect(getEnemyHealthMultiplier()).toBe(1);
    expect(getEnemyDamageMultiplier()).toBe(1);
  });

  it("scaleEnemyHealth não muda a vida na primeira jogada", () => {
    expect(scaleEnemyHealth(400)).toBe(400);
  });

  it("cada volta do Novo Jogo+ aumenta vida e dano dos inimigos", () => {
    startNewGamePlus();
    expect(progress.newGamePlus).toBe(1);
    expect(getEnemyHealthMultiplier()).toBeCloseTo(
      1 + NEW_GAME_PLUS.healthPerCycle,
    );
    expect(getEnemyDamageMultiplier()).toBeCloseTo(
      1 + NEW_GAME_PLUS.damagePerCycle,
    );
  });

  it("o aumento acumula a cada volta nova", () => {
    startNewGamePlus();
    startNewGamePlus();
    expect(progress.newGamePlus).toBe(2);
    expect(getEnemyHealthMultiplier()).toBeCloseTo(
      1 + NEW_GAME_PLUS.healthPerCycle * 2,
    );
  });

  it("scaleEnemyHealth arredonda o resultado", () => {
    startNewGamePlus();
    const vida = scaleEnemyHealth(401);
    expect(Number.isInteger(vida)).toBe(true);
  });
});