/* Perp Funding & Carry Cost Calculator - 100% client-side. Runs only on numbers typed by the visitor.
   It never calls any exchange API and ships no exchange market data. */
(function (root) {
  "use strict";
  var EXTREME_ANN = 50, ELEVATED_ANN = 20; // default |annualized funding| % thresholds (descriptive labels only)

  // Simple (non-compounded) annualization: rate per period (%) x (8760 / interval hours).
  function annualize(ratePct, intervalH) {
    var r = +ratePct, iv = +intervalH;
    if (!isFinite(r) || !isFinite(iv) || iv <= 0) return null;
    var a = r * (8760 / iv);
    return isFinite(a) ? a : null;
  }

  // Descriptive crowding label from a user-entered annualized funding %. Not a trading signal.
  function crowdLabel(annPct, extreme, elevated) {
    if (annPct == null || !isFinite(annPct)) return null;
    var ex = isFinite(+extreme) && +extreme > 0 ? +extreme : EXTREME_ANN, el = isFinite(+elevated) && +elevated > 0 ? +elevated : ELEVATED_ANN;
    var a = Math.abs(annPct), t = a >= ex ? "Extreme" : a >= el ? "Elevated" : "Normal";
    if (a >= el) t += annPct > 0 ? " (longs pay)" : " (shorts pay)";
    return t;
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

  var core = { annualize: annualize, crowdLabel: crowdLabel, calcFunding: calcFunding, EXTREME_ANN: EXTREME_ANN, ELEVATED_ANN: ELEVATED_ANN };
  if (typeof module !== "undefined" && module.exports) { module.exports = core; return; }

  // ---------------- Browser UI (calculator only) ----------------
  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  function usdt(v) { if (!isFinite(v)) return "–"; return (v < 0 ? "-" : v > 0 ? "+" : "") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 4 }) + " USDT"; }
  function pct(v, d) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : "") + v.toFixed(d == null ? 2 : d) + "%"; }
  function price(v) { if (!isFinite(v)) return "–"; return v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(4) : v.toPrecision(4); }
  function out(k, v, cls) { var d = doc.createElement("div"); d.className = "row"; var a = doc.createElement("span"); a.className = "k"; a.textContent = k; var b = doc.createElement("span"); b.className = "v" + (cls ? " " + cls : ""); b.textContent = v; d.appendChild(a); d.appendChild(b); return d; }
  function cls(v) { return v > 0 ? "up" : v < 0 ? "dn" : ""; }

  function renderCalc() {
    var c = calcFunding({ side: $("cSide").value, notional: $("cNotional").value, leverage: $("cLev").value,
      ratePct: $("cRate").value, intervalH: $("cInterval").value, hours: $("cHours").value,
      entry: $("cEntry").value, mmrPct: $("cMmr").value, feePct: $("cFee").value });
    var ann = annualize($("cRate").value, $("cInterval").value), lab = crowdLabel(ann);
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
    el.appendChild(out("Your rate, annualized (simple)", pct(ann), cls(ann)));
    el.appendChild(out("Crowding label for your rate", lab == null ? "–" : lab));
    el.appendChild(out("Est. adverse move to liquidation", isFinite(c.liqMovePct) ? c.liqMovePct.toFixed(2) + "%" : "–"));
    el.appendChild(out("…after hold costs (approx.)", isFinite(c.liqMoveAfterCostsPct) ? c.liqMoveAfterCostsPct.toFixed(2) + "%" : "–"));
    if (c.liqPrice != null) el.appendChild(out("Est. liquidation price", price(c.liqPrice)));
  }

  function init() {
    $("calcForm").addEventListener("input", renderCalc);
    renderCalc();
    doc.body.setAttribute("data-ready", "1");
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);
