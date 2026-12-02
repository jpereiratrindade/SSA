/** Display-only labels. All states and times come from the kernel. */
export function duration(ms) {
  if(!Number.isFinite(ms)||ms<0)return 'Duração não informada';
  const seconds=Math.round(ms/1000),minutes=Math.floor(seconds/60),rest=seconds%60;
  return minutes?`${minutes} min${rest?' '+rest+' s':''}`:`${seconds} s`;
}
export function dateTime(value) {
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'Data não informada':date.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
export function jobStatus(job) {
  if(job.state==='running')return ({normalizing:'Preparando áudio',transcribing:'Transcrevendo',diarizing:'Separando vozes',identifying:'Comparando referências',committing:'Salvando transcrição'})[job.progress?.phase]||'Em processamento';
  return ({queued:'Na fila',cancelling:'Cancelamento solicitado',cancelled:'Cancelado',completed:'Concluído',failed:'Não foi possível concluir'})[job.state]||'Estado não reconhecido';
}
export function jobError(error) {
  return ({MODEL_UNAVAILABLE:'O modelo de transcrição não está disponível. Verifique a configuração local.',INVALID_MEDIA:'Não foi possível reconhecer o arquivo de mídia.',NO_AUDIO:'Este vídeo não possui uma faixa de áudio.',DEADLINE:'O processamento excedeu o tempo permitido.'})[error?.code]||'O processamento encontrou um problema. Consulte os detalhes antes de tentar novamente.';
}
