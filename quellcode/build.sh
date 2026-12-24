#!/bin/bash
set -e
cd "$(dirname "$0")"
cat 00_head.html $(ls *.js) 99_tail.html > ../index.html
cat $(ls *.js) > /tmp/chk.js; node --check /tmp/chk.js && echo OK $(wc -c < ../index.html)
