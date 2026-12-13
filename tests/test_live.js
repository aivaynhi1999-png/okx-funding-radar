'use strict';
// Live check against OKX public API (network). Run: node tests/test_live.js  (not part of CI gating: OKX may geo-block runners)
const core = require('../src/app.js');
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  try {
    const get = async (p) => { const r = await fetch(core.API + p, { headers: { Origin: 'https://aivaynhi1999-png.github.io' } }); const j = await r.json(); if (j.code !== '0') throw new Error(j.msg); return { data: j.data, cors: r.headers.get('access-control-allow-origin') }; };
    const [t, fu, o] = await Promise.all([get('/api/v5/market/tickers?instType=SWAP'), get('/api/v5/public/funding-rate?instId=ANY'), get('/api/v5/public/open-interest?instType=SWAP')]);
    const live = core.buildRows(t.data, fu.data, o.data); const ls = core.summarize(live); const lb = live.find((r) => r.sym === 'BTC');
    ok(live.length >= 400, 'LIVE rows=' + live.length + ' liquid=' + ls.liquid + ' up=' + ls.up + ' vol=' + (ls.vol / 1e9).toFixed(2) + 'B BTC fundAnn=' + (lb && lb.funding_ann_pct.toFixed(3)) + '%');
    ok([t, fu, o].every((x) => x.cors), 'CORS header present on all 3 endpoints (' + t.cors + ')');
    ok(live.filter((r) => r.funding_rate != null).length / live.length > 0.9, 'funding coverage ' + live.filter((r) => r.funding_rate != null).length + '/' + live.length);
  } catch (e) { ok(false, 'live fetch: ' + e.message); }
  console.log(n + ' live tests, ' + (fails ? 'FAILED ' + fails : 'ALL PASS')); process.exit(fails ? 1 : 0);
})();
