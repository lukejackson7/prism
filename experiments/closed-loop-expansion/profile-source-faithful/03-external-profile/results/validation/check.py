import gzip,json,pathlib,hashlib,urllib.request,re
r=pathlib.Path('.');o=r/'results/validation'
d=json.load(gzip.open(r/'evidence/saved-input.json.gz','rt',encoding='utf-8'))['ecosystemResearch']
s=next(s for s in d['sources'] if 'roofing-company-nearme' in s.get('url',''))
(o/'original-listing.json').write_text(json.dumps(s,indent=2),encoding='utf-8')
for p in s['passages']:
 t=p['excerpt'];i=t.find('561-377-6341');print(t[max(0,i-450):i+450])
(o/'official-home.json').write_text(json.dumps(d['officialPages'][0],indent=2),encoding='utf-8')
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
b={str(p.relative_to(r/'baseline')).replace('\\','/'):h(p) for p in (r/'baseline').rglob('*') if p.is_file()}
c={str(p.relative_to(r/'candidate')).replace('\\','/'):h(p) for p in (r/'candidate').rglob('*') if p.is_file()}
f=json.loads((r/'results/frozen-candidate.json').read_text())['candidate']
res={'baseline':b,'candidate':c,'diff':[k for k in set(b)|set(c) if b.get(k)!=c.get(k)],'freezeMatches':c==f,'http':[]}
for variant in ['baseline','candidate']:
 for path in ['account/','account/edit','account/profile.json','account/activity.json']+['site/'+str(p.relative_to(r/'candidate/site')).replace('\\','/').replace('index.html','') for p in (r/'candidate/site').rglob('index.html')]:
  url='http://127.0.0.1:3051/03-external-profile/'+variant+'/'+path
  req=urllib.request.urlopen(url);data=req.read();file=variant+'-'+re.sub('[^a-zA-Z0-9]','_',path)+'.txt';(o/file).write_bytes(data)
  res['http'].append({'url':url,'status':req.status,'headers':dict(req.headers),'file':file})
(o/'checks.json').write_text(json.dumps(res,indent=2),encoding='utf-8');print({'diff':res['diff'],'freezeMatches':c==f,'httpCount':len(res['http'])})
