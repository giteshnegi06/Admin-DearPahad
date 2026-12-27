import { ArrowUpRight, Boxes, LayoutGrid, MessageSquareWarning, PackageX, ShoppingBag, TriangleAlert, Undo2 } from "lucide-react";
import { type CSSProperties, type PointerEvent, type ReactNode, useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import type { Dashboard, StockRow } from "../app/types";
import { Card, Load, OrderBadge, PageHead, Table, Tabs, Thumb } from "../components/ui";
import { ago, byProduct, picture, plural, rupees } from "../lib/format";

const periods = [7, 30, 90].map((days) => ({ value: String(days), label: `${days} days` }));

export default function DashboardPage() {
  const [days, setDays] = useState(30);
  const query = api.useDashboardQuery(days);
  const { data } = query;
  return (
    <>
      <PageHead title="Overview">
        <Tabs value={String(days)} onChange={(value) => setDays(Number(value))} options={periods} />
      </PageHead>
      <Load query={query}>{data && <Content data={data} days={days} />}</Load>
    </>
  );
}

function Content({ data, days }: { data: Dashboard; days: number }) {
  // Sales know only the name of a product. Its picture and page come from the product list.
  const { data: products } = api.useProductsQuery({ limit: 100 });
  const productOf = (name: string) => products?.items.find((product) => product.name === name);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
      {data.stock.low + data.stock.out > 0 && <StockAlert stock={data.stock} />}
      <OrderSteps orders={data.orders} />
      <Sales sales={data.sales} days={days} />
      <BestSeller top={data.topProducts[0]} days={days} productOf={productOf} />
      <NewestOrders orders={data.recentOrders} />
      <Shelf data={data} productOf={productOf} />
    </div>
  );
}
type ProductOf = (name: string) => { id: string; image: string | null } | undefined;

const CardLink = ({ to, label }: { to: string; label: string }) => (
  <Link to={to} aria-label={label} title={label} className="flex size-9 shrink-0 items-center justify-center rounded-full border border-sand bg-white/70 transition-colors hover:bg-forest hover:text-white">
    <ArrowUpRight className="size-4" />
  </Link>
);

