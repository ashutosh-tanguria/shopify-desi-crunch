# Merchant setup: what needs a real Shopify store

Nothing below is connected or verified. No credentials belong in theme code.

## Store data
1. Import `catalogue/shopify-products.csv` (rows are draft). Replace sample prices, stock, SKUs and weights.
2. Create the collections and pages in `catalogue/store-setup.json`, using the listed handles and template suffixes
   (box, subscription, wishlist, b2b, contact, locator, tracking). Theme navigation relies on those handles.
3. Upload real product photos. Until a product has media, the 30 known handles show the bundled concept renders.
   Add a second image to use it as the close-up on cards and product pages.
4. Optional product metafields (namespace `custom`): ingredients, allergens, nutrition, pairs_with (product reference),
   flavour_color, backdrop_color, hindi_name, subtitle, index_number.
5. In the theme editor: logo, favicon, colours, delivery threshold, bag suggestions, support email, WhatsApp, menus,
   footer disclaimer. Replace sample copy.
6. Add real policies (Settings → Policies) and blog articles.

## Live integrations
| Area | In the theme | You must configure |
|---|---|---|
| Checkout and payments | Posts to Shopify checkout | Gateway account and KYC (UPI, cards, wallets), COD, test transactions |
| Shipping | Threshold bar is display only | Zones and rates; matching free-delivery rule |
| Pincode | Format check plus your message | Carrier or app for real serviceability and ETA |
| Box discounts | Adds packs at listed prices, tagged "Snack box" | Bundle app or Shopify Function. Demo 5-15% savings are not enforced live |
| Subscriptions | Shows selling plans on products | Subscription app, eligible gateway, customer portal |
| Search and filters | Shopify predictive search and filters | Search & Discovery filter setup |
| Recommendations | Shopify recommendations endpoint | Real catalogue |
| Newsletter, contact, B2B | Shopify forms | Verify spam protection and notifications |
| Tracking, accounts | Links to Shopify accounts and order pages | Customer accounts and notifications |
| Reviews, analytics, email | App blocks only; no fake reviews | Review app, pixels, GA4, consent |
| Wishlist | Saved in one browser | App if it must sync across devices |

## Before launch
- Run `shopify theme check` and preview on a development store (not done here).
- Verify FSSAI, GST/HSN, MRP, net weight, ingredients, allergens, nutrition and shelf life with qualified people.
- Test checkout totals, bundles, subscriptions, theme editor, real phones, screen reader and Lighthouse.
