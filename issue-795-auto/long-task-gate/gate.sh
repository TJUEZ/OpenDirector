#!/bin/bash
# usage: gate.sh CLIP ROUNDS
set -u
REPO=/tmp/odw/hwauto
PY=/Users/wzx/.t3/projects/onediretor/OpenDirector/.venv/bin/python
export PATH=/tmp/od795/installed/OpenDirector.app/Contents/Resources/runtime/bin:/usr/bin:/bin
export PYTHONPATH=$REPO/packages/core/src:$REPO/apps/api/src
clip=$1; rounds=$2; out=/tmp/odw/gate/out
for ((r=0; r<rounds; r++)); do
  if (( r % 2 == 0 )); then order="off default"; else order="default off"; fi
  for mode in $order; do
    rm -rf "$out"
    if [ $mode = off ]; then envset=(env OPENDIRECTOR_HWACCEL=off); else envset=(env -u OPENDIRECTOR_HWACCEL); fi
    log=$("${envset[@]}" $PY /tmp/odw/gate-scripts/one.py "$clip" "$out" 2>&1)
    decode=$(grep -o 'requested=[a-z]* confirmed=[a-z]*\( reason=[a-z_-]*\)\?' <<<"$log" | tail -1)
    result=$(grep '^RESULT ' <<<"$log" | cut -c8-)
    echo "$(basename $clip) round=$r mode=$mode decode=[${decode:-none}] $result"
    grep -v -e '^RESULT ' -e 'video decode:' <<<"$log" | head -5 | sed 's/^/  | /'
    rm -rf "$out"
  done
done
