"""Host boundary checks; no simulated kernel or inference."""
import json,os,socket,subprocess,sys,tempfile,time,urllib.request,urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[1]
binary=Path(sys.argv[1]).resolve()
def request(base,path='/',method='GET',body=None,headers=None):
 try:
  with urllib.request.urlopen(urllib.request.Request(base+path,data=body,method=method,headers=headers or {}),timeout=5) as r:return r.status,r.read(),r.headers
 except urllib.error.HTTPError as e:return e.code,e.read(),e.headers
with tempfile.TemporaryDirectory(prefix='ssa-security-') as t:
 p=Path(t)
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 token=os.urandom(32).hex();(p/'kernel-token').write_text(token);(p/'kernel-token').chmod(0o600)
 c={'kernel_url':'http://127.0.0.1:1','kernel_token_file':str(p/'kernel-token'),'access_file':str(p/'access'),'web_root':str(root/'web'),'port':port}
 (p/'config').write_text(json.dumps(c));proc=subprocess.Popen([str(binary),'--config',str(p/'config')],stderr=subprocess.PIPE)
 base=f'http://127.0.0.1:{port}'
 try:
  for _ in range(100):
   try:
    if request(base)[0]==200:break
   except OSError:time.sleep(.05)
  else:raise AssertionError('Host failed to start')
  assert (p/'access').stat().st_mode&0o777==0o600
  status,body,headers=request(base);assert token.encode() not in body
  assert "frame-ancestors 'none'" in headers['Content-Security-Policy']
  assert request(base,headers={'Host':'evil.example'})[0]==403
  assert request(base,headers={'Origin':'https://evil.example'})[0]==403
  assert request(base,headers={'Sec-Fetch-Site':'cross-site'})[0]==403
  assert request(base,'/api/v1/health')[0]==401
  assert request(base,'/../../etc/passwd')[0]==404
  assert request(base,'/login','POST',b'{}',{'Content-Type':'application/json'})[0]==403
  headers={'Origin':base,'Content-Type':'application/json'}
  assert request(base,'/login','POST',b'{"access_code":"bad"}',headers)[0]==401
  status,body,h=request(base,'/login','POST',json.dumps({'access_code':(p/'access').read_text()}).encode(),headers)
  assert status==200
  cookie=h['Set-Cookie'];assert 'HttpOnly' in cookie and 'SameSite=Strict' in cookie
  csrf=json.loads(body)['csrf'];headers={**headers,'Cookie':cookie.split(';')[0]}
  assert request(base,'/api/v1/jobs','POST',b'{}',headers)[0]==403
  headers['X-SSA-CSRF']=csrf
  assert request(base,'/api/v1/backups','POST',b'{}',headers)[0]==403
  assert request(base,'/api/v1/media/import','POST',b'{}',headers)[0]==403
  assert request(base,'/api/v1/health?url=http://evil.example',headers=headers)[0]==400
  assert request(base,'/api/v1/health',headers=headers)[0]==503
  assert request(base,'/logout','POST',b'{}',headers)[0]==200
  assert request(base,'/session',headers=headers)[0]==401
 finally:
  proc.terminate();proc.wait(timeout=10)
  assert token not in proc.stderr.read().decode()
 # Symlink and world-readable credentials must fail closed.
 (p/'link').symlink_to(p/'kernel-token');c['kernel_token_file']=str(p/'link');(p/'config').write_text(json.dumps(c))
 assert subprocess.run([str(binary),'--config',str(p/'config')],capture_output=True).returncode==1
 (p/'kernel-token').chmod(0o644);c['kernel_token_file']=str(p/'kernel-token');(p/'config').write_text(json.dumps(c))
 assert subprocess.run([str(binary),'--config',str(p/'config')],capture_output=True).returncode==1
print('PASS: session, CSRF, Host, Origin, routes, traversal, secrets, unavailable kernel, credential permissions')
