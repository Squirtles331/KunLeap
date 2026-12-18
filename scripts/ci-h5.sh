#!/bin/sh
# 在已检出受信提交的临时 Linux 主机上运行。预装 Node 24、npm 11 和 Chrome。
set -eu
node --version
npm --version
npm ci --strict-peer-deps
npm run qa:setup
npm run build:h5
# 分别报告独立检查，类型或审计失败时仍然收集 H5 回归结果。
status=0
npm run check || status=1
npm run test:e2e || status=1
npm run test:h5 || status=1
npm run test:playground || status=1
npm run test:clean || status=1
npm run check:security || status=1
npm run docs:build || status=1
npm run check:deps || status=1
exit "$status"
