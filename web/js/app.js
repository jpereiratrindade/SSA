import {Client} from './api/client.js';
import {duration,dateTime,jobStatus,jobError} from './presentation.js';
const api=new Client(), $=id=>document.getElementById(id);
let recordMetadata, metadataDirty=false;
let health, selected, dirty=false, latest=0, pending, timer, failures=0, authenticated=false, busy=false, submittedJobId;
const offsets={transcripts:0,jobs:0},next={};
const metadata=new Map(),metadataPending=new Map(),jobNames=new Map();
function remember(t){const m={filename:t.source.filename,duration_ms:t.source.duration_ms};metadata.delete(t.transcript_id);metadata.set(t.transcript_id,m);if(metadata.size>100)metadata.delete(metadata.keys().next().value);return m;}
async function describe(id){
 if(metadata.has(id)){const value=metadata.get(id);if(!value.retryAt||value.retryAt>Date.now())return value;metadata.delete(id);}
 if(!metadataPending.has(id))metadataPending.set(id,api.get(id,0).then(remember).catch(e=>{const value={error:e.message,retryAt:Date.now()+30000};metadata.set(id,value);if(metadata.size>100)metadata.delete(metadata.keys().next().value);return value;}).finally(()=>metadataPending.delete(id)));
 return metadataPending.get(id);
}
const say=text=>$('notice').textContent=text;
function failure(e){say(`${e.code||'ERRO'}: ${e.message}${e.requestId?' · pedido '+e.requestId:''}`);if(e.status===401) showLogin();}
function showLogin(){authenticated=false;clearTimeout(timer);$('workspace').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;}
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(text,fn){const b=element('button',text);b.type='button';b.addEventListener('click',()=>Promise.resolve().then(fn).catch(failure));return b;}
function protectDraft(){return !(dirty||metadataDirty) || confirm('Descartar o rascunho não salvo?');}
const views={
 'transcription':{hash:'#/transcricao',title:'Transcrição',description:'Leia o texto completo e revise quando desejar.'},
 'new-transcription':{hash:'#/nova',title:'Nova transcrição',description:'Envie um áudio ou vídeo para transcrever localmente.'},
 'library-panel':{hash:'#/acervo',title:'Acervo',description:'Suas gravações e transcrições, com espaço para encontrar o que procura.'},
 'processing-panel':{hash:'#/processamento',title:'Processamento',description:'Acompanhe a fila e consulte o histórico das suas gravações.'}
};
function currentView(){return Object.keys(views).find(id=>views[id].hash===location.hash||'#'+id===location.hash)||'transcription';}
function renderView(focus=false){
 const id=currentView(),view=views[id];
 for(const key of Object.keys(views))$(key).hidden=key!==id;
 for(const link of document.querySelectorAll('.sidebar nav a')){
  const active=link.hash===view.hash;link.classList.toggle('active',active);
  if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 }
 $('page-title').textContent=view.title;$('page-description').textContent=view.description;$('section-crumb').textContent=view.title;
 document.title=view.title+' · SSA';
 if(location.hash!==view.hash)history.replaceState(null,'',view.hash);
 if(focus&&authenticated){$('page-title').focus({preventScroll:true});window.scrollTo(0,0);}
}
function navigate(id){
 const hash=views[id].hash;
 if(location.hash!==hash){history.pushState(null,'',hash);renderView(true);}else renderView();
}
document.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="#/"]');
 if(!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const id=Object.keys(views).find(key=>views[key].hash===link.hash);
 if(id){event.preventDefault();navigate(id);}
});
window.addEventListener('popstate',()=>renderView(true));
window.addEventListener('hashchange',()=>renderView(true));
renderView();

