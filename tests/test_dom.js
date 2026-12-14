'use strict';
// Real headless Chrome (CDP): boots the built site served under a /okx-funding-radar subpath. No network is needed or allowed: the site must make zero requests to okx.com or any API.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { serve, launch } = require('./_cdp.js');
const ROOT = path.join(__dirname, '..');
let n = 0;
async function t(name, fn) { try { await fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const BAD = '/NaN|undefined|Infinity|\\[object/';
(async () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'okxfr-dom-'));
  const { srv, port } = await serve(dist, '/okx-funding-radar');
  const site = 'http://127.0.0.1:' + port + '/okx-funding-radar';
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: dist, SITE_URL: site, OKX_REF_URL: '' }), stdio: 'pipe' });
  const br = await launch();
  const allReqs = [];
  const sameOrigin = (u) => u.startsWith(site + '/') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:');
  try {
    const pg = await br.page();
    await pg.goto(site + '/', 'document.body && document.body.getAttribute("data-ready")');
    await t('boots: data-ready=1, calculator rendered, no radar/table/stats/status/refresh/CSV elements', async () => {
      assert.strictEqual(await pg.ev('document.body.getAttribute("data-ready")'), '1');
      assert.strictEqual(await pg.ev('["tbl","tbody","stats","srcBadge","srcTime","refreshBtn","csvBtn","radar","fSearch","fVol","rowCount"].filter(i=>document.getElementById(i)).length + document.querySelectorAll("table").length'), 0);
      assert.ok(await pg.ev('document.getElementById("calcOut").children.length') >= 10);
    });
    await t('no NaN/undefined/Infinity/[object] anywhere in visible text', async () => { assert.strictEqual(await pg.ev('(' + BAD + ').test(document.body.innerText)'), false); });
    await t('default calculator output (1000 USDT long 5x, 0.01%/8h, 72h) = -0.9 funding; annualized 10.95%; label Normal', async () => {
      const out = await pg.ev('document.getElementById("calcOut").innerText'); assert.ok(/Funding per settlement\s*-0\.1 USDT/.test(out), out); assert.ok(/pro-rata\)\s*-0\.9 USDT/.test(out), out);
      assert.ok(/Your rate, annualized \(simple\)\s*\+10\.95%/.test(out), out); assert.ok(/Crowding label for your rate\s*Normal/.test(out), out);
    });
    await t('typing a customer rate updates annualized + crowding label (0.03%/4h -> 65.7% Extreme (longs pay))', async () => {
      await pg.set('cRate', '0.03'); await pg.set('cInterval', '4'); const out = await pg.ev('document.getElementById("calcOut").innerText');
      assert.ok(/\+65\.70%/.test(out) && /Extreme \(longs pay\)/.test(out), out);
      await pg.set('cRate', '-0.03'); assert.ok(/Extreme \(shorts pay\)/.test(await pg.ev('document.getElementById("calcOut").innerText')));
      await pg.set('cRate', '0.01'); await pg.set('cInterval', '8');
    });
    await t('bad inputs (negative, zero, huge, empty, exponent, non-numeric) never break output', async () => {
      const cases = [['cNotional', '-500'], ['cNotional', '1e308'], ['cNotional', ''], ['cLev', '0'], ['cLev', '1e9'], ['cLev', '-4'], ['cRate', '1e308'], ['cRate', '-1e308'], ['cRate', 'abc'], ['cInterval', '0'], ['cInterval', '1e-9'], ['cHours', '-10'], ['cHours', '1e308'], ['cEntry', '-1'], ['cMmr', '1e5'], ['cFee', '1e308']];
      for (const [id, v] of cases) { await pg.set(id, v); assert.strictEqual(await pg.ev('(' + BAD + ').test(document.getElementById("calcOut").innerText)'), false, id + '=' + v); }
      assert.ok(await pg.ev('document.getElementById("calcOut").children.length') >= 10);
    });
    await t('XSS-style text in inputs is inert (no injected elements)', async () => {
      await pg.set('cEntry', '<img src=x onerror=window.__xss=1>');
      assert.strictEqual(await pg.ev('!!window.__xss || document.querySelectorAll("#calcOut img, script[src=x]").length>0'), false);
    });
    await t('no console errors, uncaught exceptions or failed requests during the whole session', async () => { assert.deepStrictEqual(pg.errors, []); assert.deepStrictEqual(pg.reqFail, []); });
    await t('stylesheet applied; og.png/favicon/sitemap/robots served', async () => {
      assert.ok(await pg.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"'));
      for (const f of ['og.png', 'favicon.svg', 'sitemap.xml', 'robots.txt']) assert.ok(await pg.ev('fetch("' + site + '/' + f + '").then(r=>r.status===200)'), f);
      assert.strictEqual(await pg.ev('fetch("' + site + '/sample_pulse.json").then(r=>r.status)'), 404);
    });
    await t('no affiliate/exchange CTA in the real DOM; only 2 OKX documentation links; Pi Pioneer Toolkit link visible; no hub link', async () => {
      assert.strictEqual(await pg.ev('document.querySelectorAll(".cta,a[rel~=sponsored]").length'), 0);
      assert.deepStrictEqual(await pg.ev('[...document.querySelectorAll("a")].filter(a=>/okx\\.com/.test(a.hostname)).map(a=>a.href).sort()'), ['https://www.okx.com/docs-v5/en/', 'https://www.okx.com/help/iv-introduction-to-perpetual-swap-funding-fee']);
      assert.strictEqual(await pg.ev('[...document.querySelectorAll("footer a")].filter(a=>a.href==="https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/").length'), 1);
      assert.strictEqual(await pg.ev('!!document.getElementById("hub-link")'), false);
      assert.ok(/Not affiliated with OKX/.test(await pg.ev('document.querySelector("footer").innerText')) && /Not financial advice/.test(await pg.ev('document.querySelector("footer").innerText')));
    });
    const p2 = await br.page();
    await p2.goto(site + '/does-not-exist/', 'document.readyState==="complete"');
    await t('404 page renders (title, link back to home, stylesheet) without errors', async () => {
      assert.ok(/Page not found/.test(await p2.ev('document.title'))); assert.strictEqual(await p2.ev('document.querySelector("a").href'), site + '/');
      assert.ok(await p2.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"')); assert.deepStrictEqual(p2.errors.filter((e) => !/404/.test(e)), []);
    });
    await t('home: Gumroad CTA (4 products) and inline CTA render; nav links to 3 SEO pages', async () => {
      assert.strictEqual(await pg.ev('document.querySelectorAll("#gumroad-cta a.prod").length'), 4); assert.strictEqual(await pg.ev('!!document.getElementById("cta-inline")'), true);
      assert.strictEqual(await pg.ev('document.querySelectorAll(".sitenav a").length'), 4);
    });
    const p4 = await br.page();
    await p4.goto(site + '/funding-rate-apr-calculator/', 'document.body && document.body.getAttribute("data-ready")');
    await t('APR calculator page: defaults 0.01%/8h -> 10.95% APR, 0.1 USDT/settlement, 9 USDT over 30d, reverse 10.95% -> 0.01%, label Normal', async () => {
      const raw = (id) => p4.ev('Number(document.getElementById("' + id + '").getAttribute("data-raw"))');
      assert.ok(Math.abs(await raw('aApr') - 10.95) < 1e-9); assert.ok(Math.abs(await raw('aPerSettle') - 0.1) < 1e-12); assert.ok(Math.abs(await raw('aHold') - 9) < 1e-9); assert.ok(Math.abs(await raw('aRev') - 0.01) < 1e-12); assert.ok(Math.abs(await raw('aPerDay') - 3) < 1e-12);
      assert.strictEqual(await p4.ev('document.getElementById("aLabel").textContent'), 'Normal');
      assert.ok(await p4.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"'));
    });
    await t('APR calculator: bad inputs show "-" (never NaN/Infinity)', async () => {
      for (const [id, v] of [['aInt', '0'], ['aInt', '-1'], ['aRate', 'abc'], ['aRate', '1e308'], ['aNotional', '-5'], ['aDays', '1e308'], ['aTarget', '']]) { await p4.set(id, v); assert.strictEqual(await p4.ev('(' + BAD + ').test(document.getElementById("aprOut").innerText)'), false, id + '=' + v); }
      assert.deepStrictEqual(p4.errors, []); assert.deepStrictEqual(p4.reqFail, []);
    });
    const p5 = await br.page();
    await p5.goto(site + '/crypto-crowding-indicator/', 'document.body && document.body.getAttribute("data-ready")');
    await t('crowding page: 0.03%/8h -> 32.85% Elevated; custom thresholds; bad input shows "-"', async () => {
      const tx = (id) => p5.ev('document.getElementById("' + id + '").textContent');
      assert.ok(/32\.85%/.test(await tx('kApr'))); assert.strictEqual(await tx('kLabel'), 'Elevated'); assert.strictEqual(await tx('kSide'), 'Longs pay shorts');
      await p5.set('kEx', '30'); assert.strictEqual(await tx('kLabel'), 'Extreme');
      await p5.set('kRate', '-0.0001'); assert.strictEqual(await tx('kLabel'), 'Normal'); assert.strictEqual(await tx('kSide'), 'Shorts pay longs');
      for (const [id, v] of [['kInt', '0'], ['kRate', 'abc'], ['kRate', '1e308'], ['kEl', '-1']]) { await p5.set(id, v); assert.strictEqual(await p5.ev('(' + BAD + ').test(document.getElementById("crowdOut").innerText)'), false, id + '=' + v); }
      assert.strictEqual(await p5.ev('document.querySelectorAll("#crowdTop").length'), 0); assert.deepStrictEqual(p5.errors, []);
    });
    const sub = [p4, p5];
    {
      const px = await br.page(); await px.goto(site + '/okx-perpetual-funding-guide/', 'document.readyState==="complete"'); sub.push(px);
      await t('guide page: renders with stylesheet, 4 Gumroad cards, no errors/NaN, no table of markets', async () => {
        assert.ok(await px.ev('getComputedStyle(document.body).backgroundColor==="rgb(11, 15, 20)"')); assert.strictEqual(await px.ev('document.querySelectorAll("#gumroad-cta a.prod").length'), 4);
        assert.strictEqual(await px.ev('(' + BAD + ').test(document.body.innerText)'), false); assert.deepStrictEqual(px.errors, []); assert.deepStrictEqual(px.reqFail, []); assert.strictEqual(await px.ev('document.querySelectorAll("table").length'), 0);
      });
    }
    await t('ZERO requests left the local site on every page (no okx.com, no API, no third-party fetch)', async () => {
      [pg, p2, ...sub].forEach((p) => p.requests.forEach((u) => allReqs.push(u)));
      const foreign = allReqs.filter((u) => !sameOrigin(u)); assert.deepStrictEqual(foreign, []); assert.ok(!allReqs.some((u) => /okx/i.test(u.startsWith('http') ? new URL(u).hostname : '')), 'okx request'); assert.ok(allReqs.length >= 10, 'requests recorded: ' + allReqs.length);
    });
  } finally { br.close(); srv.close(); }
  console.log(n + ' Chrome DOM tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
})().catch((e) => { console.error('DOM TEST CRASH', e.stack || e.message); process.exit(1); });
