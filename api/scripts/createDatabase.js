// Cria o banco (DB_NAME, padrão "astra_legacy") no MySQL, se não existir.
// Uso, na pasta api/: npm run db:create
// A tabela é criada depois, sozinha, quando a API inicia (sequelize.sync).

import mysql from "mysql2/promise";
import { config } from "../src/config.js";

const { db } = config;

const connection = await mysql.createConnection({
  host: db.host,
  port: db.port,
  user: db.user,
  password: db.password(),
  ...(db.ssl ? { ssl: db.ssl } : {}),
});

await connection.query(
  `CREATE DATABASE IF NOT EXISTS \`${db.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
);
await connection.end();

console.log(`Banco "${db.name}" pronto.`);
