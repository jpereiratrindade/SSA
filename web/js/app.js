import {Client} from './api/client.js';
const api=new Client(), $=id=>document.getElementById(id);
let health, selected, dirty=false, latest=0, pending, timer, failures=0, authenticated=false, busy=false;
const offsets={transcripts:0,jobs:0},next={};
const say=text=>$('notice').textContent=text;
function failure(e){say(`${e.code||'ERRO'}: ${e.message}${e.requestId?' · pedido '+e.requestId:''}`);if(e.status===401) showLogin();}
function showLogin(){authenticated=false;clearTimeout(timer);$('workspace').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;}
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(text,fn){const b=element('button',text);b.type='button';b.addEventListener('click',()=>Promise.resolve().then(fn).catch(failure));return b;}
function protectDraft(){return !dirty || confirm('Descartar o rascunho não salvo?');}
async function connect(){
  try {
    health=await api.health();
    $('connection').textContent=`SSA-K ${health.kernel_version} · ${health.readiness?'pronto':'modelo/worker indisponível'} · ${health.asr.device} / ${health.asr.precision} / ${health.asr.threads} threads`;
    $('diagnostics').textContent=JSON.stringify(await api.request('/api/v1/doctor'),null,2);
    $('limits').textContent=`Limites: ${Math.floor(health.max_media_bytes/1048576)} MiB · ${health.max_duration_ms/60000} min. Perfil global, somente leitura.`;
    $('diarization').disabled=!health.diarization_available;
    if(!health.diarization_available) $('diarization').checked=false;
    $('submit-job').disabled=!health.readiness||busy;
    say('Conectado. Conteúdo e processamento permanecem na instância local do SSA-K.');
  }catch(e){health=undefined;$('submit-job').disabled=true;$('save').disabled=true;$('connection').textContent='Conexão indisponível ou incompatível';throw e;}
}
async function start(){await api.session();authenticated=true;$('login-panel').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;try{await connect();await refresh();}catch(e){failure(e);}schedule();}
$('login').addEventListener('submit',async e=>{e.preventDefault();try{await api.login($('access-code').value);$('access-code').value='';await start();}catch(e){failure(e);}});
$('logout').onclick=async()=>{if(!protectDraft())return;try{await api.json('/logout',{});location.reload();}catch(e){failure(e);}};
$('reconnect').onclick=async()=>{try{await connect();await refresh();}catch(e){failure(e);}};
async function listing(kind){
  const result=await api.list(kind,offsets[kind]);next[kind]=result.next_offset;
  const container=$(kind==='jobs'?'jobs':'library'),fragment=document.createDocumentFragment();
  for(const item of result.items){
    const row=element('div');row.className='item';
    if(kind==='transcripts'){
      row.append(element('small',item.created_at),button(item.transcript_id.slice(0,12)+'…',()=>open(item.transcript_id)),element('small',`SHA-256 ${item.integrity.content_sha256}`));
    }else{
      row.append(element('strong',item.state),element('small',item.job_id),element('small',`Fase: ${item.progress?.phase||'não informada'}`));
      if(item.error)row.append(element('small',JSON.stringify(item.error)));
      if(['queued','running'].includes(item.state))row.append(button('Cancelar',async()=>{await api.action(item.job_id,'cancel');await refresh();}));
      if(['failed','cancelled'].includes(item.state))row.append(button('Repetir',async()=>{await api.action(item.job_id,'retry');await refresh();}));
      if(item.transcript_id)row.append(button('Abrir transcrição',()=>open(item.transcript_id)));
    }
    fragment.append(row);
  }
  if(!result.items.length)fragment.append(element('p','Nenhum item nesta página.'));
  // Avoid replacing focused job buttons during polling.
  if(!container.contains(document.activeElement))container.replaceChildren(fragment);
  const prefix=kind==='jobs'?'jobs':'library';$(prefix+'-prev').disabled=offsets[kind]===0;$(prefix+'-next').disabled=result.next_offset===null;
}
for(const [kind,prefix] of [['jobs','jobs'],['transcripts','library']]){
 $(prefix+'-prev').onclick=()=>{offsets[kind]=Math.max(0,offsets[kind]-10);listing(kind).catch(failure);};
 $(prefix+'-next').onclick=()=>{if(next[kind]!==null)offsets[kind]=next[kind];listing(kind).catch(failure);};
}
async function refresh(){await Promise.all([listing('jobs'),listing('transcripts')]);}
function schedule(){clearTimeout(timer);if(authenticated)timer=setTimeout(async()=>{try{await refresh();if(failures){await connect();say('Conexão recuperada; jobs recuperados do kernel.');}failures=0;}catch(e){failures++;failure(e);}schedule();},Math.min(3000*2**Math.min(failures,4),30000));}
async function submitPending(){if(!pending)return;const j=await api.submit(pending.payload,pending.key);pending=undefined;$('resume-submit').hidden=true;say(`Job ${j.job_id}: ${j.state}`);await refresh();}
$('resume-submit').onclick=()=>submitPending().catch(failure);
$('ingest').addEventListener('submit',async e=>{
 e.preventDefault();if(!health?.readiness||busy)return;
 if(pending){say('Resolva a submissão pendente antes de criar outra intenção.');return;}
 const file=$('media').files[0];if(!file)return;
 if(file.size>health.max_media_bytes){say('Arquivo excede o limite informado pelo kernel.');return;}
 if(!confirm(`Enviar ${file.name} ao kernel local e iniciar transcrição em ${$('language').value}, faixa ${$('track').value}${$('diarization').checked?', com agrupamento anônimo':''}?`))return;
 busy=true;$('submit-job').disabled=true;
 try{
  $('upload-status').textContent='Enviando mídia…';
  const media=await api.upload(file);
  pending={key:crypto.randomUUID(),payload:{media_id:media.media_id,language:$('language').value,audio_track:Number($('track').value),diarization:$('diarization').checked}};
  $('resume-submit').hidden=false;$('upload-status').textContent=`Mídia registrada: ${media.media_id}. Submetendo job…`;
  await submitPending();$('upload-status').textContent='Job registrado. Acompanhe o processamento.';
 }catch(e){failure(e);$('upload-status').textContent=pending?'Submissão incerta. Consulte os jobs e retome com a mesma chave.':'Upload não confirmado. Consulte o kernel antes de reenviar.';}
 finally{busy=false;$('submit-job').disabled=!health?.readiness;}
});
async function open(id,version=-1,force=false){
 if(!force&&!protectDraft())return;
 const t=await api.get(id,version);
 if(version===-1||!selected||selected.transcript_id!==id)latest=t.selected_review?.version||0;
 selected=t;dirty=false;
 $('empty').hidden=true;$('editor').hidden=false;$('conflict').hidden=true;
 const current=t.selected_review?.version||0;
 $('version-label').textContent=`v${current}${current===0?' · original imutável':''}`;
 $('version').replaceChildren(...Array.from({length:latest+1},(_,v)=>{const o=element('option',v===0?'v0 · original':`v${v}`);o.value=v;o.selected=v===current;return o;}));
 $('source').textContent=`${t.source.filename} · ${(t.source.duration_ms/1000).toFixed(1)} s · faixa ${t.source.audio_track} · offset ${t.source.audio_offset_ms} ms · ${t.processing.device} / ${t.processing.precision} · ${t.transcript_id} · SHA-256 ${t.source.sha256}`;
 $('full-text').textContent=t.asr.text||'Texto integral ausente no contrato recebido.';
 $('review-full').hidden=!t.selected_review?.text_utf8;$('review-text').textContent=t.selected_review?.text_utf8||'';
 $('warnings').textContent=(t.warnings||[]).join('\n')+(current&&!t.selected_review?.text_utf8?'\nProjeção integral da revisão indisponível; texto ASR original preservado acima.':'');
 const fragment=document.createDocumentFragment();
 for(const s of t.segments){
  const row=element('div');row.className='segment';const label=element('label',`${s.segment_id} · ${(s.start_ms/1000).toFixed(2)}–${(s.end_ms/1000).toFixed(2)} s · ${s.speaker_id?'Voz '+s.speaker_id:'voz desconhecida'}`);
  const input=element('textarea');input.value=s.text;input.dataset.segmentId=s.segment_id;input.maxLength=65536;input.required=true;input.addEventListener('input',()=>{dirty=true;$('save').disabled=!health;});label.append(input);row.append(label);
  if(s.identity_suggestion)row.append(element('small','Sugestão não confirmada: '+JSON.stringify(s.identity_suggestion)));
  if(s.identity_confirmation)row.append(element('small','Confirmação registrada: '+JSON.stringify(s.identity_confirmation)));
  fragment.append(row);
 }
 $('segments').replaceChildren(fragment);$('save').disabled=true;$('export-info').textContent='';
}
$('version').onchange=async()=>{try{await open(selected.transcript_id,Number($('version').value));}catch(e){failure(e);}finally{$('version').value=String(selected.selected_review?.version||0);}};
$('review-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!selected||!health||!dirty)return;
 const changes=[...$('segments').querySelectorAll('textarea')].filter((input,i)=>input.value!==selected.segments[i].text).map(input=>({segment_id:input.dataset.segmentId,text:input.value}));
 if(!changes.length){say('Nenhuma alteração de texto.');return;}
 $('save').disabled=true;
 try{await api.review(selected.transcript_id,selected.selected_review?.version||0,changes,$('reason').value);await open(selected.transcript_id,-1,true);say('Nova versão salva. Original v0 preservado.');}
 catch(e){if(e.status===409){$('conflict').hidden=false;say('Conflito de versão. Compare antes de descartar seu rascunho.');}else failure(e);$('save').disabled=false;}
});
$('compare').onclick=async()=>{try{const t=await api.get(selected.transcript_id);$('remote-text').textContent=`Versão atual: ${t.selected_review?.version||0}\n`+t.segments.map(s=>`${s.segment_id}: ${s.text}`).join('\n');}catch(e){failure(e);}};
$('discard').onclick=()=>open(selected.transcript_id).catch(failure);
$('verify').onclick=async()=>{try{say('Integridade: '+JSON.stringify(await api.verify(selected.transcript_id)));}catch(e){failure(e);}};
$('export').onclick=async()=>{
 try{
  const e=await api.export(selected.transcript_id,selected.selected_review?.version||0,$('format').value);
  const bytes=new TextEncoder().encode(e.content);
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==e.content_sha256)throw new Error('Digest da exportação divergente; download interrompido.');
  $('export-info').textContent=`v${e.selected_version} · SHA-256 ${digest}\n${(e.warnings||[]).join('\n')}`;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));const a=element('a');a.href=url;a.download=`${selected.transcript_id}-v${e.selected_version}.${e.format==='handoff'?'handoff.json':e.format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch(e){failure(e);}
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
start().catch(e=>{if(e.status===401){showLogin();say('Entre para acessar a instância local.');}else failure(e);});
