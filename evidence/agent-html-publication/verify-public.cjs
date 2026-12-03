// GET-only check of exact approved HTML. No browser, API, credentials or submission.
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
(async()=>{
 const pin='205a08454313261fdb26539eb6f1f645245b0972';
 const source=execFileSync('git',['show',`${pin}:help/copyright/index.html`]);
 const section=html=>{const m=html.match(/<h2>Designated agent contact<\/h2>([\s\S]*?)<p><a href="\/legal\/terms\//);assert.ok(m,'designated-agent section');return m[1];};
 const approved=section(source.toString());
 const result={sourcePin:pin,sourcePath:'help/copyright/index.html',checkedAt:new Date().toISOString(),boundary:'Installed public HTML only; no browser/API/submission',responses:[]};
 for(const path of ['/help/copyright/','/help/copyright/index.html']){
  const response=await fetch(`https://www.aerobeat-workouts.com${path}`);
  const bytes=Buffer.from(await response.arrayBuffer());const html=bytes.toString();const agent=section(html);
  const row={path,status:response.status,mime:response.headers.get('content-type'),cacheControl:response.headers.get('cache-control'),bytes:bytes.length,sourceSha256:hash(source),publicSha256:hash(bytes),byteMatch:source.equals(bytes),agentSectionMatch:agent===approved};
  assert.equal(row.status,200);assert.equal(row.mime,'text/html; charset=utf-8');assert.equal(row.cacheControl,'no-cache');assert.ok(row.byteMatch);assert.ok(row.agentSectionMatch);
  for(const text of ['Derrick Barra, Gambit Games LLC','gambitgamesllc@gmail.com','DMCA-1088185','active, effective December 2, 2026','https://dmca.copyright.gov/osp/'])assert.ok(agent.includes(text),text);
  assert.doesNotMatch(agent,/street|address|telephone|phone|tel:/i);
  assert.doesNotMatch(html,/pending registration|registration pending|pending-registration/i);
  row.approvedFieldsPresent=true;row.noAgentStreetOrPhone=true;row.noPendingRegistrationCopy=true;result.responses.push(row);
 }
 await fs.writeFile('evidence/agent-html-publication/public-results.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
