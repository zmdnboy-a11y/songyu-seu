import { Router } from "express";
import { config } from "../config.js";
import { listInbox } from "../mail.js";
import { asyncHandler } from "../middleware.js";

const router = Router();

router.use((req, res, next) => {
  if (!config.devMode) return res.status(404).json({ error: "开发收件箱仅在开发模式开放" });
  next();
});

router.get("/inbox", asyncHandler(async (_req, res) => {
  res.json({
    devMode: true,
    warning: "这是开发开关。没有配置 SMTP 时，验证码会写到这里，不会发送真实邮件。上线请关闭 DEV_MODE 并配置 SMTP。",
    messages: await listInbox(100),
  });
}));

export default router;
