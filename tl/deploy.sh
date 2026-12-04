#!/bin/sh
# 發佈秒開版：用 main 目前的程式產生 tl/pwa/，推到 gh-pages（GitHub Pages 會自動上線，使用者關掉 App 重開就是新版）
# 用法（在 repo 根目錄）：sh tl/deploy.sh
set -e
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then echo '還有沒 commit 的修改，先 commit 到 main 再發佈'; exit 1; fi
python3 tl/make_pwa.py
SRC=$(git rev-parse --short HEAD)
VER=$(grep -o "const 版本 = '[^'（]*" tl/app/Index.html | sed "s/.*'//")
rm -rf .gh-pages; git worktree prune
git fetch -q origin gh-pages
git worktree add -q --detach .gh-pages origin/gh-pages
cp tl/pwa/* .gh-pages/
cd .gh-pages
git add -A
if git diff --cached --quiet; then echo 'gh-pages 沒有變化'; else
  git commit -q -m "秒開版 v$VER（main $SRC）"
  git -c push.negotiate=true push origin HEAD:gh-pages
fi
cd .. && git worktree remove .gh-pages
echo "已發佈 v$VER"
