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
  assert.ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(s)); assert.strictEqual((s.match(/<url>/g) || []).length, 1);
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
t('KPI_AND_STOP_RULES.md has Day 14, Day 30 and stop thresholds', () => {
  const k = fs.readFileSync(path.join(ROOT, 'KPI_AND_STOP_RULES.md'), 'utf8'); assert.ok(/KPI ngày 14/.test(k) && /KPI ngày 30/.test(k) && /Ngưỡng dừng/.test(k));
});
t('workflow: push main, Pages permissions, builds + tests before deploy', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.ok(/branches: \[main\]/.test(y) && /pages: write/.test(y) && /id-token: write/.test(y) && /scripts\/build\.js/.test(y) && /tests\/test_build\.js/.test(y) && /deploy-pages@v4/.test(y));
});
console.log(n + ' build tests ' + (process.exitCode ? 'WITH FAILURES' : 'passed'));
