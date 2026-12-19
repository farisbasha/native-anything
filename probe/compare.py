"""compare.py <mono-dir> <windows-dir>: what differs between the two hosts of the same original, request by request.
UUIDs, timestamps and the request URI's authority are masked (the two runs have different clocks and host names)."""
import json, os, re, sys
a, b = sys.argv[1], sys.argv[2]
SKIP = {'date', 'server', 'x-sourcefiles', 'x-powered-by', 'content-length', 'connection', 'keep-alive', 'transfer-encoding'}
def norm(s):
    s = re.sub(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '<uuid>', s, flags=re.I)
    s = re.sub(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?([+-]\d{2}:\d{2}|Z)?', '<ts>', s)
    return re.sub(r'http://[^/\'"]+/', 'http://<host>/', s)
n = d = 0
for f in sorted(os.listdir(a)):
    x, y = json.load(open(f'{a}/{f}')), json.load(open(f'{b}/{f}'))
    n += 1; diffs = []
    if x['status'] != y['status']: diffs.append(f"status mono {x['status']} iis {y['status']}")
    for k in sorted(set(x['headers']) | set(y['headers'])):
        if k in SKIP: continue
        if x['headers'].get(k) != y['headers'].get(k): diffs.append(f"header {k}: mono {x['headers'].get(k)!r} iis {y['headers'].get(k)!r}")
    if norm(x['body']) != norm(y['body']): diffs.append(f"body: mono {norm(x['body'])[:200]!r} iis {norm(y['body'])[:200]!r}")
    if diffs:
        d += 1; print(f"== {x['id']}"); [print('   ' + z) for z in diffs]
print(f"{d} of {n} requests differ between Mono (xsp4) and Windows (IIS Express)")
