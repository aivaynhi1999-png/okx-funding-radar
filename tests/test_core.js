'use strict';
// Offline logic tests (no network, no market data). Run: node tests/test_core.js
const core = require('../src/app.js');
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? 1e-9 : e);

ok(Object.keys(core).sort().join() === 'ELEVATED_ANN,EXTREME_ANN,annualize,calcFunding,crowdLabel', 'core exports only calculator functions (no market-data loaders): ' + Object.keys(core).join());
ok(core.API === undefined && core.buildRows === undefined && core.toCSV === undefined, 'no API base URL, row builder or CSV export of market rows');
ok(near(core.annualize(0.01, 8), 10.95) && near(core.annualize(0.01, 4), 21.9) && near(core.annualize(0.01, 1), 87.6), 'annualize: 0.01% @8h/4h/1h = 10.95/21.9/87.6');
ok(core.annualize(0.01, 0) === null && core.annualize('abc', 8) === null && core.annualize(1e308, 0.25) === null, 'annualize: bad input -> null (never NaN/Infinity)');
ok(core.crowdLabel(10) === 'Normal' && core.crowdLabel(20) === 'Elevated (longs pay)' && core.crowdLabel(-20) === 'Elevated (shorts pay)' && core.crowdLabel(50) === 'Extreme (longs pay)' && core.crowdLabel(-80) === 'Extreme (shorts pay)', 'crowdLabel thresholds 20/50 and paying side');
ok(core.crowdLabel(30, 50, 25) === 'Elevated (longs pay)' && core.crowdLabel(30, 50, 40) === 'Normal' && core.crowdLabel(30, 25, 10) === 'Extreme (longs pay)' && core.crowdLabel(null) === null && core.crowdLabel(NaN) === null, 'crowdLabel custom thresholds, null/NaN safe');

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
