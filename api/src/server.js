// Inicia a API e começa a ouvir na porta configurada (PORT).
// Onde o placar fica guardado (STORAGE):
// - "mysql" (padrão): no MySQL; conecta e cria a tabela se não existir;
// - "memory": na memória, sem banco (some quando a API reinicia).

import { config } from "./config.js";
import { createApp } from "./app.js";
import { createMemoryScoreRepository } from "./repositories/memoryScoreRepository.js";
import { seedSampleScores } from "./sampleScores.js";

async function createScores() {
  if (config.storage === "memory") {
    console.warn("Placar em memória (STORAGE=memory): os tempos somem quando a API reinicia.");

    // Começa com alguns tempos de exemplo, para o Top 10 nunca ficar vazio.
    const scores = createMemoryScoreRepository();
    await seedSampleScores(scores);
    return scores;
  }

  // Só carrega o Sequelize (e exige DB_PASSWORD) quando usa o MySQL.
  const { sequelize } = await import("./db.js");
  const { defineScore } = await import("./models/Score.js");
  const { createScoreRepository } = await import("./repositories/scoreRepository.js");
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

  return createScoreRepository(Score);
}

const app = createApp({
  scores: await createScores(),
  corsOrigins: config.corsOrigins,
});

app.listen(config.port, () => {
  console.log(`API do placar rodando na porta ${config.port} (STORAGE=${config.storage})`);
});
