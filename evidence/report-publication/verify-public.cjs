// GET-only static publication verification. No browser, credentials, API calls or POST.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
(async () => {
 const result = {sourcePin:'ecb39af752a5f16824a43829ce148bb8faf64e8e',reportSourcePin:execFileSync('git',['rev-parse','76f135b'],{encoding:'utf8'}).trim(),checkedAt:new Date().toISOString(),method:'GET only',functionalSubmission:'Not tested; Friends Lead owns actual browser/public POST and protected review',assets:[]};
 for (const [path,mime,uploaded] of [['help/report/index.html','text/html',true],['help/report/report.css','text/css',true],['help/report/report.js','application/javascript',true],['auth/report-profile.js','application/javascript',false],['auth/cognito.js','text/javascript',false],['legal/legal.css','text/css',false]]) {
  const source=execFileSync('git',['show',`${result.sourcePin}:${path}`]);
  const response=await fetch(`https://www.aerobeat-workouts.com/${path}`);
  const bytes=Buffer.from(await response.arrayBuffer());
  const row={path,uploaded,url:response.url,status:response.status,mime:response.headers.get('content-type'),cacheControl:response.headers.get('cache-control'),sourceSha256:hash(source),publicSha256:hash(bytes),bytes:bytes.length,byteMatch:source.equals(bytes)};
  result.assets.push(row);
  assert.equal(row.status,200,path);assert.ok(row.mime.startsWith(mime),path);assert.ok(row.byteMatch,path);
  if(uploaded) assert.equal(row.cacheControl,'no-cache');
 }
 const page=await fetch('https://www.aerobeat-workouts.com/help/report/');
 const pageBytes=Buffer.from(await page.arrayBuffer());
 result.directoryPage={url:page.url,status:page.status,mime:page.headers.get('content-type'),byteMatch:hash(pageBytes)===result.assets[0].sourceSha256};
 assert.equal(page.status,200);assert.ok(result.directoryPage.byteMatch);
 await fs.writeFile('evidence/report-publication/public-results.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
