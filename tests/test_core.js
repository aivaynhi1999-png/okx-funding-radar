'use strict';
// Offline logic tests (no network). Run: node tests/test_core.js
const core = require('../src/app.js');
const fs = require('fs'), path = require('path');
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? 1e-9 : e);

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'sample_pulse.json'), 'utf8'));
const rows = core.enrich(snap.rows);
ok(rows.length >= 400, 'snapshot rows=' + rows.length + ' @ ' + (snap.snapshot_time_utc || snap.snapshot_time_ict));
const btc = rows.find((r) => r.sym === 'BTC');
ok(btc && near(btc.funding_ann_pct, btc.funding_rate * 8760 / btc.funding_interval_h * 100, 1e-6), 'BTC annualized funding = rate*8760/interval*100 (' + btc.funding_ann_pct.toFixed(4) + '%)');
const s = core.summarize(rows);
ok(s.liquid > 50 && s.up <= s.liquid && s.total === rows.length, 'summary total=' + s.total + ' liquid=' + s.liquid + ' up=' + s.up + ' vol=' + (s.vol / 1e9).toFixed(2) + 'B oi/vol=' + s.oiVol.toFixed(2));
const f = core.filterRows(rows, { minVol: 1e6, side: 'neg', minAbsAnn: 20 });
ok(f.every((r) => r.vol24h_usd >= 1e6 && r.funding_rate < 0 && Math.abs(r.funding_ann_pct) >= 20), 'filter neg & |ann|>=20 & vol>=1M -> ' + f.length + ' rows');
ok(core.filterRows(rows, { search: 'btc' }).every((r) => /BTC/.test(r.sym)) && core.filterRows(rows, { search: 'zzzzqq' }).length === 0, 'search filter works / empty result is safe');
const sorted = core.sortRows(rows, 'funding_ann_pct', 'desc');
ok(sorted[0].funding_ann_pct >= sorted[1].funding_ann_pct, 'sort desc by annualized funding (top ' + sorted[0].sym + ')');
ok(core.sortRows(rows, 'sym', 'asc')[0].sym.localeCompare(core.sortRows(rows, 'sym', 'asc')[1].sym) <= 0, 'sort asc by symbol');
const csv = core.toCSV(f);
ok(csv.split('\n').length === f.length + 2 && csv.startsWith('sym,inst,'), 'CSV rows=' + f.length);
ok(core.toCSV([{ sym: 'A,"B', inst: 'x', crowding: 'n\nl' }]).split('\n')[1].startsWith('"A,""B"'), 'CSV escapes commas, quotes and newlines');

const e = core.enrich([{ sym: 'X', inst: 'X-USDT-SWAP', last: 1, chg24h_pct: 0, vol24h_usd: 0, funding_rate: null, funding_interval_h: 0, oi_usd: null }])[0];
ok(e.funding_ann_pct === null && e.oi_vol_ratio === null && e.crowding === 'Normal', 'missing funding/OI rows enrich safely');
const raw = core.buildRows(
  [{ instId: 'A-USDT-SWAP', last: '2', open24h: '1', volCcy24h: '100' }, { instId: 'B-USD-SWAP', last: '2', open24h: '1' }, { instId: 'C-USDT-SWAP', last: '0', open24h: '1' }, { instId: 'D-USDT-SWAP', last: 'x', open24h: '1' }],
  [{ instId: 'A-USDT-SWAP', fundingRate: '0.0001', fundingTime: '0', nextFundingTime: String(4 * 3.6e6) }], [{ instId: 'A-USDT-SWAP', oiUsd: '50' }]);
ok(raw.length === 1 && raw[0].sym === 'A' && near(raw[0].chg24h_pct, 100) && raw[0].funding_interval_h === 4 && near(raw[0].vol24h_usd, 200) && near(raw[0].funding_ann_pct, 0.0001 * 2190 * 100, 1e-9) && near(raw[0].oi_vol_ratio, 0.25), 'buildRows keeps only valid USDT-SWAP rows, derives interval=4h/APR/OI-vol');

// Calculator: 10,000 USDT long, 5x, +0.01%/8h, 72h -> 9 settlements, -1 USDT each = -9 USDT
const c = core.calcFunding({ side: 'long', notional: 10000, leverage: 5, ratePct: 0.01, intervalH: 8, hours: 72, entry: 100, mmrPct: 0.5, feePct: 0.05 });
ok(near(c.margin, 2000) && near(c.perPeriod, -1) && c.settlementsMin === 9 && near(c.fundingProRata, -9), 'long funding cost -9 USDT over 72h');
ok(near(c.aprOnNotionalPct, -10.95, 1e-9) && near(c.aprOnMarginPct, -54.75, 1e-9), 'APR notional -10.95% / margin -54.75%');
ok(near(c.feesRoundTrip, 10) && near(c.liqMovePct, 19.5) && near(c.liqPrice, 80.5), 'fees 10 USDT, liq move 19.5%, liq price 80.5');
const cs = core.calcFunding({ side: 'short', notional: 10000, leverage: 5, ratePct: 0.01, intervalH: 8, hours: 20 });
ok(near(cs.perPeriod, 1) && cs.settlementsMin === 2 && cs.settlementsMax === 3, 'short receives +1/settlement, 2-3 settlements in 20h');
const bad = core.calcFunding({ side: 'long', notional: '', leverage: -3, ratePct: 'abc', intervalH: 0, hours: -5, entry: 'x', mmrPct: '', feePct: '' });
ok(Object.keys(bad).every((k) => bad[k] === null || Number.isFinite(bad[k])), 'bad/empty calculator inputs never produce NaN/Infinity');
const lev1 = core.calcFunding({ side: 'long', notional: 100, leverage: 0.2, ratePct: 0.01, intervalH: 8, hours: 8, entry: 50, mmrPct: 0.5 });
ok(near(lev1.margin, 100) && lev1.liqMovePct >= 0, 'leverage below 1x is clamped to 1x');
console.log(n + ' core tests, ' + (fails ? 'FAILED ' + fails : 'ALL PASS')); process.exit(fails ? 1 : 0);
