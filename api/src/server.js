// Inicia a API: conecta no MySQL, cria a tabela se ainda não existir e
// começa a ouvir na porta configurada (PORT).

import { config } from "./config.js";
import { sequelize } from "./db.js";
import { defineScore } from "./models/Score.js";
import { createScoreRepository } from "./repositories/scoreRepository.js";
import { createApp } from "./app.js";

const Score = defineScore(sequelize);

try {
  await sequelize.authenticate();
  // Cria a tabela "scores" se ela não existir (não apaga dados).
  await sequelize.sync();
} catch (error) {
  console.error("Não foi possível conectar no MySQL:", error.message);
  console.error("Confira o .env (veja .env.example) e se o banco existe (npm run db:create).");
  process.exit(1);
}

const app = createApp({
  scores: createScoreRepository(Score),
  corsOrigins: config.corsOrigins,
});

app.listen(config.port, () => {
  console.log(`API do placar rodando em http://localhost:${config.port}`);
});
