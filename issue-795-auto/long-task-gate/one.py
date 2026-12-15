import hashlib, json, logging, os, resource, sys, time
from pathlib import Path
from opendirector.media import processing as media
logging.basicConfig(level=logging.INFO, format='%(levelname)s %(name)s %(message)s')
source, out = Path(sys.argv[1]), Path(sys.argv[2])
start = time.perf_counter()
error = None
try:
    frames = media.frames_of(source, out)
except Exception as exc:
    frames, error = [], repr(exc)
wall = time.perf_counter() - start
usage = resource.getrusage(resource.RUSAGE_CHILDREN)
digest = hashlib.sha256()
for frame in frames:
    digest.update(hashlib.sha256(frame.read_bytes()).digest())
print('RESULT ' + json.dumps({'frames': len(frames), 'wall': wall, 'cpu': usage.ru_utime + usage.ru_stime,
                              'digest': digest.hexdigest(), 'error': error}), flush=True)
