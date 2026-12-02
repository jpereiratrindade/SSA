import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.SSA_URL,evidence=process.env.SSA_EVIDENCE;
const browser=await chromium.launch({headless:true,...(process.env.SSA_CHROMIUM?{executablePath:process.env.SSA_CHROMIUM}:{})});
const context=await browser.newContext({acceptDownloads:true});
const errors=[],external=[];
context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==base){external.push(route.request().url());return route.abort();}return route.continue();});
try{
 const page=await context.newPage();let acceptDialogs=true;page.on('dialog',d=>acceptDialogs?d.accept():d.dismiss());
 await page.goto(base);await page.locator('#access-code').fill(process.env.SSA_ACCESS_CODE);await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.locator('#submit-job:enabled').waitFor();
 await page.locator('#media').setInputFiles(process.env.SSA_FIXTURE);
 const submitted=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/jobs'&&r.request().method()==='POST');
 await page.locator('#submit-job').click();

 const submission=await submitted;const jobId=(await submission.json()).job_id;
 const ownJob=page.locator(`[data-job-id="${jobId}"]`);
 await page.locator(`[data-job-id="${jobId}"][data-state=completed]`).waitFor({timeout:180000});
 assert.match(await ownJob.locator(':scope > strong').textContent(),/pt-1\.wav/);
 await ownJob.getByRole('button',{name:'Ler transcrição'}).click();
 await page.locator('#reading-text').waitFor();
 assert.equal(await page.locator('#inspection').getAttribute('open'),null);
 assert.equal(await page.locator('#segments textarea').count(),0);
 await page.locator('#inspection > summary').click();
 await page.locator('#segments textarea').first().waitFor();
 const source=await page.locator('#source').textContent();const tid=source.match(/[0-9a-f]{32}/)[0];
 assert.match(source,/pt-1\.wav/);
 const immutable=await page.evaluate(async id=>(await fetch('/api/v1/transcripts/'+id+'?version=0')).json(),tid);
 const original=await page.locator('#full-text').textContent();assert.ok(original.length>5);
 const tab=await context.newPage();await tab.goto(base);await tab.locator(`[data-transcript-id="${tid}"]`).click();
 assert.match(await tab.locator('#library .item').filter({has:tab.locator(`[data-transcript-id="${tid}"]`)}).locator(':scope > strong').textContent(),/pt-1\.wav/);
 await tab.locator('#inspection > summary').click();
 await tab.locator('#segments textarea').first().waitFor();
 const first=page.locator('#segments textarea').first();await first.fill((await first.inputValue())+' Revisão de teste SSA.');await page.locator('#save').click();
 await page.locator('#version-label').filter({hasText:'v1'}).waitFor();
 const reviewed=await page.evaluate(async id=>(await fetch('/api/v1/transcripts/'+id+'?version=1')).json(),tid);
 assert.equal(await page.locator('#reading-text').textContent(),reviewed.selected_review?.text_utf8||reviewed.asr.text);
 await page.locator('#inspection > summary').click();
 await tab.locator('#segments textarea').first().fill('Rascunho concorrente preservado.');await tab.locator('#save').click();await tab.locator('#conflict').waitFor();
 assert.equal(await tab.locator('#segments textarea').first().inputValue(),'Rascunho concorrente preservado.');
 await tab.locator('#compare').click();await tab.locator('#remote-text').filter({hasText:'Versão atual: 1'}).waitFor();
 assert.equal(await page.locator('#full-text').textContent(),original);
 const after=await page.evaluate(async id=>(await fetch('/api/v1/transcripts/'+id+'?version=0')).json(),tid);
 assert.deepEqual(after,immutable);
 const savedText=await page.locator('#segments textarea').first().inputValue();
 await page.locator('#segments textarea').first().fill(savedText+' Rascunho para testar descarte.');
 acceptDialogs=false;await page.locator('#version').selectOption('0');
 await page.waitForFunction(()=>document.getElementById('version').value==='1');
 assert.equal(await page.locator('#segments textarea').first().inputValue(),savedText+' Rascunho para testar descarte.');
 acceptDialogs=true;await page.locator('#version').selectOption('0');await page.locator('#version-label').filter({hasText:'v0'}).waitFor();
 await page.locator('#version').selectOption('1');await page.locator('#version-label').filter({hasText:'v1'}).waitFor();
 const exports=[];
 for(const format of ['txt','json','srt','vtt','handoff']){
  await page.locator('#format').selectOption(format);const downloadPromise=page.waitForEvent('download');await page.locator('#export').click();const download=await downloadPromise;
  assert.equal(await download.failure(),null);assert.match(await page.locator('#export-info').textContent(),/v1 · SHA-256 [a-f0-9]{64}/);exports.push(format);
 }
 await page.locator('#version').selectOption('0');await page.locator('#version-label').filter({hasText:'v0'}).waitFor();
 await page.locator('#version').selectOption('1');await page.locator('#version-label').filter({hasText:'v1'}).waitFor();
 await page.locator('#source-details > summary').click();
 await page.locator('#verify').click();await page.locator('#notice').filter({hasText:'Integridade conferida'}).waitFor();
 await page.locator('#source-details > summary').click();
 // Keyboard focus and responsive layout on real populated UI.
 await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>document.activeElement!==document.body));
 await page.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0);});
 await page.screenshot({path:evidence+'/standalone-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:evidence+'/standalone-mobile.png',fullPage:true});
 // No accessible controls without labels; browser semantics, no external assets.
 assert.equal(await page.locator('input:not([type=hidden]),select,textarea').evaluateAll(nodes=>nodes.filter(n=>!n.labels?.length&&!n.getAttribute('aria-label')).length),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await fs.writeFile(evidence+'/browser.json',JSON.stringify({status:'pass',browser:browser.version(),transcript_id:tid,job_id:jobId,fixture:'pt-1.wav',revision:1,exports,checks:['real browser upload / CPU job / named library and jobs / full ASR text first / collapsed inspection','review / preserved original / two-tab 409 / draft and remote comparison','kernel export digests / integrity','keyboard focus / labels / mobile overflow','no external browser requests'],page_errors:errors,external_requests:external},null,2)+'\n');
 // Dismiss dirty tab's beforeunload only when closing the test.
 tab.on('dialog',d=>d.accept());
}finally{await browser.close();}
