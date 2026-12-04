// Testes da validação do que chega do jogo (src/validation.js).

import { describe, expect, it } from "vitest";
import { LIMITS, parseLimit, validateScore } from "../src/validation.js";

const valid = { name: "Astra", timeMs: 245_300, defeated: 7 };

describe("validateScore", () => {
  it("aceita um tempo válido", () => {
    expect(validateScore(valid)).toEqual({ ok: true, value: valid });
  });

  it("limpa espaços do nome (pontas e repetidos)", () => {
    const result = validateScore({ ...valid, name: "  Samuel   P.  " });

    expect(result).toEqual({ ok: true, value: { ...valid, name: "Samuel P." } });
  });

  it("aceita acentos e números no nome", () => {
    expect(validateScore({ ...valid, name: "João_99" }).ok).toBe(true);
  });

  it("recusa nome vazio, longo demais ou com símbolos", () => {
    expect(validateScore({ ...valid, name: "   " }).ok).toBe(false);
    expect(validateScore({ ...valid, name: "x".repeat(LIMITS.nameMax + 1) }).ok).toBe(false);
    expect(validateScore({ ...valid, name: "<script>" }).ok).toBe(false);
  });

  it("recusa tempo zero, negativo, quebrado, em texto ou absurdo", () => {
    for (const timeMs of [0, -5, 12.5, "1000", LIMITS.timeMsMax + 1, null]) {
      expect(validateScore({ ...valid, timeMs }).ok).toBe(false);
    }
  });

  it("recusa chefes derrotados fora de 0 a 7", () => {
    for (const defeated of [-1, 8, 2.5, "7"]) {
      expect(validateScore({ ...valid, defeated }).ok).toBe(false);
    }

    expect(validateScore({ ...valid, defeated: 0 }).ok).toBe(true);
  });

  it("lista todos os erros de uma vez", () => {
    const result = validateScore({ name: "", timeMs: -1, defeated: 99 });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(3);
  });

  it("recusa corpo que não é objeto", () => {
    expect(validateScore(null).ok).toBe(false);
    expect(validateScore("oi").ok).toBe(false);
  });
});

describe("parseLimit", () => {
  it("sem limit (ou inválido), usa o padrão", () => {
    for (const raw of [undefined, "", "abc", "0", "-3", "2.5"]) {
      expect(parseLimit(raw)).toBe(LIMITS.topDefault);
    }
  });

  it("aceita um número válido e corta no máximo", () => {
    expect(parseLimit("5")).toBe(5);
    expect(parseLimit("999")).toBe(LIMITS.topMax);
  });
});
