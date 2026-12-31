#!/usr/bin/env bash
# ============================================================================
# GitHub Pages 一键部署脚本（金庸群侠传X · 江湖再起）
#
# 用法：
#   ./deploy_gh_pages.sh [仓库地址] [分支名]
# 示例：
#   ./deploy_gh_pages.sh                                  # 默认推送到 wdlliam/jinyong-x 的 main
#   ./deploy_gh_pages.sh git@github.com:wdlliam/jinyong-x.git main
#   ./deploy_gh_pages.sh https://github.com/wdlliam/jinyong-x.git main
#
# 说明：
#   - 把游戏文件复制到临时仓库，提交后强制推送到目标分支（不破坏本地 git 历史）。
#   - 若设置了 GITHUB_TOKEN 环境变量，会顺带调用 GitHub API 开启/更新 Pages。
# ============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_URL="${1:-https://github.com/wdlliam/jinyong-x.git}"
BRANCH="${2:-main}"

if ! command -v git >/dev/null 2>&1; then
  echo "错误：未找到 git。"
  exit 1
fi
if [ ! -f "$SCRIPT_DIR/index.html" ]; then
  echo "错误：$SCRIPT_DIR 下没有 index.html，请在 jinyong-x 目录运行。"
  exit 1
fi

OWNER=""
REPO=""
case "$REPO_URL" in
  git@github.com:*)
    OWNER_REPO="${REPO_URL#git@github.com:}"
    OWNER_REPO="${OWNER_REPO%.git}"
    OWNER="${OWNER_REPO%%/*}"; REPO="${OWNER_REPO##*/}"
    ;;
  https://github.com/*)
    OWNER_REPO="${REPO_URL#https://github.com/}"
    OWNER_REPO="${OWNER_REPO%.git}"
    OWNER="${OWNER_REPO%%/*}"; REPO="${OWNER_REPO##*/}"
    ;;
esac

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$TMP"
git init -q
git checkout -q -b "$BRANCH"

# 复制游戏文件（不含 .git / 部署脚本 / 临时文件）
cp "$SCRIPT_DIR/index.html" "$SCRIPT_DIR/style.css" . 2>/dev/null || true
cp "$SCRIPT_DIR"/*.js . 2>/dev/null || true
cp -r "$SCRIPT_DIR/assets" . 2>/dev/null || true
[ -f "$SCRIPT_DIR/README.md" ] && cp "$SCRIPT_DIR/README.md" . || true
touch .nojekyll

git config user.name "jinyong-x deploy"
git config user.email "deploy@users.noreply.github.com"

git add -A
git commit -q -m "Deploy 金庸群侠传X to GitHub Pages ($(date '+%Y-%m-%d %H:%M'))"

echo ">>> 正在推送到 $REPO_URL 的 $BRANCH 分支 ..."
git push -f "$REPO_URL" "HEAD:$BRANCH"

if [ -n "${GITHUB_TOKEN:-}" ] && [ -n "$OWNER" ] && [ -n "$REPO" ]; then
  echo ">>> 检测到 GITHUB_TOKEN，更新 Pages 配置 ..."
  CODE="$(curl -s -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/$OWNER/$REPO/pages" || true)"
  if [ "$CODE" = "200" ]; then
    curl -s -X PUT -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
      -d "{\"source\":{\"branch\":\"$BRANCH\",\"path\":\"/\"}}" \
      "https://api.github.com/repos/$OWNER/$REPO/pages" >/dev/null || true
  else
    curl -s -X POST -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
      -d "{\"source\":{\"branch\":\"$BRANCH\",\"path\":\"/\"}}" \
      "https://api.github.com/repos/$OWNER/$REPO/pages" >/dev/null || true
  fi
  echo ">>> Pages 已更新。"
fi

echo ">>> 完成！约 1 分钟后访问： https://${OWNER:-wdlliam}.github.io/${REPO:-jinyong-x}/"
