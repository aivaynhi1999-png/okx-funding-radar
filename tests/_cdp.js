'use strict';
// Minimal Chrome DevTools Protocol client (Node >= 22 global WebSocket). Real headless Chrome, real page JS, real console.
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png' };
// Serve dist/ under a URL prefix (like GitHub Pages project sites). Unknown paths return 404.html with status 404.
function serve(root, prefix) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const miss = () => { const f = path.join(root, '404.html'); res.writeHead(404, { 'Content-Type': MIME['.html'] }); res.end(fs.existsSync(f) ? fs.readFileSync(f) : 'nf'); };
      if (p === prefix) { res.writeHead(301, { Location: prefix + '/' }); return res.end(); }
      if (!p.startsWith(prefix + '/')) return miss();
      let f = path.join(root, p.slice(prefix.length)); if (!f.startsWith(root)) return miss();
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) return miss();
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}
async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'okxfr-chrome-'));
  const proc = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let info = null;
  for (let i = 0; i < 300 && !info; i++) /* up to 30s: cold CI runners can be slow to start Chrome */ { await new Promise((r) => setTimeout(r, 100)); try { const l = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); if (l[0] && l[1]) info = l; } catch (e) { /* not yet */ } }
  if (!info) { proc.kill(); throw new Error('Chrome did not start'); }
  const ws = new WebSocket('ws://127.0.0.1:' + info[0] + info[1]);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
  let id = 0; const pend = new Map(); const handlers = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } else if (d.method) handlers.forEach((h) => h(d)); };
  const send = (method, params, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId })); });
  return {
    async page() {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const errors = [], reqFail = [], requests = [];
      handlers.push((d) => {
        if (d.sessionId !== sessionId) return;
        if (d.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text));
        if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value || a.description).join(' '));
        if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
        if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url);
        if (d.method === 'Network.loadingFailed') reqFail.push(d.params.errorText + ' ' + d.params.requestId);
      });
      for (const m of ['Runtime.enable', 'Log.enable', 'Page.enable', 'Network.enable']) await send(m, {}, sessionId);
      const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text)); return r.result.value; };
      return {
        errors, reqFail, requests, ev,
        async goto(url, readyExpr, timeoutMs) { await send('Page.navigate', { url }, sessionId); const t0 = Date.now(); for (;;) { try { if (await ev(readyExpr || 'document.readyState==="complete"')) return; } catch (e) { /* page not ready */ } if (Date.now() - t0 > (timeoutMs || 20000)) throw new Error('timeout waiting for ' + readyExpr + ' at ' + url); await new Promise((r) => setTimeout(r, 100)); } },
        async set(id, v) { return ev('(()=>{const e=document.getElementById(' + JSON.stringify(id) + ');e.value=' + JSON.stringify(String(v)) + ';e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()'); }
      };
    },
    close() { try { ws.close(); } catch (e) { /* */ } proc.kill('SIGKILL'); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* */ } }
  };
}
module.exports = { serve, launch };
