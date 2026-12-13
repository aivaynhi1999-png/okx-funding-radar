'use strict';
// Real Chrome against a deployed URL with LIVE OKX data (network). Usage: node tests/test_live_site.js [url]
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
    await t('LIVE: ready, source=live, LIVE badge', async () => { assert.strictEqual(await pg.ev('document.body.getAttribute("data-source")'), 'live'); assert.ok(/LIVE/.test(await pg.ev('document.getElementById("srcBadge").textContent'))); });
    await t('LIVE: >= 100 liquid rows, stats populated, no NaN/undefined', async () => {
      assert.ok(await pg.ev('document.querySelectorAll("#tbody tr").length') >= 100); assert.ok(/USDT perps/.test(await pg.ev('document.getElementById("stats").innerText')));
      assert.strictEqual(await pg.ev('/NaN|undefined|Infinity/.test(document.body.innerText)'), false);
    });
    await t('LIVE: title, canonical and cross-link in the real DOM', async () => {
      assert.ok(/OKX Perp Funding/.test(await pg.ev('document.title'))); assert.strictEqual(await pg.ev('document.querySelector("link[rel=canonical]").href'), 'https://aivaynhi1999-png.github.io/okx-funding-radar/');
      assert.strictEqual(await pg.ev('[...document.querySelectorAll("a")].filter(a=>a.href==="https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/").length'), 1);
      assert.strictEqual(await pg.ev('document.querySelectorAll(".cta").length'), 0);
    });
    await t('LIVE: no console errors / exceptions / failed requests', async () => { assert.deepStrictEqual(pg.errors, []); assert.deepStrictEqual(pg.reqFail, []); });
    const rows = await pg.ev('document.getElementById("rowCount").textContent'); const badge = await pg.ev('document.getElementById("srcBadge").textContent');
    console.log('INFO ' + badge + ' | ' + rows);
  } finally { br.close(); }
  console.log(n + ' live-site Chrome tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
})().catch((e) => { console.error('CRASH', e.stack || e.message); process.exit(1); });
