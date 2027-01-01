import gzip, json, hashlib, urllib.request
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[2]
out=root/'results/implementation'
s=json.load(gzip.open(root/'evidence/saved-input.json.gz','rt',encoding='utf-8'))
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def inventory(d): return {str(p.relative_to(d)):sha(p) for p in d.rglob('*') if p.is_file()}
sources=s['ecosystemResearch']['sources']
evidence={'auditDate':s['auditDate'],'sourceSha256':sha(root/'evidence/saved-input.json.gz'),'sources':[{'pointer':f'/ecosystemResearch/sources/{i}', 'url':v['url'],'observedAt':v.get('observedAt'),'passages':v.get('passages',[]),'independence':v.get('independence'),'identity':v.get('identity')} for i,v in enumerate(sources)],'pages':s['raw']['pages'],'providerAccessibility':s['raw']['providerAccessibility'],'limitations':s['raw']['limitations'],'providerAnswers':[{k:q.get(k) for k in ['id','provider','model','configuration','observedAt','query','location','citations','retrieval','competitors','mentioned','recommended']} for q in s['savedPlan']['questions']]}
(out/'original-evidence.json').write_text(json.dumps(evidence,indent=2,ensure_ascii=False),encoding='utf-8')
b=inventory(root/'baseline/site'); c=inventory(root/'candidate/site')
checks={'siteByteIdentical':b==c,'baselineSiteHashes':b,'candidateSiteHashes':c,'deliverables':inventory(root/'candidate/deliverables'),'http':[]}
for side in ['baseline','candidate']:
 url=f'http://127.0.0.1:3050/02-strategic-evidence/{side}/site/'
 with urllib.request.urlopen(url) as r:
  body=r.read(); checks['http'].append({'url':url,'status':r.status,'headers':dict(r.headers),'bodySha256':hashlib.sha256(body).hexdigest(),'noindexInBody':b'noindex' in body.lower()})
assert checks['siteByteIdentical']
assert not checks['deliverables']
assert all(x['status']==200 and (x['noindexInBody'] or 'noindex' in str(x['headers']).lower()) for x in checks['http'])
(out/'checks.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')
rows=['# Provider accessibility: retained baseline and unchanged candidate','', 'Task assessment:900423:opportunity:1; relevant production URL https://jangelodesignbuild.com/. All 210 retained records for 15 URL variants are preserved in original-evidence.json. The following rows cover all 14 registry controls on the selected homepage. Baseline and candidate production conditions are the same historical observation, not current verification. No provider requests were made.','', '| Provider | Crawler or publishing control | Relevant URLs | Previous condition | Current condition | Verification method | Implemented changes | Remaining restrictions | Evidence | Limitations |','|---|---|---|---|---|---|---|---|---|---|']
for i,v in enumerate(s['raw']['providerAccessibility']):
 if v['url']!='https://jangelodesignbuild.com/': continue
 state=f"Declared: {v.get('declaredRobots')}; diagnostic: {v.get('auditorHttp')}; simulated: {v.get('simulatedHttp')}; genuine: {v.get('genuineCrawlerTraffic')}; indexed: {v.get('confirmedIndexing')}"
 state=state.replace('|','/')
 rows.append('| '+' | '.join([v['provider'],v['control'],v['url'],state,'Unchanged historical state; current BLOCKED','Retained robots/directives + auditor; loopback tests only','None','Live policy, edge and console access unavailable',f"original-evidence.json /providerAccessibility/{i}; {v.get('observedAt')}; robots {v.get('robotsEvidence')}",str(v.get('limitations','')).replace('|','/')])+' |')
rows+=['','Local fixture noindex/CSP isolation is intentional. No wildcard/group/path rules, raw robots file, redirects, security exceptions, trusted IP logs, provider consoles or live header evidence were available for independent current verification. All such current regressions are BLOCKED. No policy/security changes; training restrictions carry no deficiency penalty. Google-Extended is a policy token for training/non-Search grounding, not a crawler or Google Search opt-out. Search generative AI and Bing publishing controls require separate console/policy verification. No simulated user-agent evidence was promoted to genuine traffic or indexing.']
(out/'provider-matrix.md').write_text('\n'.join(rows),encoding='utf-8')
print(json.dumps({'siteByteIdentical':checks['siteByteIdentical'],'deliverables':len(checks['deliverables']),'sources':len(sources),'providerRecords':len(s['raw']['providerAccessibility']),'httpStatuses':[x['status'] for x in checks['http']]}))
