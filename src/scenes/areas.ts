// Ligação entre as áreas do jogo e as cenas do Phaser.

import type Phaser from "phaser";
import { CHECKPOINTS } from "../config";
import { TEXTS } from "../i18n/texts";
import { loadProgress, progress, resetProgress } from "../systems/progress";
import { getHeroStats } from "../systems/equipment";
import { endArenaRun, getArenaBoss, startArenaRun } from "../systems/arena";
import { wakeLeaderboard } from "../systems/leaderboard";
import type { AreaId } from "../types";

/** Nome (chave) da cena da tela inicial. */
export const TITLE_SCENE_KEY = "TitleScene";

/** Nome (chave) da cena do menu de pausa. */
export const PAUSE_SCENE_KEY = "PauseScene";

/** Nome (chave) da cena da tela de equipamento (Tab). */
export const EQUIPMENT_SCENE_KEY = "EquipmentScene";

/** Nome (chave) da cena do final do jogo (desfecho e créditos). */
export const ENDING_SCENE_KEY = "EndingScene";

/** Nome (chave) da cena do resultado da Arena. */
export const ARENA_RESULT_SCENE_KEY = "ArenaResultScene";

/** Nome (chave) da cena de cada área. */
export const AREA_SCENE_KEYS: Record<AreaId, string> = {
  forest: "ForestScene",
  ruins: "RuinsScene",
  swamp: "SwampScene",
  peaks: "PeaksScene",
  volcano: "VolcanoScene",
  graveyard: "GraveyardScene",
  citadel: "CitadelScene",
  hoard: "HoardScene",
};

/**
 * Carrega o save e abre a área do último checkpoint.
 * Sem save, começa um jogo novo na Floresta.
 * Usado no "Continuar" da tela inicial e ao apertar R depois de uma derrota
 * ou vitória.
 */
export function startFromSave(scene: Phaser.Scene): void {
  // Saindo da Arena: o salvamento volta a funcionar.
  endArenaRun();

  const loaded = loadProgress();

  if (!loaded) {
    resetProgress();
  }

  const area = CHECKPOINTS[progress.checkpointId].area;

  scene.scene.start(AREA_SCENE_KEYS[area], {
    statusMessage: loaded ? TEXTS.save.progressLoaded : undefined,
  });
}

/**
 * Começa uma tentativa na Arena com o nível e o equipamento do save e abre
 * a área do primeiro chefe. Usado na tela inicial e no "Tentar de novo".
 */
export function startArena(scene: Phaser.Scene): void {
  // Se havia uma tentativa, o progresso volta a ser o do save antes.
  endArenaRun();

  if (!loadProgress()) {
    resetProgress();
  }

  startArenaRun(getHeroStats().maxHealth);
  // A API do placar pode estar "dormindo": acorda já, durante a luta.
  wakeLeaderboard();
  scene.scene.start(AREA_SCENE_KEYS[getArenaBoss().area]);
}
