/* Funding rate APR calculator (client-side, no network). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function n(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : null; }
  function set(id, val, txt) { var el = $(id); if (val == null || !isFinite(val)) { el.textContent = "-"; el.removeAttribute("data-raw"); return; } el.setAttribute("data-raw", String(val)); el.textContent = txt; }
  function f(x, d) { var a = Math.abs(x); if (a >= 1e12) return x.toExponential(2); return x.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }); }
  function run() {
    var rate = n("aRate"), iv = n("aInt"), notional = n("aNotional"), days = n("aDays"), target = n("aTarget");
    var okIv = iv != null && iv >= 0.25 && iv <= 8760;
    var perDay = okIv ? 24 / iv : null;
    var daily = okIv && rate != null ? rate * perDay : null;
    var aprPct = okIv && rate != null ? rate * (8760 / iv) : null;
    var perSettle = rate != null && notional != null && notional >= 0 ? notional * rate / 100 : null;
    var hold = perSettle != null && okIv && days != null && days >= 0 ? perSettle * days * perDay : null;
    var rev = okIv && target != null ? target / (8760 / iv) : null;
    set("aPerDay", perDay, perDay == null ? "" : f(perDay, 2));
    set("aDaily", daily, daily == null ? "" : f(daily, 4) + "%");
    set("aApr", aprPct, aprPct == null ? "" : f(aprPct, 2) + "%");
    set("aPerSettle", perSettle, perSettle == null ? "" : f(perSettle, 4) + " USDT");
    set("aHold", hold, hold == null ? "" : f(hold, 2) + " USDT");
    set("aRev", rev, rev == null ? "" : f(rev, 5) + "%");
    var lab = aprPct == null ? null : (Math.abs(aprPct) >= 50 ? "Extreme" : Math.abs(aprPct) >= 20 ? "Elevated" : "Normal") + (Math.abs(aprPct) >= 20 ? (aprPct > 0 ? " (longs pay)" : " (shorts pay)") : "");
    $("aLabel").textContent = lab == null ? "-" : lab;
  }
  ["aRate", "aInt", "aNotional", "aDays", "aTarget"].forEach(function (id) { $(id).addEventListener("input", run); });
  run(); document.body.setAttribute("data-ready", "1");
})();
