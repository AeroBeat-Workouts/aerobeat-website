// Owned transient-user-unit launcher for this single public QA case, not a service.
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const path = require('node:path');
(async () => {
  const unit = 'ghost-fit-toggle-81e798bc.service';
  const output = process.env.GHOST_FIT_QA_OUT;
  const properties = execFileSync('systemctl', ['--user', 'show', unit,
    '-p', 'AllowedCPUs', '-p', 'MemoryMax', '-p', 'ActiveState', '-p', 'MainPID'], { encoding: 'utf8' });
  writeFileSync(path.join(output, 'unit-active.txt'), properties);
  assert.match(properties, /^AllowedCPUs=8-15$/m);
  assert.match(properties, /^MemoryMax=4294967296$/m);
  assert.match(properties, /^ActiveState=active$/m);
  const { chromium } = require(process.env.AEROBEAT_PLAYWRIGHT_MODULE);
  const server = await chromium.launchServer({ executablePath: '/opt/brave.com/brave/brave',
    headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  writeFileSync(path.join(output, 'browser-owned.json'), JSON.stringify({ pid: server.process().pid,
    unit, executable: '/opt/brave.com/brave/brave', profileRoot: process.env.TMPDIR }, null, 2) + '\n');
  try {
    const child = spawn(process.execPath, ['verify-ghosts-fit-toggle.mjs'], { stdio: 'inherit',
      env: { ...process.env, GHOST_FIT_BROWSER_WS: server.wsEndpoint() } });
    process.exitCode = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', code => resolve(code ?? 1));
    });
  } finally {
    await server.close();
    writeFileSync(path.join(output, 'browser-close.json'), JSON.stringify({
      ownedBrowserClosed: true, exitCode: server.process().exitCode,
      signalCode: server.process().signalCode, finished: new Date().toISOString() }, null, 2) + '\n');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
