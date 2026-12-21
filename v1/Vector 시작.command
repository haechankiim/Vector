#!/bin/zsh
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
export PORT=4178
url="http://127.0.0.1:$PORT"
if curl -fs "$url/logo.svg" | grep -q 'Vector mark'; then
  open "$url"
  exit
fi
if ! command -v node >/dev/null; then
  echo "Node.js 22 이상을 설치해 주세요."
  read -k 1
  exit 1
fi
node server.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null' EXIT
for i in {1..40}; do
  if curl -fs "$url/logo.svg" | grep -q 'Vector mark'; then
    open "$url"
    wait "$pid"
    exit
  fi
  sleep .2
done
echo "포트 4178을 사용할 수 없습니다."
read -k 1
