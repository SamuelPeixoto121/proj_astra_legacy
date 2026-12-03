// Recorde da Arena: a melhor tentativa, guardada no navegador separada do
// save (como as conquistas em achievements.ts). Começar um jogo novo não
// apaga o recorde.
//
// O formato (ArenaRecord) é o mesmo que o placar online vai receber:
// tempo em milissegundos, chefes derrotados e a data.

const STORAGE_KEY = "astra-legacy:arena-record";

export interface ArenaRecord {
  /** Tempo de luta, em milissegundos (sem pausas nem transições). */
  timeMs: number;
  /** Quantos chefes foram derrotados (7 = Arena vencida). */
  defeated: number;
  /** Quando a tentativa terminou (ISO 8601, ex.: "2026-12-03T14:05:00.000Z"). */
  date: string;
}

/**
 * true se `a` é melhor que `b`: derrotou mais chefes ou, com o mesmo
 * número, terminou em menos tempo. (A mesma ordem do placar.)
 */
export function isBetterRun(a: ArenaRecord, b: ArenaRecord): boolean {
  if (a.defeated !== b.defeated) {
    return a.defeated > b.defeated;
  }

  return a.timeMs < b.timeMs;
}

/** Tempo no formato do cronômetro: "mm:ss.d" (ex.: 65432 ms → "01:05.4"). */
export function formatRunTime(timeMs: number): string {
  const tenths = Math.floor(Math.max(0, timeMs) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor(tenths / 10) % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths % 10}`;
}

/** Confere se um valor lido do navegador é um recorde válido. */
function parseRecord(value: unknown): ArenaRecord | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const { timeMs, defeated, date } = value as Record<string, unknown>;

  if (
    typeof timeMs !== "number" ||
    !Number.isFinite(timeMs) ||
    timeMs < 0 ||
    typeof defeated !== "number" ||
    !Number.isInteger(defeated) ||
    defeated < 0 ||
    typeof date !== "string"
  ) {
    return null;
  }

  return { timeMs, defeated, date };
}

/** O recorde guardado, ou null se ainda não houver. */
export function getArenaRecord(): ArenaRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseRecord(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * Registra uma tentativa: se for melhor que o recorde, vira o recorde.
 * Devolve o recorde (já atualizado) e se esta tentativa é o novo recorde.
 */
export function recordArenaRun(run: ArenaRecord): {
  best: ArenaRecord;
  isNewRecord: boolean;
} {
  const previous = getArenaRecord();

  if (previous && !isBetterRun(run, previous)) {
    return { best: previous, isNewRecord: false };
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(run));
  } catch {
    // Armazenamento bloqueado: o recorde vale só nesta tela.
  }

  return { best: run, isNewRecord: true };
}
