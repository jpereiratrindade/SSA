#!/usr/bin/env python3
"""Start an isolated persistent demonstration; owns only its child processes."""
import argparse,json,os,secrets,socket,subprocess,time
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--kernel-root',type=Path,required=True);p.add_argument('--model',type=Path,required=True);p.add_argument('--python',type=Path,required=True)
p.add_argument('--directory',type=Path,default=Path('local/demo'));p.add_argument('--port',type=int,default=8790);p.add_argument('--kernel-port',type=int,default=28788)
a=p.parse_args();root=Path(__file__).resolve().parents[1];a.kernel_root=a.kernel_root.resolve();a.model=a.model.resolve();a.python=Path(os.path.abspath(a.python));d=a.directory.resolve()
assert subprocess.check_output(['git','-C',str(a.kernel_root),'rev-parse','HEAD'],text=True).strip()=='6db2d4bb76563e911ba575245b7dd999cee09679','Use the pinned kernel'
assert a.model.is_dir() and a.python.is_file(),'Model and Python must be prepared explicitly'
for port in (a.port,a.kernel_port):
 with socket.socket() as s:s.bind(('127.0.0.1',port))
os.umask(0o077);d.mkdir(parents=True,exist_ok=True)
subprocess.run(['cmake','--install',str(root/'build/release'),'--prefix',str(d/'ssa')],check=True,stdout=subprocess.DEVNULL)
subprocess.run(['cmake','--install',str(a.kernel_root/'build/release'),'--prefix',str(d/'kernel')],check=True,stdout=subprocess.DEVNULL)
if not (d/'kernel.json').exists():
 token=secrets.token_hex(32);(d/'operator-token').write_text(token)
 (d/'kernel.json').write_text(json.dumps({'data_dir':str(d/'kernel-data'),'model':str(a.model),'python':str(a.python),'worker':str(d/'kernel/share/ssak/adapters/asr_worker.py'),'port':a.kernel_port,'device':'cpu','precision':'int8','threads':2,'credentials':{token:'ssa-demo'}},indent=2))
 (d/'ssa.json').write_text(json.dumps({'kernel_url':f'http://127.0.0.1:{a.kernel_port}','kernel_token_file':str(d/'operator-token'),'access_file':str(d/'access-code'),'port':a.port},indent=2))
else:
 kc=json.loads((d/'kernel.json').read_text());sc=json.loads((d/'ssa.json').read_text())
 assert kc['port']==a.kernel_port and sc['port']==a.port,'Existing installation has other ports; use a separate directory'
 assert kc['model']==str(a.model) and kc['python']==str(a.python),'Existing installation has another profile; use a separate directory'
children=[];logs=[]
try:
 for name in ('kernel','ssa'):
  log=(d/(name+'.log')).open('a');logs.append(log)
  binary=d/name/'bin'/('ssakd' if name=='kernel' else 'ssa')
  children.append(subprocess.Popen([str(binary),'--config',str(d/(name+'.json'))],stdout=log,stderr=log,env={**os.environ,'HF_HUB_OFFLINE':'1','TRANSFORMERS_OFFLINE':'1'}))
 print(f'SSA: http://127.0.0.1:{a.port}\nCódigo de acesso: arquivo {d / "access-code"}\nCtrl+C encerra somente esta demonstração. Acervo preservado em {d}.',flush=True)
 while all(child.poll() is None for child in children):time.sleep(.5)
 raise RuntimeError('A demo process stopped; inspect private local logs')
except KeyboardInterrupt:pass
finally:
 for child in reversed(children):
  if child.poll() is None:child.terminate();child.wait(timeout=15)
 for log in logs:log.close()
