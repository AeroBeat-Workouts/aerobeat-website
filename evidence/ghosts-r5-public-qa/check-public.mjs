// Public adaptation of producer scripts/check-ghosts-r5-browser.mjs.
// Real UI inputs; existing read-only uploaded-stream boundary and actual WebGL pixels.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const require=createRequire('/home/derrick/.dsh/projects/aerobeat/aerobeat-web-assembly/package.json');
const {chromium}=require('playwright');
const out=resolve(process.env.QA_OUT??'evidence/ghosts-r5-public-qa'),ws=(await readFile('/tmp/ghosts-r5-public-qa-201e/endpoint.txt','utf8')).trim();
const url='https://www.aerobeat-workouts.com/review/ghosts-r5/';
const result={pass:false,evidenceLevel:'installed public; software WebGL, not physical Quest/performance',url,errors:[],index:null,desktop:[],mobile:[],contextsClosed:false};
let browser,context;
await mkdir(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
function listen(page){page.on('pageerror',e=>result.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)result.errors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>result.errors.push(`${r.url()} ${r.failure()?.errorText}`));}
async function ready(page){await page.waitForFunction(()=>window.__ghostR5?.ready||window.__ghostR5?.error,null,{timeout:60000});const d=await page.evaluate(()=>window.__ghostR5.whenReady);assert.equal(d.error,null);assert.equal(d.ready,true);assert.match(await page.locator('body').innerText(),/evaluation/i);assert.equal(d.evaluationOnly,true);assert.equal(await page.locator('video').count(),0);}
async function click(page,selector,key,value){await page.locator(selector).click();await page.waitForFunction(({key,value})=>window.__ghostR5.describe()[key]===value,{key,value});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await page.locator(selector).getAttribute('aria-pressed'),'true');}
async function shot(page,name,full=false){const path=resolve(out,name+'.png');if(full)await page.screenshot({path,fullPage:true});else await page.locator('#model').screenshot({path});return path;}
async function pixels(page){return page.evaluate(async()=>{const c=document.querySelector('#model'),gl=c.getContext('webgl2'),p=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,p);const hash=await crypto.subtle.digest('SHA-256',p);let nonBlackPixels=0,bottom8NonBlackPixels=0;for(let i=0;i<p.length;i+=4)if(p[i]||p[i+1]||p[i+2]){nonBlackPixels++;if(i<c.width*8*4)bottom8NonBlackPixels++;}return{sha256:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''),nonBlackPixels,bottom8NonBlackPixels,state:window.__ghostR5.describe()};});}
function front(d){assert.deepEqual(d.camera.position,[0,Math.fround(1.65),-7]);assert.equal(d.camera.fov,30);assert.equal(d.orbiting,false);assert.equal(d.effectTimeMs,10000);}
async function state(page,mode,lod,style){
 await click(page,`[data-mode="${mode}"]`,'mode',mode);await click(page,`[data-lod="${lod}"]`,'lod',lod);await click(page,`[data-style="${style}"]`,'style',style);
 const row=await page.evaluate(()=>{const a=window.__ghostR5,s=a.getUploadedStreams(),d=a.describe();return{state:d,streamParity:s.streamParity,indexParity:s.indexParity,actualUploadedIndices:s.triangles.indices.length,finiteMatrices:s.palette.length===256&&s.palette.every(Number.isFinite)};});
 assert.ok(Object.values(row.streamParity).every(Boolean));assert.equal(row.indexParity,true);assert.equal(row.finiteMatrices,true);assert.equal(row.actualUploadedIndices,(lod==='low'?5990:150178)*3);assert.equal(row.state.metrics.glbBytes,lod==='low'?172760:5128268);assert.equal(row.state.metrics.bodyDraws,1);assert.equal(row.state.metrics.equipmentDraws,mode==='boxing'?4:0);assert.equal(row.state.uploadedStreamInfo.selectedPrimitive,style==='particles'?'points':'triangles');front(row.state);row.pixels=await pixels(page);assert.ok(row.pixels.nonBlackPixels>100);assert.equal(row.pixels.bottom8NonBlackPixels,0);return row;
}
async function camera(page,label){
 await page.locator('[data-style="mesh"]').click();await page.locator('[data-lod="low"]').click();await page.locator('[data-mode="flow"]').click();await page.locator('#front').click();const a=await pixels(page);
 await page.locator('#pause').click();await page.waitForFunction(()=>window.__ghostR5.describe().orbitRadians>.1);const b=await pixels(page);assert.notDeepEqual(a.state.camera.position,b.state.camera.position);assert.notEqual(a.sha256,b.sha256);
 // Real side orbit; no API state setters.
 await page.waitForFunction(()=>window.__ghostR5.describe().orbitRadians>=Math.PI/2,null,{timeout:30000});await page.locator('#pause').click();await page.waitForTimeout(100);const side=await pixels(page);assert.ok(side.nonBlackPixels>100);assert.equal(side.bottom8NonBlackPixels,0);side.screenshot=await shot(page,label+'-side');
 const c=await pixels(page);await page.waitForTimeout(400);const d=await pixels(page);assert.equal(c.state.orbiting,false);assert.deepEqual(c.state.camera,d.state.camera);assert.equal(c.sha256,d.sha256);
 await page.locator('#front').click();const e=await pixels(page);front(e.state);assert.equal(a.sha256,e.sha256);
 await page.locator('#reference').click();await page.locator('#concept').evaluate(e=>e.decode());const f=await pixels(page);assert.equal(e.sha256,f.sha256);assert.equal(f.state.comparison,true);
 const separation=await page.evaluate(()=>{const c=document.querySelector('#model').getBoundingClientRect(),i=document.querySelector('#concept'),r=i.getBoundingClientRect();return{separate:i.closest('section')!==document.querySelector('#model').closest('section'),visible:r.width>0&&r.height>0,natural:[i.naturalWidth,i.naturalHeight],overlap:Math.max(0,Math.min(c.right,r.right)-Math.max(c.left,r.left))*Math.max(0,Math.min(c.bottom,r.bottom)-Math.max(c.top,r.top))};});assert.equal(separation.separate,true);assert.equal(separation.visible,true);assert.equal(separation.overlap,0);assert.deepEqual(separation.natural,[1024,1024]);
 return{orbitBefore:a,orbitAfter:b,pausedBefore:c,pausedAfter:d,front:e,comparison:f,side,separation,screenshot:await shot(page,label+'-comparison',true)};
}
try{
 browser=await chromium.connect(ws);
 context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1});let page=await context.newPage();listen(page);
 assert.equal((await page.goto('https://www.aerobeat-workouts.com/review/',{waitUntil:'load'})).status(),200);
 const cards=await page.locator('a.card').evaluateAll(es=>es.map(e=>({href:e.getAttribute('href'),text:e.textContent})));
 const baseline=await readFile(resolve(out,'index-before.html'),'utf8');const baselineCards=[...baseline.matchAll(/<a class="card"[^>]*>[\s\S]*?<\/a>/g)].map(m=>m[0]);
 const actualCards=await page.locator('a.card').evaluateAll(es=>es.map(e=>e.outerHTML));assert.equal(cards.length,21);assert.match(cards[0].text,/0\.1\.3 Quest check \(build 40\)/);assert.equal(cards[1].href,'/review/ghosts-r5/');assert.match(cards[1].text,/Ghost R5 evaluation/);assert.match(cards[1].text,/Evaluation only — new body candidate, not the playable\./);assert.deepEqual(actualCards.filter((_,i)=>i!==1),baselineCards);
 result.index={cards,screenshot:await shot(page,'index',true)};await page.locator('a.card').nth(1).click();assert.equal(page.url(),url);await ready(page);result.index.linkOpenedActualEvaluation=true;
 const manifest=JSON.parse(await readFile('/home/derrick/.dsh/projects/aerobeat/.ghosts-runtime-candidate/design/ghosts/evidence/round5-engine009-orbitfix-001/bundle.json','utf8'));result.publicFiles=[];
 for(const file of manifest.files){const path=file.file==='ghosts-r5.html'?'':file.file;const r=await context.request.get(url+path);assert.equal(r.status(),200);const body=await r.body();assert.equal(body.length,file.bytes);assert.equal(sha(body),file.sha256);result.publicFiles.push({path,bytes:body.length,sha256:sha(body)});}
 result.renderer=await page.evaluate(()=>{const gl=document.querySelector('#model').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(e.UNMASKED_RENDERER_WEBGL);});assert.match(result.renderer,/SwiftShader/i);
 await page.locator('#front').click();
 for(const mode of ['flow','boxing'])for(const lod of ['low','high'])for(const style of ['mesh','particles','shader']){const row=await state(page,mode,lod,style);if(lod==='high'&&style==='mesh')row.screenshot=await shot(page,`desktop-${mode}-${lod}-${style}`);result.desktop.push(row);console.log('PASS desktop',mode,lod,style);}
 result.desktopCamera=await camera(page,'desktop');await context.close();context=null;
 context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});page=await context.newPage();listen(page);assert.equal((await page.goto(url,{waitUntil:'load'})).status(),200);await ready(page);await page.locator('#front').click();
 for(const mode of ['flow','boxing'])for(const lod of ['low','high'])for(const style of ['mesh','particles','shader']){result.mobile.push(await state(page,mode,lod,style));console.log('PASS mobile',mode,lod,style);}
 result.mobileCamera=await camera(page,'mobile');
 result.mobileLayout=await page.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return{text:e.textContent,width:r.width,height:r.height,disabled:e.disabled};})}));assert.ok(result.mobileLayout.scrollWidth<=390);assert.ok(result.mobileLayout.buttons.every(b=>b.width>=44&&b.height>=44&&!b.disabled));
 await page.locator('[data-mode="boxing"]').click();await page.locator('#concept').evaluate(e=>e.decode());result.mobileBoxingScreenshot=await shot(page,'mobile-boxing-comparison',true);
 await context.close();context=null;assert.deepEqual(result.errors,[]);result.pass=true;
}catch(e){result.failure=String(e.stack??e);process.exitCode=1;}
finally{if(context)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});result.contextsClosed=true;await writeFile(resolve(out,'result.json'),JSON.stringify(result,null,2)+'\n');}
console.log(JSON.stringify({pass:result.pass,desktop:result.desktop.length,mobile:result.mobile.length,errors:result.errors,failure:result.failure??null,contextsClosed:result.contextsClosed}));
