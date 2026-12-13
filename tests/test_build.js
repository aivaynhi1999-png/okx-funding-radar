'use strict';
// Build/SEO/subpath/secret tests. Builds into temp dirs; checks output as GitHub Pages would serve it.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const LIVE = 'https://aivaynhi1999-png.github.io/okx-funding-radar';
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
function build(env) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'okxfr-')); cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d }, env), stdio: 'pipe' }); return d; }
const walk = (d, skip) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (skip && skip.includes(e.name)) ? [] : e.isDirectory() ? walk(path.join(d, e.name), skip) : [path.join(d, e.name)]);
const rd = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const SUBS = ['funding-rate-apr-calculator', 'okx-perpetual-funding-guide', 'crypto-crowding-indicator'];
const GUM = ['xhtos', 'yogmhq', 'qqmzs', 'qevkk'];

const def = build({ SITE_URL: undefined, OKX_REF_URL: undefined, CF_BEACON_TOKEN: undefined });
const on = build({ OKX_REF_URL: 'https://okx.example/join/TEST', CF_BEACON_TOKEN: 'a'.repeat(32) });

t('default build targets the GitHub Pages subpath', () => {
  const h = rd(def, 'index.html');
  assert.ok(h.includes('<link rel="canonical" href="' + LIVE + '/">'));
  assert.ok(h.includes('<meta property="og:url" content="' + LIVE + '/">'));
  assert.ok(h.includes('content="' + LIVE + '/og.png"'));
});
t('required files exist (index, assets, 404, .nojekyll, robots, sitemap, og.png)', () => {
  ['index.html', 'app.js', 'styles.css', 'favicon.svg', 'og.png', 'sample_pulse.json', '404.html', '.nojekyll', 'robots.txt', 'sitemap.xml'].forEach((f) => assert.ok(fs.existsSync(path.join(def, f)), f));
});
t('robots.txt allows crawl and points at the subpath sitemap', () => {
  const r = rd(def, 'robots.txt'); assert.ok(/User-agent: \*/.test(r) && /Allow: \//.test(r) && r.includes('Sitemap: ' + LIVE + '/sitemap.xml'));
});
t('sitemap.xml is valid, lists the subpath home with a real date', () => {
  const s = rd(def, 'sitemap.xml'); assert.ok(s.startsWith('<?xml') && s.includes('<loc>' + LIVE + '/</loc>'));
  assert.ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(s)); assert.strictEqual((s.match(/<url>/g) || []).length, 4);
  SUBS.forEach((p) => assert.ok(s.includes('<loc>' + LIVE + '/' + p + '/</loc>'), p));
});
t('404.html uses only absolute subpath URLs and is noindex', () => {
  const h = rd(def, '404.html'); assert.ok(/noindex/.test(h) && h.includes('href="' + LIVE + '/styles.css"') && h.includes('href="' + LIVE + '/"'));
  assert.ok(!/(href|src)="(?!https?:)/.test(h), 'relative url in 404');
});
t('SEO: title, description lengths, one h1, OG/Twitter tags, hreflang-free EN page', () => {
  const h = rd(def, 'index.html');
  const title = /<title>(.*?)<\/title>/.exec(h)[1].replace(/&amp;/g, '&'); assert.ok(title.length >= 30 && title.length <= 70, 'title ' + title.length);
  const desc = /<meta name="description" content="(.*?)">/.exec(h)[1]; assert.ok(desc.length >= 100 && desc.length <= 200, 'desc ' + desc.length);
  assert.strictEqual((h.match(/<h1>/g) || []).length, 1);
  ['og:title', 'og:description', 'og:image', 'og:type', 'twitter:card', 'twitter:image'].forEach((k) => assert.ok(h.includes('"' + k + '"'), k));
  assert.ok(h.includes('<html lang="en">'));
});
t('JSON-LD blocks parse (WebApplication + FAQPage) and FAQ matches visible text', () => {
  const h = rd(def, 'index.html'); const blocks = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.strictEqual(blocks.length, 2); assert.strictEqual(blocks[0]['@type'], 'WebApplication'); assert.strictEqual(blocks[0].url, LIVE + '/'); assert.strictEqual(blocks[0].offers.price, '0');
  assert.strictEqual(blocks[1]['@type'], 'FAQPage'); assert.strictEqual(blocks[1].mainEntity.length, 4);
  blocks[1].mainEntity.forEach((q) => assert.ok(h.includes(q.name), 'FAQ question not visible: ' + q.name));
});
t('every local href/src resolves to a file in dist (subpath-safe, no root-absolute paths)', () => {
  const h = rd(def, 'index.html'); const refs = [...h.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 5);
  refs.forEach((r) => {
    assert.ok(!r.startsWith('/'), 'root-absolute path would break on subpath: ' + r);
    if (r.startsWith(LIVE + '/')) { const p = r.slice(LIVE.length + 1) || 'index.html'; assert.ok(fs.existsSync(path.join(def, p)), 'missing ' + p); }
    else if (!/^(https?:|#|mailto:)/.test(r)) assert.ok(fs.existsSync(path.join(def, r)), 'missing ' + r);
  });
});
t('no unresolved placeholders / undefined / NaN in built html', () => {
  ['index.html', '404.html'].forEach((f) => { const s = rd(def, f); assert.ok(!/\{\{\w+\}\}/.test(s) && !/undefined|NaN/.test(s), f); });
});
t('cross-link to Pi Pioneer Toolkit (EN) present exactly once with the exact URL', () => {
  const h = rd(def, 'index.html'); const m = h.match(/href="https:\/\/aivaynhi1999-png\.github\.io\/pi-pioneer-toolkit\/"/g);
  assert.strictEqual((m || []).length, 1); assert.ok(!/pi-pioneer-toolkit\/vi/.test(h));
});
t('affiliate hidden by default: no referral link, no Ad button, no placeholder', () => {
  const h = rd(def, 'index.html'); assert.ok(!/okx\.com\/join/.test(h) && !/Ad: Trade on OKX/.test(h) && !/class="cta/.test(h) && !/sponsored/.test(h));
  assert.ok(/contains no affiliate or referral links/.test(h)); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.json'), 'utf8')).okxRefUrl, '');
});
t('affiliate ON when configured: 2 labelled links with rel=sponsored + disclosure', () => {
  const h = rd(on, 'index.html'); assert.strictEqual((h.match(/rel="sponsored noopener noreferrer"/g) || []).length, 2);
  assert.strictEqual((h.match(/href="https:\/\/okx\.example\/join\/TEST"/g) || []).length, 2); assert.ok(/Disclosure: "Ad: Trade on OKX" is a referral link/.test(h) && !/no affiliate or referral/.test(h));
});
t('analytics beacon only when a token is configured', () => {
  assert.ok(!/cloudflareinsights/.test(rd(def, 'index.html'))); assert.ok(rd(on, 'index.html').includes('data-cf-beacon'));
});
t('build rejects unsafe config (http / javascript: ref link, bad token)', () => {
  ['javascript:alert(1)', 'http://x.example/a', 'https://x.example/"onmouseover="a'].forEach((v) => assert.throws(() => build({ OKX_REF_URL: v })));
  assert.throws(() => build({ CF_BEACON_TOKEN: 'nothex' }));
});
t('footer carries the not-financial-advice + unofficial-tool disclaimers', () => {
  const h = rd(def, 'index.html'); assert.ok(/Not financial advice/.test(h) && /not affiliated with or endorsed by OKX/.test(h));
});
t('snapshot is valid and not absurdly old (<= 3 days at build time)', () => {
  const s = JSON.parse(rd(def, 'sample_pulse.json')); assert.ok(s.rows.length >= 400);
  const ms = Date.parse(String(s.snapshot_time_utc).replace(' UTC', 'Z').replace(' ', 'T')); assert.ok(isFinite(ms) && Date.now() - ms < 3 * 864e5, 'snapshot age ms ' + (Date.now() - ms));
});
t('no secrets / forbidden paths in anything that would be committed', () => {
  const pats = [/gh[pousr]_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /sk-[A-Za-z0-9]{24,}/, /(api[_-]?key|secret|passphrase|password|bearer)["']?\s*[:=]\s*["'][^"']{8,}/i];
  const forbidden = [['okx', 'scan'].join('-'), ['cu', 'strategy'].join('-')];
  walk(ROOT, ['.git', 'node_modules', 'dist']).forEach((f) => {
    if (/\.png$/.test(f)) return; const s = fs.readFileSync(f, 'utf8'); const rel = path.relative(ROOT, f);
    pats.forEach((p) => assert.ok(!p.test(s), 'secret-like pattern in ' + rel));
    forbidden.forEach((w) => assert.ok(!s.includes(w), 'forbidden path reference in ' + rel));
  });
  assert.ok(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split('\n').includes('dist/'));
  assert.ok(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split('\n').includes('node_modules/'));
});
t('SEO sub-pages: 3 pages with unique title/desc, canonical, one h1, JSON-LD, nav, no placeholders/NaN', () => {
  const titles = new Set([/<title>(.*?)<\/title>/.exec(rd(def, 'index.html'))[1]]);
  SUBS.forEach((p) => { const h = rd(def, p + '/index.html');
    const title = /<title>(.*?)<\/title>/.exec(h)[1].replace(/&amp;/g, '&'); assert.ok(title.length >= 30 && title.length <= 70, p + ' title ' + title.length); assert.ok(!titles.has(title)); titles.add(title);
    const desc = /<meta name="description" content="(.*?)">/.exec(h)[1]; assert.ok(desc.length >= 100 && desc.length <= 200, p + ' desc ' + desc.length);
    assert.ok(h.includes('<link rel="canonical" href="' + LIVE + '/' + p + '/">') && h.includes('<meta property="og:url" content="' + LIVE + '/' + p + '/">'));
    assert.strictEqual((h.match(/<h1>/g) || []).length, 1); assert.ok(h.includes('<html lang="en">'));
    const lds = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])); assert.ok(lds.length >= 2 && lds.some((x) => x['@type'] === 'FAQPage'));
    assert.ok(!/\{\{\w+\}\}/.test(h) && !/undefined|NaN|Infinity/.test(h), p);
    SUBS.concat(['']).forEach((q) => assert.ok(h.includes('href="../' + (q ? q + '/' : '') + '"'), p + ' nav -> ' + q));
    const words = h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; assert.ok(words >= 300, p + ' words ' + words); });
  const home = rd(def, 'index.html'); SUBS.forEach((q) => assert.ok(home.includes('href="./' + q + '/"'), 'home nav -> ' + q));
});
t('SEO sub-pages: every relative href/src resolves; no root-absolute paths', () => {
  SUBS.forEach((p) => { const h = rd(def, p + '/index.html'); [...h.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]).forEach((r) => {
    assert.ok(!r.startsWith('/'), r); if (r.startsWith(LIVE + '/')) { const q = r.slice(LIVE.length + 1) || 'index.html'; assert.ok(fs.existsSync(path.join(def, q)), 'missing ' + q); }
    else if (!/^(https?:|#|mailto:)/.test(r)) assert.ok(fs.existsSync(path.join(def, p, r)), p + ' missing ' + r); }); });
});
t('crowding + guide pages use real snapshot numbers (interval counts, top-10 table)', () => {
  const snap = JSON.parse(rd(def, 'sample_pulse.json')); const iv = {}; snap.rows.forEach((r) => { iv[r.funding_interval_h] = (iv[r.funding_interval_h] || 0) + 1; });
  const g = rd(def, 'okx-perpetual-funding-guide/index.html'); assert.ok(g.includes(snap.rows.length + ' USDT perpetuals')); Object.keys(iv).forEach((k) => assert.ok(g.includes(iv[k] + ' every ' + k + 'h'), k));
  const c = rd(def, 'crypto-crowding-indicator/index.html'); const tb = /<tbody>([\s\S]*?)<\/tbody>/.exec(c.slice(c.indexOf('id="crowdTop"')))[1]; assert.strictEqual((tb.match(/<tr>/g) || []).length, 10);
  const a = rd(def, 'funding-rate-apr-calculator/index.html'); assert.ok(a.includes('<td>0.01%</td><td class="num">10.95%</td><td class="num">21.90%</td><td class="num">87.60%</td>'));
});
t('Gumroad CTA on all 4 pages: 4 verified product links + hub, inline CTA on home; still 0 exchange affiliate links', () => {
  ['index.html'].concat(SUBS.map((p) => p + '/index.html')).forEach((f) => { const h = rd(def, f); const sec = h.slice(h.indexOf('id="gumroad-cta"'));
    assert.strictEqual((h.match(/id="gumroad-cta"/g) || []).length, 1, f);
    GUM.forEach((id) => assert.ok(new RegExp('href="https://aivaynhi\\.gumroad\\.com/l/' + id + '\\?utm_source=funding_radar&amp;utm_medium=cta&amp;utm_campaign=footer_[a-z-]+"').test(sec), id + ' ' + f));
    assert.ok(sec.includes('id="hub-link" href="https://aivaynhi1999-png.github.io/lipi-hub/"'), f);
    assert.ok(!/okx\.com\/join|sponsored|class="cta/.test(h), 'exchange affiliate in ' + f);
    assert.strictEqual((h.match(/href="https:\/\/aivaynhi1999-png\.github\.io\/pi-pioneer-toolkit\/"/g) || []).length, 1, f); });
  assert.ok(/id="cta-inline">[\s\S]*?gumroad\.com\/l\/xhtos\?utm_source=funding_radar&amp;utm_medium=cta&amp;utm_campaign=inline_home/.test(rd(def, 'index.html')));
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.json'), 'utf8')); assert.deepStrictEqual(c.products.map((p) => p.url).sort(), GUM.map((g) => 'https://aivaynhi.gumroad.com/l/' + g).sort()); assert.strictEqual(c.okxRefUrl, '');
});
t('KPI_AND_STOP_RULES.md has Day 14, Day 30 and stop thresholds', () => {
  const k = fs.readFileSync(path.join(ROOT, 'KPI_AND_STOP_RULES.md'), 'utf8'); assert.ok(/KPI ngày 14/.test(k) && /KPI ngày 30/.test(k) && /Ngưỡng dừng/.test(k));
});
t('workflow: push main, Pages permissions, builds + tests before deploy', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.ok(/branches: \[main\]/.test(y) && /pages: write/.test(y) && /id-token: write/.test(y) && /scripts\/build\.js/.test(y) && /tests\/test_build\.js/.test(y) && /deploy-pages@v4/.test(y));
});
console.log(n + ' build tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
