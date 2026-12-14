/* Crowding label calculator (client-side, no network, no market data). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function n(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : null; }
  function run() {
    var rate = n("kRate"), iv = n("kInt"), el = n("kEl"), ex = n("kEx");
    var ok = iv != null && iv >= 0.25 && iv <= 8760 && rate != null;
    var apr = ok ? rate * (8760 / iv) : null;
    if (apr == null || !isFinite(apr)) { $("kApr").textContent = "-"; $("kSide").textContent = "-"; $("kLabel").textContent = "-"; return; }
    $("kApr").textContent = apr.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "%";
    $("kSide").textContent = apr > 0 ? "Longs pay shorts" : apr < 0 ? "Shorts pay longs" : "Nobody (zero rate)";
    var a = Math.abs(apr), E = ex != null && ex > 0 ? ex : 50, L = el != null && el > 0 ? el : 20;
    $("kLabel").textContent = a >= E ? "Extreme" : a >= L ? "Elevated" : "Normal";
  }
  ["kRate", "kInt", "kEl", "kEx"].forEach(function (id) { $(id).addEventListener("input", run); });
  run(); document.body.setAttribute("data-ready", "1");
})();
