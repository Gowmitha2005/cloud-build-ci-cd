const express = require("express");

function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.status(200).json({
      name: "my-app",
      message: "Node.js Express application is running",
      health: "/health"
    });
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  return app;
}

module.exports = { createApp };
