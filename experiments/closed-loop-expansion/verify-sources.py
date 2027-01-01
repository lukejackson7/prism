import sqlite3,pathlib,json,hashlib,datetime
root=pathlib.Path('experiments/closed-loop-expansion');ledger=json.loads((root/'source-ledger.json').read_text(encoding='utf8'));c=sqlite3.connect(pathlib.Path('data/aeo.db').resolve().as_uri()+'?mode=ro',uri=True)
for r in ledger['records']:
 if r['table']=='reports':data=c.execute('SELECT snapshot FROM reports WHERE id=?',(r['key'],)).fetchone()[0]
 elif r['table']=='audits':data=c.execute('SELECT findings FROM audits WHERE id=?',(r['key'],)).fetchone()[0]
 elif r['table']=='settings':data=c.execute('SELECT value FROM settings WHERE key=?',(r['key'],)).fetchone()[0]
 else:raise ValueError('Unexpected protected table')
 assert hashlib.sha256(data.encode()).hexdigest()==r['sha256'],str(r)
result={'verifiedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'access':'SQLite read-only','protectedOriginalRecords':len(ledger['records']),'unchanged':True};(root/'source-record-integrity.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result))
