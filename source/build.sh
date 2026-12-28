#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_modules/.bin/esbuild dsp.js --bundle --minify --outfile=worker.txt
node -e "const fs=require('fs');fs.writeFileSync('worker-code.js','export default '+JSON.stringify(fs.readFileSync('worker.txt','utf8')))"
node_modules/.bin/esbuild ui.js --bundle --minify --outfile=../studio.js --target=es2022
