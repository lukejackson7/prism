"""Read-only check of the original acceptance source ledger; no production writes."""
import hashlib,json,pathlib,sqlite3
root=pathlib.Path('experiments/closed-loop-expansion')
ledger=json.loads((root/'source-ledger.json').read_text(encoding='utf8'))
connection=sqlite3.connect(pathlib.Path('data/aeo.db').resolve().as_uri()+'?mode=ro',uri=True)
queries={'reports':'SELECT snapshot FROM reports WHERE id=?','audits':'SELECT findings FROM audits WHERE id=?','settings':'SELECT value FROM settings WHERE key=?'}
for record in ledger['records']:
    value=connection.execute(queries[record['table']],(record['key'],)).fetchone()[0]
    assert hashlib.sha256(value.encode()).hexdigest()==record['sha256'],record['key']
print(json.dumps({'access':'SQLite read-only','protectedOriginalRecords':len(ledger['records']),'unchanged':True}))
