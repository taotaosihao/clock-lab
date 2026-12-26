#!/bin/sh
# Build the pages and collect the files to serve in ./site
set -e; cd "$(dirname "$0")/.."; python3 build.py; rm -rf site; mkdir -p site/vendor site/kicad
cp msd-clock-lab.html pn-studio.html diagnose.html site/; cp vendor/ngspice-engine.js vendor/eecircuit-engine.LICENSE site/vendor/; cp kicad/clock-link.zip site/kicad/
cp vendor/archivo/OFL.txt site/vendor/archivo-OFL.txt
cat > site/index.html <<'EOF'
<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=diagnose.html"><title>时钟问题处理台</title><script>location.replace('diagnose.html'+location.search+location.hash)</script></head><body><a href="diagnose.html">进入时钟问题处理台</a></body></html>
EOF
touch site/.nojekyll
