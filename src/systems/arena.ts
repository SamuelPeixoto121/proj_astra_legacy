// Modo Arena: os 7 chefes em sequência, fora da história.
//
// A Arena não tem cena própria: cada luta acontece na cena da área do chefe
// (ForestScene, RuinsScene...), que já tem todo o comportamento dele. Para
// isso, o progresso é colocado na etapa da história em que o chefe está
// vivo (ARENA_BOSSES[].stage) e o herói aparece perto dele (ARENA.spawns).
// Enquanto a Arena dura, nada vai para o save (setSavingSuspended); ao
// terminar, o progresso volta a ser o do save (endArenaRun).
//
// A cena-base (AreaScene) consulta isArenaActive() para: tirar os inimigos
// comuns, não dar itens/poções/XP, ignorar saídas e Pedras Astrais e, ao
// vencer o chefe, ir para o próximo (advanceArena).

import { ARENA, POTION_STATS } from "../config";
import type { AreaId, QuestStage } from "../types";
import {
  loadProgress,
  progress,
  resetProgress,
  setSavingSuspended,
} from "./progress";

/** Chave do chefe em TEXTS.bosses (para o nome). */
export type ArenaBossId =
  | "kael"
  | "sentinel"
  | "witch"
  | "colossus"
  | "herald"
  | "dragonKnight"
  | "ignis";

export interface ArenaBoss {
  id: ArenaBossId;
  area: AreaId;
  /** Etapa da história em que o chefe está vivo e esperando o herói. */
  stage: QuestStage;
}

/** Os chefes na ordem da Arena (a mesma da história). */
export const ARENA_BOSSES: readonly ArenaBoss[] = [
  { id: "kael", area: "forest", stage: "boss" },
  { id: "sentinel", area: "ruins", stage: "guardian" },
  { id: "witch", area: "swamp", stage: "witch" },
  { id: "colossus", area: "peaks", stage: "winter" },
  { id: "herald", area: "volcano", stage: "herald" },
  { id: "dragonKnight", area: "graveyard", stage: "knight" },
  { id: "ignis", area: "hoard", stage: "ignis" },
];

interface ArenaRun {
  active: boolean;
  /** Posição do chefe atual em ARENA_BOSSES (= chefes já derrotados). */
  index: number;
  /** Vida do herói levada de uma luta para a próxima. */
  playerHealth: number;
  /** Cronômetro: tempo de luta somado até agora (ms). */
  elapsedMs: number;
  /** Poções bebidas na tentativa (conquista "Sangue Frio"). */
  potionsUsed: number;
}

const run: ArenaRun = {
  active: false,
  index: 0,
  playerHealth: 0,
  elapsedMs: 0,
  potionsUsed: 0,
};

export function isArenaActive(): boolean {
  return run.active;
}

export function getArenaBoss(): ArenaBoss {
  return ARENA_BOSSES[Math.min(run.index, ARENA_BOSSES.length - 1)];
}

/** Quantos chefes já foram derrotados nesta tentativa. */
export function getArenaDefeatedCount(): number {
  return run.index;
}

/**
 * Soma tempo ao cronômetro. A cena chama a cada quadro, só durante a luta
 * (pausa, inventário e a transição entre chefes não contam).
 */
export function addArenaTime(deltaMs: number): void {
  if (run.active && deltaMs > 0) {
    run.elapsedMs += deltaMs;
  }
}

/** Tempo de luta da tentativa atual (ms). */
export function getArenaTime(): number {
  return run.elapsedMs;
}

/** Conta uma poção bebida durante a Arena. */
export function countArenaPotion(): void {
  if (run.active) {
    run.potionsUsed += 1;
  }
}

/** Poções bebidas na tentativa atual. */
export function getArenaPotionsUsed(): number {
  return run.potionsUsed;
}

/** Vida com que o herói começa a luta atual. */
export function getArenaPlayerHealth(maxHealth: number): number {
  return Math.min(run.playerHealth, maxHealth);
}

/** Vida depois de vencer um chefe: recupera ARENA.healBetween da máxima. */
export function healBetweenBosses(health: number, maxHealth: number): number {
  return Math.min(maxHealth, health + Math.round(maxHealth * ARENA.healBetween));
}

/** Arruma o progresso para a luta com o chefe atual. */
function prepareArenaBoss(): void {
  const boss = getArenaBoss();

  progress.questStage = boss.stage;

  // Kael só aparece depois do Ancião e do lobo (ForestScene).
  progress.elderTalked = true;
  progress.wolfDefeated = true;
  progress.kaelUnlocked = true;
  progress.kaelDefeated = false;
}

/**
 * Começa uma tentativa com o progresso atual (nível e equipamento do save).
 * Poções cheias e dificuldade normal. Depois, abra a cena de getArenaBoss().
 */
export function startArenaRun(maxHealth: number): void {
  setSavingSuspended(true);

  run.active = true;
  run.index = 0;
  run.playerHealth = maxHealth;
  run.elapsedMs = 0;
  run.potionsUsed = 0;

  progress.newGamePlus = 0;
  progress.potions = POTION_STATS.max;

  prepareArenaBoss();
}

/**
 * Chefe vencido: guarda a vida (com a cura entre lutas) e passa ao próximo.
 * Devolve true se ainda há chefe pela frente; false se a Arena foi vencida.
 */
export function advanceArena(health: number, maxHealth: number): boolean {
  run.index += 1;
  run.playerHealth = healBetweenBosses(health, maxHealth);

  if (run.index >= ARENA_BOSSES.length) {
    return false;
  }

  prepareArenaBoss();
  return true;
}

/** Encerra a tentativa e volta o progresso ao que está no save. */
export function endArenaRun(): void {
  if (!run.active) {
    return;
  }

  run.active = false;
  setSavingSuspended(false);

  if (!loadProgress()) {
    resetProgress();
  }
}
