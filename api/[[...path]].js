import { createApp } from "../server/src/app.js";
import { ready } from "../server/src/bootstrap.js";

const app = createApp();

export default async function handler(req, res) {
  await ready();
  return app(req, res);
}
