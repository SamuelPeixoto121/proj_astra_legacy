// Dificuldade do Novo Jogo+: quanto mais voltas, mais fortes os inimigos.
// Aplicado em dois pontos só: a vida ao criar inimigos/chefes
// (spawnEnemy, createBoss) e o dano recebido (AreaScene.damagePlayer).
// Números em NEW_GAME_PLUS (config.ts).

import { NEW_GAME_PLUS } from "../config";
import { progress } from "./progress";

/** Multiplicador da vida de inimigos e chefes (1 = primeira jogada). */
export function getEnemyHealthMultiplier(): number {
  return 1 + NEW_GAME_PLUS.healthPerCycle * progress.newGamePlus;
}

/** Multiplicador do dano que o herói recebe (1 = primeira jogada). */
export function getEnemyDamageMultiplier(): number {
  return 1 + NEW_GAME_PLUS.damagePerCycle * progress.newGamePlus;
}

/** Vida máxima de um inimigo ou chefe nesta volta. */
export function scaleEnemyHealth(maxHealth: number): number {
  return Math.round(maxHealth * getEnemyHealthMultiplier());
}
