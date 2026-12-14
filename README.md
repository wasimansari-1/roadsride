# RoadsRide Store

Online store for RoadsRide car and bike accessories, with an admin panel.
Built with Next.js 16 (JavaScript), Tailwind CSS 4 and MongoDB. Made to deploy on Vercel.

## Features

**Store** (one page, hash-based navigation: `/#/shop`, `/#/product/<slug>`, ...)
- Home, shop with categories, search and sorting, product pages with gallery and pack options
- Cart (saved in the browser), checkout with Cash on Delivery, coupon codes
- Order tracking by mobile number, contact form, newsletter, WhatsApp button
- Shipping, returns, privacy and terms pages

**Admin panel** at `/admin`
- Dashboard: sales, today's orders, pending orders, 30-day chart, top products, low stock
- Orders: filter by status, search, update status, courier and tracking number, print invoice, call or WhatsApp the customer, export CSV. Cancelling or returning an order puts the stock back.
- Products: add, edit, delete, upload images, pack options, specs, stock, featured, show/hide
- Customers (built from orders), coupons, contact messages, newsletter subscribers
- Settings: phone, WhatsApp, email, address, delivery charge, free-delivery limit, categories, social links, announcement bar, pause orders

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000 for the store and http://localhost:3000/admin for the admin panel.
On first run, the 5 RoadsRide products are added to the database automatically.

## Environment variables

| Name | What it is |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_DB` | Database name (default `roadsride`) |
| `ADMIN_USERNAME` | Admin login username |
| `ADMIN_PASSWORD` | Admin login password (use a strong one) |
| `AUTH_SECRET` | Long random string used to sign admin sessions |
| `PAYU_KEY` | PayU merchant key (Dashboard → Developer → Key & Salt) |
| `PAYU_SALT` | PayU salt v2. Secret: never commit it |
| `PAYU_MODE` | `live` (default) or `test` |
| `SITE_URL` | Optional, e.g. `https://roadsride.in`: the address PayU returns customers to |

## Deploy on Vercel

1. Push this folder to a GitHub repository (`.env.local` is ignored and will not be uploaded).
2. On vercel.com, click **Add New → Project** and import the repository. Framework: Next.js (auto-detected).
3. In **Settings → Environment Variables**, add the 5 variables above.
4. In MongoDB Atlas, go to **Network Access** and allow `0.0.0.0/0` (Vercel does not have fixed IPs).
5. Deploy, then add the `roadsride.in` domain under **Settings → Domains**.

## Why it stays fast with many visitors

- The store page is pre-built and served from Vercel's CDN. Visitors do not hit the database when browsing; product data is included in the page.
- When you change a product or setting in the admin panel, the page is rebuilt in the background within seconds.
- Only checkout, tracking, contact and admin call the server. They share one pooled MongoDB connection per server instance and use indexed queries.
- Images are resized and served as AVIF/WebP. Admin uploads are compressed in the browser before upload and cached by the CDN forever.
- Pages other than Home, and the whole admin panel, load only when opened.
- Stock is reserved with atomic updates, so two people cannot buy the last piece at the same time.
- Forms and login are rate-limited.

## Online payment (PayU)

1. Set `PAYU_KEY` and `PAYU_SALT` in Vercel → Settings → Environment Variables and redeploy.
2. In PayU Dashboard → Webhooks, add `https://<your-domain>/api/payu/webhook` for successful and failed payments.
3. Admin → Settings → Online payment: turn on online payment, an optional prepaid discount, and the optional COD booking amount.

Every PayU response is checked with the SHA-512 reverse hash and the expected amount before an order is marked paid.
Unpaid online orders wait as "Awaiting payment" for 30 minutes, then are cancelled and their stock is released.
