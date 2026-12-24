#!/usr/bin/env bash
# ══════════════════════════════════════════════════════════════════
# 阅藏站 · 上传至腾讯云 COS（线上托管）
#
# ⚠ **线上 `www.yuezangjing.com` 托管於腾讯云 COS，非 GitHub Pages**
# （实测响应头含 `x-cos-*`）—— 故发布后须跑此脚本上传，
# 否则线上仍是旧版。GitHub Pages 之自动部署虽每次 push 皆成功，
# 却**不显现于该域名**（Pages 与 COS 二者争同一域名）。
#
# 用法：
#   bash deploy-cos.sh [--clean]
#
#   --clean   先清空桶内旧文件再上传（**建议带** —— 站点文件有
#             改名／删除时（如资源移入 public/），不清空则线上残留旧文件）
#
# 前置：
#   1. coscli（腾讯云官方命令行工具）：
#        ⚠ **Homebrew 无此 formula** —— 须自官方 releases 取二进制：
#          https://github.com/tencentyun/coscli/releases
#          （macOS 取 `coscli-v<版本>-darwin-arm64`，解压后置于 PATH）
#   2. 凭据 —— 择一：
#        a) 环境变量：COS_SECRET_ID / COS_SECRET_KEY / COS_REGION / COS_BUCKET
#        b) 凭据档：~/.config/yuezangjing/cos.env（格式：
#             COS_SECRET_ID=AKID...
#             COS_SECRET_KEY=...
#             COS_REGION=ap-shanghai
#             COS_BUCKET=yuezangjing-1258xxxx）
#        c) coscli 自身配置（coscli config set ...）
#
# 例：
#   COS_SECRET_ID=AKID... COS_SECRET_KEY=... COS_BUCKET=yuezangjing-1258xxxx \
#     COS_REGION=ap-shanghai bash deploy-cos.sh --clean
# ══════════════════════════════════════════════════════════════════

set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
clean=0
for arg in "$@"; do
  case "${arg}" in
    --clean) clean=1 ;;
    -h|--help)
      sed -n '2,36p' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *) echo "未知参数：${arg}" >&2; exit 1 ;;
  esac
done

# ── 凭据档（若在）───────────────────────────────────────────
cred_file="${COS_CREDENTIALS_FILE:-$HOME/.config/yuezangjing/cos.env}"
if [ -f "${cred_file}" ]; then
  # shellcheck disable=SC1090
  . "${cred_file}"
  echo "✓ 已读取凭据档：${cred_file}"
fi

# ── 工具之检 ────────────────────────────────────────────────
if ! command -v coscli >/dev/null 2>&1; then
  echo "✗ 未找到 coscli" >&2
  echo "  Homebrew 无此 formula —— 请自官方 releases 取二进制：" >&2
  echo "    https://github.com/tencentyun/coscli/releases" >&2
  echo "  （macOS 取 coscli-v<版本>-darwin-arm64，置于 PATH 即可）" >&2
  exit 1
fi

region="${COS_REGION:-ap-shanghai}"
bucket="${COS_BUCKET:-}"
if [ -z "${bucket}" ]; then
  bucket="$(coscli config get bucket 2>/dev/null || true)"
  bucket="${bucket//[[:space:]]/}"
fi
if [ -z "${bucket}" ]; then
  echo "✗ 未知 COS 桶 —— 请以 COS_BUCKET 环境变量指定，或先 coscli config set" >&2
  exit 1
fi

# ── 凭据（环境变量优先）─────────────────────────────────────
if [ -n "${COS_SECRET_ID:-}" ] && [ -n "${COS_SECRET_KEY:-}" ]; then
  coscli config set --secret_id "${COS_SECRET_ID}" --secret_key "${COS_SECRET_KEY}" \
    --region "${region}" --bucket "${bucket}" >/dev/null
  echo "✓ 已用环境变量之凭据配置 coscli"
fi

# ── 同步前之自检：清单须已生成 ──────────────────────────────
for f in release.json release.js chanxiu-release.json chanxiu-release.js; do
  if [ ! -f "${here}/${f}" ]; then
    echo "✗ 缺 ${f} —— 请先跑：node sync-release.mjs" >&2
    exit 1
  fi
done

# ── 上传（不入库者不传）─────────────────────────────────────
echo "── 上传至 cos://${bucket} （地域 ${region}）──"

if [ "${clean}" -eq 1 ]; then
  echo "  · 清空桶内旧文件（--clean）"
  coscli rm -r "cos://${bucket}/" >/dev/null 2>&1 || true
fi

coscli cp -r "${here}/" "cos://${bucket}/" \
  --exclude 'node_modules/**' \
  --exclude '.git/**' \
  --exclude 'packages/**' \
  --exclude '.sha256-cache.json' \
  --exclude '.DS_Store' \
  --exclude 'coscli_output/**'

echo "✓ 已上传 —— https://www.yuezangjing.com/"
echo "  提示：线上内容自 COS 读取，GitHub Pages 之部署不显现于该域名。"
