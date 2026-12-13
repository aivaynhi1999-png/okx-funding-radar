'use strict';
// Static build: src/ + data/ -> dist/ (or $DIST_DIR). No dependencies.
// Env overrides (used by tests): SITE_URL, OKX_REF_URL, CF_BEACON_TOKEN, DIST_DIR.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'site.json'), 'utf8'));
const pick = (env, key) => (process.env[env] !== undefined ? process.env[env] : cfg[key]);
const SITE = String(pick('SITE_URL', 'siteUrl')).replace(/\/+$/, '');
const REF = String(pick('OKX_REF_URL', 'okxRefUrl') || '').trim();
const CF = String(pick('CF_BEACON_TOKEN', 'cfBeaconToken') || '').trim();
const DIST = process.env.DIST_DIR || path.join(ROOT, 'dist');
if (!/^https?:\/\/[^\s"<>]+$/.test(SITE)) throw new Error('bad SITE_URL: ' + SITE);
if (REF && !/^https:\/\/[^\s"<>]+$/.test(REF)) throw new Error('okxRefUrl must be https URL or empty');
if (CF && !/^[a-f0-9]{32}$/.test(CF)) throw new Error('cfBeaconToken must be 32 hex chars or empty');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const TITLE = 'OKX Perp Funding & Crowding Radar + Funding Cost Calculator';
const DESC = 'Free live radar for OKX USDT perpetual swaps: annualized funding, 24h volume, open interest, OI/volume, crowding tags, CSV export and a funding and carry cost calculator. Public OKX data only.';

const faq = [
  ['What is a perpetual swap funding rate?', 'Periodic payment between long and short holders that keeps a perpetual contract near the index price. Positive funding means longs pay shorts; negative means shorts pay longs. The payment equals position notional times the funding rate per settlement.'],
  ['How is annualized funding calculated?', 'Annualized funding = funding rate per period x (8760 / funding interval in hours) x 100. It is a simple, non-compounded annualization of the current rate and not a forecast, because the rate changes every period.'],
  ['What do the Crowding tags mean?', 'They are descriptive labels: absolute annualized funding of at least 50% is Extreme and at least 20% is Elevated, with the paying side shown. They are not buy or sell signals.'],
  ['Where does the data come from?', 'Your browser calls the OKX public REST v5 endpoints for tickers, funding rate and open interest. No account, API key or backend is used. If the live request fails, a dated snapshot is shown and labelled.']
];
const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'OKX Perp Funding & Crowding Radar', url: SITE + '/', description: DESC, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', inLanguage: 'en', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) };

const ctaTop = REF ? '<a class="cta" id="ctaTop" href="' + esc(REF) + '" target="_blank" rel="sponsored noopener noreferrer">Ad: Trade on OKX</a>' : '';
const ctaCalc = REF ? '<a class="cta block" id="ctaCalc" href="' + esc(REF) + '" target="_blank" rel="sponsored noopener noreferrer">Ad: Trade on OKX</a>' : '';
const disclosure = REF ? 'Disclosure: "Ad: Trade on OKX" is a referral link; the author may earn a commission if you sign up.' : 'This page currently contains no affiliate or referral links.';
const analytics = CF ? '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token": "' + CF + '"}\'></script>' : '';

function fill(t, map) { return t.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in map)) throw new Error('unknown placeholder ' + k); return map[k]; }); }

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const tpl = fs.readFileSync(path.join(ROOT, 'src', 'index.template.html'), 'utf8');
fs.writeFileSync(path.join(DIST, 'index.html'), fill(tpl, { TITLE: esc(TITLE), DESC: esc(DESC), SITE: SITE, JSONLD_APP: jsonLd(app), JSONLD_FAQ: jsonLd(faqLd), CTA_TOP: ctaTop, CTA_CALC: ctaCalc, DISCLOSURE: disclosure, ANALYTICS: analytics }));

for (const f of ['app.js', 'styles.css', 'favicon.svg']) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(DIST, f));
if (fs.existsSync(path.join(ROOT, 'src', 'og.png'))) fs.copyFileSync(path.join(ROOT, 'src', 'og.png'), path.join(DIST, 'og.png'));
const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'sample_pulse.json'), 'utf8'));
if (!Array.isArray(snap.rows) || snap.rows.length < 50) throw new Error('snapshot has too few rows');
fs.writeFileSync(path.join(DIST, 'sample_pulse.json'), JSON.stringify(snap));
fs.writeFileSync(path.join(DIST, '.nojekyll'), '');

// 404 page: absolute URLs only (GitHub Pages serves it at arbitrary paths).
fs.writeFileSync(path.join(DIST, '404.html'), '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | OKX Perp Funding Radar</title><meta name="robots" content="noindex"><link rel="icon" href="' + SITE + '/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="' + SITE + '/styles.css"></head><body><main class="nf"><h1>Page not found</h1><p>That page does not exist. The radar and calculator live on the <a href="' + SITE + '/">home page</a>.</p></main></body></html>\n');

fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + '/sitemap.xml\n');
const lastmod = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + SITE + '/</loc><lastmod>' + lastmod + '</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>\n');
console.log('built ' + DIST + ' site=' + SITE + ' affiliate=' + (REF ? 'ON' : 'off') + ' analytics=' + (CF ? 'ON' : 'off') + ' snapshot_rows=' + snap.rows.length);
