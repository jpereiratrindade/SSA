#!/usr/bin/env python3
import hashlib,json,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files={p.relative_to(root/'web').as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((root/'web').rglob('*')) if p.is_file()}
bundle=hashlib.sha256(json.dumps(files,sort_keys=True,separators=(',',':')).encode()).hexdigest()
manifest={'artifact':'ssa-web/0.1.0-dev','bundle_sha256':bundle,'files':files,'compatibility':json.loads((root/'contracts/compatibility.json').read_text())}
Path(sys.argv[1]).write_text(json.dumps(manifest,indent=2)+'\n')
print(bundle)
