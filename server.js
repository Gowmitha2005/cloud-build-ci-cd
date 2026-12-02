const { createApp } = require("./app");

const PORT = Number(process.env.PORT || 8080);
const app = createApp();

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`my-app listening on port ${PORT}`);
});

function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close((error) => {
    if (error) {
      console.error("Graceful shutdown failed", error);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
