# Storefront v2 — Gap Analysis & New Path

_Date: 2026-12-07 · Scope: `storeFront/` (primary), `backend/moss` (new public commerce APIs)_

## 1. What exists today (study summary)

| Area | Current implementation | Files |
|---|---|---|
| Editor | GrapesJS (`grapesjs-preset-webpage`) editing **raw HTML strings**; blocks are hard‑coded Tailwind HTML snippets | `components/editor/PageEditor.tsx`, `customBlocks.ts`, `ecommerceBlocks.ts`, `lib/grapesJSConfig.ts` |
| Site generation | AI wizard → Claude generates full HTML pages + shared header/footer | `components/wizard/StorefrontWizard.tsx`, `services/ai.ts` |
| Storage | Firestore docs `user_storefronts/{subdomain}` (pages = `{html, css}`), `page_settings` | `services/firebase.ts`, `services/storefront.ts`, `services/pageSettings.ts` |
| Rendering | `middleware.ts` maps subdomain/custom domain → `/storefront/[[...path]]`; page HTML is loaded, `{{products}}`, `{{menu}}`… are **regex‑replaced** and output via `dangerouslySetInnerHTML` | `app/storefront/[[...path]]/page.tsx`, `lib/dataInjector.ts` |
| Product data | Server fetch to backend `/products?business_id=` and `/categories?business_id=` | `constants/api.ts` |
| Cart | `CartManager` (localStorage) + `CartSidebar`/`CheckoutModal` React components | `lib/cartManager.ts`, `components/storefront/*` |
| Orders | Next API route writes order to Firestore, `paymentStatus: 'unpaid'` | `app/api/storefront/[storefrontId]/orders/route.ts` |
| Backend (reusable) | Products, variations, categories, brands, stock/stores, customers, sales (`SaleService.createSale`), Stripe + **Stripe Connect onboarding**, Opay, WhatsApp commerce sessions/cart, JWT auth, Postgres via knex | `backend/moss/routes`, `controllers`, `database/services` |

## 2. Gaps (why the current approach can't reach the goal)

### Builder / data model
1. **HTML is the source of truth.** Products, categories, prices live as baked HTML; dynamic data is only possible through a handful of `{{placeholder}}` regexes. A "product grid filtered by category X, 8 items, 4 columns" cannot be expressed or configured.
2. **Blocks have no props/schema.** Nothing for a merchant to configure (pick collection, limit, layout, colours) — only free text/CSS editing.
3. **Editor ≠ production renderer.** Editor shows dummy data via `injectDynamicData(previewMode)`; production uses a different path. What you see is not what ships.
4. **Save captures dummy data.** `handleSave` stores `editor.getHtml()` after dummy data was injected, so placeholders can be permanently replaced by fake products.
5. **No templates library / versioning / draft vs published.** Every save is live; no undo history across sessions, no template presets per section.
6. **No real theme engine.** Theme = `primaryColor/fontFamily` strings interpolated into Tailwind class names (e.g. `hover:text-[${color}]`) — these arbitrary classes are not generated at runtime, so they silently don't work.

### Rendering
7. `dangerouslySetInnerHTML` → inline `<script>` (mobile menu, cart) never executes; no interactivity, no hydration, XSS surface from AI/merchant HTML.
8. **Empty data falls back to dummy products in production** (`dataInjector` uses dummy HTML when lists are empty) — real shoppers can see fake items.
9. Product detail `/products/:slug` calls by id only; related products = first 4 products; no pagination, search, filters, variants or stock.

### Commerce
10. **Backend product/category APIs require JWT** (`app.use('/api/v1', authenticated, …)`), so the anonymous storefront server fetch gets 401 → empty → dummy data. **There is no public catalog API.**
11. Cart/Checkout components exist but are **not mounted** on storefront pages.
12. Orders: stored in Firestore, **prices trusted from the client**, no stock reservation, no payment, not visible in POS sales/inventory.
13. No customer accounts on the storefront (only a Firebase register stub), no shipping/tax/discounts, no order emails, no order tracking.

### Platform
14. Two sources of truth (Firebase for sites/orders, Postgres for business data). Plan limits, domains etc. split too.
15. Repo hygiene: `deploy.tar.gz` (56 MB), `lint-errors.log`, `.env.local` with keys, many ad‑hoc docs; no tests.

## 3. Target architecture (new path)

```
 Merchant (dashboard)                         Shopper (subdomain / custom domain)
 ┌─────────────────────────┐                  ┌──────────────────────────────────┐
 │ Builder (Puck editor)   │                  │ Next.js RSC storefront renderer  │
 │  - section library      │   same React     │  - reads PUBLISHED page JSON     │
 │  - templates/presets    │◀── components ──▶│  - resolveData → public API      │
 │  - theme panel (tokens) │   registry       │  - client islands: cart, search, │
 │  - live data preview    │                  │    variant picker, checkout      │
 └──────────┬──────────────┘                  └───────────────┬──────────────────┘
            │ JWT (merchant)                                  │ public (storefront key / host)
            ▼                                                 ▼
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ backend/moss  (Postgres)                                                     │
 │  /site-builder/*  (auth)   storefronts, pages(draft/published JSON),         │
 │                            themes, templates, versions, navigation, media    │
 │  /public/storefront/:handle/*  (no auth, rate-limited, cached)               │
 │      catalog: products, product/:slug, categories, search, collections       │
 │      cart: create/get/add/update/remove (server cart, server prices)         │
 │      checkout: create → Stripe Connect PaymentIntent / Opay → webhook        │
 │      customers: register/login/orders (shopper JWT, separate audience)       │
 │  on paid → SaleService.createSale (stock decrement, shows in POS)            │
 └──────────────────────────────────────────────────────────────────────────────┘
```

