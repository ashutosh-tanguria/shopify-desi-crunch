# Test results (1 December 2026)

| Suite | Result | What it covers |
|---|---|---|
| `tests/e2e.py` (demo, Chromium, desktop and mobile) | 130 / 130 | Routes, navigation, search, filters, sort, variants, stock limits, quick view, bag, coupon, shipping, wishlist, box builder, subscription preview |
| `tests/theme_e2e.py` (theme in local preview with mock Shopify) | 38 / 38 | 16 pages, navigation, predictive search, variants, bag drawer, wishlist, box builder, cart page, console errors |
| `tools/check.py` (static) | Pass | Catalogue, theme JSON and schema rules, references, assets, JS syntax, size |

Browser suites ran before the final image re-render, which changed image files only. Static checks ran after it.
Theme testing found and fixed a bug where changing variant did not update the SKU and could hide a variant option.

**Not tested:** real Shopify (upload, Theme Check, theme editor, checkout, apps), GSAP, Safari, Firefox,
physical devices, screen readers, Lighthouse or load performance.
