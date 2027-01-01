import gzip, hashlib, json, pathlib, urllib.request, re
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(__file__).resolve().parent
def sha(b): return hashlib.sha256(b).hexdigest()
def inventory(folder): return {str(f.relative_to(folder)).replace('\\','/'):sha(f.read_bytes()) for f in folder.rglob('*') if f.is_file()}
d=json.load(gzip.open(ROOT/'evidence/saved-input.json.gz','rt',encoding='utf-8'))
b,c=inventory(ROOT/'baseline'),inventory(ROOT/'candidate')
frozen=json.loads((ROOT/'results/frozen-candidate.json').read_text())['candidate']
r={'originalSha256':sha((ROOT/'evidence/saved-input.json.gz').read_bytes()),'provenance':d['provenance'],'baseline':b,'candidate':c,'frozenMatches':c==frozen,'completeDiff':[{'file':k,'before':b.get(k),'after':c.get(k)} for k in sorted(b.keys()|c.keys()) if b.get(k)!=c.get(k)],'deliverables':inventory(ROOT/'candidate/deliverables'),'sources':d['ecosystemResearch']['sources'],'originalHomepage':d['raw']['pages'][0], 'providerAccessibility':d['raw']['providerAccessibility'],'http':[]}
class Parse(HTMLParser):
 def __init__(self): super().__init__();self.tags=[]
 def handle_starttag(self,t,a): self.tags.append([t,dict(a)])
for mode in ['baseline','candidate']:
 for file in sorted((ROOT/mode/'site').rglob('*.html')):
  rel=file.relative_to(ROOT/mode/'site').as_posix(); url='http://127.0.0.1:3050/02-strategic-evidence/'+mode+'/site/'+rel.removesuffix('index.html')
  with urllib.request.urlopen(url) as res:
   body=res.read(); text=body.decode(); parser=Parse();parser.feed(text)
   schemas=[json.loads(s) for s in re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>',text,re.S)]
   r['http'].append({'url':url,'relativeFile':rel,'status':res.status,'headers':dict(res.headers),'matchesDisk':body==file.read_bytes(),'normalizedBodyHash':sha(text.replace('/02-strategic-evidence/'+mode+'/site','/SITE').encode()),'schemasParsed':len(schemas),'tags':parser.tags})
r['servedParity']={x['relativeFile']:x['normalizedBodyHash']==next(y['normalizedBodyHash'] for y in r['http'] if '/candidate/' in y['url'] and y['relativeFile']==x['relativeFile']) for x in r['http'] if '/baseline/' in x['url']}
(OUT/'checks.json').write_text(json.dumps(r,indent=2,ensure_ascii=True),encoding='utf-8')
print(json.dumps({'frozenMatches':r['frozenMatches'],'diff':r['completeDiff'],'deliverables':r['deliverables'],'httpCount':len(r['http']),'httpAll200':all(x['status']==200 for x in r['http']),'httpAllMatchDisk':all(x['matchesDisk'] for x in r['http']),'sourceURLs':[s['url'] for s in r['sources']],'providerShape':str(d['raw']['providerAccessibility'])[:1600]},indent=2))