### Key decisions (recommended)

| Decision | Recommendation | Why |
|---|---|---|
| Builder library | **Puck** (open‑source React visual editor, MIT) | Page = JSON; each component declares `fields` (typed props) and an async `resolveData` for API data; the **same React component renders in editor and production**. Drag/drop, nested zones, undo, custom field types (e.g. "pick category" dropdown loaded from API). Fallback option: Craft.js (more DIY). |
| Page format | JSON tree `{ root: {props}, content: [{type, props}], zones }` versioned with `schemaVersion` | Data‑bound, diffable, migratable, AI‑generatable (AI outputs JSON with known component types instead of raw HTML). |
| Theme engine | Design tokens (colours, fonts, radius, spacing, button style) → CSS variables on `<html>`; components use `var(--color-primary)` etc. Theme presets = token sets | Works at runtime, no Tailwind arbitrary‑class problem; switching theme restyles every section instantly. |
| Templates | Two levels: **section presets** (e.g. 8 hero variants = same `Hero` component + different props/variant) and **store templates** (full set of page JSONs + theme tokens per niche) | Merchants pick, then redesign; new templates are data, not code. |
| Storage | Move storefront/pages/themes/orders to **backend Postgres**; Firebase only for legacy migration | One source of truth; orders become POS sales. |
| Commerce | Server‑side cart & price calculation; **Stripe Connect** (already onboarded per business) + **Opay**; order → `sales` via existing `SaleService` | Reuses what the POS already does; money flows to merchant account. |
| Rendering | RSC + ISR per host; `revalidateTag('storefront:{id}')` on publish | Fast, SEO‑friendly, cheap. |

## 4. Component (section) library — v1 set

Each is one React component with `variant` + fields; variants give the "multiple templates per section".

- **Layout:** Header (logo, nav, search, cart icon; 4 variants), Footer (3), Announcement bar, Container/Columns/Spacer.
- **Marketing:** Hero (split, full‑bleed image, video, slider, minimal — 6+), Banner/Promo strip, Image+text, Feature list, Testimonials, Logo cloud, FAQ, Newsletter, Countdown/Flash sale, Rich text, Gallery.
- **Commerce (data‑bound):** Product grid (source: all / category / brand / manual pick / best‑sellers / new; limit; columns; sort), Product carousel, Featured product, Category grid, Collection list, Product detail (gallery, variants, stock, add‑to‑cart), Related products, Search results + filters, Cart page, Checkout, Order confirmation, Account (login/register/orders).
- **Page templates:** Home, Shop/Catalogue, Category, Product, Cart, Checkout, Account, Static (About/Contact/FAQ/Policies), 404.

## 5. End‑to‑end shopper journey (definition of done)

Browse home → category/search with filters → product page with variants & stock → add to cart (server cart persisted by token) → cart page (qty edit, totals) → checkout (contact, shipping address, delivery method, discount code) → pay (Stripe Connect card / Apple‑Google Pay, Opay) → webhook confirms → order created as POS sale (stock decremented) → confirmation page + email/WhatsApp receipt → customer account shows order status → merchant sees/fulfils order in dashboard → status updates notify customer.

## 6. Roadmap

### Phase 0 — Foundations (1 week) ← **kick‑off**
- Spike: Puck in `app/(builder)/builder/[siteId]/[page]` with 3 components (Hero, ProductGrid with live `resolveData`, RichText) and same components rendering at `/storefront/[[...path]]` behind a `v2` flag.
- Define `PageDocument` / `ThemeTokens` / `ComponentRegistry` TypeScript types (`storeFront/builder/`).
- Backend: public catalog endpoints (read‑only) `GET /api/v1/public/storefront/:handle/{products,products/:slug,categories}` — no JWT, resolves business from storefront handle, returns only published/active fields, rate‑limited.
- Backend tables (knex migrations): `storefronts`, `storefront_pages` (draft_json, published_json, version), `storefront_themes`, `storefront_templates`.
- Repo cleanup: remove `deploy.tar.gz`, logs; rotate any committed secrets.

#### Phase 0 status (2026-12-07)
Done: public catalog + pages API (`backend/moss`), `storefronts` / `storefront_pages` migrations, Puck builder at `/builder`, v2 renderer with legacy fallback, 3 sections, theme engine.

Phase 0 follow‑ups:
- [x] Pin Node 20 for storeFront (`.nvmrc`, `engines >=20.9.0`). Backend stays on Node 16.
- [x] Instant publish: live pages/theme are cached under tag `storefront:<handle|domain>`; after Publish the builder calls `POST /api/storefront-v2/revalidate` (ownership checked against the backend) which expires the tag. Backend sends `max-age=0` for pages/store info; catalog stays 60 s.
- [x] Store‑wide theme: stored in `storefronts.settings` as `themeDraft` (saved with Save draft) and `theme` (promoted when any page is published). Pages no longer store a theme.
- [x] Rate limit on `/api/v1/public/storefront` (in‑memory fixed window; `STOREFRONT_RATE_LIMIT_PER_MIN`, `RATE_LIMIT_PROXY_HOPS`). The storefront's Next server sends `STOREFRONT_INTERNAL_KEY` to bypass it, so server-side rendering isn't throttled. Move the counter to Redis when the API runs on several instances.
- [x] Database‑free dev API: `npm run dev:storefront-api` in `backend/moss` (real storefront routes + `MemoryStorefrontRepository`, demo store `acme`), then in storeFront `NEXT_PUBLIC_API_URL=http://localhost:4010/api/v1 npx next dev` and open `/builder`.