async function connect(){
  try {
    health=await api.health();
    $('connection').textContent=health.readiness?'Conectado · processamento local':'Processamento indisponível · ver diagnóstico';
    $('diagnostics').textContent=JSON.stringify(await api.request('/api/v1/doctor'),null,2);
    $('limits').textContent=`Limites: ${Math.floor(health.max_media_bytes/1048576)} MiB · ${health.max_duration_ms/60000} min. Perfil global, somente leitura.`;
    $('diarization').disabled=!health.diarization_available;
    if(!health.diarization_available) $('diarization').checked=false;
    $('submit-job').disabled=!health.readiness||busy;
    say('Pronto. Escolha uma gravação ou abra uma transcrição do acervo.');
  }catch(e){health=undefined;$('submit-job').disabled=true;$('save').disabled=true;$('connection').textContent='Conexão indisponível ou incompatível';throw e;}
}
async function start(){await api.session();authenticated=true;$('login-panel').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;renderView();try{await connect();await refresh();}catch(e){failure(e);}schedule();}
$('login').addEventListener('submit',async e=>{e.preventDefault();try{await api.login($('access-code').value);$('access-code').value='';await start();}catch(e){failure(e);}});
$('logout').onclick=async()=>{if(!protectDraft())return;try{await api.json('/logout',{});location.reload();}catch(e){failure(e);}};
$('reconnect').onclick=async()=>{try{await connect();await refresh();}catch(e){failure(e);}};
async function listing(kind){
  const result=await api.list(kind,offsets[kind]);next[kind]=result.next_offset;
  const container=$(kind==='jobs'?'jobs':'library'),fragment=document.createDocumentFragment();
  // Only public transcript reads; three lookups at a time, deduplicated across lists.
  const ids=[...new Set(result.items.map(item=>item.transcript_id).filter(Boolean))];
  for(let start=0;start<ids.length;start+=3)await Promise.all(ids.slice(start,start+3).map(describe));
  for(const item of result.items){
    if(kind==='transcripts'&&item.source){const m=remember({transcript_id:item.transcript_id,source:item.source});m.fields=item.metadata?.fields;}
    const row=element('div');row.className='item';row.setAttribute('role','listitem');
    const info=element('div');info.className='item-info';
    const actions=element('div');actions.className='item-actions';
    const meta=item.transcript_id?metadata.get(item.transcript_id):undefined;
    if(kind==='transcripts'){
      info.append(element('strong',item.metadata?.fields?.title||meta?.filename||'Transcrição de '+dateTime(item.created_at)),element('small',`${meta?.duration_ms!==undefined?duration(meta.duration_ms)+' · ':''}${dateTime(item.created_at)}`));
      if(item.metadata?.fields){const f=item.metadata.fields;const context=[f.project,f.location,...f.tags].filter(Boolean);if(context.length)info.append(element('small',context.join(' · ')));}
      const openButton=button('Ler transcrição',()=>open(item.transcript_id));openButton.dataset.transcriptId=item.transcript_id;actions.append(openButton);
      const details=element('details');details.append(element('summary','Identificação e integridade'),element('small',item.transcript_id),element('small',`SHA-256 ${item.integrity.content_sha256}`));row.append(details);
    }else{
      row.dataset.jobId=item.job_id;row.dataset.state=item.state;
      if(item.job_id===submittedJobId)$('upload-status').textContent=item.state==='completed'?'Transcrição concluída. Você já pode ler o resultado.':jobStatus(item)+'.';
      const status=element('span',jobStatus(item));status.className='job-state '+item.state;
      info.append(status,element('strong',meta?.fields?.title||meta?.filename||jobNames.get(item.job_id)||'Gravação enviada em '+dateTime(item.created_at)));
      info.append(element('small',`${meta?.duration_ms!==undefined?duration(meta.duration_ms)+' · ':''}Enviado em ${dateTime(item.created_at)}`));
      if(item.state==='completed')info.append(element('small','Transcrição disponível para leitura.'));
      if(item.state==='queued')info.append(element('small','Aguardando o processamento local.'));
      if(item.state==='cancelling')info.append(element('small','Aguarde a confirmação do cancelamento.'));
      const details=element('details');details.append(element('summary','Detalhes do processamento'),element('small',item.job_id),element('small',`Estado: ${item.state} · fase: ${item.progress?.phase||'não informada'}`));
      if(item.error){info.append(element('p',jobError(item.error)));details.append(element('small',JSON.stringify(item.error)));}row.append(details);
      if(['queued','running'].includes(item.state))actions.append(button('Cancelar',async()=>{await api.action(item.job_id,'cancel');await refresh();}));
      if(['failed','cancelled'].includes(item.state))actions.append(button('Tentar novamente',async()=>{const retry=await api.action(item.job_id,'retry');if(jobNames.has(item.job_id))jobNames.set(retry.job_id,jobNames.get(item.job_id));await refresh();}));
      if(item.transcript_id)actions.append(button('Ler transcrição',()=>open(item.transcript_id)));
    }
    if(meta?.error)info.append(element('small','Detalhes da gravação indisponíveis: '+meta.error));
    row.prepend(info,actions);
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
async function submitPending(){if(!pending)return;const j=await api.submit(pending.payload,pending.key);jobNames.set(j.job_id,pending.filename);submittedJobId=j.job_id;pending=undefined;navigate('processing-panel');$('resume-submit').hidden=true;say(`Gravação recebida. ${jobStatus(j)}.`);await refresh();}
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
  pending={filename:file.name,key:crypto.randomUUID(),payload:{media_id:media.media_id,language:$('language').value,audio_track:Number($('track').value),diarization:$('diarization').checked}};
  $('resume-submit').hidden=false;$('upload-status').textContent='Gravação recebida. Iniciando transcrição…';
  await submitPending();
 }catch(e){failure(e);$('upload-status').textContent=pending?'Submissão incerta. Consulte os jobs e retome com a mesma chave.':'Upload não confirmado. Consulte o kernel antes de reenviar.';}
 finally{busy=false;$('submit-job').disabled=!health?.readiness;}
});
async function open(id,version=-1,force=false){
 if(!force&&!protectDraft())return;
 const t=await api.get(id,version);remember(t);
 const keepMetadataDraft=force&&metadataDirty&&selected?.transcript_id===id;
 const m=health?.transcript_metadata==='ssak.transcript-metadata/1'?await api.metadata(id):undefined;
 if(version===-1||!selected||selected.transcript_id!==id)latest=t.selected_review?.version||0;
 selected=t;dirty=false;
 if(!keepMetadataDraft){metadataDirty=false;recordMetadata=m;renderMetadata();}
 $('empty').hidden=true;$('editor').hidden=false;$('conflict').hidden=true;
 $('record-details').open=false;
 $('inspection').open=false;$('source-details').open=false;
 $('document-title').textContent=m?.fields.title||t.source.filename;
 $('document-summary').textContent=`${duration(t.source.duration_ms)} · ${t.processing.language==='pt'?'Português':t.processing.language}`;
 const current=t.selected_review?.version||0;
 $('version-label').textContent=`v${current}${current===0?' · original imutável':''}`;
 $('version').replaceChildren(...Array.from({length:latest+1},(_,v)=>{const o=element('option',v===0?'v0 · original':`v${v}`);o.value=v;o.selected=v===current;return o;}));
 $('source').textContent=`${t.source.filename} · ${(t.source.duration_ms/1000).toFixed(1)} s · faixa ${t.source.audio_track} · offset ${t.source.audio_offset_ms} ms · ${t.processing.device} / ${t.processing.precision} · ${t.transcript_id} · SHA-256 ${t.source.sha256}`;
 $('full-text').textContent=t.asr.text||'Texto integral ausente no contrato recebido.';
 const projected=t.selected_review?.text_utf8;
 $('reading-text').textContent=projected||t.asr.text||'Texto integral indisponível.';
 $('reading-label').textContent=current&&projected?'Transcrição completa · revisão selecionada':'Transcrição completa · original';
 $('reading-warning').hidden=!(t.warnings?.length || (current&&!projected));
 $('reading-warning').textContent=current&&!projected?'O texto integral desta revisão não está disponível. A leitura mostra o original; as correções podem ser consultadas na inspeção.':t.warnings?.length?'O reconhecimento sinalizou trechos para conferência. Consulte os detalhes se desejar revisar.':'';
 $('warnings').textContent=(t.warnings||[]).join('\n')+(current&&!t.selected_review?.text_utf8?'\nProjeção integral da revisão indisponível; texto ASR original preservado acima.':'');
 $('segments').replaceChildren();$('save').disabled=true;$('export-info').textContent='';$('verification-info').textContent='';navigate('transcription');
}
const metadataKeys=['title','project','participants','location','tags','notes'];
function renderMetadata(){
 const available=!!recordMetadata;
 $('metadata-fields').disabled=!available;
 for(const key of metadataKeys)$('meta-'+key).value=key==='tags'?(recordMetadata?.fields.tags||[]).join(', '):recordMetadata?.fields[key]||'';
 $('metadata-summary').textContent=[recordMetadata?.fields.project,...(recordMetadata?.fields.tags||[])].filter(Boolean).join(' · ');
 $('metadata-status').textContent=available?'':'Esta versão do SSA-K ainda não oferece metadados. Atualize o kernel para salvar informações.';
 $('save-metadata').disabled=true;
}
$('metadata-form').addEventListener('input',()=>{metadataDirty=true;$('save-metadata').disabled=false;});
$('metadata-form').addEventListener('submit',async event=>{
 event.preventDefault();if(!selected||!recordMetadata)return;
 const fields=Object.fromEntries(metadataKeys.map(key=>[key,$('meta-'+key).value.trim()]));
 fields.tags=fields.tags.split(',').map(tag=>tag.trim()).filter(Boolean);
 const bytes=value=>new TextEncoder().encode(value).length;
 if(fields.tags.length>20||new Set(fields.tags).size!==fields.tags.length||fields.tags.some(tag=>bytes(tag)>128)||metadataKeys.filter(key=>key!=='tags').some(key=>bytes(fields[key])>(key==='notes'?8000:512))){$('metadata-status').textContent='Confira os limites: até 20 etiquetas distintas (128 bytes cada), 512 bytes por campo e 8.000 bytes nas notas.';return;}
 $('save-metadata').disabled=true;
 try{
  recordMetadata=await api.saveMetadata(selected.transcript_id,recordMetadata.version,fields);metadataDirty=false;renderMetadata();
  $('document-title').textContent=recordMetadata.fields.title||selected.source.filename;
  $('metadata-status').textContent='Informações salvas.';await refresh();
 }catch(e){$('save-metadata').disabled=false;$('metadata-status').textContent=e.status===409?'Outra sessão alterou estas informações. Seu rascunho foi preservado. Copie o que deseja manter antes de recarregar.':e.message;if(e.status!==409)failure(e);}
});
$('reload-metadata').onclick=async()=>{
 if(metadataDirty&&!confirm('Descartar o rascunho de informações e recarregar o que está salvo?'))return;
 try{recordMetadata=await api.metadata(selected.transcript_id);metadataDirty=false;renderMetadata();$('document-title').textContent=recordMetadata.fields.title||selected.source.filename;}catch(e){failure(e);}
};
function renderSegments(t){
 const fragment=document.createDocumentFragment();
 for(const s of t.segments){
  const row=element('div');row.className='segment';const label=element('label',`${s.segment_id} · ${(s.start_ms/1000).toFixed(2)}–${(s.end_ms/1000).toFixed(2)} s · ${s.speaker_id?'Voz '+s.speaker_id:'voz desconhecida'}`);
  const input=element('textarea');input.value=s.text;input.dataset.segmentId=s.segment_id;input.maxLength=65536;input.required=true;input.addEventListener('input',()=>{dirty=true;$('save').disabled=!health;});label.append(input);row.append(label);
  if(s.identity_suggestion)row.append(element('small','Sugestão não confirmada: '+JSON.stringify(s.identity_suggestion)));
  if(s.identity_confirmation)row.append(element('small','Confirmação registrada: '+JSON.stringify(s.identity_confirmation)));
  fragment.append(row);
 }
 $('segments').replaceChildren(fragment);
}
$('inspection').addEventListener('toggle',()=>{if($('inspection').open&&selected&&!$('segments').childElementCount)renderSegments(selected);});
$('version').onchange=async()=>{try{await open(selected.transcript_id,Number($('version').value));}catch(e){failure(e);}finally{$('version').value=String(selected.selected_review?.version||0);}};
$('review-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!selected||!health||!dirty)return;
 const changes=[...$('segments').querySelectorAll('textarea')].filter((input,i)=>input.value!==selected.segments[i].text).map(input=>({segment_id:input.dataset.segmentId,text:input.value}));
 if(!changes.length){say('Nenhuma alteração de texto.');return;}
 $('save').disabled=true;
 try{await api.review(selected.transcript_id,selected.selected_review?.version||0,changes,$('reason').value);await open(selected.transcript_id,-1,true);say('Nova versão salva. Original v0 preservado.');}
 catch(e){if(e.status===409){$('conflict').hidden=false;say('Conflito de versão. Compare antes de descartar seu rascunho.');}else failure(e);$('save').disabled=false;$('inspection').open=true;}
});
$('compare').onclick=async()=>{try{const t=await api.get(selected.transcript_id);$('remote-text').textContent=`Versão atual: ${t.selected_review?.version||0}\n`+t.segments.map(s=>`${s.segment_id}: ${s.text}`).join('\n');}catch(e){failure(e);}};
$('discard').onclick=()=>open(selected.transcript_id).catch(failure);
$('verify').onclick=async()=>{try{const result=await api.verify(selected.transcript_id);$('verification-info').textContent=JSON.stringify(result,null,2);say(result.status==='intact'?'Integridade conferida. A gravação e suas versões estão preservadas.':result.status==='unavailable'?'Não foi possível conferir todos os arquivos. Consulte os detalhes.':'A verificação encontrou divergências. Consulte os detalhes antes de usar o resultado.');}catch(e){failure(e);}};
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
window.addEventListener('beforeunload',e=>{if(dirty||metadataDirty){e.preventDefault();e.returnValue='';}});
start().catch(e=>{if(e.status===401){showLogin();say('Entre para acessar a instância local.');}else failure(e);});
