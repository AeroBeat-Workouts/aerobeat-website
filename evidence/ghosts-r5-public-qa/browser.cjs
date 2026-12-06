// Adapted from producer C19/r13 contained software-WebGL browser. No app context here.
const fs=require('node:fs'),cp=require('node:child_process');
const {createRequire}=require('node:module');
const root='/home/derrick/ghosts-r5-public-qa-201e',unit='ghosts-r5-public-qa-201e.service';
const requirePw=createRequire('/home/derrick/aerobeat-menu-int/aerobeat-web-assembly-release-candidate/package.json');
const {chromium}=requirePw('playwright');
process.env.TMPDIR=root+'/tmp';process.env.DBUS_SESSION_BUS_ADDRESS='disabled';fs.mkdirSync(process.env.TMPDIR,{recursive:true});
let server;
(async()=>{try{
 server=await chromium.launchServer({host:'127.0.0.1',port:37361,headless:true,executablePath:'/home/derrick/aerobeat-menu-int/.cache/ms-playwright/chromium-1234/chrome-linux/chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],env:{...process.env,DBUS_SESSION_BUS_ADDRESS:'disabled'}});
 const mine=fs.readFileSync('/proc/self/cgroup','utf8'),group=mine.trim().split(':').at(-1),cg='/sys/fs/cgroup'+group;
 function owned(){const table=cp.execFileSync('ps',['-e','-o','pid=,ppid='],{encoding:'utf8'}).trim().split('\n').map(s=>s.trim().split(/\s+/).map(Number)),ids=new Set(fs.readFileSync(cg+'/cgroup.procs','utf8').trim().split(/\s+/).map(Number));ids.add(process.pid);ids.add(server.process().pid);let changed=true;while(changed){changed=false;for(const [pid,ppid]of table)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}return [...ids].filter(pid=>fs.existsSync('/proc/'+pid));}
 function proof(){return {at:new Date().toISOString(),hostname:require('node:os').hostname(),unit,mine,memoryMax:fs.readFileSync(cg+'/memory.max','utf8').trim(),swapMax:fs.readFileSync(cg+'/memory.swap.max','utf8').trim(),cpusetEffective:fs.readFileSync(cg+'/cpuset.cpus.effective','utf8').trim(),processes:owned().map(pid=>({pid,cgroup:fs.readFileSync(`/proc/${pid}/cgroup`,'utf8'),argv:fs.readFileSync(`/proc/${pid}/cmdline`,'utf8').split('\0').filter(Boolean),tasks:fs.readdirSync(`/proc/${pid}/task`).flatMap(tid=>{try{return [{tid,mask:fs.readFileSync(`/proc/${pid}/task/${tid}/status`,'utf8').match(/^Cpus_allowed_list:\s*(.*)$/m)?.[1]}];}catch(e){if(e.code==='ENOENT')return [];throw e;}})}))};}
 // First final browser-ready observation, deliberately before any repair.
 fs.writeFileSync(root+'/first-unmodified-ready.json',JSON.stringify(proof(),null,2));
 console.log('BROWSER_READY_UNMODIFIED_PROOF_RETAINED');
 for(const pid of owned()){try{cp.execFileSync('taskset',['-a','-cp','0-7',String(pid)]);}catch(e){if(fs.existsSync('/proc/'+pid))throw e;}}
 const p=proof();fs.writeFileSync(root+'/before-context.json',JSON.stringify(p,null,2));
 if(!group.includes(unit)||p.memoryMax!=='8589934592'||p.swapMax!=='0'||p.processes.some(p=>p.cgroup!==mine||p.tasks.some(t=>t.mask!=='0-7')))throw Error('Unsupported actual placement; no tunnel/case permitted');
 fs.writeFileSync(root+'/browser-endpoint.txt',server.wsEndpoint()+'\n');console.log('READY_CONTAINED');
 await new Promise(resolve=>{const timer=setTimeout(resolve,30*60*1000);process.once('SIGTERM',()=>{clearTimeout(timer);resolve();});process.once('SIGINT',()=>{clearTimeout(timer);resolve();});});
 fs.writeFileSync(root+'/after-context.json',JSON.stringify(proof(),null,2));
 }finally{await server?.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
