// GET-only exact frozen design mockup verification; no browser/gameplay acceptance.
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const source='/home/derrick/.dsh/projects/aerobeat/.ghosts-design-plan';
const pin='a0994ad96b710e291b1e4c26c684eb428d1328de';
const hash=b=>createHash('sha256').update(b).digest('hex');
(async()=>{
 const result={sourcePin:pin,sourceFolder:'design/ghosts/',publicUrl:'https://www.aerobeat-workouts.com/review/ghosts/',checkedAt:new Date().toISOString(),boundary:'Static DESIGN MOCKUPS only; not a browser/gameplay/visual acceptance claim',dependencies:{local:['ghost-board.svg'],externalRuntime:[],gap:null},assets:[]};
 for(const [name,mime] of [['index.html','text/html; charset=utf-8'],['ghost-board.svg','image/svg+xml'],['README.md','text/plain; charset=utf-8'],['','text/html; charset=utf-8']]){
  const sourcePath='design/ghosts/'+(name||'index.html');
  const expected=execFileSync('git',['-C',source,'show',`${pin}:${sourcePath}`]);
  const response=await fetch(result.publicUrl+name);const bytes=Buffer.from(await response.arrayBuffer());
  const row={sourcePath,url:response.url,status:response.status,mime:response.headers.get('content-type'),cacheControl:response.headers.get('cache-control'),bytes:bytes.length,sourceSha256:hash(expected),publicSha256:hash(bytes),byteMatch:expected.equals(bytes)};
  result.assets.push(row);assert.equal(row.status,200);assert.equal(row.mime,mime);assert.equal(row.cacheControl,'no-cache');assert.ok(row.byteMatch);
 }
 await fs.writeFile('evidence/ghosts-mockup-publication/public-results.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
