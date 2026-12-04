// Placar guardado na memória da API, sem banco de dados.
// Usado com STORAGE=memory (ex.: um único Web Service grátis no Render, que
// não tem banco) e nos testes. ATENÇÃO: os tempos somem quando a API
// reinicia (no Render grátis, sempre que ela "dorme" por falta de uso).
//
// Tem as mesmas funções do repositório do MySQL (scoreRepository.js) e a
// mesma ordem do placar: mais chefes derrotados primeiro; empate → menor
// tempo; empate → quem enviou antes.

/** Quantos tempos guardar no máximo (os piores são descartados). */
export const MEMORY_MAX_SCORES = 1000;

function isBetter(a, b) {
  return a.defeated !== b.defeated ? a.defeated > b.defeated : a.timeMs < b.timeMs;
}

function compare(a, b) {
  if (isBetter(a, b)) return -1;
  if (isBetter(b, a)) return 1;
  return a.id - b.id;
}

export function createMemoryScoreRepository() {
  /** Sempre em ordem de placar. */
  const saved = [];
  let nextId = 1;

  return {
    async create({ name, timeMs, defeated }) {
      const score = {
        id: nextId++,
        name,
        timeMs,
        defeated,
        date: new Date().toISOString(),
      };

      saved.push(score);
      saved.sort(compare);
      saved.length = Math.min(saved.length, MEMORY_MAX_SCORES);

      return { ...score };
    },

    async top(limit) {
      return saved.slice(0, limit).map((score) => ({ ...score }));
    },

    async rankOf(score) {
      return saved.filter((other) => isBetter(other, score)).length + 1;
    },
  };
}