/** Names the packs that run out: first those on sale, and of them the ones with the least stock. */
function StockAlert({ stock: { low, out } }: { stock: Dashboard["stock"] }) {
  const { data: empty } = api.useStockQuery({ view: "out", limit: 50 }, { skip: !out });
  const { data: few } = api.useStockQuery({ view: "low", limit: 50 }, { skip: !low });
  const isPaused = (row: StockRow) => Number(row.productStatus !== "active");
  const products = byProduct([...(out ? (empty?.items ?? []) : []), ...(low ? (few?.items ?? []) : [])]
    .sort((a, b) => isPaused(a) - isPaused(b) || a.available - b.available))
    .slice(0, 6);
  return (
    <section aria-label="Stock alert" className="glass flex flex-col gap-3 rounded-3xl border-rust/35! p-3 md:col-span-2 xl:col-span-12">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rust text-white">
          <TriangleAlert className="size-5" />
        </span>
        <div className="mr-auto leading-tight">
          <h2 className="font-serif text-xl leading-tight font-bold">Stock alert</h2>
          <p className="text-umber">{[out && `${out} sold out`, low && `${low} running low`].filter(Boolean).join(" · ")}</p>
        </div>
        {([["out", out, "All sold out"], ["low", low, "All running low"]] as const).map(
          ([view, count, label]) =>
            count > 0 && (
              <Link key={view} to={`/inventory?view=${view}`} className="flex h-10 items-center gap-1.5 rounded-full border border-sand bg-white/80 px-4.5 font-semibold transition-colors hover:bg-forest hover:text-white">
                {label} <ArrowUpRight className="size-4" />
              </Link>
            ),
        )}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,235px),1fr))] gap-2">
        {products.map((sizes) => {
          const row = sizes[0]!;
          return (
              <li key={row.productId}>
                <Link to={`/inventory?q=${encodeURIComponent(row.name)}`} className="flex h-full items-center gap-3 rounded-[20px] bg-white/70 p-2 pr-3.5 transition-colors hover:bg-white">
                  <Thumb src={row.image} className="size-12" />
                  <span className="min-w-0 flex-1 leading-snug">
                    <strong className="block truncate">{row.name}</strong>
                    {row.productStatus !== "active" && <span className="block truncate text-xs text-umber">{row.productStatus}</span>}
                  </span>
                  <span className="grid shrink-0 grid-cols-[auto_auto] gap-x-2.5 text-right leading-snug whitespace-nowrap">
                    {sizes.map(({ variantId, size, available, lowStockThreshold }) => (
                      <span key={variantId} title={`Alert at ${lowStockThreshold}`} className="col-span-2 grid grid-cols-subgrid">
                        <span className="text-umber">{size}</span>
                        <strong className="text-rust">{available ? `${available} left` : "Sold out"}</strong>
                      </span>
                    ))}
                  </span>
                </Link>
              </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every open order is in one of these steps. The further right the bar, the closer it is to the customer. */
const steps = [
  { key: "payment", name: "Payment", text: "to be paid" },
  { key: "waiting", name: "Stock", text: "no stock yet" },
  { key: "pack", name: "Packing", text: "to pack" },
  { key: "ship", name: "Courier", text: "to hand over" },
  { key: "transit", name: "Delivery", text: "on the way" },
] as const;

function OrderSteps({ orders }: { orders: Dashboard["orders"] }) {
  const open = steps.reduce((sum, { key }) => sum + orders[key], 0);
  return (
    <section className="flex flex-col rounded-3xl bg-white/35 p-5 md:col-span-2 xl:col-span-5" aria-label="Open orders by step">
      <div className="flex items-end justify-between gap-3 border-b border-forest/40 pb-3">
        <h2 className="font-serif text-2xl leading-tight font-bold">Open orders</h2>
        <p className="text-umber">{open ? `${plural(open, "order")} in progress` : "Nothing is waiting"}</p>
      </div>
      <ol className="relative mt-4 flex flex-1 flex-col justify-between gap-2.5">
        <li aria-hidden className="absolute inset-y-0 right-0 left-16 flex sm:left-20 justify-between">
          {[0, 1, 2, 3, 4, 5].map((line) => (
            <span key={line} className="border-l border-dashed border-forest/20" />
          ))}
        </li>
        {steps.map(({ key, name, text }, index) => (
          <li key={key} className="relative flex items-center">
            <span className="w-16 shrink-0 font-semibold sm:w-20">{name}</span>
            <span className="flex-1">
              <Link
                to={`/orders?view=${key}`}
                style={{ "--step": index } as CSSProperties}
                className={`ml-[calc(var(--step)*6%)] flex h-11 w-[76%] items-center gap-2.5 max-sm:text-[13px] sm:ml-[calc(var(--step)*9.5%)] sm:w-[62%] rounded-full pr-4 pl-1.5 whitespace-nowrap transition-colors ${orders[key] ? "bg-forest text-white shadow-[0_8px_20px_rgb(27_46_33/0.22)] hover:bg-moss" : "border border-forest/25 bg-white/70 text-umber hover:bg-white"}`}
              >
                <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 font-bold tabular-nums ${orders[key] ? "bg-ivory text-forest" : "bg-forest/7"}`}>
                  {orders[key]}
                </span>
                <span className="truncate font-semibold">{text}</span>
              </Link>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Sales({ sales, days }: { sales: Dashboard["sales"]; days: number }) {
  return (
    <Card className="flex flex-col p-5 xl:col-span-4">
      <h2 className="font-serif text-xl leading-tight font-bold">Sales</h2>
      <p className="mt-1 text-umber">
        Last {days} days · {plural(sales.period.orders, "order")}
      </p>
      <p className="text-3xl font-bold tracking-tight">{rupees(sales.period.revenue)}</p>
      <SalesChart days={sales.days} />
      <dl className="mt-auto divide-y divide-sand border-t border-sand">
        {([["Today", sales.today], ["Last 7 days", sales.week]] as const).map(([label, { orders, revenue }]) => (
          <div key={label} className="flex justify-between gap-3 py-2">
            <dt className="text-umber">
              {label} · {plural(orders, "order")}
            </dt>
            <dd className="font-bold tabular-nums">{rupees(revenue)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** The product that sold most, in front of the mountains of the shop's first page. */
function BestSeller({ top, days, productOf }: { top: Dashboard["topProducts"][number] | undefined; days: number; productOf: ProductOf }) {
  const product = top && productOf(top.name);
  return (
    <section
      aria-label="Best seller"
      className="relative isolate flex min-h-80 flex-col overflow-hidden rounded-3xl bg-forest bg-[url(/peaks.webp)] bg-cover bg-[70%_center] p-5 text-white shadow-[0_12px_36px_rgb(43_30_23/0.2)] before:absolute before:inset-0 before:-z-1 before:bg-linear-to-b before:from-forest/55 before:via-forest/5 before:via-45% before:to-forest/95 xl:col-span-3"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-serif text-xl leading-tight font-bold">Best seller</h2>
        {product && (
          <Link to={`/products/${product.id}`} aria-label={`Open ${top.name}`} className="flex size-9 items-center justify-center rounded-full border border-white/50 bg-white/15 backdrop-blur-md transition-colors hover:bg-white hover:text-forest">
            <ArrowUpRight className="size-4" />
          </Link>
        )}
      </div>
      <div className="relative min-h-36 flex-1">
        {product?.image && <img src={picture(product.image)} alt="" className="absolute inset-0 size-full object-contain py-2 drop-shadow-[0_14px_18px_rgb(0_0_0/0.4)]" />}
      </div>
      {top ? (
        <>
          <p className="font-serif text-2xl leading-tight font-semibold">{top.name}</p>
          <p className="mt-2 flex justify-between gap-2 border-t border-white/30 pt-2">
            <span>
              {top.size} · {plural(top.packs, "pack")}
            </span>
            <strong className="tabular-nums">{rupees(top.revenue)}</strong>
          </p>
        </>
      ) : (
        <p>No sales in the last {days} days</p>
      )}
    </section>
  );
}

function NewestOrders({ orders }: { orders: Dashboard["recentOrders"] }) {
  return (
    <Card title="Newest orders" action={<CardLink to="/orders" label="All orders" />} className="md:col-span-2 xl:col-span-4">
      {orders.length ? (
        <ul className="flex flex-col gap-2 p-3">
          {orders.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`} className="flex items-center gap-3 rounded-[22px] border border-forest/20 bg-white/50 px-4 py-2 transition-colors hover:border-forest hover:bg-white">
                <span className="min-w-0 flex-1 leading-snug">
                  <strong className="block truncate">{order.customer}</strong>
                  <span className="block truncate text-xs text-umber">
                    {order.number} · {ago(order.createdAt)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="font-bold tabular-nums">{rupees(order.total)}</span>
                  <OrderBadge status={order.status} title={order.statusTitle} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-10 text-center text-umber">Orders appear here as soon as customers place them.</p>
      )}
    </Card>
  );
}

/** What needs an answer, and on dark what sells and how many orders came in. */
function Shelf({ data: { stock, orders, openReturns, topProducts, sales }, productOf }: { data: Dashboard; productOf: ProductOf }) {
  const facts = [
    { icon: Boxes, count: stock.low, text: "Low in stock", to: "/inventory?view=low" },
    { icon: PackageX, count: stock.out, text: "Out of stock", to: "/inventory?view=out" },
    { icon: MessageSquareWarning, count: openReturns, text: "Reports to answer", to: "/returns" },
    { icon: Undo2, count: orders.refund, text: "Refunds to pay", to: "/orders?view=refund" },
  ];
  const most = Math.max(...topProducts.map(({ packs }) => packs));
  const average = Math.round(sales.period.revenue / Math.max(sales.period.orders, 1));
  return (
    <section aria-label="Stock and sales" className="glass flex flex-col gap-3 rounded-3xl p-3 md:col-span-2 xl:col-span-8">
      <ul className="grid grid-cols-2 gap-1 lg:grid-cols-4">
        {facts.map(({ icon: Icon, count, text, to }) => (
          <li key={to}>
            <Link to={to} className="flex h-full items-center gap-2.5 rounded-full p-1.5 pr-3 transition-colors hover:bg-white">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${count ? "bg-rust text-white" : "bg-forest/7 text-umber"}`}>
                <Icon className="size-4.5" strokeWidth={1.75} />
              </span>
              <span className="leading-tight">
                <strong className="block text-lg leading-none tabular-nums">{count}</strong>
                <span className="text-xs text-umber">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="relative isolate grid flex-1 gap-x-10 gap-y-7 overflow-hidden rounded-[20px] bg-forest p-5 text-white before:absolute before:inset-0 before:-z-1 before:bg-[url(/ridge.webp)] before:bg-cover before:bg-bottom before:opacity-12 before:[mask-image:linear-gradient(to_top,black,transparent_70%)] md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col">
          <DarkTitle title="What sells" note={`Last ${sales.days.length} days`} />
          {topProducts.length ? (
            <ol className="mt-4 flex flex-col gap-3.5">
              {topProducts.map(({ name, size, packs, revenue }) => (
                <li key={name + size} className="flex items-center gap-3">
                  <Thumb src={productOf(name)?.image ?? null} className="size-11 bg-white/12!" />
                  <div className="min-w-0 flex-1">
                    <p className="flex justify-between gap-3">
                      <span className="flex min-w-0 gap-1">
                        <strong className="truncate">{name}</strong> <span className="shrink-0 text-white/75">{size}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {plural(packs, "pack")} <span className="text-white/75">· {rupees(revenue)}</span>
                      </span>
                    </p>
                    <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-white/18">
                      <span className="block h-full rounded-full bg-[#e9b872]" style={{ width: `${(packs / most) * 100}%` }} />
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-white/75">No sales in this time</p>
          )}
          <dl className="mt-auto grid grid-cols-2 gap-2 pt-6">
            {[
              { icon: ShoppingBag, name: "Average order", amount: average },
              { icon: LayoutGrid, name: "Stock value", amount: stock.value },
            ].map(({ icon: Icon, name, amount }) => (
              <div key={name} className="rounded-2xl bg-white/9 px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs text-white/75">
                  <Icon className="size-3.5" /> {name}
                </dt>
                <dd className="mt-0.5 text-lg leading-tight font-bold tabular-nums">{rupees(amount)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <WeekChart days={sales.days.slice(-7)} />
      </div>
    </section>
  );
}

type Day = Dashboard["sales"]["days"][number];
const dayName = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const weekday = (day: string) => new Date(day).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });
/** Rounds up to a number that is easy to read on the axis. */
function niceTop(value: number) {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return [1, 2, 4, 5, 10].map((factor) => factor * step).find((top) => top >= value)!;
}

const DarkTitle = ({ title, note }: { title: string; note: string }) => (
  <div className="flex items-baseline justify-between gap-3">
    <h2 className="font-serif text-xl leading-tight font-bold">{title}</h2>
    <p className="text-xs text-white/75">{note}</p>
  </div>
);

/** Orders per day. The pale track shows the full height, so a quiet day does not look like a gap. */
function WeekChart({ days }: { days: Day[] }) {
  const most = Math.max(...days.map(({ orders }) => orders), 1);
  const total = days.reduce((sum, { orders }) => sum + orders, 0);
  return (
    <section aria-label="Orders this week" className="flex flex-col">
      <DarkTitle title="Orders this week" note={plural(total, "order")} />
      <ol className="mt-4 flex min-h-44 flex-1 gap-2">
        {days.map(({ day, orders }, index) => {
          const isToday = index === days.length - 1;
          return (
            <li key={day} className="flex flex-1 flex-col items-center gap-1.5 text-xs">
              <span className={`tabular-nums ${orders ? "font-bold" : "text-white/60"}`}>{orders}</span>
              <span aria-hidden className="flex w-full max-w-9 flex-1 items-end overflow-hidden rounded-xl bg-white/9">
                <span className={`w-full rounded-xl ${isToday ? "bg-[#e9b872]" : "bg-ivory"}`} style={{ height: `${(orders / most) * 100}%` }} />
              </span>
              <span className={isToday ? "font-bold" : "text-white/75"}>{isToday ? "Today" : weekday(day)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const Tip = ({ children, left, flip }: { children: ReactNode; left: number; flip: boolean }) => (
  <div
    className="pointer-events-none absolute -top-2 z-10 rounded-xl border border-sand bg-[#fdfbf6] px-3 py-1.5 whitespace-nowrap shadow-lg"
    style={flip ? { right: `calc(${100 - left}% + 10px)` } : { left: `calc(${left}% + 10px)` }}
  >
    {children}
  </div>
);

function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...days.map(({ revenue }) => revenue));
  if (!highest) return <p className="py-12 text-center text-umber">No sales in this time</p>;
  const top = niceTop(highest);
  const x = (index: number) => (index / (days.length - 1)) * 100;
  const y = (revenue: number) => 100 - (revenue / top) * 100;
  const line = days.map(({ revenue }, index) => `${index ? "L" : "M"}${x(index).toFixed(2)} ${y(revenue).toFixed(2)}`).join("");
  const chosen = active === null ? undefined : days[active];
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.round(((event.clientX - left) / width) * (days.length - 1));
    setActive(Math.min(Math.max(index, 0), days.length - 1));
  };
  return (
    <figure className="mt-4 mb-3" aria-label="Sales per day">
      <div className="relative h-32 touch-pan-y" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="absolute inset-x-0 border-t border-sand" style={{ bottom: `${part * 100}%` }}>
            {part > 0 && <span className="absolute left-0 text-[11px] text-umber">{rupees(top * part)}</span>}
          </div>
        ))}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="sales-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-moss)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--color-moss)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L100 100L0 100Z`} fill="url(#sales-area)" />
          <path d={line} fill="none" stroke="var(--color-moss)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {chosen && active !== null && (
          <>
            <span className="pointer-events-none absolute inset-y-0 border-l border-forest/40" style={{ left: `${x(active)}%` }} />
            <span
              className="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-white bg-moss"
              style={{ left: `${x(active)}%`, top: `${y(chosen.revenue)}%` }}
            />
            <Tip left={x(active)} flip={active > days.length / 2}>
              <strong className="block">{rupees(chosen.revenue)}</strong>
              <span className="text-umber">
                {dayName(chosen.day)} · {plural(chosen.orders, "order")}
              </span>
            </Tip>
          </>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-umber">
        <span>{dayName(days[0]!.day)}</span>
        <span>{dayName(days[Math.floor(days.length / 2)]!.day)}</span>
        <span>Today</span>
      </div>
      <details className="mt-2">
        <summary className="text-umber hover:text-ink">Show as table</summary>
        <div className="mt-1 max-h-60 overflow-y-auto">
          <Table columns={["Day", { label: "Orders", right: true }, { label: "Sales", right: true }]}>
            {[...days].reverse().map(({ day, orders, revenue }) => (
              <tr key={day}>
                <td>{dayName(day)}</td>
                <td className="text-right">{orders}</td>
                <td className="text-right">{rupees(revenue)}</td>
              </tr>
            ))}
          </Table>
        </div>
      </details>
    </figure>
  );
}
