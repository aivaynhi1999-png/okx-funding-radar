'use strict';
// Real headless Chrome (CDP): boots the built site served under a /okx-funding-radar subpath, OFFLINE mode (snapshot -> deterministic, no network).
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { serve, launch } = require('./_cdp.js');
const ROOT = path.join(__dirname, '..'); const core = require('../src/app.js');
const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sample_pulse.json'), 'utf8')); const rows = core.enrich(snap.rows);
let n = 0;
async function t(name, fn) { try { await fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const BAD = '/NaN|undefined|Infinity|\\[object/';
(async () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'okxfr-dom-'));
  const { srv, port } = await serve(dist, '/okx-funding-radar');
  const site = 'http://127.0.0.1:' + port + '/okx-funding-radar';
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: dist, SITE_URL: site, OKX_REF_URL: '' }), stdio: 'pipe' });
  const br = await launch();
  try {
    const pg = await br.page();
    await pg.goto(site + '/?offline=1', 'document.body && document.body.getAttribute("data-ready")');
    await t('boots: data-ready=1, source=fallback (offline mode), SNAPSHOT badge', async () => {
      assert.strictEqual(await pg.ev('document.body.getAttribute("data-ready")'), '1'); assert.strictEqual(await pg.ev('document.body.getAttribute("data-source")'), 'fallback');
      assert.ok(/SNAPSHOT/.test(await pg.ev('document.getElementById("srcBadge").textContent')));
    });
    await t('no NaN/undefined/Infinity/[object] anywhere in visible text', async () => { assert.strictEqual(await pg.ev('(' + BAD + ').test(document.body.innerText)'), false); });
    await t('table shows the liquid-market default view (>= $1M vol) matching the snapshot', async () => {
      const expect = core.filterRows(rows, { minVol: 1e6 }).length; const got = await pg.ev('document.querySelectorAll("#tbody tr").length');
      assert.strictEqual(got, expect, got + ' vs ' + expect); assert.ok(expect > 50);
      assert.ok(new RegExp(expect + ' of ' + rows.length + ' markets').test(await pg.ev('document.getElementById("rowCount").textContent')));
    });
    await t('stats strip matches core.summarize()', async () => {
      const s = core.summarize(rows); const txt = await pg.ev('document.getElementById("stats").innerText');
      assert.ok(txt.includes(s.total + ' (' + s.liquid + ')'), txt); assert.ok(txt.includes(s.up + '/' + s.liquid));
    });
    await t('default calculator output (1000 USDT long 5x, 0.01%/8h, 72h) = -0.9 funding', async () => {
      const out = await pg.ev('document.getElementById("calcOut").innerText'); assert.ok(/Funding per settlement\s*-0\.1 USDT/.test(out), out); assert.ok(/pro-rata\)\s*-0\.9 USDT/.test(out), out);
    });
    await t('sorting by annualized funding twice flips order; first row matches core.sortRows', async () => {
      await pg.ev('document.querySelector("th[data-k=funding_ann_pct]").click()');
      const top = core.sortRows(core.filterRows(rows, { minVol: 1e6 }), 'funding_ann_pct', 'desc')[0].sym;
      assert.strictEqual(await pg.ev('document.querySelector("#tbody tr td").textContent'), top);
      await pg.ev('document.querySelector("th[data-k=funding_ann_pct]").click()');
      const bot = core.sortRows(core.filterRows(rows, { minVol: 1e6 }), 'funding_ann_pct', 'asc')[0].sym;
      assert.strictEqual(await pg.ev('document.querySelector("#tbody tr td").textContent'), bot);
    });
    await t('search + side filters update the table; empty result is safe', async () => {
      await pg.set('fVol', '0'); await pg.set('fSearch', 'btc');
      const e = core.filterRows(rows, { search: 'btc', minVol: 0 }).length; assert.strictEqual(await pg.ev('document.querySelectorAll("#tbody tr").length'), e);
      await pg.set('fSearch', 'zzzzqq'); assert.strictEqual(await pg.ev('document.querySelectorAll("#tbody tr").length'), 0);
      assert.strictEqual(await pg.ev('(' + BAD + ').test(document.body.innerText)'), false);
      await pg.set('fSearch', ''); await pg.set('fSide', 'neg'); assert.strictEqual(await pg.ev('document.querySelectorAll("#tbody tr").length'), core.filterRows(rows, { minVol: 0, side: 'neg' }).length);
      await pg.set('fSide', 'all'); await pg.set('fVol', '1000000');
    });
    await t('clicking a row loads market data into the calculator', async () => {
      await pg.ev('document.querySelector("#tbody tr").click()');
      assert.ok(/-USDT-SWAP$/.test(await pg.ev('document.getElementById("cSym").value'))); assert.ok(Number(await pg.ev('document.getElementById("cEntry").value')) > 0);
      assert.strictEqual(await pg.ev('(' + BAD + ').test(document.getElementById("calcOut").innerText)'), false);
    });
    await t('bad inputs (negative, zero, huge, empty, exponent, non-numeric) never break output', async () => {
      const cases = [['cNotional', '-500'], ['cNotional', '1e308'], ['cNotional', ''], ['cLev', '0'], ['cLev', '1e9'], ['cLev', '-4'], ['cRate', '1e308'], ['cRate', '-1e308'], ['cRate', 'abc'], ['cInterval', '0'], ['cInterval', '1e-9'], ['cHours', '-10'], ['cHours', '1e308'], ['cEntry', '-1'], ['cMmr', '1e5'], ['cFee', '1e308'], ['fAbsAnn', '1e308'], ['fOiMin', '-3'], ['fOiMax', '0']];
      for (const [id, v] of cases) { await pg.set(id, v); assert.strictEqual(await pg.ev('(' + BAD + ').test(document.getElementById("calcOut").innerText + document.getElementById("rowCount").innerText)'), false, id + '=' + v); }
      assert.ok(await pg.ev('document.getElementById("calcOut").children.length') >= 10);
    });
    await t('XSS-style text in search/market inputs is inert (no injected elements)', async () => {
      await pg.set('fSearch', '<img src=x onerror=window.__xss=1>'); await pg.set('cSym', '"><script>window.__xss=1</script>');
      assert.strictEqual(await pg.ev('!!window.__xss || document.querySelectorAll("#tbody img, #calcOut img, script[src=x]").length>0'), false);
    });
    await t('CSV export builds a Blob with a header row and one line per visible row', async () => {
      await pg.set('fSearch', ''); await pg.set('fVol', '1000000'); await pg.set('fOiMax', ''); await pg.set('fOiMin', '0'); await pg.set('fAbsAnn', '0');
      const r = await pg.ev('(async()=>{let cap=null;const o=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return o.call(URL,b)};document.getElementById("csvBtn").click();URL.createObjectURL=o;const tx=await cap.text();return {type:cap.type,lines:tx.trim().split("\\n").length,head:tx.split("\\n")[0],bad:(' + BAD + ').test(tx)}})()');
      assert.ok(/^text\/csv/.test(r.type) && r.head.startsWith('sym,inst,last') && !r.bad); assert.strictEqual(r.lines, core.filterRows(rows, { minVol: 1e6 }).length + 1);
    });
    await t('no console errors, uncaught exceptions or failed requests during the whole session', async () => { assert.deepStrictEqual(pg.errors, []); assert.deepStrictEqual(pg.reqFail, []); });
    await t('all page images/styles/scripts loaded (stylesheet applied, og.png/favicon served)', async () => {
      assert.ok(await pg.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"'));
      for (const f of ['og.png', 'favicon.svg', 'sitemap.xml', 'robots.txt']) assert.ok(await pg.ev('fetch("' + site + '/' + f + '").then(r=>r.status===200)'), f);
    });
    await t('affiliate hidden by default in the real DOM; Pi Pioneer Toolkit cross-link visible', async () => {
      assert.strictEqual(await pg.ev('document.querySelectorAll(".cta,a[rel~=sponsored]").length'), 0);
      assert.strictEqual(await pg.ev('[...document.querySelectorAll("footer a")].filter(a=>a.href==="https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/").length'), 1);
    });
    const p2 = await br.page();
    await p2.goto(site + '/does-not-exist/', 'document.readyState==="complete"');
    await t('404 page renders (title, link back to home, stylesheet) without errors', async () => {
      assert.ok(/Page not found/.test(await p2.ev('document.title'))); assert.strictEqual(await p2.ev('document.querySelector("a").href'), site + '/');
      assert.ok(await p2.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"')); assert.deepStrictEqual(p2.errors.filter((e) => !/404/.test(e)), []);
    });
    await t('home: Gumroad CTA (4 products + hub) and inline CTA render; nav links to 3 SEO pages', async () => {
      assert.strictEqual(await pg.ev('document.querySelectorAll("#gumroad-cta a.prod").length'), 4); assert.strictEqual(await pg.ev('!!document.getElementById("hub-link") && !!document.getElementById("cta-inline")'), true);
      assert.strictEqual(await pg.ev('document.querySelectorAll(".sitenav a").length'), 4);
    });
    const p4 = await br.page();
    await p4.goto(site + '/funding-rate-apr-calculator/', 'document.body && document.body.getAttribute("data-ready")');
    await t('APR calculator page: defaults 0.01%/8h -> 10.95% APR, 0.1 USDT/settlement, 9 USDT over 30d, reverse 10.95% -> 0.01%', async () => {
      const raw = (id) => p4.ev('Number(document.getElementById("' + id + '").getAttribute("data-raw"))');
      assert.ok(Math.abs(await raw('aApr') - 10.95) < 1e-9); assert.ok(Math.abs(await raw('aPerSettle') - 0.1) < 1e-12); assert.ok(Math.abs(await raw('aHold') - 9) < 1e-9); assert.ok(Math.abs(await raw('aRev') - 0.01) < 1e-12); assert.ok(Math.abs(await raw('aPerDay') - 3) < 1e-12);
      assert.ok(await p4.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"'));
    });
    await t('APR calculator: bad inputs show "-" (never NaN/Infinity); XSS-free', async () => {
      for (const [id, v] of [['aInt', '0'], ['aInt', '-1'], ['aRate', 'abc'], ['aRate', '1e308'], ['aNotional', '-5'], ['aDays', '1e308'], ['aTarget', '']]) { await p4.set(id, v); assert.strictEqual(await p4.ev('(' + BAD + ').test(document.getElementById("aprOut").innerText)'), false, id + '=' + v); }
      assert.deepStrictEqual(p4.errors, []); assert.deepStrictEqual(p4.reqFail, []);
    });
    for (const sp of ['okx-perpetual-funding-guide', 'crypto-crowding-indicator']) {
      const px = await br.page(); await px.goto(site + '/' + sp + '/', 'document.readyState==="complete"');
      await t(sp + ': renders with stylesheet, 4 Gumroad cards, no errors/NaN', async () => {
        assert.ok(await px.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"')); assert.strictEqual(await px.ev('document.querySelectorAll("#gumroad-cta a.prod").length'), 4);
        assert.strictEqual(await px.ev('(' + BAD + ').test(document.body.innerText)'), false); assert.deepStrictEqual(px.errors, []); assert.deepStrictEqual(px.reqFail, []);
      });
    }
    const p3 = await br.page();
    await p3.goto(site + '/?offline=1&x=%22%3E%3Cimg%20src%3Dx%3E', 'document.body && document.body.getAttribute("data-ready")');
    await t('odd query strings do not crash the app', async () => { assert.strictEqual(await p3.ev('document.body.getAttribute("data-ready")'), '1'); assert.deepStrictEqual(p3.errors, []); });
  } finally { br.close(); srv.close(); }
  console.log(n + ' Chrome DOM tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
})().catch((e) => { console.error('DOM TEST CRASH', e.stack || e.message); process.exit(1); });
