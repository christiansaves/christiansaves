#!/bin/sh
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js n'est pas installé : https://nodejs.org"; exit 1; }
node server.js
