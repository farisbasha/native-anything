import json, subprocess, time, sys, urllib.request, os
OUT='/Users/basha/rwa-local/expogate7/s11'
topics=['task','todo','kanban','notes','budget','expense','inventory','recipe','library','habit','crm','contacts','invoice','events','booking','workout','journal','school','admin dashboard']
repos={}; calls=0
def gh(q,page):
    global calls
    calls+=1
    r=subprocess.run(['gh','api','-X','GET','search/repositories','-f',f'q={q}','-f','sort=updated','-f','per_page=100','-f',f'page={page}'],capture_output=True,text=True)
    if r.returncode: print('ERR',q,r.stderr[:200],file=sys.stderr); time.sleep(30); return gh(q,page)
    return json.loads(r.stdout)
for t in topics:
    for lic in ['mit','apache-2.0']:
        q=f'react {t} license:{lic} fork:false archived:false size:<8000 pushed:>=2025-01-01'
        d=gh(q,1); items=d['items']
        if d['total_count']>100: items+=gh(q,2)['items']
        for it in items: repos.setdefault(it['full_name'],{k:it[k] for k in ['full_name','default_branch','size','fork','archived','pushed_at']}|{'license':(it.get('license') or {}).get('spdx_id')})
        time.sleep(2.2)
json.dump(repos,open(f'{OUT}/repos.json','w'))
print(calls,'calls',len(repos),'repos')
