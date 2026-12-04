// Conexão com o MySQL pelo Sequelize.

import { Sequelize } from "sequelize";
import { config } from "./config.js";

const { db } = config;

export const sequelize = new Sequelize(db.name, db.user, db.password(), {
  host: db.host,
  port: db.port,
  dialect: "mysql",
  logging: false,
  dialectOptions: db.ssl ? { ssl: db.ssl } : {},
});
