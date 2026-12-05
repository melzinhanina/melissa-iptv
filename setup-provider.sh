#!/bin/sh
set -eu

PROVIDER_DIR="vendor/bgutil-ytdlp-pot-provider"
PROVIDER_VERSION="2.0.2"

if [ ! -d "$PROVIDER_DIR/.git" ]; then
  mkdir -p vendor
  git clone --depth 1 --branch "$PROVIDER_VERSION" https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git "$PROVIDER_DIR"
fi

if [ ! -f "$PROVIDER_DIR/server/build/main.js" ]; then
  cd "$PROVIDER_DIR/server"
  npm ci --no-audit --no-fund
  npx tsc
fi
