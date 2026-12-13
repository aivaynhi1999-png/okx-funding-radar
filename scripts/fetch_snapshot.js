'use strict';
// Refresh data/sample_pulse.json from OKX public REST v5 (no keys). Exits 0 and keeps the old file if the fetch fails or looks wrong.
const fs = require('fs'), path = require('path');
const core = require('../src/app.js');
const OUT = path.join(__dirname, '..', 'data', 'sample_pulse.json');
const get = async (p) => { const r = await fetch(core.API + p, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (j.code !== '0') throw new Error('OKX code ' + j.code); return j.data; };
const rd = (x, n) => (x == null ? null : Math.round(x * Math.pow(10, n)) / Math.pow(10, n));
(async () => {
  try {
    const [t, f, o] = await Promise.all([get('/api/v5/market/tickers?instType=SWAP'), get('/api/v5/public/funding-rate?instId=ANY'), get('/api/v5/public/open-interest?instType=SWAP')]);
    const rows = core.buildRows(t, f, o);
    if (rows.length < 400) throw new Error('too few rows: ' + rows.length);
    const fundedShare = rows.filter((r) => r.funding_rate != null).length / rows.length;
    if (fundedShare < 0.9) throw new Error('funding coverage too low: ' + fundedShare);
    const now = new Date();
    const out = {
      source: 'OKX public REST v5 snapshot (market/tickers, public/funding-rate, public/open-interest)',
      snapshot_time_utc: now.toISOString().slice(0, 19).replace('T', ' ') + ' UTC',
      rows: rows.map((r) => ({ inst: r.inst, sym: r.sym, last: r.last, chg24h_pct: rd(r.chg24h_pct, 4), vol24h_usd: rd(r.vol24h_usd, 0), funding_rate: r.funding_rate == null ? null : rd(r.funding_rate, 10), funding_interval_h: rd(r.funding_interval_h, 2), oi_usd: r.oi_usd == null ? null : rd(r.oi_usd, 0) }))
    };
    fs.writeFileSync(OUT, JSON.stringify(out));
    console.log('snapshot refreshed: rows=' + rows.length + ' at ' + out.snapshot_time_utc);
  } catch (e) { console.warn('snapshot NOT refreshed (' + e.message + '); keeping committed snapshot'); }
})();
