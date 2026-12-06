# 松遇 1.0

东南大学校园匹配网站。免费，非官方，由学生团队运营。不做左右滑，走「深度问卷 → 报名场次 → 批量匹配 → 结果信」的仪式。

**本站不是东南大学官方项目，也不使用东南大学校标。**

## 如何在本地启动

在仓库根目录：

```bash
chmod +x start.sh
./start.sh
```

浏览器打开：**http://127.0.0.1:8787**

`start.sh` 会在需要时安装依赖、写入演示数据、构建前端，然后由 Node 服务同时提供页面和 `/api`。本地默认使用 SQLite（`data/songyu.db`）。

常用命令：

```bash
npm run setup    # 安装依赖并写入演示数据
npm test         # 匹配算法与关键 API 测试
npm run seed     # 重新生成演示数据（会覆盖本地 SQLite）
npm run build    # 仅构建前端
npm start        # 启动服务（需已有 client/dist 与数据）
npm run dev      # 开发模式：API :8787 + Vite :5173（Vite 会代理 /api）
```

环境变量放在 `.env`（已 gitignore）。模板见 `.env.example`。本地会在缺少单项时回退读取 `.env.example` 里的非敏感默认项和演示口令。

## 演示账号

演示账号由种子脚本从环境变量写入，便于立刻登录体验。公开上线并面向真实同学后，请停用或改密。

| 角色 | 邮箱 | 密码 | 说明 |
| --- | --- | --- | --- |
| 组织者 | organizer@seu.edu.cn | SongyuOrg2026 | 可开场、揭晓、看概览、处理举报 |
| 林疏影 | linshuying@seu.edu.cn | SongyuDemo2026 | 已与顾承川在「试运行场」匹配成功 |
| 顾承川 | guchengchuan@seu.edu.cn | SongyuDemo2026 | 林疏影的配对对象 |
| 陈晚宁 | chenwanning@seu.edu.cn | SongyuDemo2026 | 已与周予安匹配成功 |
| 周予安 | zhouyuan@seu.edu.cn | SongyuDemo2026 | 陈晚宁的配对对象 |
| 沈清和 | shenqinghe@seu.edu.cn | SongyuDemo2026 | 意向为女性，本场无合适对象，可看鼓励信 |
| 江行远 | jiangxingyuan@seu.edu.cn | SongyuDemo2026 | 可接受年龄 27–30，本场无人符合，可看鼓励信 |

预置场次：

- **松遇 · 试运行场**：已揭晓。用来直接看结果信。
- **松遇 · 第一场冬季小聚**：报名中，六位测试参与者已报名。组织者可手动「立即匹配并揭晓」，也可等到揭晓时间自动运算。

