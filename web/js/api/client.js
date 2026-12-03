/** Public SSA-K contract adapter. Credentials remain in the local host. */
export class ApiError extends Error {
  constructor(status, body) { super(body.message || `HTTP ${status}`); this.status=status; this.code=body.code; this.requestId=body.request_id; }
}
export function compatible(h) {
  if (h?.kernel_version !== '0.1.0-dev' || typeof h.readiness !== 'boolean' ||
      !Number.isInteger(h.max_media_bytes) || !Number.isInteger(h.max_duration_ms) ||
      typeof h.asr?.device !== 'string') throw new Error('Kernel incompatível com baseline c3ee605 / 0.1.0-dev. Escrita bloqueada.');
  return h;
}
export function transcript(t) {
  if(t?.schema !== 'ssak.transcript/1.0' || !/^[a-f0-9]{32}$/.test(t.transcript_id) || !Array.isArray(t.segments) || typeof t.asr !== 'object') throw new Error('Schema de transcrição incompatível.');
  return t;
}
export function page(p) {
  if(!Array.isArray(p?.items) || !(p.next_offset===null || Number.isInteger(p.next_offset))) throw new Error('Resposta de paginação incompatível.');
  return p;
}
export class Client {
  csrf='';
  async request(path, {method='GET', body, headers={}, timeout=65000, signal}={}) {
    const controller=new AbortController();
    const abort=()=>controller.abort(); signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,timeout);
    try {
      const response=await fetch(path,{method,body,headers:{...(method!=='GET'?{'X-SSA-CSRF':this.csrf}:{}),...headers},credentials:'same-origin',cache:'no-store',signal:controller.signal});
      const data=await response.json();
      if(!response.ok) throw new ApiError(response.status,data);
      return data;
    } catch(e) {
      if(e.name==='AbortError') throw new Error('Requisição interrompida ou tempo esgotado. O job pode continuar no kernel; consulte o processamento antes de repetir.');
      throw e;
    } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  json(path, body, headers={}) {return this.request(path,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json',...headers}});}
  async session() {const s=await this.request('/session');this.csrf=s.csrf;return s;}
  async login(access_code) {const s=await this.json('/login',{access_code});this.csrf=s.csrf;return s;}
  async health() {return compatible(await this.request('/api/v1/health'));}
  async list(kind,offset=0) {return page(await this.request(`/api/v1/${kind}?offset=${offset}&limit=10`));}
  async get(id,version=-1) {return transcript(await this.request(`/api/v1/transcripts/${encodeURIComponent(id)}?version=${version}`));}
  metadata(id) {return this.request(`/api/v1/transcripts/${encodeURIComponent(id)}/metadata`);}
  saveMetadata(id,base_version,fields) {return this.json(`/api/v1/transcripts/${encodeURIComponent(id)}/metadata`,{base_version,fields});}
  upload(file) {return this.request('/api/v1/media',{method:'POST',body:file,headers:{'Content-Type':'application/octet-stream','X-Filename':encodeURIComponent(file.name)},timeout:120000});}
  submit(payload,key) {return this.json('/api/v1/jobs',payload,{'Idempotency-Key':key});}
  action(id,action) {return this.json(`/api/v1/jobs/${encodeURIComponent(id)}/${action}`,{});}
  review(id,base_version,changes,reason) {return this.json(`/api/v1/transcripts/${encodeURIComponent(id)}/reviews`,{base_version,changes,reason});}
  verify(id) {return this.request(`/api/v1/transcripts/${encodeURIComponent(id)}/verify`);}
  export(id,version,format) {return this.request(`/api/v1/transcripts/${encodeURIComponent(id)}/export?version=${version}&format=${format}`);}
}