### Phase 1 — Builder MVP (2–3 weeks)
- Full v1 section library with variants; theme panel (tokens) + 5 theme presets.
- Custom Puck fields: category picker, product picker, image upload (existing `/uploads`), link picker (pages/products/categories).
- Draft/publish, version history, preview URL, per‑page SEO.
- Navigation/menu editor (replaces Firestore `page_settings`).

#### Phase 1 status (2026-12-07)
Slice 1 done (frontend only, no backend changes):
- [x] Section library v1 (12 sections): Hero (3 layouts), Announcement bar, Call to action (banner/boxed/image), Product grid (grid/carousel; all / category / hand‑picked), Category grid (tiles/circles, live categories), Image with text, Text, Features, Testimonials, FAQ (`<details>`), Image gallery, Spacer/divider.
- [x] Custom Puck fields (`builder/fields/`): image upload (existing `/uploads`, or paste URL), link picker (pages / products / categories / custom URL; value stays a plain href), product picker (search, add, reorder, max 12), theme preset swatches. Fields get the storefront from `builder/editorContext.tsx`.
- [x] Per‑page SEO: root fields `description`, `ogImage`, `noIndex`; `generateMetadata` in `app/storefront/[[...path]]/page.tsx` emits title, description, Open Graph/Twitter and robots for v2 pages.

Slice 2 done (backend + builder):
- [x] Version history: every publish is stored in `storefront_page_versions` (newest 30 kept per page). `GET /storefronts/:id/pages/versions?path=` lists them; `POST …/pages/versions/:version/restore?path=` copies a version into the **draft** (nothing goes live until Publish). Builder: **History** dialog.
- [x] Draft preview links: `POST /storefronts/:id/preview-token` returns an HMAC‑signed token (24 h, stateless, signed with `STOREFRONT_PREVIEW_SECRET`; previews are off when it is unset). `GET /public/storefront/:key/preview?path=&token=` serves the draft + draft theme with `Cache-Control: private, no-store`. The storefront renders `?preview=<token>` with a banner and `noindex`; an invalid/expired token shows the live page with a notice. Builder: **Preview** saves unsaved edits first, then opens the link.
- [x] Navigation menus: `PATCH /storefronts/:id { navigation: { header, footer } }`, stored in `storefronts.settings.navigation`, validated (one level of sub‑items; header ≤ 12, footer ≤ 8, ≤ 12 children; safe links only) and live on save (the builder clears the store cache). Public `GET /public/storefront/:key` returns `navigation`. Builder: **Menus** dialog (uses the link picker). v2 pages now render a store header (dropdowns + mobile menu via `<details>`, no client JS) and footer (columns from items with sub‑items) from the page root, in the editor and on the live store.

Deploy notes: run the `20261207130000_create_storefront_page_versions` migration and set `STOREFRONT_PREVIEW_SECRET` on the backend. Pages published before this have no history until their next publish. Menus replace Firestore `page_settings` for v2 pages only; legacy HTML sites still use `page_settings`.

### Phase 2 — Commerce core (3 weeks)
- Backend: server cart API, checkout API, Stripe Connect PaymentIntent (on merchant connected account) + webhook → `SaleService.createSale`; Opay path.
- Storefront: cart drawer, cart page, checkout flow, confirmation; client islands with React Query.
- Stock checks/reservation, shipping methods (flat/zone), tax setting, discount codes.

