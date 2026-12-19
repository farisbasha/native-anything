"""replay.py <config.api.json> <base-url> <out-dir>: send the config's hand-written requests in order (captures
`body.X` filled in), write status, headers and body of each to out-dir/<n>.json. Cross-check only (Mono against IIS)."""
import json, re, sys, urllib.request, urllib.error
cfg, base, out = sys.argv[1], sys.argv[2].rstrip('/'), sys.argv[3]
import os; os.makedirs(out, exist_ok=True)
reqs = [r for c in json.load(open(cfg))['corpus'] if c['kind'] == 'requests' for r in c['requests']]
vars = {}
sub = lambda s: re.sub(r'\{\{(\w+)\}\}', lambda m: str(vars.get(m.group(1), '{{%s}}' % m.group(1))), s)
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None
opener = urllib.request.build_opener(NoRedirect)
for i, r in enumerate(reqs):
    body = r.get('body')
    if body is None and 'json' in r: body = json.dumps(r['json'])
    data = sub(body).encode() if body is not None else (b'' if r['method'] in ('POST', 'PUT') else None)
    h = {k: sub(v) for k, v in r.get('headers', {}).items()}
    if body is not None: h.setdefault('Content-Type', r.get('contentType') or 'application/json')
    req = urllib.request.Request(base + sub(r['path']), data=data, method=r['method'], headers=h)
    try: res = opener.open(req, timeout=60); status, hdrs, raw = res.status, res.headers, res.read()
    except urllib.error.HTTPError as e: status, hdrs, raw = e.code, e.headers, e.read()
    text = raw.decode('utf-8', 'replace')
    try: parsed = json.loads(text)
    except Exception: parsed = None
    for c in r.get('captures', []):
        try: vars[c['var']] = parsed[c['from'].split('.', 1)[1]]
        except Exception: pass
    json.dump({'id': r['id'], 'status': status, 'headers': {k.lower(): v for k, v in hdrs.items()}, 'body': text},
              open(f'{out}/{i:03d}.json', 'w'), indent=1)
    print(status, r['method'], r['path'], r['id'])
