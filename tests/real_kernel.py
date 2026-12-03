#!/usr/bin/env python3
"""Isolated, real SSA-K + installed SSA. Preparation is explicit, no runtime downloads.
SSAK_ROOT, SSAK_MODEL, SSAK_PYTHON, SSA_FIXTURES must be supplied.
"""
import hashlib,json,os,shutil,socket,subprocess,tempfile,time,urllib.request,urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[1]
kernel=Path(os.environ['SSAK_ROOT']).resolve()
model=Path(os.environ['SSAK_MODEL']).resolve()
python=Path(os.path.abspath(os.environ['SSAK_PYTHON']))
fixtures=Path(os.environ['SSA_FIXTURES']).resolve()
evidence=root/'local/evidence';evidence.mkdir(parents=True,exist_ok=True)
def port():
 with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
def call(base,path,method='GET',data=None,headers=None,expect=200):
 if isinstance(data,dict):data=json.dumps(data).encode();headers={**(headers or {}),'Content-Type':'application/json'}
 req=urllib.request.Request(base+path,data=data,method=method,headers=headers or {})
 try:
  with urllib.request.urlopen(req,timeout=120) as r:status,body,h=r.status,r.read(),r.headers
 except urllib.error.HTTPError as e:status,body,h=e.code,e.read(),e.headers
 assert status==expect,(path,status,body[:200])
 return json.loads(body),h
expected_fixtures={'pt-0.wav':'c76df150e5e3477b612b8ecd6a70a1344cbfbc8e447c22d0438348996dd6222b','pt-1.wav':'260b0bdeb9b86e237c4680cb5e03f8a861d7095426c5ada5adc215505d84a29b'}
for name,digest in expected_fixtures.items():
 assert hashlib.sha256((fixtures/name).read_bytes()).hexdigest()==digest, 'Public fixture changed: '+name
