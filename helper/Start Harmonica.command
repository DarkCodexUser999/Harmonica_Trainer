#!/bin/bash
# Double-click to open the harmonica trainer in Safari.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.homebrew/bin:$HOME/.volta/bin"
if ! command -v node >/dev/null; then
  for n in "$HOME"/.nvm/versions/node/*/bin; do [ -x "$n/node" ] && PATH="$PATH:$n"; done
fi
if ! command -v node >/dev/null; then
  echo "This needs Node.js, a free tool. Get it from https://nodejs.org, then double-click Start Harmonica again."
  read -r -p "Press Return to close."
  exit 1
fi
exec node app/helper.mjs
