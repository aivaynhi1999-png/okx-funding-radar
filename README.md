# OKX Perp Funding & Crowding Radar + Funding Cost Calculator

Free static client-side tool for OKX USDT-margined perpetual swaps. Live: https://aivaynhi1999-png.github.io/okx-funding-radar/

- **Radar:** all OKX USDT-SWAP markets: last price, 24h %, 24h volume, open interest, OI/volume, funding per period, interval, **annualized funding**, Crowding tag (descriptive: |annualized| >= 50% Extreme, >= 20% Elevated). Search, filters, sorting, CSV export.
- **Calculator:** funding per settlement, settlement range, total funding over a holding time, fees, net carry, APR on notional/margin, simplified liquidation estimate.
- **Data:** OKX public REST v5 fetched by the visitor's browser (no keys, no backend, no cookies, no tracking). Fallback: dated snapshot (`data/sample_pulse.json`), labelled SNAPSHOT / STALE (> 24h).
- Not financial advice. Independent tool, not affiliated with OKX.

## Layout
| Path | Purpose |
|---|---|
| `src/` | `index.template.html`, `app.js` (logic + UI, also a Node module), `styles.css`, `favicon.svg`, `og.png` |
| `config/site.json` | `siteUrl`, `okxRefUrl` (empty = affiliate fully hidden), `cfBeaconToken` (empty = no analytics) |
| `data/sample_pulse.json` | Fallback snapshot; refreshed daily by CI (`scripts/fetch_snapshot.js`) |
| `scripts/build.js` | Builds `dist/` (not committed): canonical/OG/JSON-LD, sitemap, robots, 404, .nojekyll |
| `tests/` | `test_core.js` logic, `test_build.js` build/SEO/subpath/secrets, `test_dom.js` headless Chrome via CDP, `test_live.js` live OKX (manual) |
| `.github/workflows/pages.yml` | Build + test + deploy on push to main, plus daily rebuild |
| `KPI_AND_STOP_RULES.md` | Day-14 / Day-30 KPIs and stop thresholds |

## Commands
```bash
npm run build          # -> dist/
npm test               # core + build + Chrome headless (needs google-chrome; CHROME_BIN to override)
npm run test:live      # live OKX API check
npm run snapshot       # refresh data/sample_pulse.json
python3 -m http.server -d dist 8765   # note: absolute canonical URLs point to the live site
```

## Pending human steps
1. Affiliate (optional): put an approved referral link in `config/site.json → okxRefUrl` only after verifying the programme's terms and allowed regions. Until then no referral link or Ad button is rendered. The page footer states this.
2. Analytics (optional): free Cloudflare Web Analytics token → `cfBeaconToken`; Google Search Console: verify the URL prefix and submit `sitemap.xml`.
