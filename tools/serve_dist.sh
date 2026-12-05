#!/bin/sh
# Copy dist/ into a flat folder (index.html + public/* at root, like the
# grok.com Build app) for local tests on :8765
set -e
ROOT="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
rm -rf /tmp/mlp-serve && mkdir -p /tmp/mlp-serve
cp "$ROOT/dist/index.html" /tmp/mlp-serve/
cp -r "$ROOT/dist/public/"* /tmp/mlp-serve/
echo "Served files are in /tmp/mlp-serve"
echo "Start a local server with:"
echo "  python3 -m http.server 8765 --directory /tmp/mlp-serve"
