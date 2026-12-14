#!/bin/sh
set -eu
WT=/tmp/odw/hwauto
PY=/Users/wzx/.t3/projects/onediretor/OpenDirector/.venv/bin/python
W=/tmp/odw/evidence/hwauto/work
export PYTHONPATH=$WT/packages/core/src:$WT/apps/api/src
echo "## worktree $(git -C $WT rev-parse HEAD) (+ uncommitted: $(git -C $WT status --porcelain | wc -l | tr -d ' ') files)"
uname -mrs; sysctl -n machdep.cpu.brand_string
cd $W
run() {
  bin=$1; src=$2; gray=$3; tag=$(basename $src .mp4)-$gray-$(basename $(dirname $bin))
  rm -rf "$W/$tag-unset" "$W/$tag-off"
  echo "## $(basename $src) gray=$gray ffmpeg=$bin"
  env -u OPENDIRECTOR_HWACCEL PATH=$(dirname $bin):$PATH $PY -c "
import logging,sys; logging.basicConfig(level=logging.INFO, stream=sys.stdout, format='%(levelname)s %(name)s %(message)s')
from pathlib import Path; from opendirector.media import processing as p
print('unset:', len(p.frames_of(Path('$src'), Path('$W/$tag-unset'), gray=$gray)), 'frames')"
  OPENDIRECTOR_HWACCEL=off PATH=$(dirname $bin):$PATH $PY -c "
import logging,sys; logging.basicConfig(level=logging.INFO, stream=sys.stdout, format='%(levelname)s %(name)s %(message)s')
from pathlib import Path; from opendirector.media import processing as p
print('off:', len(p.frames_of(Path('$src'), Path('$W/$tag-off'), gray=$gray)), 'frames')"
  echo "differing PNGs: $(for f in $W/$tag-unset/*.png; do cmp -s $f $W/$tag-off/$(basename $f) || echo x; done | wc -l | tr -d ' ')"
}
P91=/tmp/od795/p91/ffmpeg
APP=/tmp/od795/installed/OpenDirector.app/Contents/Resources/runtime/bin/ffmpeg
P61=/tmp/od795/path/ffmpeg
for b in $P91 $P61 $APP; do echo "$b: $($b -hide_banner -version | head -1) | hwaccels: $($b -hide_banner -hwaccels | tail -n +2 | tr '\n' ' ')"; done
PATH=/tmp/od795/p91:$PATH ffmpeg -v error -y -f lavfi -i testsrc2=size=1920x1080:rate=30:duration=2 -c:v libx264 -pix_fmt yuv420p -bf 2 $W/testsrc2.mp4
run $P91 $W/testsrc2.mp4 False
run $P61 $W/testsrc2.mp4 False
run $APP $W/testsrc2.mp4 False
for clip in real_crowd_run_2160p50 real_park_joy_1080p50; do
  run $P91 /tmp/od795/$clip.mp4 False
  run $P91 /tmp/od795/$clip.mp4 True
done
run $APP /tmp/od795/real_crowd_run_2160p50.mp4 False
