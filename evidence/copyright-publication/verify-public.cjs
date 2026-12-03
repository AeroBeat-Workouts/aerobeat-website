// Run from the isolated pinned worktree. GET-only static proof and empty-form validation.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { chromium } = require('/home/derrick/.local/share/agent-orchestration-machine/npm-global/lib/node_modules/playwright');
const base = 'https://www.aerobeat-workouts.com';
const out = 'evidence/copyright-publication';
const digest = b => crypto.createHash('sha256').update(b).digest('hex');
(async () => {
  const result = { sourcePin: execFileSync('git', ['rev-parse', '0aec7ab'], {encoding:'utf8'}).trim(), checkedAt: new Date().toISOString(), assets: [], browser: {status:'not-run'}, noticeSubmission: 'NOT performed; DMCA Lead owns synthetic submission and operator rejection', apiAcceptance: 'NOT assessed' };
  await fs.mkdir(out, {recursive:true});
  for (const [path, mime] of [['help/copyright/index.html','text/html'], ['help/copyright/form.css','text/css'], ['help/copyright/form.mjs','application/javascript'], ['auth/report-profile.js','application/javascript']]) {
    const response = await fetch(`${base}/${path}`);
    const actual = Buffer.from(await response.arrayBuffer());
    const source = await fs.readFile(path);
    const row = {sourcePath:path, publicUrl:response.url, status:response.status, contentType:response.headers.get('content-type'), sourceSha256:digest(source), publicSha256:digest(actual), bytes:actual.length, byteMatch:source.equals(actual)};
    result.assets.push(row);
    assert.equal(row.status,200); assert.ok(row.contentType.startsWith(mime)); assert.ok(row.byteMatch, path);
  }
  // Existing dependencies are inspected, never uploaded or changed.
  for (const path of ['auth/cognito.js','legal/legal.css']) {
    const response = await fetch(`${base}/${path}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    result.assets.push({sourcePath:path, uploaded:false, status:response.status, contentType:response.headers.get('content-type'), publicSha256:digest(bytes), byteMatch:(await fs.readFile(path)).equals(bytes)});
    assert.equal(response.status,200);
  }
  await fs.writeFile(`${out}/public-results.json`,JSON.stringify(result,null,2)+'\n');
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1280,height:900}});
    const page = await context.newPage();
    const errors = [], modules = [], posts = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if (/\/(form\.mjs|report-profile\.js|cognito\.js)$/.test(new URL(r.url()).pathname)) modules.push({path:new URL(r.url()).pathname,status:r.status(),mime:r.headers()['content-type']});});
    // Safety guard: this publication worker must not submit any notice or credentials.
    await context.route('**/*',async route=>{if (!['GET','HEAD'].includes(route.request().method())) {posts.push({method:route.request().method(),path:new URL(route.request().url()).pathname}); await route.abort();} else await route.continue();});
    await page.goto(`${base}/help/copyright/?category=copyright&songKey=beatsaver%3Asynthetic-locator-only`,{waitUntil:'networkidle'});
    const form=page.locator('#copyright-form');
    await form.waitFor({state:'visible'});
    assert.equal(await form.locator('[name="email"]').inputValue(),'');
    assert.equal(await form.locator('[name="songKey"]').inputValue(),'beatsaver:synthetic-locator-only');
    await form.locator('[name="name"]').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.name),'email');
    await page.locator('#submit-button').click();
    assert.equal(await form.evaluate(el=>el.checkValidity()),false);
    assert.equal(await page.evaluate(()=>document.activeElement.name),'name');
    assert.deepEqual(posts,[]); assert.deepEqual(errors,[]);
    for (const path of ['/help/copyright/form.mjs','/auth/report-profile.js','/auth/cognito.js']) {const m=modules.find(x=>x.path===path);assert.ok(m,path);assert.equal(m.status,200);assert.match(m.mime,/javascript|ecmascript/);}
    await page.screenshot({path:`${out}/public-form.png`,fullPage:true});
    result.browser={status:'pass',checks:['Actual public form becomes visible through installed modules','Fresh anonymous email remains manual','Locator-only song hint renders','Keyboard Tab moves legal name to email','Empty submit is blocked by native required validation; no POST'],modules,errors,nonGetRequests:posts,screenshot:`${out}/public-form.png`,boundary:'Non-submitting installed browser checks only; no locator API call or notice submission; not full functional acceptance or approved golden'};
  } catch(e) {result.browser={status:'fail-or-unavailable',error:String(e.message)};process.exitCode=1;}
  finally {if(browser) await browser.close();await fs.writeFile(`${out}/public-results.json`,JSON.stringify(result,null,2)+'\n');}
  console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