#### Phase 2 status (2026-12-07)
Slice 1 done (server cart, shop pages, checkout with manual payment):
- [x] Server cart: `POST /public/storefront/:key/cart` (create, optional items) · `GET …/cart/:token` · `POST …/cart/:token/items` (add) · `PUT …/cart/:token/items` (set; 0 removes). Carts live in `storefront_carts` (random token kept in the browser's localStorage, 30‑day expiry). Every read re‑prices from the live catalog; lines report problems (`unavailable`, `choose_option`, `out_of_stock`, `insufficient_stock`, `no_price`) and checkout is blocked until they are fixed. Prices and stock never come from the browser.
- [x] Checkout: `POST …/checkout` (contact, delivery option, address when the option needs one) re‑prices the cart, snapshots the lines into `storefront_orders` and empties the cart; `GET …/orders/:token` is the shopper's confirmation link. All cart/order responses are `private, no-store`.
- [x] Merchant: `GET /storefronts/:id/orders` (paged list); delivery options via `PATCH /storefronts/:id { delivery_methods: [{ id, label, price, requiresAddress }] }` (defaults: Delivery, Collect in store, both free). The public storefront response includes `checkout.deliveryMethods`.
- [x] Storefront (v2 stores, i.e. with a published builder home page): built‑in `/products` (category chips, search, sort, pagination), `/products/:slug` (gallery, variant picker, add to cart), `/cart`, `/checkout`, `/orders/:token`; a builder page at the same path wins. Header cart button + cart drawer on every v2 page. Cart, checkout and order pages are `noindex`.
- Migration: `20261207140000_create_storefront_carts_and_orders`.
- Limits of this slice: payment is **manual** (pay on delivery/collection; the merchant confirms). Stock is checked but **not decremented or reserved**, and orders do not create POS sales yet.

Slice 2 done (online payments, order → POS sale):
- [x] Card payments with **Stripe Checkout** (hosted page) on the merchant's Stripe Connect account (`stripeAccount`), offered only when the business has `stripe_account_id` + `stripe_charges_enabled` and the backend has a Stripe key and `STOREFRONT_STRIPE_WEBHOOK_SECRET`. Redirect flow, so no Stripe.js and no CSP change. The public storefront returns `checkout.paymentMethods` (`['card','manual']` or `['manual']`).
- [x] `POST /public/storefront/:key/checkout { paymentMethod }` → `POST …/orders/:token/pay { returnOrigin }` returns `{ redirectUrl }` (re-uses an open session). The return origin must be the store's custom domain or `<handle>.<root>` for `STOREFRONT_ROOT_DOMAINS`, so it can't be an open redirect. Card orders keep their cart until paid, so backing out of payment keeps the items.
- [x] Webhook `POST /api/v1/webhooks/storefront/stripe` (a **Connect** endpoint; events `checkout.session.completed`, `checkout.session.async_payment_succeeded`): checks the signature, the connected account, the order id, and that amount and currency match the order, then marks it paid. `GET …/orders/:token?check=1` (the return page) asks Stripe too, in case the webhook is late.
- [x] Paid order → `SaleService.createSale` once (claimed through `sale_state`: creating/created/failed): sale by the business owner in the business's first store, `completed/paid`, payment row `success` with the PaymentIntent id; variant stock is decremented too. If sale creation fails the webhook returns 500 so Stripe retries, and the merchant can retry.
- [x] Merchant: `POST /storefronts/:id/orders/:orderId/mark-paid` confirms a pay-on-delivery order (cash sale) or retries a failed sale; the order list shows `saleId`/`saleState`.
- [x] Storefront: payment choice at checkout, "Pay £x" button that opens the payment page, order page states (paid, confirming, waiting for payment with Pay button, cancelled).
- Migration: `20261207150000_add_storefront_order_payments`.
- Local dev: `dev:local` sets `STOREFRONT_DEV_PAYMENTS=true`, which (outside production, with no Stripe key configured) swaps Stripe for a stand-in payment page on the backend with Pay/Cancel buttons.
- Not in this slice: **Opay** (the live Opay provider can't initialise payments yet and its flow is built around an existing in-store sale; it plugs into the same gateway interface later), refunds, stock reservation (stock is checked at checkout and decremented when paid, so two shoppers can pay for the last item), choosing which store fulfils online orders (uses the business's first store), a stuck `sale_state = creating` after a crash mid-sale (needs a sweep).
Slice 3 done (checkout pricing, merchant pages, order emails):
- [x] Discount codes: `storefront_discounts` (percent or fixed, minimum order, start/end, usage limit, on/off). Merchant `GET/POST /storefronts/:id/discounts`, `PATCH/DELETE …/discounts/:discountId`. Shopper `POST/DELETE /public/storefront/:key/cart/:token/discount`; the cart returns `discount`, `discountError` (a code that stopped applying, with the reason) and `total`. A use is counted when the order is placed (atomic, so a limit can't be over-used) and released if the order is cancelled.
- [x] Delivery zones: each delivery option has `countries` (ISO codes, empty = everywhere) and `freeOver` (free at/above the discounted subtotal). The address country is now an ISO code from a select.
- [x] Tax: `PATCH /storefronts/:id { tax: { rate, included, label, shipping } }` (`rate: 0` turns it off). Included tax (e.g. UK VAT) is shown as "Includes VAT"; otherwise it is added to the total.
- [x] `POST /public/storefront/:key/checkout/quote { cartToken, country, deliveryMethod }`: options for the country with their price after thresholds, plus discount, tax and total. Checkout charges exactly that; orders store `discount_code`, `discount_total`, `tax_total`, `tax_included`, `tax_label`. POS sales get `order_discount`/`order_tax`. Discounted orders go to Stripe as one line for the total.
- [x] Order status: `PATCH /storefronts/:id/orders/:orderId { status }`, pending → processing → shipped → completed; unpaid orders can be cancelled.
- [x] Order emails through the existing EmailService queue: shopper on order placed (pay on delivery), paid (card), sent/ready, cancelled; business owner on each new order. HTML is escaped; failures are logged and never fail the request.
- [x] Builder: store list links to **Orders** (list, details, mark paid / retry POS sale, status buttons) and **Checkout settings** (delivery options with countries and free-over, tax, discount codes). Saving clears the live store cache.
- [x] Storefront: discount code box in the cart and checkout, country select, server-priced totals with discount, delivery and tax on checkout, order page and emails.
- Migration: `20261207160000_add_storefront_discounts_and_tax`.
- Not done: **Opay** (still blocked: the live provider can't initialise payments), refunds, per-country tax rates, codes limited to products or one use per customer.

Catalog management in the builder (no migration):
- [x] Builder **Products** tab: list every product of the business (live and hidden) with search, category and visibility filters, price, stock and status; add and edit products (name, category, SKU, description, up to 8 images, show on store) with either one price and stock ("not tracked" allowed) or a list of variants (option + value such as Size: M, each with its own price, stock and SKU; up to 50); hide/show in one click. A simple product can be turned into one with variants (not back). Variants are updated in place by id, so carts and past sales keep pointing at them; a removed variant is deleted (sale lines keep the sale, with no variant).
- [x] Builder **Categories** tab: add, rename, set an image, delete (only when no product, hidden ones included, uses it). Names are unique per business, case-insensitive.
- [x] Backend `GET/POST /storefronts/:id/catalog/products`, `GET/PATCH …/catalog/products/:productId`, `GET/POST /storefronts/:id/catalog/categories`, `PATCH/DELETE …/catalog/categories/:categoryId` (`CatalogAdminService`). They write the POS tables (`products`, `product_images`, `categories`), so the POS sees the same catalog. Nothing is deleted: hiding sets `status = inactive`, which also hides it in the POS, as the POS's own status does.
- [x] Store catalog fetches carry the store cache tag, so saving a product or category clears the live store cache and the change shows on the next page view.
- Not done: brands and units, per-store stock (online orders use `quantity_limit` / variant `product_quantity`), variant images, products with two option types at once (the POS stores one option per variant).

Backend performance and fixes: see `backend/moss/docs/API_PERFORMANCE_PLAN.md` (P0: variant stock is never decremented on sale; unit cast crash; then auth-context caching, request logging, cron jobs running in every PM2 worker, query rewrites and indexes).

Deploy notes (slice 2): run `20261207150000_add_storefront_order_payments`; in Stripe add a **Connect** webhook endpoint for `/api/v1/webhooks/storefront/stripe` and set `STOREFRONT_STRIPE_WEBHOOK_SECRET`; set `STOREFRONT_ROOT_DOMAINS` to the stores' root domain(s). Never set `STOREFRONT_DEV_PAYMENTS` in production.

### Phase 3 — Customers & ops (2 weeks)
- Shopper accounts (separate JWT audience), order history, address book.
- Order emails (existing `EmailQueue`) + WhatsApp receipts (existing WhatsApp services).
- Merchant dashboard: online orders list, fulfilment status, refunds (existing `RefundService`).

#### Phase 3 status (2026-12-08)
Built on branch `feat/storefront-v2-phase0` in both repos, committed locally only (not pushed). Migrations were run on the local database only.

Slice 1 done (shopper accounts):
- [x] `storefront_customers` (one account per store and email, bcrypt password, saved addresses as JSON, `token_version`), `storefront_orders.customer_id`.
- [x] Shopper JWTs with their own audience (`storefront-shopper`) and secret (`STOREFRONT_SHOPPER_SECRET`, or one derived from `JWT_SECRET`), tied to the store and to `token_version` so "sign out everywhere", a password change or a reset ends old sessions.
- [x] `/public/storefront/:key/account/*`: register, login, me, profile, password, sign out everywhere, addresses (up to 10, one default), orders (paged), forgot/reset password (signed one-hour link that works once), delete account (orders are kept, unlinked). Login, register and reset are rate limited (`STOREFRONT_AUTH_RATE_LIMIT`, default 30 per 10 minutes) and lock an email after repeated wrong passwords.
- [x] Checkout links the order to a signed-in shopper and can save the address to the account.
- [x] Storefront: account link in the header, `/account` (sign in, register, forgot password; orders, addresses, details, password, sessions, delete) and `/account/reset`; checkout fills in the account's details and offers saved addresses. Only shown when the store has accounts on (the API reports `accounts: true`).
- Migration: `20261208100000_create_storefront_customers`.

Slice 2 done (refunds of online orders):
- [x] `storefront_order_refunds` and `storefront_orders.refunded_total`. Merchant `GET/POST /storefronts/:id/orders/:orderId/refunds { items?, amount?, restock?, reason? }`: refund chosen items and/or an amount, up to what is left. The amount is reserved atomically before the provider is called and released if the refund fails.
- [x] Card orders are refunded through Stripe (Connect account, idempotency key per refund); pay-on-delivery orders are recorded as refunded outside the system (cash).
- [x] Each refund is recorded in the POS as a sale return (`sale_returns`, `sale_return_items`, a completed `refunds` row) with optional restock (product or variant stock, `inventory_ledger` row `SALE_RETURN`).
- [x] Shopper email "refunded"; orders show "Refunded"/"Partly refunded" in the builder, order page and account. A fully refunded order can be cancelled.
- [x] Builder: refunds panel on the order (items, restock, amount, reason, history).
- Migration: `20261208110000_create_storefront_order_refunds`.

Slice 3 done (WhatsApp receipts):
- [x] Shoppers tick "Send me order updates on WhatsApp" at checkout (needs a mobile number with country code); stored as `storefront_orders.whatsapp_opt_in`.
- [x] Updates for placed, paid, shipped/ready, cancelled and refunded go through the existing `WhatsAppMessageService.sendTemplateMessage`, from the business's active `whatsapp_numbers` row, alongside the order emails. A failure is logged and never fails the order.
- [x] Merchant: `PATCH /storefronts/:id { whatsapp: { receipts, template, language } }`; turning it on needs a template name and a connected number. Builder Checkout settings has a WhatsApp section showing the template body to create: `Hi {{1}}, an update on your {{3}} order #{{2}} ({{4}}): {{5}}`.
- Migration: `20261208120000_add_storefront_order_whatsapp_opt_in`.

Deploy notes (phase 3): run the three migrations above in order (`knex migrate:up <file>` each, not `migrate:latest`); set `STOREFRONT_SHOPPER_SECRET` (a long random value) and, if needed, `STOREFRONT_AUTH_RATE_LIMIT`; for WhatsApp, each merchant creates and gets approval for a **Utility** template in WhatsApp Manager with the body above before turning it on.

Not done / limits:
- No email verification for shopper accounts; shopper tokens are kept in localStorage (same as the cart token).
- No Stripe refund webhook: a refund Stripe reports as pending stays pending in the list. No retry for a refund that reached Stripe but failed to record in the POS (`pos_error` is stored).
- WhatsApp: messages are charged per Meta's pricing, and the opt-in wording and template category should be checked against Meta's current rules before launch; no delivery status or reply handling for these messages.

#### Phase 3 — passwordless shopper sign-in (done 2026-12-08)
Goal: shoppers sign in with a one-time code or link sent to their email (and later WhatsApp), so there are no passwords to forget, reset or leak. It also verifies the email, which closes the "no email verification" gap above.
- [x] `storefront_login_codes`: store, email, hashed 6-digit code + hashed link token, expires in 10 minutes, attempts count, used_at. A new request replaces the old code; 5 wrong tries burn it.
- [x] `POST /public/storefront/:key/account/code { email }` always answers the same way (no account enumeration) and sends "{code} is your {store} sign-in code" with the code and a one-click link (`/account?signin=…`). Rate limited per IP and per email (reuse `STOREFRONT_AUTH_RATE_LIMIT`, plus at most 1 per minute and 10 per day per email).
- [x] `POST …/account/code/verify { email, code | token }` signs the shopper in (same shopper JWT and `token_version` as today). If the email has no account yet, it creates one on first sign-in, so "register" disappears; past guest orders with that email are linked to the new account (orders already store the email).
- [x] Storefront `/account`: one email box → "Send code" → one code field (works with phone autofill) with resend after 60s; the email link signs in directly. Checkout's existing "sign in" link goes to `/account?next=/checkout`, which now uses codes; guest checkout stays.
- [x] The account's orders list includes earlier guest orders with that email (linked at first code sign-in).
- [x] Merchant setting `accounts.signIn: "code" | "password" | "both"` (new stores start with `code`; stores made before keep `both`), in builder Checkout settings → Customer sign-in. Existing password accounts keep working; password reset stays only while passwords are on.
- [ ] Later: WhatsApp code delivery through the store's connected number (Authentication template), for shoppers who gave a mobile number.
- Tests: `test/storefrontLoginCodes.unit.test.js` (code and link sign-in, expiry, single use, 5-try burn, replacement, quiet throttling, no enumeration, store setting, setting a first password, deleting a code account).
- Endpoints: `POST /public/storefront/:key/account/code { email, returnOrigin }`, `POST …/account/code/verify { email, code } | { token }`. Merchant `PATCH /storefronts/:id { sign_in }`. Migration `20261208180000_create_storefront_login_codes` (also makes `storefront_customers.password_hash` nullable).
- Not done: an "all your orders" prompt on the order page; WhatsApp delivery.

### Phase 4 — Templates & AI (2 weeks)
- Store template gallery per niche (fashion, food, electronics, beauty…), "apply template" with data mapping.
- AI generator v2: wizard → Claude outputs **page JSON + theme tokens** validated against the component registry (no raw HTML).
- Migration tool: legacy Firebase sites → v2 (or "regenerate with AI").

### Phase 5 — Hardening
- Analytics events (view/add‑to‑cart/checkout/purchase), SEO (sitemap, product JSON‑LD), performance budgets, e2e tests (Playwright: full purchase journey with Stripe test mode), custom domains via existing Cloudflare service.

### Platform domain and merchants' own domains
- [x] Platform domain is **storefonte.com**: stores live at `<handle>.storefonte.com`. `dfoldlab.co.uk` stays as a legacy domain (`NEXT_PUBLIC_LEGACY_DOMAINS`), so existing store addresses keep working. `stores` is a reserved handle.
- [x] Merchants connect their own domain in **Store → Domain** (Cloudflare for SaaS custom hostnames on the storefonte.com zone):
  - `POST /storefronts/:id/domain {domain}` registers the hostname and saves it as `pending`; the screen shows `CNAME <domain> → stores.storefonte.com` (ALIAS for a bare domain) and the ownership TXT record.
  - `GET /storefronts/:id/domain` (polled every 15 s while pending, at most one Cloudflare check per 10 s) and a 3-minute background job flip it to `active`. Only active domains route shoppers, are used as the store's address and are accepted as payment return origins.
  - `DELETE /storefronts/:id/domain` removes it from Cloudflare and the store. Live-store caches for the domain are dropped on activation and removal.
  - `PATCH /storefronts/:id {custom_domain}` no longer sets a domain directly (400 `USE_DOMAIN_SETTINGS`). Domains set before this keep working.
  - Local: `STOREFRONT_DEV_DOMAINS=true` (in `npm run dev:local`) activates a connected domain after 5 seconds.
- **To go live** (one-off, in Cloudflare and env):
  1. Add storefonte.com to Cloudflare. DNS: `A @`, `A *` and `A stores` → server IP, proxied. Wildcard Cloudflare Origin Certificate for `storefonte.com, *.storefonte.com` on the server's nginx, SSL mode Full (strict).
  2. SSL/TLS → Custom Hostnames: enable Cloudflare for SaaS, fallback origin `stores.storefonte.com`.
  3. API token with *SSL and Certificates: Edit* on the zone. Backend env: `STOREFRONT_CF_API_TOKEN`, `STOREFRONT_CF_ZONE_ID`, `STOREFRONT_ROOT_DOMAINS=storefonte.com,dfoldlab.co.uk`. Storefront: `NEXT_PUBLIC_MAIN_DOMAIN=storefonte.com`.
  4. nginx must accept any Host (merchant domains arrive with their own Host header) and send it to the storefront app.
- Not yet: apex proxying for bare domains (Cloudflare Enterprise), the old site's Netlify domain page (`/dashboard/domains`) still serves legacy Firebase sites.

## 7. Backend API additions (summary)

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /public/storefront/:handle` | none | storefront config, theme, nav, published page JSON |
| `GET /public/storefront/:handle/products` (q, category, brand, sort, page, limit, min/max price) | none | catalog |
| `GET /public/storefront/:handle/products/:slug` | none | product + variations + stock |
| `GET /public/storefront/:handle/categories` | none | categories |
| `POST/GET/PATCH /public/storefront/:handle/cart[/:token]` | cart token | server cart |
| `POST /public/storefront/:handle/checkout` | cart token (+ optional shopper JWT) | create order + payment intent |
| `POST /payments/stripe/webhook` (extend) | Stripe sig | mark paid → create sale |
| `POST /public/storefront/:handle/customers/{register,login}` · `GET …/me/orders` | shopper JWT | accounts |
| `GET/PUT /site-builder/storefronts/:id/pages/:pageId` · `POST …/publish` · themes/templates CRUD | merchant JWT | builder persistence |
| `GET /storefront-orders` (merchant) | merchant JWT | online orders in dashboard |

## 8. Site generation & regeneration pricing

**Approach: an AI model assembles the site from a curated section library; there is no self-hosted GPU (RunPod/Vast).**

Generation pipeline (one wizard submit):
1. **Rules engine (free, instant):** niche + wizard answers → template family, section variants, layout density, font pairing; the merchant's colour choice → full palette tokens (shades, contrast‑checked). A random `seed` adds variation.
2. **LLM call (one call, structured JSON output):** picks/orders sections within the registry, fills props (headlines, copy, CTA, FAQ, about text, SEO meta), and suggests image queries. The output is validated against the component schema (zod); invalid output is retried once.
3. **Images:** stock-photo API search or merchant uploads by default; AI image generation is a paid add‑on (API or serverless GPU, billed per image).
4. Saved as a **new draft version**. The live site is never overwritten until the merchant publishes.

Why not RunPod/Vast: you pay GPU hours even when idle and have to run the model yourself, and an open model of comparable quality needs a large GPU. One storefront is roughly 5–15k output tokens of JSON, a few cents to tens of cents through an API. Revisit only at very high volume, or for image generation via *serverless* GPU.

Regeneration scopes & credits:

| Action | Uses AI | Default cost |
|---|---|---|
| Remix (shuffle variants / palette / fonts via rules engine) | no | free, unlimited |
| Rewrite text of one section | yes (small) | 1 credit |
| Regenerate one section | yes | 1 credit |
| Regenerate one page | yes | 3 credits |
| Regenerate whole site | yes | 10 credits |
| AI image | yes | per image |

Locked sections and manual edits are preserved on regenerate; every regenerate is a draft with a compare‑and‑publish step.

Billing configuration (backend, admin‑editable — no code change):
- `ai_pricing_rules` — action, credit cost, enabled.
- Plan entitlements (`subscription_plans.features`): `ai_credits_per_period`, `free_full_generations`, `rollover`.
- `ai_credit_ledger` — grants (plan renewal, purchase, promo), debits (per action, with generation id), and refunds on failure.
- Modes per action: **free** (cost 0), **subscription quota** (debit plan credits), **pay‑as‑you‑go** (Stripe one‑off top‑up packs), or **blocked** on a plan (upsell).
- First generation is always free (onboarding); a hard monthly spend cap per business guards abuse.

## 9. Risks / open questions
- Products need a `slug` and an "online visible" flag — confirm product table fields.
- Multi‑store stock: which store/location fulfils online orders? (default store setting per storefront.)
- Currency per business (UK vs NG) drives payment provider choice (Stripe vs Opay).
- Existing live Firebase sites: migrate vs keep legacy renderer during transition (recommend keep behind host flag until migrated).

#### Phase 4 status (2026-12-08)
Built on branch `feat/storefront-v2-phase0`, committed locally only (not pushed).

Slice 1 done (template gallery, frontend only, no backend changes):
- [x] Registry validator `builder/registry.ts`: `sanitizePage` / `sanitizeTheme` check a page against the Puck config the editor uses (`builder/config.tsx`). Unknown sections and props are dropped, wrong types and values outside a field's options fall back to the section default, text is capped, numbers clamped, lists cut to their max, images must be https (or site-relative) and links safe, ids made unique, at most 40 sections. Custom fields are tagged with the kind of value they edit (`builder/fieldKinds.ts`) so the validator knows how to check them; a test fails if a new custom field has no kind.
- [x] Seven store templates (`builder/templates/library.ts`): Atelier and Street (fashion), Fresh Market (food), Circuit (electronics), Glow (beauty), Nest (home), Essentials (any store). Each has a theme, Home, About and Help & FAQ pages, and header/footer menus. Templates are data; copy avoids prices and currencies so it fits any store.
- [x] Data mapping (`builder/templates/apply.ts`): tokens fill the store name, the merchant's categories (slug, name, link, image) and newest product images. Each template declares category slots (e.g. Women / Men / Accessories); categories are suggested by name, then by product count, and the merchant can change them. A slot with no category shows all products and its menu link is dropped.
- [x] Builder **Templates** tab (`/builder/:id/templates`): niche filter, live thumbnails rendered with the real section components and the merchant's own products, a preview per page, category mapping, and a choice of pages, theme and menus. Applying saves drafts and the theme draft only; nothing changes for shoppers until each page is published. Menus have no draft, so they are only replaced when the merchant ticks it (off by default when the store already has menus).
- [x] Tests: `npm test` in storeFront (node:test, TypeScript via the jiti that ships with the Tailwind toolchain; Node 20+). Covers the validator and every template with and without merchant data.
- [x] Template reviews are placeholders ("Replace this with a real review…", "Customer name"); a test fails if a template ships a made-up customer quote.
- Not done: templates live in code, not in a `storefront_templates` table, so adding one needs a deploy; applying is several requests (theme, each page, menus), not one transaction, so a failure part-way leaves some pages applied (all drafts, so nothing goes live).

Slice 2 done (AI generator v2, frontend + Next route, no backend changes):
- [x] `POST /api/storefront-v2/generate { storefrontId, brief }` (Next route, server side): checks the caller owns the storefront by asking the backend with their token, loads their categories and visible products, and asks Claude (`claude-opus-5-5`, override with `STOREFRONT_AI_MODEL`; needs `ANTHROPIC_API_KEY`) for theme tokens + page JSON. Structured output (`output_config.format` JSON schema) fixes the shape: theme preset/colour/font/corners, pages `/`, `/about`, `/faq`, sections whose `type` is a registry section. Section props travel as a JSON string, because a schema spelling out every section's props compiles to a grammar the API rejects as too large; the props each section takes are listed in the prompt, generated from the registry (`builder/ai/schema.ts`).
- [x] The answer becomes a store template over the merchant's own categories and goes through the same mapping and registry check as the built-in templates, so only known sections with valid props, safe links and https images get through (`builder/ai/generator.ts`). Grids pointing at a category the store doesn't have show all products; menus are built from the store's biggest categories and only the pages written. Testimonials are always replaced with placeholders, and the prompt forbids invented prices, policies and reviews.
- [x] One retry: a missing page, an empty page, an unknown section or props that aren't JSON send the answer back with the problems listed; a second bad answer or a refusal returns a clear error. Server-side fallback on refusal (`fallbacks: "default"`) is on.
- [x] Abuse guard: 10 generations per storefront per hour per server instance (`STOREFRONT_AI_LIMIT_PER_HOUR`). Not billing.
- [x] Builder Templates tab: **Design with AI** form (what you sell, type of store, style, optional brand colour, pages). The design opens in the same preview-and-apply dialog as templates, with **Try another design**; applying saves drafts only.
- [x] Tests (mocked model): schema strictness and size, brief validation, conversion, retry, give-up and refusal paths. Checked once against the real API in the browser.
- Not done: AI credits and pricing rules (section 8: `ai_pricing_rules`, `ai_credit_ledger`, plan entitlements) are not built, so generation is free and only rate limited; regenerating one section or rewriting one section's text; stock-photo search for images (images come from the merchant's products and categories only). The installed `@anthropic-ai/sdk` (0.71) predates typed `output_config`, so the route casts the request; upgrading the SDK removes the cast.

Slice 3 done (legacy Firebase sites to v2, frontend only, no backend changes):
- [x] Converter `builder/migrate/legacy.ts`: reads each old page's HTML (`user_storefronts/{subdomain}.pages[pageType].html`) block by block and rebuilds it from registry sections: Hero, RichText, ImageWithText, Features, CallToAction, Faq, ProductGrid and CategoryGrid. It keeps the words, safe links and https images. Product and category placeholders, or baked-in dummy products, become live grids. Scripts, menus, header, footer, forms and buttons are dropped. It handles the real wizard layouts: blocks marked `data-block-type` mixed with unmarked sections, and sections wrapping several others. Checked against a real old site.
- [x] Pages: homepage → `/`, about → `/about`, contact → `/contact`, faq → `/faq`, testimonial → `/reviews`, and other content pages keep their name. Products, product detail, categories, cart, checkout, account and search pages are not converted, because v2 stores have them built in. The old theme becomes a preset (from its design feel), its colour and font. Menus link only the pages that were converted.
- [x] Old AI-written reviews are never copied: reviews sections become placeholders. They are detected by markup or by heading ("What our customers say").
- [x] Builder **Templates** tab: a **Bring over your current site** card appears when the merchant has old sites. It picks the site on the store's address, or the one named in `?legacy=`. It offers:
  - **Convert my current site**: opens the same preview-and-apply dialog, saving drafts only.
  - **Redesign it with AI**: fills the AI form from what the old site says and its business niche.
- [x] Store list (`/builder`): old sites without a v2 store get **Move to the new builder**. It creates a v2 store on the same address (handle = subdomain) and opens Templates with the site selected.
- [x] Tests: block detection, mixed layouts, theme mapping, page mapping, registry check of the result, no copied reviews, the AI brief, and niche mapping.
- Cutover: the renderer already prefers a published v2 page over the old HTML, so the old site stays live until the merchant publishes the new home page; other old pages keep working until their v2 page is published. Firestore data is never changed or deleted. A custom domain stays where it is (moving domains is Phase 5).
- Not done: contact forms and embedded maps from old pages are not converted (v2 has no form section yet); there is no bulk migration job; the old site is not marked as migrated in Firestore.
