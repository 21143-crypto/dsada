# MarketHub — Front-end E-commerce Demo

A front-end-only e-commerce site (HTML5, CSS3, vanilla ES6 JavaScript — no
frameworks, no backend, no database). Inspired by the general layout patterns
of large marketplace sites, with its own color system, type, and a signature
illustrated placeholder style instead of any copied assets.

## Run it

**Option A — double-click:** open `index.html` directly in your browser.
Product data loads from a bundled fallback script automatically if your
browser blocks `fetch()` for local files (a normal `file://` restriction).

**Option B — local server (recommended):**
```
npx serve .
# or
python3 -m http.server 8080
```
Then visit `http://localhost:8080`. In this mode data loads live from
`data/products.json`.

**Option C — GitHub Pages:** push this folder to a repo and enable Pages on
the `main` branch — no build step required.

## Structure

```
index.html            Home (hero, categories, featured products)
products.html          Full catalogue with sidebar filters, search, sort
product-detail.html    Gallery, quantity selector, related products
cart.html               LocalStorage-backed cart with live totals
checkout.html           Form validation + payment method + success modal
404.html                Custom not-found page

css/style.css           Design tokens + all component styles
css/responsive.css      Tablet / mobile breakpoints

js/app.js               Storage, formatting utils, toast, navbar controller
js/cart.js              Cart (data) + CartUI (cart page rendering)
js/products.js          ProductService, ProductUI, ProductDetailUI
js/checkout.js          Checkout (validation) + CheckoutUI

data/products.json          Product catalogue (fetched at runtime)
data/products-fallback.js   Same data, embedded for file:// fallback
```

## Notes

- Cart state persists in `localStorage` under `markethub_cart` and survives
  refreshes.
- VAT is calculated at 7%; shipping is free above ฿1,000, otherwise a flat
  ฿50 fee.
- Product imagery is generated as lightweight inline SVGs (gradient tile +
  emoji glyph) rather than stock photos, so the whole catalogue shares one
  consistent visual language and the project ships with zero external image
  dependencies.
