#!/bin/bash
# One job of .github/workflows/translate.yml: gets the model and its server, then translates part I of N for one or more languages.
# translate.sh LIST LANGS I N
set -e; here=$(cd "$(dirname "$0")" && pwd); mkdir -p /tmp/llama; pushd /tmp/llama > /dev/null
# the newest build that has the server for Linux; if none is found, the one from Homebrew
u=$( { gh api 'repos/ggml-org/llama.cpp/releases?per_page=60' --jq '.[].assets[].browser_download_url' || true; } | grep -E 'bin-ubuntu-(22\.04-|24\.04-)?(cpu-)?x64(-cpu)?\.(tar\.gz|zip)$' | head -1 || true); echo "build: ${u:-Homebrew}"
if [ -n "$u" ]; then curl -sSL --retry 5 -o pack "$u"; case "$u" in *.zip) unzip -q pack;; *) tar xzf pack;; esac; bin=$(find . -name llama-server | head -1); chmod +x "$bin"; export LD_LIBRARY_PATH=$(dirname "$(realpath "$bin")")
else /home/linuxbrew/.linuxbrew/bin/brew install -q llama.cpp; bin=/home/linuxbrew/.linuxbrew/bin/llama-server; fi
curl -sSL --retry 5 -o m.gguf https://huggingface.co/mradermacher/translategemma-12b-it-GGUF/resolve/main/translategemma-12b-it.Q5_K_M.gguf
nohup "$bin" -m m.gguf -c 9216 -np 6 -t 4 --port 8080 > server.log 2>&1 &
for i in $(seq 90); do curl -sf http://127.0.0.1:8080/health && break; sleep 4; done
curl -sf http://127.0.0.1:8080/health || { tail -40 server.log; exit 1; }
popd > /dev/null; python3 "$here/translate.py" work "$1" "$2" "$3" "$4"
