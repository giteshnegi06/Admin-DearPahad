# Dear Pahad admin panel

React, Redux Toolkit Query and Tailwind. Open pages ask every few seconds what has changed.

## Start

Start the backend first, then:

```bash
npm install
npm run dev
```

Open http://localhost:4100. The first login is `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the backend's `.env`. Change the password under Settings, My account. There you can also set a username to sign in with.

## Pages

| Page | What for |
|---|---|
| Overview | What to do today, sales, best sellers |
| Orders | Pack, ship, deliver, cancel, payments, refunds, packing slip, CSV |
| Inventory | Receive, count and remove stock; low stock, backorder and pre-order; history |
| Products, Categories | Texts, prices, sizes, pictures, search engine texts |
| Returns | Answer reports with a replacement or refund |
| Customers | Orders and addresses, block |
| Notifications | New orders, low stock, reports; message to all customers |
| Settings | Delivery, payment, PIN codes, staff, activity log |

## Everyday work

**New stock arrives:** Inventory, Receive delivery. Orders that were waiting move to "To pack".

**Sell before stock arrives:** Inventory, settings symbol of the size, choose Backorder or Pre-order and set a date.

**Roles:** Staff do the daily work. Only admins change settings, manage staff and message all customers.

## For production

Set `VITE_API_URL` and `VITE_STORE_URL`, run `npm run build`, and serve `dist/` with every unknown address answered by `index.html`. Add its address to `ADMIN_ORIGINS` in the backend.
