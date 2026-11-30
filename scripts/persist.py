"""Build inspectable native Relate store from an approved local graph snapshot."""
import json,sys,pathlib,relate
if len(sys.argv)!=3:raise SystemExit('Usage: python scripts/persist.py graph.json new-store.rl')
g=json.loads(pathlib.Path(sys.argv[1]).read_text());target=pathlib.Path(sys.argv[2])
if target.exists():raise SystemExit('Refusing to overwrite existing store')
with relate.connect(str(target)) as c:
 for f in g['files']:c.execute('CREATE (:File {path:$path, hash:$hash, test:$test})',f)
 for e in g['edges']:c.execute('MATCH (a:File {path:$from}),(b:File {path:$to}) CREATE (a)-[:IMPORTS {line:$line, kind:$kind, typeOnly:$typeOnly, sourceHash:$sourceHash}]->(b)',{**e,'typeOnly':bool(e.get('typeOnly',False))})
 c.execute('CREATE (:Snapshot {id:$id, schema:$schema})',{'id':g['id'],'schema':g['schema']})
print('Persistent Relate store created. No imported project code executed.')
