import hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
m=json.loads((root/'contracts/compatibility.json').read_text())
assert hashlib.sha256((root/'contracts/ssak-openapi.json').read_bytes()).hexdigest()==m['openapi_sha256']
s=json.loads((root/'contracts/ssak-openapi.json').read_text())
assert s['info']['version']==m['kernel_version']
assert '/v1/media' in s['paths'] and 'get' not in s['paths']['/v1/media']
print('Pinned public contract verified')
