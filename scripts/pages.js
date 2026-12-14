'use strict';
// Static SEO sub-pages (EN). Every number comes from formulas applied to example inputs - no exchange market data is used or shown.
const fs = require('fs'), path = require('path');
const core = require('../src/app.js');

function fmtPct(x, d) { return (x >= 0 ? '' : '-') + Math.abs(x).toFixed(d === undefined ? 2 : d) + '%'; }
function fmtUsd(x) { if (x == null) return '-'; const a = Math.abs(x); return (a >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(0)); }
const apr = (ratePct, h) => ratePct * (8760 / h);

function buildPages(o) {
  const { SITE, DIST, esc, jsonLd, navHtml, productsHtml, disclosure, analytics } = o;
  const urls = [];

  function page(p) {
    const url = SITE + '/' + p.slug + '/';
    const ld = [{ '@context': 'https://schema.org', '@type': p.ldType || 'WebPage', name: p.h1, headline: p.h1, url, description: p.desc, inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'Perp Funding &amp; Carry Cost Calculator', url: SITE + '/' } }];
    if (p.app) ld.push({ '@context': 'https://schema.org', '@type': 'WebApplication', name: p.h1, url, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });
    if (p.faq && p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) });
    const faq = p.faq && p.faq.length ? '<h2>FAQ</h2>' + p.faq.map((q) => '<h3>' + esc(q[0]) + '</h3><p>' + esc(q[1]) + '</p>').join('') : '';
    const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
      '<title>' + esc(p.title) + '</title>\n<meta name="description" content="' + esc(p.desc) + '">\n<link rel="canonical" href="' + url + '">\n' +
      '<meta name="robots" content="index,follow,max-image-preview:large">\n<meta name="theme-color" content="#0b0f14">\n<link rel="icon" href="' + SITE + '/favicon.svg" type="image/svg+xml">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Perp Funding &amp; Carry Cost Calculator">\n<meta property="og:title" content="' + esc(p.title) + '">\n<meta property="og:description" content="' + esc(p.desc) + '">\n<meta property="og:url" content="' + url + '">\n<meta property="og:image" content="' + SITE + '/og.png">\n' +
      '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="' + esc(p.title) + '">\n<meta name="twitter:image" content="' + SITE + '/og.png">\n' +
      '<link rel="stylesheet" href="../styles.css">\n' + ld.map((x) => '<script type="application/ld+json">' + jsonLd(x) + '<\/script>').join('\n') + '\n</head>\n<body>\n' +
      '<header class="top"><div><p class="sub"><a href="../">Perp Funding &amp; Carry Cost Calculator</a></p><h1>' + esc(p.h1) + '</h1>' + navHtml('../', p.slug) + '</div></header>\n' +
      '<main class="card about doc">' + '<p class="lead">' + esc(p.lead) + '</p>' + p.body + faq +
      '<p class="fine">Back to the full <a href="../">funding &amp; carry cost calculator</a>.</p></main>\n' + productsHtml(p.slug) + '\n' +
      '<footer>\n  <p><strong>Not financial advice. Not affiliated with OKX.</strong> This is an independent, unofficial calculator that uses only numbers you type. It is not linked to, endorsed by or connected with OKX or any exchange.</p>\n' +
      '  <p class="fine">Derivatives trading is high risk and is not available in every jurisdiction. Check the exchange\'s terms and your local rules before trading. ' + disclosure + '</p>\n' +
      '  <p class="fine">More free tools: <a href="https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/" rel="noopener">Pi Pioneer Toolkit</a> - Pi Network (PI) DataLab earnings, price-risk and currency converter calculators.</p>\n  <p class="fine pioneer-note">Pioneers: DM <a href="https://x.com/lipiDaiViet" rel="noopener">@lipiDaiViet</a> for community pricing</p>\n  ' + analytics + '\n</footer>\n' +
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
      ['Settlements per day:aPerDay', 'Funding per day:aDaily', 'Annualized (simple APR):aApr', 'Funding per settlement on notional:aPerSettle', 'Funding over holding period:aHold', 'Rate per period for target APR:aRev', 'Crowding label (descriptive):aLabel']
        .map((s) => { const [k, id] = s.split(':'); return '<div class="row"><span class="k">' + k + '</span><span class="v" id="' + id + '">-</span></div>'; }).join('') +
      '</div><p class="fine">Positive funding: longs pay shorts. Negative: shorts pay longs. Assumes the rate stays constant, which it does not in reality.</p></section>' +
      '<h2>Formula</h2><p>Annualized funding (simple APR) = funding rate per period x (8,760 / interval in hours). Funding per settlement = position notional x funding rate. This is the same simple, non-compounded annualization used by the carry cost calculator on the home page.</p>' +
      '<h2>Reference table</h2><p>The same rate means very different annual cost depending on how often it settles:</p>' + exTable +
      '<h2>How to use it</h2><p>Read the current funding rate and interval of your contract on your own exchange, type them here (or into the full <a href="../">carry cost calculator</a>), then compare the annualized figure with the return you expect from the trade. A carry of 10% a year is small for a day trade but large for a position held for months.</p>',
    faq: [['Is APR the same as APY for funding?', 'No. APR here is simple annualization of the current rate. Funding payments are not reinvested automatically, and the rate changes every period, so neither APR nor APY is a forecast.'],
      ['Why do some contracts pay funding every 4h or 1h instead of 8h?', 'Exchanges can set the interval per contract. OKX\'s public help article says funding is charged every 8 hours by default unless specified otherwise (1, 2 or 4 hours). Always enter the interval shown on your contract page so the annualized figure is comparable.']] });

  // 2) Funding guide (slug kept for URL stability)
  page({ slug: 'okx-perpetual-funding-guide', ldType: 'Article',
    title: 'Perpetual Funding Guide - rates, intervals and real cost',
    desc: 'How funding works on perpetual swaps: who pays whom, funding intervals, how to annualize a rate and how to estimate the funding cost of a position before you open it.',
    h1: 'Perpetual funding guide',
    lead: 'A plain-English guide to funding on USDT-margined perpetual swaps, with the formulas used by this site and links to the exchange documentation they follow.',
    body: '<h2>Who pays whom</h2><p>Perpetual swaps have no expiry, so periodic funding payments between longs and shorts keep the contract near the index price. Positive funding: longs pay shorts. Negative funding: shorts pay longs. Each payment equals position notional x the funding rate for that settlement. The exchange does not keep the payment; it moves between traders.</p>' +
      '<h2>Funding intervals are not always 8 hours</h2><p>OKX\'s public help article on the perpetual funding fee mechanism states that funding is charged or paid every 8 hours (00:00, 08:00 and 16:00 UTC) by default, unless specified otherwise, for example every 1, 2 or 4 hours. So always check the interval of the contract you trade before comparing two rates: 0.01% every 4h costs twice as much per day as 0.01% every 8h.</p>' +
      '<h2>Annualize before you compare</h2><p>Annualized funding = rate per period x (8,760 / interval hours). Use the <a href="../funding-rate-apr-calculator/">funding rate APR calculator</a> for quick conversions. The result is a simple, non-compounded figure for the rate you enter, not a forecast.</p>' +
      '<h2>Estimate the cost of a position</h2><ol><li>Read the contract\'s current funding rate and interval on your own exchange.</li><li>Type them into the <a href="../">carry cost calculator</a>.</li><li>Enter notional, leverage and holding time; the calculator shows funding per settlement, the settlement range for your holding time, round-trip taker fees and a simplified liquidation estimate.</li></ol>' +
      '<h2>Worked example (illustrative inputs, not market data)</h2><p>A 10,000 USDT long held for 72 hours at +0.01% every 8 hours settles 9 times and pays 1 USDT each time, so 9 USDT in total, which is 10.95% a year on notional (simple annualization). On 5x leverage that same 9 USDT is 0.45% of the 2,000 USDT margin.</p>' +
      '<h2>Sources and disclaimer</h2><p>Mechanism and default interval: OKX help article <a href="https://www.okx.com/help/iv-introduction-to-perpetual-swap-funding-fee" rel="noopener nofollow" target="_blank">Perpetual funding fee mechanism</a>. Field definitions: <a href="https://www.okx.com/docs-v5/en/" rel="noopener nofollow" target="_blank">OKX API documentation</a>. These are documentation links only; this site loads no OKX data and is not affiliated with OKX. Exchange rules can change, so confirm the live rate, interval, caps and settlement times on your own exchange. This is not investment advice.</p>',
    faq: [['How often is funding settled?', 'It depends on the contract. The exchange documentation we cite says 8 hours by default unless specified otherwise (1, 2 or 4 hours). Check the interval on your contract page.'],
      ['Does leverage change the funding I pay?', 'Funding is charged on position notional, not on margin. Higher leverage means the same funding is a larger share of your margin.']] });

  // 3) Crowding label (user-entered)
  const exRates = [0.005, 0.01, 0.025, 0.05, 0.1];
  const exRows = exRates.map((r) => { const a8 = apr(r, 8), a1 = apr(r, 1); return '<tr><td>' + r + '%</td><td class="num">' + fmtPct(a8, 2) + '</td><td>' + esc(core.crowdLabel(a8)) + '</td><td class="num">' + fmtPct(a1, 2) + '</td><td>' + esc(core.crowdLabel(a1)) + '</td></tr>'; }).join('');
  const exTable2 = '<table class="doc-t" id="crowdEx"><thead><tr><th>Funding / period</th><th class="num">APR at 8h</th><th>Label at 8h</th><th class="num">APR at 1h</th><th>Label at 1h</th></tr></thead><tbody>' + exRows + '</tbody></table>';
  page({ slug: 'crypto-crowding-indicator', ldType: 'Article', app: true, script: 'crowd.js',
    title: 'Crypto Crowding Label Calculator - funding rate to APR tag',
    desc: 'Turn a perpetual funding rate you type into an annualized % and a descriptive crowding label (Normal, Elevated, Extreme) with your own thresholds. Runs in your browser.',
    h1: 'Crypto crowding label calculator',
    lead: 'Crowding means one side of a perpetual market is paying a lot to hold its position. Type a funding rate and interval to see the annualized cost and a descriptive label. No market data is loaded.',
    body: '<section class="aprcalc" id="crowdCalc"><form id="crowdForm" autocomplete="off" onsubmit="return false">' +
      '<label>Funding rate per period (%)<input id="kRate" type="number" step="any" value="0.03"></label>' +
      '<label>Funding interval (hours)<input id="kInt" type="number" min="0.25" step="any" value="8"></label>' +
      '<label>Elevated at |APR| of (%)<input id="kEl" type="number" min="0" step="any" value="20"></label>' +
      '<label>Extreme at |APR| of (%)<input id="kEx" type="number" min="0" step="any" value="50"></label></form>' +
      '<div class="calcout" id="crowdOut">' +
      ['Annualized funding (simple):kApr', 'Paying side:kSide', 'Crowding label:kLabel'].map((s) => { const [k, id] = s.split(':'); return '<div class="row"><span class="k">' + k + '</span><span class="v" id="' + id + '">-</span></div>'; }).join('') +
      '</div><p class="fine">Labels are descriptive and use thresholds you can change; they are not buy or sell signals.</p></section>' +
      '<h2>The rule</h2><p>By default, absolute annualized funding of at least 50% is labelled <b>Extreme</b>, at least 20% <b>Elevated</b>, with the paying side noted (longs pay when the rate is positive, shorts pay when it is negative). Everything else is Normal. The thresholds are an arbitrary convention chosen for readability, so change them to suit your own analysis.</p>' +
      '<h2>Reference table (computed from the formula, example rates only)</h2><p>The same rate means a very different label depending on how often it settles:</p>' + exTable2 +
      '<h2>How to use it</h2><ul><li>Read the funding rate and interval of your contract on your own exchange and type them in.</li><li>Check the interval first - shorter intervals settle more often and annualize higher.</li><li>Use the <a href="../">carry cost calculator</a> to turn the same rate into money on your position after fees.</li></ul>' +
      '<h2>Disclaimer</h2><p>This page uses no exchange data and is not affiliated with OKX or any exchange. Crowding describes the cost of a rate you typed, not the state of any market, and is not investment advice.</p>',
    faq: [['Is a crowded market about to reverse?', 'Not necessarily. A crowding label only describes the annualized cost of a funding rate you enter. Funding can stay extreme for a long time.'],
      ['Why are the thresholds adjustable?', 'The 20% and 50% defaults are a simple convention. Different traders care about different levels, so you can set your own.']] });
  return urls;
}
module.exports = { buildPages };
