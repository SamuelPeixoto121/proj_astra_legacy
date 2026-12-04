// Testes das rotas (src/app.js) com o placar em memória
// (repositories/memoryScoreRepository.js) no lugar do MySQL.

import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createMemoryScoreRepository } from "../src/repositories/memoryScoreRepository.js";

let app;

beforeEach(() => {
  app = createApp({
    scores: createMemoryScoreRepository(),
    corsOrigins: ["http://localhost:5173"],
  });
});

describe("GET /health", () => {
  it("responde ok", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("POST /scores", () => {
  it("grava um tempo válido e devolve a posição", async () => {
    const response = await request(app)
      .post("/scores")
      .send({ name: "Astra", timeMs: 300_000, defeated: 7 });

    expect(response.status).toBe(201);
    expect(response.body.score).toMatchObject({ name: "Astra", timeMs: 300_000, defeated: 7 });
    expect(response.body.rank).toBe(1);
  });

  it("recusa um tempo inválido com 400 e a lista de erros", async () => {
    const response = await request(app)
      .post("/scores")
      .send({ name: "", timeMs: -1, defeated: 7 });

    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  it("recusa JSON malformado com 400", async () => {
    const response = await request(app)
      .post("/scores")
      .set("Content-Type", "application/json")
      .send("{ isso não é json");

    expect(response.status).toBe(400);
  });
});

describe("GET /scores/top", () => {
  beforeEach(async () => {
    for (const score of [
      { name: "Lento", timeMs: 500_000, defeated: 7 },
      { name: "Rapido", timeMs: 200_000, defeated: 7 },
      { name: "Parou", timeMs: 50_000, defeated: 3 },
    ]) {
      await request(app).post("/scores").send(score);
    }
  });

  it("ordena: mais chefes primeiro, depois o menor tempo", async () => {
    const response = await request(app).get("/scores/top");

    expect(response.status).toBe(200);
    expect(response.body.scores.map((score) => score.name)).toEqual(["Rapido", "Lento", "Parou"]);
  });

  it("respeita o ?limit=", async () => {
    const response = await request(app).get("/scores/top?limit=2");

    expect(response.body.scores).toHaveLength(2);
  });

  it("a posição de um tempo novo leva em conta os que já existem", async () => {
    const response = await request(app)
      .post("/scores")
      .send({ name: "Meio", timeMs: 300_000, defeated: 7 });

    expect(response.body.rank).toBe(2);
  });
});

describe("rotas desconhecidas e CORS", () => {
  it("rota que não existe → 404", async () => {
    expect((await request(app).get("/nada")).status).toBe(404);
  });

  it("libera o site do jogo e não libera outros sites", async () => {
    const allowed = await request(app).get("/health").set("Origin", "http://localhost:5173");
    const other = await request(app).get("/health").set("Origin", "https://site-estranho.com");

    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
