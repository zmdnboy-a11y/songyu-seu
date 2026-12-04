import { createApp } from "./app.js";
import { config } from "./config.js";
import { ready } from "./bootstrap.js";
import { startScheduler } from "./scheduler.js";

await ready();
const app = createApp();
if (!config.isVercel) startScheduler();

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`松遇 1.0 已启动：http://127.0.0.1:${config.port}`);
  if (config.devMode) {
    console.log("开发模式已开启：验证码见 /dev/inbox 或 data/dev-mail.log");
  }
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
