Long-task gate for #794 / #795 on PR #875 head 5adfa2b2e9ace7946bbc0197412a11f48a14d74c.

Sources (Tears of Steel, CC-BY, Blender Foundation), cut with `ffmpeg -ss 300 -t N -map 0:v:0 -c copy -an`:
- tos1080-300s-60s.mp4: from https://download.blender.org/demo/movies/ToS/tears_of_steel_1080p.mov.zip, 1920x800 H.264 Main, 24 fps, 1441 frames. sha256 e927328a08833164b9e25f51bc1cf79aa0c23413a6214b38715e8a80b11a6ae1
- tos4k-300s-20s.mp4: from https://download.blender.org/demo/movies/ToS/tearsofsteel_4k.mov.zip, 3840x1714 H.264 High L5.1, 24 fps, 482 frames. sha256 2cc2ef62afee1033a0b0f5701e3ae182478175760393acc11fdaff061f16880a

Run: `gate.sh CLIP 6` — 6 rounds, off/default order alternating (ABBA), each run a fresh process calling `frames_of`, with the installed OpenDirector.app bundled FFmpeg 9.1 first on PATH. `digest` hashes every PNG in order.
