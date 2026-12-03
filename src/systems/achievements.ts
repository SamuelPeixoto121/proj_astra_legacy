// Conquistas: desafios que ficam guardados para sempre no navegador,
// separados do save (como o idioma em preferences.ts). Começar um jogo novo
// ou um Novo Jogo+ não apaga nada.
//
// Quem desbloqueia é a cena (AreaScene.unlockAchievement), que também mostra
// o aviso na tela. Os nomes e descrições ficam em TEXTS.achievements.
//
// Para criar uma conquista nova:
// 1. adicione o nome em ACHIEVEMENT_IDS abaixo;
// 2. adicione o nome e a descrição em i18n/texts.ts (TEXTS.achievements.list);
// 3. chame this.unlockAchievement("nome") no momento certo.

import { ACHIEVEMENT_GOALS } from "../config";

/** Na ordem em que aparecem na lista. */
export const ACHIEVEMENT_IDS = [
  "firstDuel",
  "torchbearer",
  "mirror",
  "chainReaction",
  "ironFists",
  "untouchable",
  "noPotions",
  "veteran",
  "fullArsenal",
  "legend",
  "beyondLegend",
  "arenaChampion",
  "arenaNoPotions",
] as const;

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

interface AchievementState {
  unlocked: AchievementId[];
  /** Projéteis rebatidos até agora (para "Espelho"). */
  deflects: number;
}

const STORAGE_KEY = "astra-legacy:achievements";

function isAchievementId(value: unknown): value is AchievementId {
  return (ACHIEVEMENT_IDS as readonly unknown[]).includes(value);
}

/** Lê o que está guardado; qualquer coisa estranha é descartada. */
function readState(): AchievementState {
  const empty: AchievementState = { unlocked: [], deflects: 0 };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return empty;
    }

    const data: unknown = JSON.parse(raw);

    if (typeof data !== "object" || data === null) {
      return empty;
    }

    const { unlocked, deflects } = data as Record<string, unknown>;

    return {
      unlocked: Array.isArray(unlocked)
        ? [...new Set(unlocked.filter(isAchievementId))]
        : [],
      deflects:
        typeof deflects === "number" && Number.isFinite(deflects) && deflects > 0
          ? Math.floor(deflects)
          : 0,
    };
  } catch {
    return empty;
  }
}

const state = readState();

function writeState(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Armazenamento bloqueado: as conquistas valem só nesta sessão.
  }
}

export function isAchievementUnlocked(id: AchievementId): boolean {
  return state.unlocked.includes(id);
}

export function countUnlockedAchievements(): number {
  return state.unlocked.length;
}

/** Desbloqueia. Devolve true só na primeira vez (para mostrar o aviso). */
export function unlockAchievementId(id: AchievementId): boolean {
  if (isAchievementUnlocked(id)) {
    return false;
  }

  state.unlocked.push(id);
  writeState();
  return true;
}

/** Projéteis rebatidos até agora (no máximo a meta, para a lista). */
export function getDeflectCount(): number {
  return Math.min(state.deflects, ACHIEVEMENT_GOALS.deflects);
}

/** Soma projéteis rebatidos. Devolve true quando "Espelho" deve desbloquear. */
export function addDeflects(amount: number): boolean {
  if (isAchievementUnlocked("mirror")) {
    return false;
  }

  state.deflects += amount;
  writeState();

  return state.deflects >= ACHIEVEMENT_GOALS.deflects;
}
