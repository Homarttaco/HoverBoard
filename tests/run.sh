#!/bin/bash
# Runs every test, or the ones you name: tests/run.sh 17 19
# Needs a screen; without one: xvfb-run -a -s "-screen 0 1440x900x24" tests/run.sh
cd "$(dirname "$0")"; mkdir -p out; [ $# = 0 ] && set -- "" 3 4 6 7 8 9 10 11 12 13 14 15 16 17 18 19
r=0; for n in "$@"; do timeout 240 node test$n.js > out/test$n.txt 2>&1; c=$?; echo "test$n: $(grep -c '^ok' out/test$n.txt) ok, exit $c"; [ $c = 0 ] || r=1; grep '^FAIL\|^ERR\|^CRASH' out/test$n.txt && r=1; done; exit $r
