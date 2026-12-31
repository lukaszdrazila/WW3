#!/bin/bash
# One job of .github/workflows/translate.yml: gets the model and its server, then translates one stretch of the list for one or more languages.
# translate.sh LIST LANGS FROM TO
set -e; here=$(cd "$(dirname "$0")" && pwd); mkdir -p /tmp/llama; pushd /tmp/llama > /dev/null
# the newest build that has the server for Linux; if none is found, the one from Homebrew
u=$( { gh api 'repos/ggml-org/llama.cpp/releases?per_page=60' --jq '.[].assets[].browser_download_url' || true; } | grep -E 'bin-ubuntu-(22\.04-|24\.04-)?(cpu-)?x64(-cpu)?\.(tar\.gz|zip)$' | head -1 || true); echo "build: ${u:-Homebrew}"
if [ -n "$u" ]; then curl -sSL --retry 5 -o pack "$u"; case "$u" in *.zip) unzip -q pack;; *) tar xzf pack;; esac; bin=$(find . -name llama-server | head -1); chmod +x "$bin"; export LD_LIBRARY_PATH=$(dirname "$(realpath "$bin")")
else /home/linuxbrew/.linuxbrew/bin/brew install -q llama.cpp; bin=/home/linuxbrew/.linuxbrew/bin/llama-server; fi
url=https://huggingface.co/unsloth/gemma-4-26B-A4B-it-qat-GGUF/resolve/main/gemma-4-26B-A4B-it-qat-UD-Q4_K_XL.gguf; opt="-c 12288 -np 3 --jinja --no-mmproj"
curl -sSL --retry 5 -o m.gguf "$url"; sudo systemctl stop docker docker.socket containerd snapd || true  # every bit of memory counts
# more swap and a low priority, otherwise about one runner in seven dies or loses its connection to GitHub
{ sudo fallocate -l 6G /extra.swap && sudo chmod 600 /extra.swap && sudo mkswap -q /extra.swap && sudo swapon /extra.swap; } || true
# no prompt cache in memory: it grows to 8 GB and the machine dies
nohup nice -n 10 "$bin" -m m.gguf $opt -t 4 --cache-ram 0 --ctx-checkpoints 1 --port 8080 > server.log 2>&1 &
for i in $(seq 150); do curl -sf http://127.0.0.1:8080/health && break; sleep 4; done
curl -sf http://127.0.0.1:8080/health || { tail -40 server.log; exit 1; }
popd > /dev/null; python3 "$here/translate.py" work "$1" "$2" "$3" "$4"
