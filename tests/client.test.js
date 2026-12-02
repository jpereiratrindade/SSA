import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client,compatible,transcript,page,ApiError} from '../web/js/api/client.js';
test('reject incompatible kernels and schemas',()=>{assert.throws(()=>compatible({kernel_version:'future'}));assert.throws(()=>transcript({schema:'ssak.transcript/2.0'}));assert.throws(()=>page({items:[]}));});
test('conflict preserves status and request ID without automatic retry',async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;return {ok:false,status:409,json:async()=>({code:'REVIEW_CONFLICT',message:'stale',request_id:'test'})};};
 const c=new Client();await assert.rejects(c.review('id',0,[{segment_id:'seg-000001',text:'x'}],'test'),e=>e instanceof ApiError&&e.status===409&&e.requestId==='test');assert.equal(calls,1);
});
test('same submission intent keeps caller idempotency key',async()=>{
 const keys=[];globalThis.fetch=async(_url,init)=>{keys.push(init.headers['Idempotency-Key']);return {ok:true,json:async()=>({job_id:'test'})};};
 const c=new Client();await c.submit({media_id:'a'},'intent');await c.submit({media_id:'a'},'intent');assert.deepEqual(keys,['intent','intent']);
});

import {duration,jobStatus,dateTime} from '../web/js/presentation.js';
test('human labels preserve actual job phases and unknown values',()=>{
 assert.equal(duration(267200),'4 min 27 s');assert.equal(duration(900),'1 s');assert.equal(duration(null),'Duração não informada');
 assert.equal(jobStatus({state:'running',progress:{phase:'transcribing'}}),'Transcrevendo');
 assert.equal(jobStatus({state:'completed'}),'Concluído');assert.equal(jobStatus({state:'future'}),'Estado não reconhecido');
 assert.equal(dateTime('invalid'),'Data não informada');
});
