'use strict';
// Static SEO sub-pages for the radar (EN). Numbers come from formulas or from the dated public OKX snapshot - nothing invented.
const fs = require('fs'), path = require('path');
const core = require('../src/app.js');

function fmtPct(x, d) { return (x >= 0 ? '' : '-') + Math.abs(x).toFixed(d === undefined ? 2 : d) + '%'; }
function fmtUsd(x) { if (x == null) return '-'; const a = Math.abs(x); return (a >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(0)); }
const apr = (ratePct, h) => ratePct * (8760 / h);

function buildPages(o) {
  const { SITE, DIST, esc, jsonLd, snap, navHtml, productsHtml, disclosure, analytics } = o;
  const rows = core.enrich(snap.rows);
  const when = String(snap.snapshot_time_utc || '').trim();
  const liquid = core.filterRows(rows, { minVol: 1e6 });
  const iv = {}; rows.forEach((r) => { const k = String(r.funding_interval_h); iv[k] = (iv[k] || 0) + 1; });
  const ivKeys = Object.keys(iv).map(Number).sort((a, b) => b - a);
  const ivText = ivKeys.map((k) => iv[k] + ' every ' + k + 'h').join(', ');
  const tagCount = (t) => liquid.filter((r) => r.crowding.indexOf(t) === 0).length;
  const urls = [];

  function page(p) {
    const url = SITE + '/' + p.slug + '/';
    const ld = [{ '@context': 'https://schema.org', '@type': p.ldType || 'WebPage', name: p.h1, headline: p.h1, url, description: p.desc, inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'OKX Perp Funding Radar', url: SITE + '/' } }];
    if (p.app) ld.push({ '@context': 'https://schema.org', '@type': 'WebApplication', name: p.h1, url, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });
    if (p.faq && p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) });
    const faq = p.faq && p.faq.length ? '<h2>FAQ</h2>' + p.faq.map((q) => '<h3>' + esc(q[0]) + '</h3><p>' + esc(q[1]) + '</p>').join('') : '';
    const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
      '<title>' + esc(p.title) + '</title>\n<meta name="description" content="' + esc(p.desc) + '">\n<link rel="canonical" href="' + url + '">\n' +
      '<meta name="robots" content="index,follow,max-image-preview:large">\n<meta name="theme-color" content="#0b0f14">\n<link rel="icon" href="' + SITE + '/favicon.svg" type="image/svg+xml">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="OKX Perp Funding Radar">\n<meta property="og:title" content="' + esc(p.title) + '">\n<meta property="og:description" content="' + esc(p.desc) + '">\n<meta property="og:url" content="' + url + '">\n<meta property="og:image" content="' + SITE + '/og.png">\n' +
      '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="' + esc(p.title) + '">\n<meta name="twitter:image" content="' + SITE + '/og.png">\n' +
      '<link rel="stylesheet" href="../styles.css">\n' + ld.map((x) => '<script type="application/ld+json">' + jsonLd(x) + '<\/script>').join('\n') + '\n</head>\n<body>\n' +
      '<header class="top"><div><p class="sub"><a href="../">OKX Perp Funding &amp; Crowding Radar</a></p><h1>' + esc(p.h1) + '</h1>' + navHtml('../', p.slug) + '</div></header>\n' +
      '<main class="card about doc">' + '<p class="lead">' + esc(p.lead) + '</p>' + p.body + faq +
      '<p class="fine">Open the live <a href="../">funding &amp; crowding radar</a> to see every market now.</p></main>\n' + productsHtml(p.slug) + '\n' +
      '<footer>\n  <p><strong>Public OKX data only. Not financial advice.</strong> This is an independent, unofficial tool and is not affiliated with or endorsed by OKX.</p>\n' +
      '  <p class="fine">Derivatives trading is high risk and is not available in every jurisdiction. Check the exchange\'s terms and your local rules before trading. ' + disclosure + '</p>\n' +
      '  <p class="fine">More free tools: <a href="https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/" rel="noopener">Pi Pioneer Toolkit</a> - Pi Network (PI) DataLab earnings, price-risk and currency converter calculators.</p>\n  ' + analytics + '\n</footer>\n' +
      (p.script ? '<script src="../' + p.script + '"><\/script>\n' : '') + '</body>\n</html>\n';
    const d = path.join(DIST, p.slug); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), html); urls.push(url);
  }

  // 1) Funding rate APR calculator
  const ex = [0.005, 0.01, 0.03, 0.1];
  const exTable = '<table class="doc-t"><thead><tr><th>Funding / period</th><th class="num">Every 8h</th><th class="num">Every 4h</th><th class="num">Every 1h</th></tr></thead><tbody>' +
    ex.map((r) => '<tr><td>' + r + '%</td><td class="num">' + fmtPct(apr(r, 8)) + '</td><td class="num">' + fmtPct(apr(r, 4)) + '</td><td class="num">' + fmtPct(apr(r, 1)) + '</td></tr>').join('') + '</tbody></table>';
  page({ slug: 'funding-rate-apr-calculator', app: true, script: 'apr.js',
    title: 'Funding Rate APR Calculator - perp funding per period to annual %',
    desc: 'Free funding rate APR calculator: convert a perpetual swap funding rate per 1h, 4h or 8h period into daily and annualized %, the cost on your notional, and back from APR to rate.',
    h1: 'Funding rate APR calculator',
    lead: 'Convert a perpetual funding rate into annualized % and into money on your position. Works for any 1h, 2h, 4h or 8h funding interval.',
    body: '<section class="aprcalc" id="aprCalc"><form id="aprForm" autocomplete="off" onsubmit="return false">' +
      '<label>Funding rate per period (%)<input id="aRate" type="number" step="any" value="0.01"></label>' +
      '<label>Funding interval (hours)<input id="aInt" type="number" min="0.25" step="any" value="8"></label>' +
      '<label>Position notional (USDT)<input id="aNotional" type="number" min="0" step="any" value="1000"></label>' +
      '<label>Holding period (days)<input id="aDays" type="number" min="0" step="any" value="30"></label>' +
      '<label>Target APR (%) - reverse<input id="aTarget" type="number" step="any" value="10.95"></label></form>' +
      '<div class="calcout" id="aprOut">' +
      ['Settlements per day:aPerDay', 'Funding per day:aDaily', 'Annualized (simple APR):aApr', 'Funding per settlement on notional:aPerSettle', 'Funding over holding period:aHold', 'Rate per period for target APR:aRev']
        .map((s) => { const [k, id] = s.split(':'); return '<div class="row"><span class="k">' + k + '</span><span class="v" id="' + id + '">-</span></div>'; }).join('') +
      '</div><p class="fine">Positive funding: longs pay shorts. Negative: shorts pay longs. Assumes the rate stays constant, which it does not in reality.</p></section>' +
      '<h2>Formula</h2><p>Annualized funding (simple APR) = funding rate per period x (8,760 / interval in hours). Funding per settlement = position notional x funding rate. This is the same simple, non-compounded annualization used by the radar table.</p>' +
      '<h2>Reference table</h2><p>The same rate means very different annual cost depending on how often it settles:</p>' + exTable +
      '<h2>How to use it</h2><p>Copy the current funding rate and interval of a market from the <a href="../">radar</a> (click a row to load it into the full carry-cost calculator), then compare the annualized figure with the return you expect from the trade. A carry of 10% a year is small for a day trade but large for a position held for months.</p>',
    faq: [['Is APR the same as APY for funding?', 'No. APR here is simple annualization of the current rate. Funding payments are not reinvested automatically, and the rate changes every period, so neither APR nor APY is a forecast.'],
      ['Why do some markets pay funding every 4h or 1h instead of 8h?', 'Exchanges can set shorter intervals per market. The radar reads each market\'s interval from the OKX public funding-rate data, so annualized figures stay comparable.']] });

  // 2) OKX perpetual funding guide
  page({ slug: 'okx-perpetual-funding-guide', ldType: 'Article',
    title: 'OKX Perpetual Funding Guide - rates, intervals and real cost',
    desc: 'How funding works on OKX USDT perpetual swaps: who pays whom, funding intervals across markets, how to annualize a rate and how to estimate the funding cost of a position before you open it.',
    h1: 'OKX perpetual funding guide',
    lead: 'A plain-English guide to funding on OKX USDT-margined perpetual swaps, with interval data from the latest public snapshot.',
    body: '<h2>Who pays whom</h2><p>Perpetual swaps have no expiry, so periodic funding payments between longs and shorts keep the contract near the index price. Positive funding: longs pay shorts. Negative funding: shorts pay longs. Each payment equals position notional x the funding rate for that settlement.</p>' +
      '<h2>Funding intervals are not all 8 hours</h2><p>In the snapshot of ' + esc(when) + ', ' + rows.length + ' USDT perpetuals were listed: ' + esc(ivText) + '. Always check the interval before comparing two rates - 0.01% every 4h costs twice as much per day as 0.01% every 8h.</p>' +
      '<h2>Annualize before you compare</h2><p>Annualized funding = rate per period x (8,760 / interval hours). Use the <a href="../funding-rate-apr-calculator/">funding rate APR calculator</a> for quick conversions.</p>' +
      '<h2>Estimate the cost of a position</h2><ol><li>Note the market\'s current funding rate and interval on the <a href="../">radar</a>.</li><li>Click the row to load it into the carry-cost calculator.</li><li>Enter notional, leverage and holding time; the calculator shows funding per settlement, the settlement range for your holding time, round-trip taker fees and a simplified liquidation estimate.</li></ol>' +
      '<h2>Where the data comes from</h2><p>Your browser requests OKX public REST v5 market data (tickers, funding rate, open interest) directly; no account or API key is used. For the exact funding formula, caps and settlement times, read OKX\'s official rules - they can change.</p>',
    faq: [['How often does OKX settle funding?', 'It depends on the market. In the snapshot of ' + when + ' intervals were: ' + ivText + '. Check each market\'s interval on the radar.'],
      ['Does leverage change the funding I pay?', 'Funding is charged on position notional, not on margin. Higher leverage means the same funding is a larger share of your margin.']] });

  // 3) Crowding indicator
  const top = core.sortRows(liquid.filter((r) => r.funding_ann_pct != null), 'funding_ann_pct', 'desc').slice().sort((a, b) => Math.abs(b.funding_ann_pct) - Math.abs(a.funding_ann_pct)).slice(0, 10);
  const topTable = '<table class="doc-t" id="crowdTop"><thead><tr><th>Market</th><th class="num">Funding / period</th><th class="num">Interval</th><th class="num">Annualized</th><th class="num">OI/Vol</th><th>Tag</th></tr></thead><tbody>' +
    top.map((r) => '<tr><td>' + esc(r.sym) + '</td><td class="num">' + (r.funding_rate * 100).toFixed(4) + '%</td><td class="num">' + r.funding_interval_h + 'h</td><td class="num">' + fmtPct(r.funding_ann_pct, 1) + '</td><td class="num">' + (r.oi_vol_ratio == null ? '-' : r.oi_vol_ratio.toFixed(2)) + '</td><td>' + esc(r.crowding) + '</td></tr>').join('') + '</tbody></table>';
  page({ slug: 'crypto-crowding-indicator', ldType: 'Article',
    title: 'Crypto Crowding Indicator - funding and OI/volume explained',
    desc: 'A simple crypto crowding indicator for perpetual swaps: annualized funding thresholds, OI/volume and the most crowded liquid OKX USDT perpetuals in the latest public snapshot.',
    h1: 'Crypto crowding indicator',
    lead: 'Crowding means one side of a perpetual market is paying a lot to hold its position. Here is how the radar measures it and which liquid markets were most crowded in the latest snapshot.',
    body: '<h2>The rule</h2><p>Absolute annualized funding of at least 50% is tagged <b>Extreme</b>, at least 20% <b>Elevated</b>, with the paying side noted (long or short). Everything else is Normal. The tags are descriptive, not buy or sell signals.</p>' +
      '<h2>Latest snapshot (' + esc(when) + ')</h2><p>Of ' + liquid.length + ' markets with at least $1M 24h volume, ' + tagCount('Extreme') + ' were tagged Extreme and ' + tagCount('Elevated') + ' Elevated. The 10 with the highest absolute annualized funding:</p>' + topTable +
      '<p class="fine">Static snapshot for reference; the <a href="../">live radar</a> refreshes in your browser.</p>' +
      '<h2>Add OI/volume for context</h2><p>OI/Vol is open interest (USD) divided by 24h volume (USD). A high ratio means a lot of notional is being held relative to daily trading; combined with extreme funding it shows positioning that is expensive to keep open.</p>' +
      '<h2>How to use it</h2><ul><li>Filter the radar by minimum |annual funding| and OI/Vol to list crowded markets.</li><li>Check the funding interval - shorter intervals settle more often.</li><li>Export the list to CSV to track it over time.</li></ul>',
    faq: [['Is a crowded market about to reverse?', 'Not necessarily. Crowding only describes current positioning cost. Funding can stay extreme for a long time.'],
      ['Why only markets above $1M volume?', 'Thin markets can show extreme funding with little real positioning behind it. The $1M filter matches the radar default view.']] });
  return urls;
}
module.exports = { buildPages };
