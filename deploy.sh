#!/usr/bin/env bash
# ============================================================================
#  一键发布《时间列车》到 GitHub Pages
#
#  用法（在你自己的电脑上执行）：
#      bash deploy.sh <你的GitHub用户名> [仓库名]
#  例：
#      bash deploy.sh yourname time-train-memoir
#
#  脚本做四件事：
#    1. 检查 git 与 GitHub 凭据（优先用 gh CLI，其次用 PAT 环境变量）
#    2. 在 GitHub 上创建仓库（默认私有，gh 可用时按需改成 public）
#    3. 推送代码（推送后 GitHub Actions 自动构建并发布 Pages）
#    4. 打印访问地址与后续更新方法
#
#  说明：GitHub Pages 的站点内容由 .github/workflows/pages.yml 自动发布，
#        推送 main 分支即可触发，无需手动构建。
# ============================================================================
set -euo pipefail

USER_NAME="${1:-}"
REPO_NAME="${2:-time-train-memoir}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

if [ -z "$USER_NAME" ]; then
  echo "用法：bash deploy.sh <你的GitHub用户名> [仓库名]"
  exit 1
fi

command -v git >/dev/null 2>&1 || { echo "✗ 没有找到 git，请先安装。"; exit 1; }

echo "==> 检查 GitHub 凭据"
HAS_GH=0
if command -v gh >/dev/null 2>&1; then
  HAS_GH=1
  if ! gh auth status >/dev/null 2>&1; then
    echo "✗ gh 已安装但没有登录，请先执行：gh auth login"
    exit 1
  fi
  echo "  ✓ 使用 gh CLI 登录态"
elif [ -n "${GITHUB_TOKEN:-${GH_TOKEN:-}}" ]; then
  echo "  ✓ 使用环境变量中的 GITHUB_TOKEN"
else
  echo "✗ 没有可用的 GitHub 凭据。请二选一："
  echo "   1) 安装 gh CLI 并执行 gh auth login（推荐）"
  echo "   2) 生成 Personal Access Token（repo + workflow 权限），然后："
  echo "      export GITHUB_TOKEN=ghp_xxxxxxxxxxxx"
  exit 1
fi

echo "==> 创建/绑定远程仓库 https://github.com/$USER_NAME/$REPO_NAME.git"
if [ "$HAS_GH" = "1" ]; then
  if gh repo view "$USER_NAME/$REPO_NAME" >/dev/null 2>&1; then
    echo "  · 仓库已存在，直接复用"
  else
    # GitHub Pages 免费版只支持公开仓库；如你的账号有 Pro/Team，可改成 --private
    gh repo create "$USER_NAME/$REPO_NAME" --public --description "瑞法的生日回忆录《时间列车》" || {
      echo "  · 创建失败（可能已存在或权限不足），继续尝试直接推送"
    }
  fi
  git remote remove origin 2>/dev/null || true
  git remote add origin "https://github.com/$USER_NAME/$REPO_NAME.git"
else
  API="https://api.github.com"
  if ! curl -sf -o /dev/null -H "Authorization: Bearer $GITHUB_TOKEN" "$API/user"; then
    echo "✗ GITHUB_TOKEN 无效或已过期。"
    exit 1
  fi
  if curl -sf -o /dev/null -H "Authorization: Bearer $GITHUB_TOKEN" "$API/repos/$USER_NAME/$REPO_NAME"; then
    echo "  · 仓库已存在，直接复用"
  else
    curl -sf -X POST -H "Authorization: Bearer $GITHUB_TOKEN" \
      "$API/user/repos" -d "{\"name\":\"$REPO_NAME\",\"description\":\"瑞法的生日回忆录《时间列车》\",\"private\":false}" >/dev/null \
      || { echo "✗ 创建仓库失败（token 需要 repo 权限）。"; exit 1; }
    echo "  ✓ 仓库已创建（public）"
  fi
  git remote remove origin 2>/dev/null || true
  git remote add origin "https://github.com/$USER_NAME/$REPO_NAME.git"
  git -c credential.helper= -c "credential.helper=!f() { echo username=$USER_NAME; echo password=$GITHUB_TOKEN; }; f" \
    push -u origin main
fi

if [ "$HAS_GH" = "1" ]; then
  git push -u origin main
fi

echo
echo "==> 等待自动部署（GitHub Actions → Deploy to GitHub Pages，通常 1-2 分钟）"
echo "    访问地址： https://$USER_NAME.github.io/$REPO_NAME/"
echo
echo "后续更新方法：在项目目录里执行"
echo "    git add -A && git commit -m 'update' && git push"
echo "推送后 GitHub Actions 会自动重新发布，网址不变。"
