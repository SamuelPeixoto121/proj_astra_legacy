// Placar online da Arena: conversa com a API (pasta api/ do projeto).
// - submitScore: envia o tempo de uma tentativa e recebe a posição;
// - fetchTopScores: busca os melhores tempos.
// Nada aqui lança erro para a cena: API fora do ar, lenta ou com resposta
// estranha vira { ok: false, reason }, e a Arena continua funcionando.
//
// Endereço da API: VITE_SCORES_API_URL (ver vite-env.d.ts). Sem ela, usa
// http://localhost:3000 no `npm run dev` e fica desligado no site publicado.

import { LEADERBOARD } from "../config";

/** Um tempo do placar, como a API devolve. */
export interface LeaderboardEntry {
  id: number;
  name: string;
  timeMs: number;
  defeated: number;
  /** ISO 8601. */
  date: string;
}

/** Por que não deu certo: placar desligado, API fora do ar ou tempo recusado. */
export type LeaderboardFailure = "disabled" | "offline" | "rejected";

export type SubmitResult =
  | { ok: true; id: number; rank: number }
  | { ok: false; reason: LeaderboardFailure };

export type TopScoresResult =
  | { ok: true; scores: LeaderboardEntry[] }
  | { ok: false; reason: LeaderboardFailure };

/** Endereço da API (sem barra no fim), ou "" se o placar está desligado. */
export function getLeaderboardUrl(): string {
  const env = import.meta.env;
  const url = env.VITE_SCORES_API_URL ?? (env.DEV ? "http://localhost:3000" : "");

  return url.replace(/\/+$/, "");
}

export function isLeaderboardEnabled(baseUrl = getLeaderboardUrl()): boolean {
  return baseUrl !== "";
}

// ---------------------------------------------------------------------------
// Nome do jogador (as mesmas regras da API, para avisar antes de enviar)
// ---------------------------------------------------------------------------

/** Letras (com acento), números, espaço, ponto, hífen e sublinhado. */
const NAME_PATTERN = /^[\p{L}\p{N} ._-]+$/u;

/** Tira espaços das pontas e junta espaços repetidos. */
export function cleanPlayerName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function isValidPlayerName(name: string): boolean {
  return name.length > 0 && name.length <= LEADERBOARD.nameMax && NAME_PATTERN.test(name);
}

// ---------------------------------------------------------------------------
// Chamadas à API
// ---------------------------------------------------------------------------

/** fetch que desiste depois de LEADERBOARD.requestTimeoutMs. */
async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LEADERBOARD.requestTimeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Confere um tempo vindo da API (ignora o que vier com formato estranho). */
function parseEntry(value: unknown): LeaderboardEntry | null {
  if (!isRecord(value)) {
    return null;
  }

  const { id, name, timeMs, defeated, date } = value;

  if (
    typeof id !== "number" ||
    typeof name !== "string" ||
    typeof timeMs !== "number" ||
    typeof defeated !== "number" ||
    typeof date !== "string"
  ) {
    return null;
  }

  return { id, name, timeMs, defeated, date };
}

/**
 * "Acorda" a API sem esperar resposta. No Render grátis ela dorme depois de
 * ~15 min sem uso e leva uns 30–50 s para voltar: chamando isto quando a
 * Arena começa, ela já está acordada quando a tentativa termina.
 */
export function wakeLeaderboard(baseUrl = getLeaderboardUrl()): void {
  if (!isLeaderboardEnabled(baseUrl)) {
    return;
  }

  // Sem limite de tempo (deixa a API acordar) e sem avisar erro.
  fetch(`${baseUrl}/health`).catch(() => undefined);
}

/** Envia o tempo de uma tentativa. O nome já deve estar limpo e válido. */
export async function submitScore(
  run: { name: string; timeMs: number; defeated: number },
  baseUrl = getLeaderboardUrl(),
): Promise<SubmitResult> {
  if (!isLeaderboardEnabled(baseUrl)) {
    return { ok: false, reason: "disabled" };
  }

  try {
    const response = await fetchWithTimeout(`${baseUrl}/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: run.name,
        timeMs: Math.round(run.timeMs),
        defeated: run.defeated,
      }),
    });

    if (response.status === 400) {
      return { ok: false, reason: "rejected" };
    }

    if (!response.ok) {
      return { ok: false, reason: "offline" };
    }

    const body: unknown = await response.json();
    const score = isRecord(body) ? parseEntry(body.score) : null;
    const rank = isRecord(body) ? body.rank : undefined;

    if (!score || typeof rank !== "number") {
      return { ok: false, reason: "offline" };
    }

    return { ok: true, id: score.id, rank };
  } catch {
    // Sem internet, API desligada, CORS ou demorou demais.
    return { ok: false, reason: "offline" };
  }
}

/** Busca os melhores tempos (já em ordem, do 1º em diante). */
export async function fetchTopScores(
  limit: number = LEADERBOARD.topLimit,
  baseUrl = getLeaderboardUrl(),
): Promise<TopScoresResult> {
  if (!isLeaderboardEnabled(baseUrl)) {
    return { ok: false, reason: "disabled" };
  }

  try {
    const response = await fetchWithTimeout(`${baseUrl}/scores/top?limit=${limit}`);

    if (!response.ok) {
      return { ok: false, reason: "offline" };
    }

    const body: unknown = await response.json();

    if (!isRecord(body) || !Array.isArray(body.scores)) {
      return { ok: false, reason: "offline" };
    }

    const scores = body.scores
      .map(parseEntry)
      .filter((entry): entry is LeaderboardEntry => entry !== null);

    return { ok: true, scores };
  } catch {
    return { ok: false, reason: "offline" };
  }
}
