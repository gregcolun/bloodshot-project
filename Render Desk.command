#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
exec node ./desk/server.mjs --open