report={'kernel_sha':subprocess.check_output(['git','-C',str(kernel),'rev-parse','HEAD'],text=True).strip(),'offline_environment':True,'checks':{}}
assert report['kernel_sha']=='6db2d4bb76563e911ba575245b7dd999cee09679'
with tempfile.TemporaryDirectory(prefix='ssa-real-') as tmp:
 t=Path(tmp);procs=[]
 env={**os.environ,'HF_HUB_OFFLINE':'1','TRANSFORMERS_OFFLINE':'1','HF_DATASETS_OFFLINE':'1'}
 def spawn(args,log):
  f=(evidence/log).open('w');p=subprocess.Popen(list(map(str,args)),env=env,stdout=f,stderr=f);procs.append((p,f));return p
 def wait_ready(url,headers):
  for _ in range(200):
   try:call(url,'/v1/health',headers=headers);return
   except (OSError,AssertionError):time.sleep(.1)
  raise RuntimeError('Service failed to become ready')
 try:
  # Install both products into disposable prefixes; production is never used.
  subprocess.run(['cmake','--install',str(kernel/'build/release'),'--prefix',str(t/'kernel-prefix')],check=True,stdout=subprocess.DEVNULL)
  subprocess.run(['cmake','--install',str(root/'build/release'),'--prefix',str(t/'ssa-prefix')],check=True,stdout=subprocess.DEVNULL)
  kp=port();kbase=f'http://127.0.0.1:{kp}'
  alice,bob,admin=os.urandom(32).hex(),os.urandom(32).hex(),os.urandom(32).hex()
  config={'data_dir':str(t/'kernel-data'),'model':str(model),'worker':str(t/'kernel-prefix/share/ssak/adapters/asr_worker.py'),'python':str(python),'port':kp,'device':'cpu','precision':'int8','threads':2,'credentials':{alice:'alice',bob:'bob',admin:'local'}}
  (t/'kernel.json').write_text(json.dumps(config))
  kernelproc=spawn([t/'kernel-prefix/bin/ssakd','--config',t/'kernel.json'],'kernel.log')
  ah={'Authorization':'Bearer '+alice};wait_ready(kbase,ah)
  health,_=call(kbase,'/v1/capabilities',headers=ah);assert health['readiness'];report['capabilities']=health
  def wait_job(base,j,h):
   for _ in range(1800):
    if j['state'] not in ('queued','running','cancelling'):return j
    time.sleep(.1);j,_=call(base,'/v1/jobs/'+j['job_id'],headers=h)
   raise RuntimeError('Inference deadline exceeded')
  media,_=call(kbase,'/v1/media','POST',(fixtures/'pt-0.wav').read_bytes(),{**ah,'Content-Type':'application/octet-stream','X-Filename':'pt-0.wav'})
  j,_=call(kbase,'/v1/jobs','POST',{'media_id':media['media_id'],'language':'pt'},{**ah,'Idempotency-Key':'f0-real'},202)
  j=wait_job(kbase,j,ah);assert j['state']=='completed',j
  tr,_=call(kbase,'/v1/transcripts/'+j['transcript_id'],headers=ah)
  assert tr['segments'] and tr['processing']['device']=='cpu' and tr['asr']['text']
  for fmt in ['txt','json','srt','vtt','handoff']:
   e,_=call(kbase,f"/v1/transcripts/{tr['transcript_id']}/export?format={fmt}",headers=ah)
   assert hashlib.sha256(e['content'].encode()).hexdigest()==e['content_sha256']
  verify,_=call(kbase,f"/v1/transcripts/{tr['transcript_id']}/verify",headers=ah);assert verify['status']=='intact'
  report['f0']={'transcript_id':tr['transcript_id'],'source_sha256':tr['source']['sha256'],'digest':tr['integrity']['content_sha256'],'segments':len(tr['segments']),'exports':['txt','json','srt','vtt','handoff'],'verify':verify['status']}
  metadata_env={**env,'SSAK_URL':kbase,'SSAK_TOKEN':alice,'SSAK_OTHER_TOKEN':bob,'SSAK_TRANSCRIPT':tr['transcript_id']}
  contract=json.loads(subprocess.check_output([str(python),str(kernel/'tests/metadata.py')],env=metadata_env,text=True))
  report['checks']['metadata_contract']=contract
  def host(name,token,kernel_url=None):
   hp=port();base=f'http://127.0.0.1:{hp}'
   (t/(name+'-token')).write_text(token);(t/(name+'-token')).chmod(0o600)
   cfg={'kernel_url':kernel_url or kbase,'kernel_token_file':str(t/(name+'-token')),'access_file':str(t/(name+'-access')),'port':hp}
   cfg_path=t/(name+'.json');cfg_path.write_text(json.dumps(cfg))
   p=spawn([t/'ssa-prefix/bin/ssa','--config',cfg_path],name+'.log')
   for _ in range(100):
    try:
     with urllib.request.urlopen(base,timeout=1) as r:
      if r.status==200:break
    except OSError:time.sleep(.05)
   else:raise RuntimeError('SSA failed')
   code=(t/(name+'-access')).read_text()
   s,h=call(base,'/login','POST',{'access_code':code},{'Origin':base})
   headers={'Origin':base,'Cookie':h['Set-Cookie'].split(';')[0],'X-SSA-CSRF':s['csrf']}
   return base,headers,p,cfg_path,code
  abase,headers,hostproc,cfg,code=host('alice',alice)
  bbase,bheaders,_,_,_=host('bob',bob)
  call(bbase,'/api/v1/transcripts/'+tr['transcript_id'],headers=bheaders,expect=404)
  # Session CSRF values cannot authorize another session.
  s,h=call(abase,'/login','POST',{'access_code':code},{'Origin':abase})
  cross={**headers,'Cookie':h['Set-Cookie'].split(';')[0]}
  call(abase,'/api/v1/jobs','POST',{},cross,expect=403)
  report['checks']['owner_and_session_isolation']='pass'
  # Real browser upload, review, exports and two-tab conflict.
  browser_env={**env,'SSA_URL':abase,'SSA_ACCESS_CODE':code,'SSA_FIXTURE':str(fixtures/'pt-1.wav'),'SSA_EVIDENCE':str(evidence)}
  subprocess.run(['node',str(root/'tests/browser.mjs')],env=browser_env,check=True)
  report['browser']=json.loads((evidence/'browser.json').read_text())
  # Actual idempotency, cancellation and retry through SSA's public boundary.
  payload={'media_id':media['media_id'],'language':'pt'};ih={**headers,'Idempotency-Key':'f1-repeat'}
  j1,_=call(abase,'/api/v1/jobs','POST',payload,ih,202)
  j2,_=call(abase,'/api/v1/jobs','POST',payload,ih,202);assert j1['job_id']==j2['job_id']
  call(abase,'/api/v1/jobs','POST',{**payload,'language':'en'},ih,409)
  jq,_=call(abase,'/api/v1/jobs','POST',payload,headers,202)
  cancelled,_=call(abase,'/api/v1/jobs/'+jq['job_id']+'/cancel','POST',{},headers);assert cancelled['state'] in ('cancelled','cancelling')
  terminal=wait_job(kbase,cancelled,ah);assert terminal['state']=='cancelled'
  retry,_=call(abase,'/api/v1/jobs/'+jq['job_id']+'/retry','POST',{},headers,200)
  assert wait_job(kbase,retry,ah)['state']=='completed'
  report['checks']['idempotency_cancel_retry']='pass'
  # Video offset and explicit no-audio error via host, no player claim.
  mv,_=call(abase,'/api/v1/media','POST',(fixtures/'delayed.mp4').read_bytes(),{**headers,'Content-Type':'application/octet-stream','X-Filename':'delayed.mp4'})
  jv,_=call(abase,'/api/v1/jobs','POST',{'media_id':mv['media_id'],'language':'en','audio_track':0},headers,202)
  jv=wait_job(kbase,jv,ah);assert jv['state']=='completed'
  tv,_=call(abase,'/api/v1/transcripts/'+jv['transcript_id'],headers=headers);assert tv['source']['audio_offset_ms']>=1900
  call(abase,'/api/v1/media','POST',(fixtures/'no-audio.mp4').read_bytes(),{**headers,'Content-Type':'application/octet-stream'},422)
  report['checks']['video_offset_no_audio']={'status':'pass','offset_ms':tv['source']['audio_offset_ms'],'fixture':'delayed.mp4 (derived video, real JFK audio)'}
  # Restart only SSA. Kernel keeps pending work, session is intentionally invalidated.
  jr,_=call(abase,'/api/v1/jobs','POST',payload,headers,202)
  hostproc.terminate();hostproc.wait(timeout=10)
  call(kbase,'/v1/jobs/'+jr['job_id'],headers=ah)
  hostproc=spawn([t/'ssa-prefix/bin/ssa','--config',cfg],'alice-restart.log')
  for _ in range(100):
   try:call(abase,'/session',expect=401);break
   except OSError:time.sleep(.05)
  s,h=call(abase,'/login','POST',{'access_code':code},{'Origin':abase})
  headers={**headers,'Cookie':h['Set-Cookie'].split(';')[0],'X-SSA-CSRF':s['csrf']}
  recovered,_=call(abase,'/api/v1/jobs/'+jr['job_id'],headers=headers);assert recovered['job_id']==jr['job_id']
  assert wait_job(kbase,jr,ah)['state']=='completed'
  report['checks']['host_restart_job_recovery']='pass'
  # Kernel/model errors remain explicit. Start separate daemon without local model.
  badcfg={**config,'data_dir':str(t/'bad-data'),'model':str(t/'absent-model'),'port':port()};(t/'bad.json').write_text(json.dumps(badcfg));badbase=f"http://127.0.0.1:{badcfg['port']}"
  spawn([t/'kernel-prefix/bin/ssakd','--config',t/'bad.json'],'model-error.log');wait_ready(badbase,ah)
  badhealth,_=call(badbase,'/v1/health',headers=ah);assert not badhealth['readiness']
  bm,_=call(badbase,'/v1/media','POST',(fixtures/'pt-0.wav').read_bytes(),{**ah,'Content-Type':'application/octet-stream'})
  badhost,badh,_,_,_=host('missing-model',alice,badbase)
  bj,_=call(badhost,'/api/v1/jobs','POST',{'media_id':bm['media_id'],'language':'pt'},badh,503)
  assert bj['code']=='MODEL_UNAVAILABLE'
  report['checks']['missing_model_failure']={'status':'pass','code':bj['code'],'http_status':503}
  # CLI compatibility against the same isolated instance.
  cli=json.loads(subprocess.check_output([str(t/'kernel-prefix/bin/ssak'),'transcripts','get',tr['transcript_id']],env={**env,'SSAK_URL':kbase,'SSAK_TOKEN':alice}))
  assert cli['integrity']==tr['integrity'];report['checks']['cli_rest_compatibility']='pass'
  # Isolated kernel restart: metadata persists without changing immutable transcript.
  kernelproc.terminate();kernelproc.wait(timeout=15)
  kernelproc=spawn([t/'kernel-prefix/bin/ssakd','--config',t/'kernel.json'],'kernel-restart.log');wait_ready(kbase,ah)
  persisted,_=call(kbase,f"/v1/transcripts/{tr['transcript_id']}/metadata",headers=ah)
  assert persisted['version']==1 and persisted['fields']['title']=='Ensaio de campo'
  original_after,_=call(kbase,f"/v1/transcripts/{tr['transcript_id']}",headers=ah);assert original_after==tr
  # Restore only an API-created backup of the disposable test archive.
  backup,_=call(kbase,'/v1/backups','POST',{'name':'metadata-check'},{'Authorization':'Bearer '+admin})
  assert backup['complete']
  shutil.copytree(t/'kernel-data/backups/metadata-check',t/'restored-data')
  restorecfg={**config,'data_dir':str(t/'restored-data'),'port':port()}
  (t/'restore.json').write_text(json.dumps(restorecfg))
  restored=spawn([t/'kernel-prefix/bin/ssakd','--config',t/'restore.json'],'restore.log')
  restorebase=f"http://127.0.0.1:{restorecfg['port']}";wait_ready(restorebase,ah)
  restored_metadata,_=call(restorebase,f"/v1/transcripts/{tr['transcript_id']}/metadata",headers=ah)
  assert restored_metadata==persisted
  restored_original,_=call(restorebase,f"/v1/transcripts/{tr['transcript_id']}",headers=ah);assert restored_original==tr
  restored_verify,_=call(restorebase,f"/v1/transcripts/{tr['transcript_id']}/verify",headers=ah);assert restored_verify['status']=='intact'
  restored.terminate();restored.wait(timeout=15)
  report['checks']['metadata_backup_restore']='pass'
  # Delete a disposable metadata-bearing transcript and verify cleanup via public API.
  subprocess.run([str(python),str(kernel/'tests/metadata.py')],env={**metadata_env,'SSAK_TRANSCRIPT':tv['transcript_id'],'SSAK_METADATA_DELETE':'1'},check=True)
  report['checks']['metadata_kernel_restart_and_delete']='pass'
  # Do not write transcript text or credentials into public evidence.
  report['fixture']={'name':'CML-TTS Portuguese ground_truth pt-0/pt-1','license':'CC BY 4.0','purpose':'ASR only; no human voice identification','sha256':[hashlib.sha256((fixtures/f'pt-{i}.wav').read_bytes()).hexdigest() for i in range(2)]}
  (evidence/'real-kernel.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps(report,indent=2))
 finally:
  for p,f in reversed(procs):
   if p.poll() is None:p.terminate();p.wait(timeout=15)
   f.close()
