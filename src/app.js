/* OKX Perp Funding & Crowding Radar - client-side only, public OKX REST v5 data. */
(function (root) {
  "use strict";
  var API = "https://www.okx.com";
  var EXTREME_ANN = 50, ELEVATED_ANN = 20; // |annualized funding| % thresholds (descriptive only)

  function num(x) { var v = parseFloat(x); return isFinite(v) ? v : null; }

  // Build normalized rows from raw OKX public API arrays (same math as scripts/okx_market_pulse.py).
  function buildRows(tickers, funding, oi) {
    var f = {}, o = {}, i;
    for (i = 0; i < funding.length; i++) f[funding[i].instId] = funding[i];
    for (i = 0; i < oi.length; i++) o[oi[i].instId] = oi[i];
    var rows = [];
    for (i = 0; i < tickers.length; i++) {
      var t = tickers[i], id = t.instId;
      if (!id || id.slice(-10) !== "-USDT-SWAP") continue;
      var last = num(t.last), o24 = num(t.open24h);
      if (!last || !o24 || last <= 0 || o24 <= 0) continue;
      var fr = f[id], rate = fr ? num(fr.fundingRate) : null, interval = null;
      if (fr && fr.fundingTime && fr.nextFundingTime) interval = (Number(fr.nextFundingTime) - Number(fr.fundingTime)) / 3.6e6;
      if (!interval || interval <= 0) interval = 8;
      rows.push({
        inst: id, sym: id.replace("-USDT-SWAP", ""), last: last,
        chg24h_pct: (last / o24 - 1) * 100,
        vol24h_usd: (num(t.volCcy24h) || 0) * last,
        funding_rate: rate, funding_interval_h: interval,
        oi_usd: o[id] ? num(o[id].oiUsd) : null
      });
    }
    return enrich(rows);
  }

  // Add derived fields; works for live rows and snapshot rows.
  function enrich(rows) {
    return rows.map(function (r) {
      var x = Object.assign({}, r);
      var iv = x.funding_interval_h || 8;
      x.funding_ann_pct = x.funding_rate == null ? null : x.funding_rate * (8760 / iv) * 100;
      x.oi_vol_ratio = (x.oi_usd && x.vol24h_usd > 0) ? x.oi_usd / x.vol24h_usd : null;
      var a = x.funding_ann_pct == null ? 0 : Math.abs(x.funding_ann_pct);
      x.crowding = a >= EXTREME_ANN ? "Extreme" : a >= ELEVATED_ANN ? "Elevated" : "Normal";
      if (a >= ELEVATED_ANN) x.crowding += x.funding_ann_pct > 0 ? " long" : " short";
      return x;
    });
  }

  function filterRows(rows, q) {
    var s = (q.search || "").trim().toUpperCase();
    return rows.filter(function (r) {
      if (s && r.sym.toUpperCase().indexOf(s) < 0) return false;
      if (r.vol24h_usd < (q.minVol || 0)) return false;
      if (q.side === "pos" && !(r.funding_rate > 0)) return false;
      if (q.side === "neg" && !(r.funding_rate < 0)) return false;
      if (q.minAbsAnn > 0 && !(r.funding_ann_pct != null && Math.abs(r.funding_ann_pct) >= q.minAbsAnn)) return false;
      if (q.oiMin > 0 && !(r.oi_vol_ratio != null && r.oi_vol_ratio >= q.oiMin)) return false;
      if (q.oiMax != null && q.oiMax !== "" && !(r.oi_vol_ratio != null && r.oi_vol_ratio <= q.oiMax)) return false;
      return true;
    });
  }

  function sortRows(rows, key, dir) {
    var d = dir === "asc" ? 1 : -1;
    return rows.slice().sort(function (a, b) {
      var x = a[key], y = b[key];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === "string") return x.localeCompare(y) * d;
      return (x - y) * d;
    });
  }

  function summarize(rows) {
    var liquid = rows.filter(function (r) { return r.vol24h_usd >= 1e6; });
    var up = 0, volUp = 0, volLiq = 0, vol = 0, oi = 0;
    liquid.forEach(function (r) { volLiq += r.vol24h_usd; if (r.chg24h_pct > 0) { up++; volUp += r.vol24h_usd; } });
    rows.forEach(function (r) { vol += r.vol24h_usd; oi += r.oi_usd || 0; });
    return { total: rows.length, liquid: liquid.length, up: up,
      pctUp: liquid.length ? up / liquid.length * 100 : 0,
      volPctUp: volLiq ? volUp / volLiq * 100 : 0, vol: vol, oi: oi, oiVol: vol ? oi / vol : 0 };
  }

  // Funding & carry calculator. ratePct = funding rate per period in %, e.g. 0.01 = 0.01%.
  function calcFunding(p) {
    var notional = +p.notional || 0, lev = Math.max(1, +p.leverage || 1), rate = (+p.ratePct || 0) / 100;
    var iv = Math.max(1e-9, +p.intervalH || 8), hours = Math.max(0, +p.hours || 0);
    var sign = p.side === "short" ? 1 : -1; // positive funding: longs pay, shorts receive
    var margin = notional / lev;
    var perPeriod = sign * notional * rate;
    var nMin = Math.floor(hours / iv), nMax = Math.ceil(hours / iv), nPro = hours / iv;
    var periodsYear = 8760 / iv;
    var fee = (+p.feePct || 0) / 100;
    var feesRoundTrip = notional * fee * 2;
    var mmr = (+p.mmrPct || 0) / 100;
    var liqMovePct = Math.max(0, (1 / lev - mmr) * 100);
    var fundingPro = perPeriod * nPro;
    var entry = +p.entry || 0, liq = null;
    if (entry > 0) liq = p.side === "short" ? entry * (1 + 1 / lev - mmr) : entry * (1 - 1 / lev + mmr);
    var bufferAfter = margin > 0 ? Math.max(0, liqMovePct - Math.max(0, -(fundingPro - feesRoundTrip)) / notional * 100) : 0;
    return {
      margin: margin, perPeriod: perPeriod,
      settlementsMin: nMin, settlementsMax: nMax,
      fundingMin: perPeriod * nMin, fundingMax: perPeriod * nMax, fundingProRata: fundingPro,
      feesRoundTrip: feesRoundTrip, netProRata: fundingPro - feesRoundTrip,
      aprOnNotionalPct: sign * rate * periodsYear * 100,
      aprOnMarginPct: sign * rate * periodsYear * lev * 100,
      fundingPctOfMargin: margin > 0 ? fundingPro / margin * 100 : 0,
      liqMovePct: liqMovePct, liqPrice: liq, liqMoveAfterCostsPct: bufferAfter
    };
  }

  function toCSV(rows) {
    var cols = ["sym", "inst", "last", "chg24h_pct", "vol24h_usd", "oi_usd", "oi_vol_ratio", "funding_rate", "funding_interval_h", "funding_ann_pct", "crowding"];
    var out = [cols.join(",")];
    rows.forEach(function (r) {
      out.push(cols.map(function (c) {
        var v = r[c]; if (v == null) return "";
        v = String(v);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(","));
    });
    return out.join("\n") + "\n";
  }

  var core = { buildRows: buildRows, enrich: enrich, filterRows: filterRows, sortRows: sortRows, summarize: summarize, calcFunding: calcFunding, toCSV: toCSV, API: API };
  if (typeof module !== "undefined" && module.exports) { module.exports = core; return; }

  // ---------------- Browser UI ----------------
  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  var state = { rows: [], source: "", time: "", sortKey: "vol24h_usd", sortDir: "desc", view: [] };

  function money(v) {
    if (v == null || !isFinite(v)) return "–"; var a = Math.abs(v);
    if (a >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
    return "$" + v.toFixed(0);
  }
  function usdt(v) { if (!isFinite(v)) return "–"; return (v < 0 ? "-" : v > 0 ? "+" : "") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 4 }) + " USDT"; }
  function pct(v, d) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : "") + v.toFixed(d == null ? 2 : d) + "%"; }
  function price(v) { if (!isFinite(v)) return "–"; return v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(4) : v.toPrecision(4); }

  function getJSON(path) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    return fetch(API + path, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      clearTimeout(to);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) { if (j.code !== "0") throw new Error("OKX code " + j.code); return j.data; });
  }

  function loadLive() {
    return Promise.all([
      getJSON("/api/v5/market/tickers?instType=SWAP"),
      getJSON("/api/v5/public/funding-rate?instId=ANY"),
      getJSON("/api/v5/public/open-interest?instType=SWAP")
    ]).then(function (a) {
      var rows = buildRows(a[0], a[1], a[2]);
      if (rows.length < 50) throw new Error("too few rows");
      var ts = Math.max.apply(null, a[0].map(function (t) { return Number(t.ts) || 0; }));
      return { rows: rows, source: "live", time: new Date(ts) };
    });
  }

  function loadFallback() {
    var useSnap = function (s) { return { rows: enrich(s.rows), source: "fallback", time: s.snapshot_time_utc || s.snapshot_time_ict }; };
    return fetch("sample_pulse.json").then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(useSnap)
      .catch(function () { if (root.SAMPLE_PULSE) return useSnap(root.SAMPLE_PULSE); throw new Error("no snapshot"); });
  }

  function load() {
    $("srcBadge").className = "badge"; $("srcBadge").textContent = "Loading…";
    var offline = /[?&]offline=1(&|$)/.test(root.location.search || "");
    var first = offline ? Promise.reject(new Error("offline mode")) : loadLive();
    return first.catch(function (e) { if (!offline) console.warn("Live OKX fetch failed, using snapshot:", e); return loadFallback(); })
      .then(function (d) {
        state.rows = d.rows; state.source = d.source;
        var b = $("srcBadge");
        if (d.source === "live") {
          b.className = "badge live"; b.textContent = "LIVE · OKX public API";
          $("srcTime").textContent = "Ticker time: " + d.time.toLocaleString() + " (your local time)";
        } else {
          b.className = "badge fallback"; b.textContent = "SNAPSHOT · live fetch failed";
          var snapMs = Date.parse(String(d.time).replace(" UTC", "Z").replace(" ", "T"));
          if (isFinite(snapMs) && Date.now() - snapMs > 864e5) b.textContent += " · STALE (>24h old)";
          $("srcTime").textContent = "Snapshot: " + d.time;
        }
        render();
        doc.body.setAttribute("data-source", d.source); doc.body.setAttribute("data-ready", "1");
      })
      .catch(function (e) { $("srcBadge").className = "badge err"; $("srcBadge").textContent = "No data: " + e.message; doc.body.setAttribute("data-ready", "error"); });
  }

  function query() {
    var oiMax = $("fOiMax").value;
    return { search: $("fSearch").value, minVol: +$("fVol").value, side: $("fSide").value,
      minAbsAnn: +$("fAbsAnn").value || 0, oiMin: +$("fOiMin").value || 0, oiMax: oiMax === "" ? null : +oiMax };
  }

  function stat(k, v) { var d = doc.createElement("div"); d.className = "stat"; var a = doc.createElement("div"); a.className = "k"; a.textContent = k; var b = doc.createElement("div"); b.className = "v"; b.textContent = v; d.appendChild(a); d.appendChild(b); return d; }

  function renderStats() {
    var s = summarize(state.rows), el = $("stats"); el.textContent = "";
    var funded = state.rows.filter(function (r) { return r.vol24h_usd >= 1e6 && r.funding_ann_pct != null; });
    var ext = funded.filter(function (r) { return Math.abs(r.funding_ann_pct) >= EXTREME_ANN; }).length;
    el.appendChild(stat("USDT perps (liquid ≥ $1M)", s.total + " (" + s.liquid + ")"));
    el.appendChild(stat("Breadth up (liquid)", s.up + "/" + s.liquid + " · " + s.pctUp.toFixed(0) + "%"));
    el.appendChild(stat("Volume-weighted up", s.volPctUp.toFixed(0) + "%"));
    el.appendChild(stat("24h notional", money(s.vol)));
    el.appendChild(stat("Open interest / vol", money(s.oi) + " · " + s.oiVol.toFixed(2)));
    el.appendChild(stat("Liquid perps |funding| ≥ " + EXTREME_ANN + "% APR", String(ext)));
  }

  function cell(tr, text, cls) { var td = doc.createElement("td"); td.textContent = text; if (cls) td.className = cls; tr.appendChild(td); return td; }

  function renderTable() {
    state.view = sortRows(filterRows(state.rows, query()), state.sortKey, state.sortDir);
    var tb = $("tbody"); tb.textContent = "";
    var frag = doc.createDocumentFragment();
    state.view.forEach(function (r) {
      var tr = doc.createElement("tr");
      cell(tr, r.sym);
      cell(tr, price(r.last), "num");
      cell(tr, pct(r.chg24h_pct), "num " + (r.chg24h_pct > 0 ? "up" : r.chg24h_pct < 0 ? "dn" : ""));
      cell(tr, money(r.vol24h_usd), "num");
      cell(tr, money(r.oi_usd), "num");
      cell(tr, r.oi_vol_ratio == null ? "–" : r.oi_vol_ratio.toFixed(2), "num");
      cell(tr, r.funding_rate == null ? "–" : pct(r.funding_rate * 100, 4), "num " + (r.funding_rate > 0 ? "up" : r.funding_rate < 0 ? "dn" : ""));
      cell(tr, r.funding_interval_h + "h", "num");
      cell(tr, pct(r.funding_ann_pct, 1), "num " + (r.funding_ann_pct > 0 ? "up" : r.funding_ann_pct < 0 ? "dn" : ""));
      var td = cell(tr, ""), sp = doc.createElement("span");
      sp.className = "tag " + (r.crowding.indexOf("Extreme") === 0 ? "ext" : r.crowding.indexOf("Elevated") === 0 ? "ele" : "norm");
      sp.textContent = r.crowding; td.appendChild(sp);
      tr.addEventListener("click", function () { pick(r, tr); });
      frag.appendChild(tr);
    });
    tb.appendChild(frag);
    $("rowCount").textContent = state.view.length + " of " + state.rows.length + " markets shown.";
    Array.prototype.forEach.call(doc.querySelectorAll("th[data-k]"), function (th) {
      var on = th.getAttribute("data-k") === state.sortKey;
      th.classList.toggle("sorted", on);
      th.textContent = th.textContent.replace(/ [▲▼]$/, "") + (on ? (state.sortDir === "asc" ? " ▲" : " ▼") : "");
    });
  }

  function pick(r, tr) {
    Array.prototype.forEach.call(doc.querySelectorAll("tbody tr.sel"), function (x) { x.classList.remove("sel"); });
    tr.classList.add("sel");
    $("cSym").value = r.inst;
    if (r.funding_rate != null) $("cRate").value = +(r.funding_rate * 100).toFixed(6);
    $("cInterval").value = r.funding_interval_h;
    $("cEntry").value = r.last;
    renderCalc();
    if (root.innerWidth < 1100) $("calc").scrollIntoView({ behavior: "smooth" });
  }

  function out(k, v, cls) { var d = doc.createElement("div"); d.className = "row"; var a = doc.createElement("span"); a.className = "k"; a.textContent = k; var b = doc.createElement("span"); b.className = "v" + (cls ? " " + cls : ""); b.textContent = v; d.appendChild(a); d.appendChild(b); return d; }
  function cls(v) { return v > 0 ? "up" : v < 0 ? "dn" : ""; }

  function renderCalc() {
    var c = calcFunding({ side: $("cSide").value, notional: $("cNotional").value, leverage: $("cLev").value,
      ratePct: $("cRate").value, intervalH: $("cInterval").value, hours: $("cHours").value,
      entry: $("cEntry").value, mmrPct: $("cMmr").value, feePct: $("cFee").value });
    var el = $("calcOut"); el.textContent = "";
    el.appendChild(out("Margin used", isFinite(c.margin) ? c.margin.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " USDT" : "–"));
    el.appendChild(out("Funding per settlement", usdt(c.perPeriod), cls(c.perPeriod)));
    el.appendChild(out("Settlements in holding time", !isFinite(c.settlementsMax) ? "–" : c.settlementsMin === c.settlementsMax ? String(c.settlementsMin) : c.settlementsMin + "–" + c.settlementsMax));
    el.appendChild(out("Funding over hold (range)", usdt(c.fundingMin) + " … " + usdt(c.fundingMax), cls(c.fundingMin)));
    el.appendChild(out("Funding over hold (pro-rata)", usdt(c.fundingProRata), cls(c.fundingProRata)));
    el.appendChild(out("Taker fees (open + close)", usdt(-c.feesRoundTrip), "dn"));
    el.appendChild(out("Net carry after fees (pro-rata)", usdt(c.netProRata), cls(c.netProRata)));
    el.appendChild(out("Funding APR on notional", pct(c.aprOnNotionalPct), cls(c.aprOnNotionalPct)));
    el.appendChild(out("Funding APR on margin", pct(c.aprOnMarginPct), cls(c.aprOnMarginPct)));
    el.appendChild(out("Funding as % of margin (hold)", pct(c.fundingPctOfMargin), cls(c.fundingPctOfMargin)));
    el.appendChild(out("Est. adverse move to liquidation", isFinite(c.liqMovePct) ? c.liqMovePct.toFixed(2) + "%" : "–"));
    el.appendChild(out("…after hold costs (approx.)", isFinite(c.liqMoveAfterCostsPct) ? c.liqMoveAfterCostsPct.toFixed(2) + "%" : "–"));
    if (c.liqPrice != null) el.appendChild(out("Est. liquidation price", price(c.liqPrice)));
  }

  function exportCSV() {
    var csv = toCSV(state.view);
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a = doc.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "okx_perp_radar_" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + "_" + state.source + ".csv";
    doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function render() { renderStats(); renderTable(); }

  function init() {
    ["fSearch", "fVol", "fSide", "fAbsAnn", "fOiMin", "fOiMax"].forEach(function (id) { $(id).addEventListener("input", renderTable); });
    Array.prototype.forEach.call(doc.querySelectorAll("th[data-k]"), function (th) {
      th.addEventListener("click", function () {
        var k = th.getAttribute("data-k");
        if (state.sortKey === k) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else { state.sortKey = k; state.sortDir = k === "sym" ? "asc" : "desc"; }
        renderTable();
      });
    });
    $("calcForm").addEventListener("input", renderCalc);
    $("csvBtn").addEventListener("click", exportCSV);
    $("refreshBtn").addEventListener("click", function () { var b = $("refreshBtn"); b.disabled = true; load().then(function () { b.disabled = false; }, function () { b.disabled = false; }); });
    renderCalc();
    load();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);
