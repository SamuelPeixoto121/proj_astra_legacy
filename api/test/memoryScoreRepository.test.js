// Testes do placar em memória (src/repositories/memoryScoreRepository.js)
// e dos tempos de exemplo (src/sampleScores.js).

import { describe, expect, it } from "vitest";
import {
  MEMORY_MAX_SCORES,
  createMemoryScoreRepository,
} from "../src/repositories/memoryScoreRepository.js";
import { SAMPLE_SCORES, seedSampleScores } from "../src/sampleScores.js";
import { validateScore } from "../src/validation.js";

describe("placar em memória", () => {
  it("ordena: mais chefes, depois menor tempo, depois quem enviou antes", async () => {
    const scores = createMemoryScoreRepository();

    await scores.create({ name: "B", timeMs: 300, defeated: 7 });
    await scores.create({ name: "A", timeMs: 100, defeated: 5 });
    await scores.create({ name: "C", timeMs: 300, defeated: 7 });
    await scores.create({ name: "D", timeMs: 200, defeated: 7 });

    expect((await scores.top(10)).map((score) => score.name)).toEqual(["D", "B", "C", "A"]);
  });

  it("rankOf dá a posição de um tempo", async () => {
    const scores = createMemoryScoreRepository();

    await scores.create({ name: "A", timeMs: 100, defeated: 7 });
    await scores.create({ name: "B", timeMs: 900, defeated: 7 });

    expect(await scores.rankOf({ timeMs: 500, defeated: 7 })).toBe(2);
    expect(await scores.rankOf({ timeMs: 50, defeated: 7 })).toBe(1);
  });

  it("guarda no máximo MEMORY_MAX_SCORES (descarta os piores)", async () => {
    const scores = createMemoryScoreRepository();

    for (let i = 0; i < MEMORY_MAX_SCORES + 5; i++) {
      await scores.create({ name: `J${i}`, timeMs: 1000 + i, defeated: 7 });
    }

    const all = await scores.top(MEMORY_MAX_SCORES + 10);

    expect(all).toHaveLength(MEMORY_MAX_SCORES);
    expect(all[0].name).toBe("J0");
  });

  it("quem lê o placar não consegue alterar o que está guardado", async () => {
    const scores = createMemoryScoreRepository();

    await scores.create({ name: "A", timeMs: 100, defeated: 7 });
    (await scores.top(1))[0].name = "Hacker";

    expect((await scores.top(1))[0].name).toBe("A");
  });
});

describe("tempos de exemplo", () => {
  it("são válidos para a própria API", () => {
    for (const sample of SAMPLE_SCORES) {
      expect(validateScore(sample).ok).toBe(true);
    }
  });

  it("seedSampleScores deixa o placar com os exemplos", async () => {
    const scores = createMemoryScoreRepository();

    await seedSampleScores(scores);

    expect(await scores.top(10)).toHaveLength(SAMPLE_SCORES.length);
  });
});
