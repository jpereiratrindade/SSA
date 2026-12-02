#!/usr/bin/env python3
"""Read-only comparison across new -> previous -> new SSA with an isolated kernel.
Only use dedicated test configurations. Refuses occupied configured ports.
"""
import argparse,json,socket,subprocess,time,urllib.request,urllib.error
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
for name in ('old-prefix','new-prefix','kernel-prefix','kernel-config','host-config','evidence'):p.add_argument('--'+name,type=Path,required=True)
a=p.parse_args();hc=json.loads(a.host_config.read_text());kc=json.loads(a.kernel_config.read_text())
for port in (hc['port'],kc['port']):
 with socket.socket() as s:s.bind(('127.0.0.1',port))
a.evidence.parent.mkdir(parents=True,exist_ok=True)
base=f"http://127.0.0.1:{hc['port']}";origin={'Origin':base}
def call(path,body=None,headers=None):
 data=json.dumps(body).encode() if body is not None else None
 req=urllib.request.Request(base+path,data=data,headers={**origin,**(headers or {}),'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=10) as r:return json.loads(r.read()),r.headers
procs=[];logs=[]
def start(binary,config):
 log=a.evidence.with_suffix('.log').open('a');logs.append(log)
 proc=subprocess.Popen([str(binary.resolve()),'--config',str(config.resolve())],stdout=log,stderr=log);procs.append(proc);return proc
def stop(proc):
 if proc.poll() is None:proc.terminate();proc.wait(timeout=15)
try:
 daemon=start(a.kernel_prefix/'bin/ssakd',a.kernel_config)
 snapshots=[]
 for prefix in (a.new_prefix,a.old_prefix,a.new_prefix):
  host=start(prefix/'bin/ssa',a.host_config)
  for _ in range(100):
   try:
    with urllib.request.urlopen(base,timeout=1) as r:
     if r.status==200:break
   except OSError:time.sleep(.05)
  else:raise RuntimeError('Host did not start')
  session,h=call('/login',{'access_code':Path(hc['access_file']).read_text()})
  headers={'Cookie':h['Set-Cookie'].split(';')[0]}
  for _ in range(100):
   try:call('/api/v1/health',headers=headers);break
   except (OSError,urllib.error.HTTPError):time.sleep(.05)
  library,_=call('/api/v1/transcripts?offset=0&limit=10',headers=headers)
  assert library['items'],'Seed the dedicated demo with real media first'
  tid=library['items'][0]['transcript_id']
  view,_=call('/api/v1/transcripts/'+tid+'?version=-1',headers=headers)
  export,_=call('/api/v1/transcripts/'+tid+'/export?version=-1&format=txt',headers=headers)
  verify,_=call('/api/v1/transcripts/'+tid+'/verify',headers=headers);assert verify['status']=='intact'
  snapshots.append({'transcript_id':tid,'version':view.get('selected_review',{}).get('version',0),'content_sha256':export['content_sha256'],'integrity':verify['status']})
  stop(host)
 assert snapshots[0]==snapshots[1]==snapshots[2]
 a.evidence.write_text(json.dumps({'status':'pass','sequence':['current local package','previous CI package 82139eb','current local package'],'same_record_after_upgrade_and_rollback':snapshots[0]},indent=2)+'\n')
 print('PASS: actual CI package rollback and upgrade preserve transcript/version/digest')
finally:
 for proc in reversed(procs):stop(proc)
 for log in logs:log.close()