登录须勾选用户协议。开发模式下，新用户注册验证码不会发真实邮件，请打开 [开发收件箱](http://127.0.0.1:8787/dev/inbox)。页面顶部有开发模式提示，这是开发开关，上线须关闭。

## 建议验证步骤

1. 打开首页，确认有非官方声明、松绿/米色请柬式浅色界面，而不是滑卡交友风格。
2. 用 `linshuying@seu.edu.cn` 登录 → 结果信 → 打开试运行场，应看到顾承川、匹配指数、原因、推荐话题、需要留意、微信号。
3. 用 `shenqinghe@seu.edu.cn` 登录，应看到「本场未匹配成功」的鼓励信，且没有他人联系方式。
4. 用组织者账号登录 → 组织者后台，打开「第一场冬季小聚」，可见报名人数（昵称/年级/校区/专业，不含问卷与联系方式）。可手动揭晓（揭晓后该场不能再跑一次）。
5. 注册一条新账号：邮箱可用 `你的名字@songyu.test`（仅开发开关允许）或真实的 `@seu.edu.cn`。到开发收件箱取 6 位验证码，设密码（至少 8 位且含字母和数字），填写资料，完成 30 题问卷，报名开放场次；截止前可退出。
6. 在资料页可改昵称、联系方式、修改密码、注销账号（后两项需要验证码）。反馈页可提交意见或举报。

## 已实现的 1.0 功能

- 校园邮箱注册 / 登录 / 找回密码 / 修改密码 / 注销
- 用户协议、隐私声明、全站非官方声明、线下见面安全提示、举报入口
- 30 题深度问卷（五段：基本信息、吸引力与预期、生活方式、情感风格、未来规划），可暂存续填，可标记重要题
- 资料：昵称、专业介绍、年级、校区、匹配专用联系方式（未填则默认邮箱；仅匹配成功后对对象可见；未匹配资料不可公开浏览）
- 组织者可创建、编辑、取消多场；报名截止与揭晓窗口；可选人数上限
- 参与者报名 / 截止前退出
- 可解释的批量匹配：硬过滤（性别意向、年龄范围、年满 18 岁）+ 相似/互补评分 + 贪心双向匹配；低于阈值或不满足硬条件则不强配
- 结果信：分数 0–100、中文原因、推荐话题、需要留意、联系方式；未成功也有鼓励信
- 到点自动揭晓，组织者也可手动触发
- 组织者查看本场概览（成功对数、未匹上人数、配对昵称与分数），处理举报并可限制账号
- 开发收件箱与可插拔 SMTP

首期不做：站内聊天、好友、灵魂画像、广场、Agent 红娘、跨校。

## 组织者后台扩展

页脚「登录」右侧有低调入口「组织者」，指向 `/app/org`。未登录会先跳登录；非组织者看不到报名明细。

后台可：
- 查看场次与报名数据（筛选 / 搜索 / 问卷完成状态；不含联系方式与问卷答案）
- 触发匹配并公示：默认**确定性匹配**；可选 **AI 辅助匹配**（需 `OPENAI_API_KEY`，失败自动回退）
- 查看 AI 接口用量与估算费用（未配置密钥时为 0 / 空）



## 环境变量

见 `.env.example`。要点：

- `PORT`：默认 8787
- `JWT_SECRET`：上线必须换成足够长的随机串
- `DATABASE_PATH`：默认 `./data/songyu.db`（该目录已 gitignore）
- `ALLOWED_EMAIL_DOMAINS`：默认 `seu.edu.cn,aa.seu.edu.cn`
- `DEV_MODE`：为 true 时验证码写入开发收件箱和 `data/dev-mail.log`，即使配置了 SMTP 也不会误发
- `DEV_ALLOW_TEST_EMAILS` / `DEV_TEST_EMAIL_DOMAINS`：开发开关，默认允许 `@songyu.test`
- `SMTP_*`：配齐且 `DEV_MODE=false` 时发送真实邮件

## 邮箱后缀说明

依据东南大学网络与信息中心公开条款与毕业生邮箱迁移通知：

- `@seu.edu.cn`：在校师生学校邮箱（官网 mail.seu.edu.cn 是登录入口，不是另一套后缀）
- `@aa.seu.edu.cn`：学生毕业后转入的校友邮箱

两者已写入默认允许列表。若还有其他可信后缀，在 `.env` 的 `ALLOWED_EMAIL_DOMAINS` 里追加即可，不必改代码。

## 匹配算法摘要

1. 只在同一场次、已报名、未注销、未被限制、问卷完整的人之间配对。
2. 硬过滤：双方性别意向必须互相满足；年龄必须落在对方填写的范围内（可「不限」）。
3. 对称评分 0–100：来意、未来去向（南京 / 长三角等）、校区、量表接近度、特质与兴趣重合、周末偏好、见面频率、吸烟态度等；任一方标记为重要的题目会加权。
4. 分数低于 50 的组合不会被锁上。在合格组合里按分数从高到低贪心锁定，双方都仍空闲才成对。不保证人人都能匹上。
5. 结果信用重叠的校区、兴趣、心动瞬间和需要留意的差异写成中文段落。


## 环境变量（名称）

只把真实密钥写在本地 `.env` 或 Vercel 项目设置里，不要提交进仓库。

| 名称 | 用途 |
| --- | --- |
| `JWT_SECRET` | 登录 Cookie / 令牌签名密钥。生产必须换成足够长的随机串。 |
| `DATABASE_URL` | 生产环境的 Postgres 连接串（Neon）。本地留空则使用 SQLite。 |
| `DATABASE_PATH` | 本地 SQLite 文件路径，默认 `./data/songyu.db`。 |
| `CRON_SECRET` | 校验 Vercel 定时揭晓请求（`/api/cron/advance`）。 |
| `ALLOWED_EMAIL_DOMAINS` | 允许注册的邮箱后缀，默认 `seu.edu.cn,aa.seu.edu.cn`。 |
| `DEV_MODE` | 开发模式。生产必须为 `false`。 |
| `DEV_ALLOW_TEST_EMAILS` / `DEV_TEST_EMAIL_DOMAINS` | 开发期额外允许的测试后缀。生产关闭。 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | 真实发信。全部配齐且 `DEV_MODE=false` 时生效。 |
| `PUBLIC_URL` | 对外站点地址。影响邮件文案与 HTTPS Cookie。Vercel 上可省略，将使用平台提供的生产域名。 |
| `DEMO_ORGANIZER_EMAIL` / `DEMO_ORGANIZER_PASSWORD` / `DEMO_USER_PASSWORD` | 种子演示账号。生产若要保留体验账号再配置。 |
| `PORT` | 本地监听端口，默认 8787。 |
| `OPENAI_API_KEY` | 可选。OpenAI 兼容接口密钥；不配则 AI 辅助匹配关闭。 |
| `OPENAI_BASE_URL` | 可选。默认 `https://api.openai.com/v1`。 |
| `OPENAI_MODEL` | 可选。默认 `gpt-4o-mini`。 |

## 部署到 Vercel

本项目不是纯静态站：前端由 Vite 构建，API 跑在 Vercel Node Functions，数据在生产环境使用 Neon Postgres（本地仍是 SQLite）。

推荐流程：

1. 把本仓库推到 GitHub（建议私有）。
2. 在 [Vercel](https://vercel.com) 导入该仓库，或使用已连接的 Git 集成自动发布。
3. 通过 Vercel Marketplace 为项目开通 **Neon Postgres**（Hobby 免费档即可），平台会写入 `DATABASE_URL`。
4. 在项目环境变量中配置：`JWT_SECRET`、`CRON_SECRET`、`DEV_MODE=false`、`DEV_ALLOW_TEST_EMAILS=false`，以及演示口令（若希望上线后立刻能登录体验）。不要把密钥写进仓库。
5. 发布到 Production。首次访问会在数据库为空时自动写入演示场次和演示账号。
6. 打开分配的 `*.vercel.app` 地址，访问首页和 `/api/health` 确认可用。

Hobby 计划的 Cron 最短间隔是每天一次（本仓库默认每天 16:00 UTC 调用 `/api/cron/advance`）。到点揭晓同时会在访问场次、结果信和组织者接口时补跑一次，因此不依赖进程内定时器。

自定义域名不是上线所必需的，可之后在 Vercel 项目设置里绑定。

没有配置 SMTP 时：演示账号可以登录，但真实校邮注册无法发出验证码。配好 SMTP 后再开放对外注册。

## 邮箱后缀说明

依据东南大学网络与信息中心公开条款与毕业生邮箱迁移通知：

- `@seu.edu.cn`：在校师生学校邮箱（官网 mail.seu.edu.cn 是登录入口，不是另一套后缀）
- `@aa.seu.edu.cn`：学生毕业后转入的校友邮箱

两者已写入默认允许列表。若还有其他可信后缀，在环境变量 `ALLOWED_EMAIL_DOMAINS` 里追加即可，不必改代码。

## 匹配算法摘要

1. 只在同一场次、已报名、未注销、未被限制、问卷完整的人之间配对。
2. 硬过滤：双方性别意向必须互相满足；年龄必须落在对方填写的范围内（可「不限」）。
3. 对称评分 0–100：来意、未来去向（南京 / 长三角等）、校区、量表接近度、特质与兴趣重合、周末偏好、见面频率、吸烟态度等；任一方标记为重要的题目会加权。
4. 分数低于 50 的组合不会被锁上。在合格组合里按分数从高到低贪心锁定，双方都仍空闲才成对。不保证人人都能匹上。
5. 结果信用重叠的校区、兴趣、心动瞬间和需要留意的差异写成中文段落。

## 技术栈

Vite + React + TypeScript + Tailwind；Express API 部署为 Vercel Node Functions。本地使用 `node:sqlite`；生产使用 Neon Postgres（`@neondatabase/serverless`）。问卷定义在 `shared/questions.js`，匹配在 `server/src/match.js`，结果信文案在 `server/src/letters.js`，表结构在 `server/src/schema.sql` 与 `server/src/schema.pg.sql`。
