// Testes do recorde da Arena (systems/arenaRecord.ts): formato do tempo,
// qual tentativa é melhor e a gravação no navegador.
// O localStorage não existe no Node: os testes usam um de mentira, em memória.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatRunTime,
  getArenaRecord,
  isBetterRun,
  recordArenaRun,
  type ArenaRecord,
} from "../arenaRecord";

function fakeStorage(): Storage {
  const data = new Map<string, string>();

  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

function run(defeated: number, timeMs: number): ArenaRecord {
  return { defeated, timeMs, date: "2026-12-03T12:00:00.000Z" };
}

describe("arenaRecord", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", fakeStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("formatRunTime mostra minutos, segundos e décimos", () => {
    expect(formatRunTime(0)).toBe("00:00.0");
    expect(formatRunTime(65432)).toBe("01:05.4");
    expect(formatRunTime(600000)).toBe("10:00.0");
  });

  it("formatRunTime não mostra tempo negativo", () => {
    expect(formatRunTime(-500)).toBe("00:00.0");
  });

  it("vence quem derrotou mais chefes, mesmo demorando mais", () => {
    expect(isBetterRun(run(5, 900000), run(4, 60000))).toBe(true);
    expect(isBetterRun(run(4, 60000), run(5, 900000))).toBe(false);
  });

  it("com o mesmo número de chefes, vence o menor tempo", () => {
    expect(isBetterRun(run(7, 300000), run(7, 400000))).toBe(true);
    expect(isBetterRun(run(7, 400000), run(7, 300000))).toBe(false);
  });

  it("um empate não é recorde novo", () => {
    expect(isBetterRun(run(7, 300000), run(7, 300000))).toBe(false);
  });

  it("sem recorde guardado, getArenaRecord devolve null", () => {
    expect(getArenaRecord()).toBeNull();
  });

  it("a primeira tentativa vira o recorde", () => {
    const first = run(3, 120000);

    expect(recordArenaRun(first)).toEqual({ best: first, isNewRecord: true });
    expect(getArenaRecord()).toEqual(first);
  });

  it("uma tentativa pior não troca o recorde", () => {
    const best = run(7, 300000);
    recordArenaRun(best);

    expect(recordArenaRun(run(7, 350000))).toEqual({ best, isNewRecord: false });
    expect(getArenaRecord()).toEqual(best);
  });

  it("uma tentativa melhor vira o novo recorde", () => {
    recordArenaRun(run(7, 300000));
    const better = run(7, 250000);

    expect(recordArenaRun(better).isNewRecord).toBe(true);
    expect(getArenaRecord()).toEqual(better);
  });

  it("um recorde estragado no navegador é ignorado", () => {
    localStorage.setItem("astra-legacy:arena-record", "{\"timeMs\":\"rápido\"}");

    expect(getArenaRecord()).toBeNull();
  });
});
