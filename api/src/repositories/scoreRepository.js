// Acesso aos tempos no banco. As rotas só usam estas três funções, então
// os testes trocam este repositório por um em memória (sem MySQL).
//
// Ordem do placar (a mesma do recorde local do jogo, isBetterRun):
// mais chefes derrotados primeiro; empate → menor tempo; empate → quem
// enviou antes.

import { Op } from "sequelize";

/** Um tempo como a API devolve (data em texto ISO 8601). */
function toJson(score) {
  return {
    id: score.id,
    name: score.name,
    timeMs: score.timeMs,
    defeated: score.defeated,
    date: score.createdAt.toISOString(),
  };
}

export function createScoreRepository(Score) {
  return {
    /** Grava um tempo já validado. */
    async create({ name, timeMs, defeated }) {
      return toJson(await Score.create({ name, timeMs, defeated }));
    },

    /** Os `limit` melhores tempos, já em ordem. */
    async top(limit) {
      const scores = await Score.findAll({
        order: [
          ["defeated", "DESC"],
          ["timeMs", "ASC"],
          ["createdAt", "ASC"],
        ],
        limit,
      });

      return scores.map(toJson);
    },

    /** Posição de um tempo no placar (1 = primeiro). */
    async rankOf({ timeMs, defeated }) {
      const better = await Score.count({
        where: {
          [Op.or]: [
            { defeated: { [Op.gt]: defeated } },
            { defeated, timeMs: { [Op.lt]: timeMs } },
          ],
        },
      });

      return better + 1;
    },
  };
}
