import json, urllib.request, concurrent.futures as cf, re
import os; OUT=os.path.expanduser('~/rwa-expogate7/s11')
repos=json.load(open(f'{OUT}/repos.json'))
seen=set(l.strip() for l in open(f'{OUT}/excluded.txt') if l.strip())
KIT=re.compile(r'^(@mui/|@material-ui/|@chakra-ui/|antd$|@mantine/|@nextui-org/|@heroui/|primereact$|react-bootstrap$|@headlessui/react$|semantic-ui-react$|@fluentui/|rsuite$|@blueprintjs/|evergreen-ui$|flowbite-react$|daisyui$)')
ANIM=re.compile(r'^(framer-motion|motion|gsap|react-spring|@react-spring/.*|canvas-confetti|react-confetti|lottie-react|lottie-web|animejs|aos|react-transition-group)$')
BACK=re.compile(r'^(firebase|@supabase/.*|convex|express|@prisma/client|mongoose|pg|mysql2|electron|@tauri-apps/.*|msw|dexie|idb|appwrite|@clerk/.*|next|@remix-run/.*|react-native)$')
def pkg(r):
    for b in [r['default_branch']]:
        import subprocess
        p=subprocess.run(["curl","-4","-sf","--max-time","20",f"https://raw.githubusercontent.com/{r['full_name']}/{b}/package.json"],capture_output=True)
        try: return json.loads(p.stdout) if p.returncode==0 else None
        except Exception: return None
import threading
lock=threading.Lock()
done={}
if os.path.exists(f"{OUT}/pf.jsonl"):
    for l in open(f"{OUT}/pf.jsonl"):
        n,v=json.loads(l); done[n]=v
def check(name):
    if name in done: return name,done[name]
    n,v=check0(name)
    with lock:
        open(f"{OUT}/pf.jsonl","a").write(json.dumps([n,v])+"\n")
    return n,v
def check0(name):
    r=repos[name]
    if name in seen: return name,'excluded (used or judged before)'
    if r['fork'] or r['archived']: return name,'2: fork/archived'
    if r['size']>=8000: return name,'2: size'
    if r['license'] not in ('MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC'): return name,f"1: licence {r['license']}"
    p=pkg(r)
    if not p: return name,'no root package.json'
    deps={**p.get('dependencies',{}),**p.get('devDependencies',{})}
    rv=deps.get('react','')
    if not re.search(r'(^|[^0-9])(18|19)\.', rv): return name,f'3: react {rv}'
    if not ('vite' in deps or 'react-scripts' in deps): return name,'3: not vite/cra'
    if not any(k in deps for k in ['react-router-dom','react-router','@tanstack/react-router','wouter']): return name,'4: no router'
    for k in deps:
        if KIT.match(k): return name,f'7: ui kit {k}'
        if ANIM.match(k): return name,f'7: animation {k}'
        if BACK.match(k): return name,f'3: backend/storage {k}'
    charts=[k for k in deps if re.search(r'chart|recharts|apexcharts|nivo|victory|d3',k)]
    return name,'PASS'+(' chart' if charts else '')
res={}
with cf.ThreadPoolExecutor(32) as ex:
    for n,v in ex.map(check,list(repos)): res[n]=v
json.dump(res,open(f'{OUT}/prefilter.json','w'),indent=0)
from collections import Counter
print(Counter(v.split(':')[0] for v in res.values()).most_common(12))
print(sum(v.startswith('PASS') for v in res.values()),'pass')
