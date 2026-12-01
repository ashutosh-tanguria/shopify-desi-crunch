# DESI CRUNCH V3

Premium concept storefront: a standalone demo and a Shopify Online Store 2.0 theme sharing one design system.
30 products, 58 variants. Fictional brand; prices, stock, nutrition and labels are sample data.

## Run the demo
    npm run demo            # then open http://localhost:8080
No Node? `python3 -m http.server 8080 --directory demo`. No build step and no install needed.

## Upload the theme
Shopify admin → Online Store → Themes → Add theme → Upload `desi-crunch-shopify-theme.zip`.
Then follow `docs/MERCHANT_SETUP.md`. Preview it unpublished first.

## GSAP (optional, NOT bundled)
The site runs on a built-in motion engine (`motion.js`). GSAP could not be downloaded in the build environment.
    npm install
    npm run vendor:gsap     # copies GSAP + ScrollTrigger into demo and theme and enables them
    npm run package         # rebuilds the ZIPs
`npm run vendor:gsap:off` reverts. The GSAP code path has never run against the real library: check
motion on desktop and mobile after enabling it, and check GSAP's licence terms.

## Tests
    pip install -r requirements-dev.txt && python3 -m playwright install chromium
    npm test
`npm run theme:preview` serves the theme at http://127.0.0.1:8777 using a local Liquid-subset renderer and
mock cart. It is a development harness, not Shopify.

## Layout
- `demo/`       standalone site (hash routes)
- `theme/`      Shopify theme source
- `catalogue/`  products.json, Shopify product CSV (draft), collection/page manifest
- `artwork/`    source of the 3D renderer that produced the pack, food and campaign images
- `tests/`, `tools/`, `docs/`

## Artwork
All imagery is original procedural CGI, not photography. Regenerate with `artwork/studio/build_products.py`,
`build_campaign.py`, then `clean_alpha.py` on the transparent pack files (output: `artwork/rendered/`). This needs
the original TTF fonts in `DC_FONT_DIR`. Fonts are Big Shoulders, Instrument Sans and Poppins (SIL OFL;
licences in `demo/assets/licences/` and `theme/snippets/font-licences.liquid`).
