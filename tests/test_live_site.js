'use strict';
// Real Chrome against the DEPLOYED site (network). Confirms the compliance cut-back is live. Usage: node tests/test_live_site.js [url]
const assert = require('assert');
const { launch } = require('./_cdp.js');
const url = process.argv[2] || 'https://aivaynhi1999-png.github.io/okx-funding-radar/';
let n = 0;
async function t(name, fn) { try { await fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
(async () => {
  const br = await launch();
  try {
    const pg = await br.page();
    await pg.goto(url, 'document.body && document.body.getAttribute("data-ready")', 40000);
    await t('LIVE: calculator ready, no market table/stats/badge/CSV', async () => {
      assert.ok(await pg.ev('document.getElementById("calcOut").children.length') >= 10);
      assert.strictEqual(await pg.ev('document.querySelectorAll("table,#tbody,#stats,#srcBadge,#csvBtn,#refreshBtn").length'), 0);
      assert.strictEqual(await pg.ev('/NaN|undefined|Infinity/.test(document.body.innerText)'), false);
    });
    await t('LIVE: zero requests to okx.com, none to any third-party host except same origin', async () => {
      const origin = new URL(url).origin; const foreign = pg.requests.filter((u) => !u.startsWith(origin) && !/^(data|blob|about):/.test(u)); assert.deepStrictEqual(foreign, []);
    });
    await t('LIVE: not-affiliated + not-advice wording, 0 affiliate links, canonical', async () => {
      const f = await pg.ev('document.querySelector("footer").innerText'); assert.ok(/Not affiliated with OKX/.test(f) && /Not financial advice/.test(f));
      assert.strictEqual(await pg.ev('document.querySelectorAll(".cta,a[rel~=sponsored]").length'), 0);
      assert.strictEqual(await pg.ev('document.querySelector("link[rel=canonical]").href'), 'https://aivaynhi1999-png.github.io/okx-funding-radar/');
    });
    await t('LIVE: no console errors / failed requests', async () => { assert.deepStrictEqual(pg.errors, []); assert.deepStrictEqual(pg.reqFail, []); });
  } finally { br.close(); }
  console.log(n + ' live-site Chrome tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
})().catch((e) => { console.error('CRASH', e.stack || e.message); process.exit(1); });
