// Configuração da API, lida das variáveis de ambiente (arquivo .env na
// pasta api/ em desenvolvimento; no servidor, as variáveis do serviço).
// Veja .env.example para a lista completa.

import "dotenv/config";

/** Lê uma variável obrigatória (para o servidor não subir mal configurado). */
function required(name) {
  const value = process.env[name];

  if (value === undefined || value === "") {
    throw new Error(`Variável de ambiente ${name} não foi definida (veja .env.example).`);
  }

  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  /**
   * Onde guardar o placar: "mysql" (padrão) ou "memory" (sem banco; os
   * tempos somem quando a API reinicia — ex.: Render grátis sem banco).
   */
  storage: process.env.STORAGE === "memory" ? "memory" : "mysql",
  db: {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    name: process.env.DB_NAME ?? "astra_legacy",
    user: process.env.DB_USER ?? "root",
    password: () => required("DB_PASSWORD"),
    /**
     * Opções de conexão criptografada (TLS), ou undefined se DB_SSL não for
     * "true". O MySQL 8 exige TLS para o login padrão (caching_sha2_password).
     * - DB_SSL_VERIFY=false: aceita o certificado próprio do MySQL local;
     * - DB_SSL_CA: certificado do banco na nuvem (texto do ca.pem), se houver.
     */
    ssl:
      process.env.DB_SSL === "true"
        ? {
            rejectUnauthorized: process.env.DB_SSL_VERIFY !== "false",
            ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {}),
          }
        : undefined,
  },
  /**
   * Sites que podem chamar a API pelo navegador (CORS), separados por
   * vírgula. Ex.: o jogo no GitHub Pages e o servidor de desenvolvimento.
   */
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
