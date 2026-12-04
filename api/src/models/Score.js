// Tabela "scores": um tempo enviado ao placar.
// - name: nome curto do jogador (sem conta/login);
// - timeMs: tempo de luta da tentativa, em milissegundos;
// - defeated: chefes derrotados (7 = Arena vencida);
// - createdAt: data do envio (criada pelo Sequelize).
// É o mesmo formato do recorde local do jogo (ArenaRecord), mais o nome.

import { DataTypes } from "sequelize";
import { LIMITS } from "../validation.js";

/** Cria o modelo na conexão indicada (a real ou a de testes). */
export function defineScore(sequelize) {
  return sequelize.define(
    "Score",
    {
      name: {
        type: DataTypes.STRING(LIMITS.nameMax),
        allowNull: false,
      },
      timeMs: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      defeated: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
      },
    },
    {
      tableName: "scores",
      updatedAt: false,
      // O placar ordena por chefes derrotados e depois pelo tempo.
      indexes: [{ fields: ["defeated", "timeMs"] }],
    },
  );
}
