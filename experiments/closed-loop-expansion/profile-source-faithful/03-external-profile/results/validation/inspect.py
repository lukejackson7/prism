import gzip,json,pathlib
root=pathlib.Path('.')
d=json.load(gzip.open(root/'evidence/saved-input.json.gz','rt',encoding='utf-8'))
out=[]
def walk(x,p=''):
 if isinstance(x,dict):
  for k,v in x.items(): walk(v,p+'/'+k)
 elif isinstance(x,list):
  for i,v in enumerate(x):walk(v,p+'/'+str(i))
 elif isinstance(x,str) and ('561-377-6341' in x or ('364-0278' in x and len(x)>1000)):
  contexts=[]
  for needle in ['561-377-6341','364-0278']:
   start=0
   while (i:=x.find(needle,start))>=0:
    contexts.append(x[max(0,i-700):i+700]);start=i+len(needle)
  out.append({'path':p,'length':len(x),'contexts':contexts})
walk(d)
(root/'results/validation/original-contexts.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
print(json.dumps([{'path':v['path'],'length':v['length']} for v in out],indent=2))
