#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "已根据 .env.example 创建 .env"
fi

if [ ! -d node_modules ] || [ ! -d server/node_modules ] || [ ! -d client/node_modules ]; then
  echo "正在安装依赖…"
  npm run install:all
fi

if [ ! -f data/songyu.db ]; then
  echo "正在写入演示数据…"
  npm run seed
fi

# 若未构建前端，则构建一次，随后由后端统一托管（单端口）
if [ ! -f client/dist/index.html ]; then
  echo "正在构建前端…"
  npm run build
fi

echo "启动松遇 1.0：http://127.0.0.1:${PORT:-8787}"
exec npm start
