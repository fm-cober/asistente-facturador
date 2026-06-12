require("dotenv").config();

const express = require("express");
const expedientesRoutes = require("./routes/expedientes.routes");

const app = express();

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

app.use(express.json());

app.get("/asistente-facturador/api/health", (_, res) => {
  res.json({ ok: true, message: "API up" });
});

app.use("/asistente-facturador/api/gecros/expedientes", expedientesRoutes);

module.exports = app;