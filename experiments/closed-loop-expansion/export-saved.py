import sqlite3,json,pathlib,gzip,hashlib,datetime
root=pathlib.Path('experiments/closed-loop-expansion')
c=sqlite3.connect(pathlib.Path('data/aeo.db').resolve().as_uri()+'?mode=ro',uri=True)
ledger=[]
def record(table,key,payload):
 ledger.append({'table':table,'key':key,'sha256':hashlib.sha256(payload.encode()).hexdigest()})
def report(rid):
 row=c.execute('SELECT revision,audit_id,snapshot FROM reports WHERE id=?',(rid,)).fetchone();record('reports',rid,row[2]);a=json.loads(row[2]);ar=c.execute('SELECT started_at,findings FROM audits WHERE id=?',(row[1],)).fetchone();record('audits',row[1],ar[1]);return {'reportId':rid,'revision':row[0],'auditId':row[1],'assessment':a,'raw':json.loads(ar[1]),'auditDate':ar[0]}
def setting(key):
 txt=c.execute('SELECT value FROM settings WHERE key=?',(key,)).fetchone()[0];record('settings',key,txt);return json.loads(txt)
def save(name,data):
 p=root/name/'evidence';p.mkdir(parents=True,exist_ok=True);blob=gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),mtime=0);(p/'saved-input.json.gz').write_bytes(blob);print(name,len(blob),hashlib.sha256(blob).hexdigest())
save('01-technical-entity',report(16))
e=setting('ecosystem.evidence.https://jangelodesignbuild.com/')
plan=setting('research.plan.f29ac2bf-6fef-49ec-a83c-70e0149786a0.423')
ar=c.execute('SELECT started_at,findings FROM audits WHERE id=1102').fetchone();record('audits',1102,ar[1])
save('02-strategic-evidence',{'reportId':900423,'revision':1,'auditId':1102,'raw':json.loads(ar[1]),'auditDate':ar[0],'savedPlan':plan,'ecosystemResearch':e,'business':'J. Angelo Design Build','website':'https://jangelodesignbuild.com/','provenance':'Saved research plan for prospect 423; no formal report exists. 900423 is a test-only prompt association ID, not a saved historical report.'})
x=report(38);x['ecosystemResearch']=setting('ecosystem.evidence.https://cadenroofing.com/');save('03-external-profile',x)
(root/'source-ledger.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'databaseAccess':'read-only; selected original payloads hashed without rewriting','records':ledger},indent=2),encoding='utf-8')
