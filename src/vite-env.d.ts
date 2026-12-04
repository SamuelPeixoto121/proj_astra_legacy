/// <reference types="vite/client" />

// Variáveis de ambiente do Vite usadas pelo jogo (arquivo .env na raiz, ou
// definidas na hora do build). Só as que começam com VITE_ chegam ao jogo.
interface ImportMetaEnv {
  /**
   * Endereço da API do placar online (pasta api/), ex.:
   * "https://astra-legacy-api.onrender.com". Sem ela: em desenvolvimento usa
   * http://localhost:3000; no site publicado, o placar fica desligado.
   */
  readonly VITE_SCORES_API_URL?: string;
}
