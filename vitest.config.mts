import { defineConfig } from "vitest/config";

// Testes do jogo: só os de src/. A pasta api/ (placar online) é um projeto
// à parte, com os próprios testes (rodados com "npm test" dentro de api/).
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
