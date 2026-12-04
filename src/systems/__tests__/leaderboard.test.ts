// Testes do placar online (systems/leaderboard.ts): nome do jogador, envio
// do tempo e leitura do Top 10. A API é simulada trocando o fetch global.

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanPlayerName,
  fetchTopScores,
  isLeaderboardEnabled,
  isValidPlayerName,
  submitScore,
  wakeLeaderboard,
} from "../leaderboard";

const API = "http://api.teste";
const run = { name: "Astra", timeMs: 245_300, defeated: 7 };

/** Troca o fetch por um que responde `body` com o status indicado. */
function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("nome do jogador", () => {
  it("cleanPlayerName tira espaços das pontas e junta os repetidos", () => {
    expect(cleanPlayerName("  Samuel   P.  ")).toBe("Samuel P.");
  });

  it("aceita letras com acento, números, espaço, . - _", () => {
    expect(isValidPlayerName("João_99")).toBe(true);
    expect(isValidPlayerName("Ana-Lu B.")).toBe(true);
  });

  it("recusa vazio, longo demais e símbolos", () => {
    expect(isValidPlayerName("")).toBe(false);
    expect(isValidPlayerName("x".repeat(17))).toBe(false);
    expect(isValidPlayerName("<script>")).toBe(false);
  });
});

describe("submitScore", () => {
  it("sem endereço da API, o placar fica desligado (nem tenta enviar)", async () => {
    const fetchMock = mockFetch(201, {});

    expect(isLeaderboardEnabled("")).toBe(false);
    expect(await submitScore(run, "")).toEqual({ ok: false, reason: "disabled" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envia nome, tempo e chefes e devolve a posição", async () => {
    const fetchMock = mockFetch(201, {
      score: { id: 42, ...run, date: "2026-12-04T12:00:00.000Z" },
      rank: 3,
    });

    expect(await submitScore(run, API)).toEqual({ ok: true, id: 42, rank: 3 });

    const [url, init] = fetchMock.mock.calls[0] ?? [];

    expect(url).toBe(`${API}/scores`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(run);
  });

  it("tempo recusado pela API (400) → rejected", async () => {
    mockFetch(400, { errors: ["timeMs inválido"] });

    expect(await submitScore(run, API)).toEqual({ ok: false, reason: "rejected" });
  });

  it("erro no servidor (500) → offline", async () => {
    mockFetch(500, { errors: ["Erro interno"] });

    expect(await submitScore(run, API)).toEqual({ ok: false, reason: "offline" });
  });

  it("sem conexão (fetch falha) → offline, sem lançar erro", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));

    expect(await submitScore(run, API)).toEqual({ ok: false, reason: "offline" });
  });

  it("resposta com formato estranho → offline", async () => {
    mockFetch(201, { ok: "sim" });

    expect(await submitScore(run, API)).toEqual({ ok: false, reason: "offline" });
  });
});

describe("wakeLeaderboard", () => {
  it("chama o /health para acordar a API (sem esperar)", () => {
    const fetchMock = mockFetch(200, { status: "ok" });

    wakeLeaderboard(API);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/health`);
  });

  it("com o placar desligado, não chama nada", () => {
    const fetchMock = mockFetch(200, {});

    wakeLeaderboard("");

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fetchTopScores", () => {
  it("devolve os tempos na ordem da API", async () => {
    const scores = [
      { id: 1, name: "Rápido", timeMs: 200_000, defeated: 7, date: "2026-12-04T10:00:00.000Z" },
      { id: 2, name: "Lento", timeMs: 500_000, defeated: 7, date: "2026-12-04T11:00:00.000Z" },
    ];
    const fetchMock = mockFetch(200, { scores });

    expect(await fetchTopScores(10, API)).toEqual({ ok: true, scores });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/scores/top?limit=10`);
  });

  it("ignora itens com formato estranho", async () => {
    mockFetch(200, {
      scores: [
        { id: 1, name: "Ok", timeMs: 1000, defeated: 3, date: "2026-12-04T10:00:00.000Z" },
        { id: "x", name: 5 },
      ],
    });

    const result = await fetchTopScores(10, API);

    expect(result.ok && result.scores.map((score) => score.name)).toEqual(["Ok"]);
  });

  it("API fora do ar → offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));

    expect(await fetchTopScores(10, API)).toEqual({ ok: false, reason: "offline" });
  });
});
