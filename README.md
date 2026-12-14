# Perp Funding & Carry Cost Calculator

Free static client-side calculator for USDT-margined perpetual swaps. Live: https://aivaynhi1999-png.github.io/okx-funding-radar/ (repo/URL name kept for link stability; the site is no longer a radar).

**Compliance change 2026-12-14.** OKX API Agreement sections 9.3(b) and 9.4 prohibit using OKX market data in commercial products and displaying it to third parties, including public endpoints (reading recorded in `/workspace/digital-products/apify-actors/TERMS_NOTES.md`; this is a plain reading of the text, not legal advice). The site was therefore cut back:

- **Removed:** the market radar table, the market snapshot JSON (`sample_pulse.json`), every number taken from a snapshot on the SEO pages, the build-time OKX fetch, the daily GitHub Actions refresh cron, CSV export of market rows, and every browser call to an OKX API.
- **Kept:** calculators that run only on numbers the visitor types: funding per settlement, simple annualized APR (rate x 8760 / interval), carry after fees, a simplified liquidation estimate, and a descriptive crowding label from the visitor's own rate (default thresholds 20% / 50% APR, editable).
- **Sources:** mechanism and default interval from OKX's public help article "Perpetual funding fee mechanism" (https://www.okx.com/help/iv-introduction-to-perpetual-swap-funding-fee) and the OKX API documentation (https://www.okx.com/docs-v5/en/). Documentation links only.
- **Disclaimers on every page:** not affiliated with OKX; not financial/investment advice.
- **No exchange or affiliate links:** `okxRefUrl` must stay empty (the build throws otherwise). The bio-hub link is also off because that hub carries an exchange referral card.
- Archived (outside the repo) at `/workspace/digital-products/_archive/okx-funding-radar-removed-2026-12-14/`: the old snapshot, fetch script and live test. Git history of this repo still contains the old snapshot; rewriting public history was not done.

## Layout
| Path | Purpose |
|---|---|
| `src/` | `index.template.html`, `app.js` (logic + UI, also a Node module), `apr.js`, `crowd.js`, `styles.css`, `favicon.svg`, `og.png` |
| `config/site.json` | `siteUrl`, `okxRefUrl` (must be empty), `cfBeaconToken` (empty = no analytics), Gumroad `products` |
| `scripts/build.js`, `scripts/pages.js` | Build `dist/` (not committed): canonical/OG/JSON-LD, sitemap, robots, 404, SEO sub-pages |
| `tests/` | `test_core.js` logic, `test_build.js` build/SEO/compliance, `test_dom.js` headless Chrome via CDP (also asserts zero requests to okx.com), `test_live_site.js` live site check (manual) |
| `.github/workflows/pages.yml` | Build + test + deploy on push to main (no scheduled refresh) |
| `KPI_AND_STOP_RULES.md` | Day-14 / Day-30 KPIs and stop thresholds |

## Commands
```bash
npm run build          # -> dist/
npm test               # core + build + Chrome headless (needs google-chrome; CHROME_BIN to override)
npm run test:live      # real Chrome against the deployed site: no market table, no okx.com requests
```
