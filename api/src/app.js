// O app Express: rotas do placar. Recebe o repositório pronto (ver
// repositories/scoreRepository.js) para poder ser testado sem banco.
//
// Rotas:
// - GET  /health            → { status: "ok" } (para o serviço de hospedagem)
// - POST /scores            → grava um tempo; devolve o tempo salvo e a posição
// - GET  /scores/top?limit= → os melhores tempos, em ordem

import express from "express";
import cors from "cors";
import { parseLimit, validateScore } from "./validation.js";

/**
 * @param {object} options
 * @param {ReturnType<import("./repositories/scoreRepository.js").createScoreRepository>} options.scores
 * @param {string[]} options.corsOrigins sites que podem chamar a API pelo navegador
 */
export function createApp({ scores, corsOrigins }) {
  const app = express();

  app.disable("x-powered-by");
  app.use(cors({ origin: corsOrigins }));
  // Um tempo é um JSON pequeno: corpos grandes são recusados.
  app.use(express.json({ limit: "2kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/scores", async (req, res) => {
    const result = validateScore(req.body);

    if (!result.ok) {
      res.status(400).json({ errors: result.errors });
      return;
    }

    const score = await scores.create(result.value);
    const rank = await scores.rankOf(result.value);

    res.status(201).json({ score, rank });
  });

  app.get("/scores/top", async (req, res) => {
    const limit = parseLimit(req.query.limit);

    res.json({ scores: await scores.top(limit) });
  });

  app.use((_req, res) => {
    res.status(404).json({ errors: ["Rota não encontrada."] });
  });

  // JSON malformado → 400; qualquer outro erro → 500 sem detalhes internos.
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
      res.status(400).json({ errors: ["JSON inválido ou grande demais."] });
      return;
    }

    console.error(error);
    res.status(500).json({ errors: ["Erro interno. Tente de novo mais tarde."] });
  });

  return app;
}
