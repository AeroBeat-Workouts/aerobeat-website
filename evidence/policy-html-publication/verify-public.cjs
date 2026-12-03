// Exact approved policy HTML GET-only proof; no API/browser/submission.
const fs=require('node:fs/promises');const assert=require('node:assert/strict');const {execFileSync}=require('node:child_process');const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
(async()=>{
 const pin='278159d7f3ba0498c770dffdb69d98a7c7f3844a';const source=execFileSync('git',['show',`${pin}:help/copyright/index.html`]);
 const result={sourcePin:pin,sourcePath:'help/copyright/index.html',checkedAt:new Date().toISOString(),boundary:'Installed HTML copy only; backend prerequisite proof supplied by Coordinator, not retested here',responses:[]};
 for(const path of ['/help/copyright/','/help/copyright/index.html']){
  const r=await fetch(`https://www.aerobeat-workouts.com${path}`);const bytes=Buffer.from(await r.arrayBuffer());const html=bytes.toString();const text=html.replace(/\s+/g,' ');
  const fields={twoBusinessDayAgentReview:text.includes('designated agent within two business days'),threeConfirmed365:text.includes('Three active, confirmed infringements within 365 days'),humanReviewedTermination:text.includes('termination after human review'),retainedPutBack:text.includes('retain the affected content in restricted storage so access can be restored without requiring another upload'),separateReinstatement:text.includes('reinstatement also requires a separate human review of the updated record')};
  fields.activeServiceRemoval=text.includes('charts from active service, keeping inaccessible copies for eligible counter-notice restoration');
  fields.blockedWhileEffective=text.includes('as the same file while the removal is in effect');
  fields.noOldDeletionSentence=!text.includes('We delete its stored audio and generated charts');
  for(const [k,v]of Object.entries(fields))assert.ok(v,k);
  const agent=html.match(/<h2>Designated agent contact<\/h2>([\s\S]*?)<p><a href="\/legal\/terms\//)?.[1];assert.ok(agent);
  for(const field of ['Derrick Barra, Gambit Games LLC','gambitgamesllc@gmail.com','DMCA-1088185','active, effective December 2, 2026','https://dmca.copyright.gov/osp/'])assert.ok(agent.includes(field),field);
  assert.doesNotMatch(agent,/street|address|telephone|phone|tel:/i);
  const row={path,status:r.status,mime:r.headers.get('content-type'),cacheControl:r.headers.get('cache-control'),bytes:bytes.length,sourceSha256:hash(source),publicSha256:hash(bytes),byteMatch:source.equals(bytes),policyFields:fields,registeredAgentPresent:true,noAgentStreetOrPhone:true};
  assert.equal(row.status,200);assert.equal(row.mime,'text/html; charset=utf-8');assert.equal(row.cacheControl,'no-cache');assert.ok(row.byteMatch);result.responses.push(row);
 }
 await fs.writeFile('evidence/policy-html-publication/public-results.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
