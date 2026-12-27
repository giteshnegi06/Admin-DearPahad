import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import type { Dashboard } from "../app/types";
import { Card, Load, OrderBadge, PageHead, Select, Table } from "../components/ui";
import { ago, plural, rupees } from "../lib/format";

export default function DashboardPage() {
  const [days, setDays] = useState(30);
  const query = api.useDashboardQuery(days);
  const { data } = query;
  return (
    <>
      <PageHead title="Overview">
        <Select aria-label="Period" value={days} onChange={(event) => setDays(Number(event.target.value))} className="w-36!">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </Select>
      </PageHead>
      <Load query={query}>{data && <Content data={data} days={days} />}</Load>
    </>
  );
}

function Content({ data: { orders, stock, openReturns, sales, topProducts, recentOrders }, days }: { data: Dashboard; days: number }) {
  const tasks = [
    { count: orders.pack, text: "to pack", to: "/orders?view=pack" },
    { count: orders.ship, text: "to hand to the courier", to: "/orders?view=ship" },
    { count: orders.waiting, text: "waiting for stock", to: "/orders?view=waiting" },
    { count: orders.payment, text: "waiting for payment", to: "/orders?view=payment" },
    { count: orders.refund, text: "refunds to pay", to: "/orders?view=refund" },
    { count: openReturns, text: "reports to answer", to: "/returns" },
    { count: stock.low, text: "low in stock", to: "/inventory?view=low" },
    { count: stock.out, text: "out of stock", to: "/inventory?view=out" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <Card title="To do">
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-b-xl bg-sand md:grid-cols-4">
          {tasks.map(({ count, text, to }) => (
            <li key={to} className="bg-white">
              <Link to={to} className={`block h-full px-4 py-3 hover:bg-linen ${count ? "" : "text-umber"}`}>
                <span className="block text-2xl font-extrabold tabular-nums">{count}</span>
                {text}
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <Card title={`Sales, last ${days} days`}>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 px-4 pt-4">
            {(
              [
                ["Today", sales.today],
                ["Last 7 days", sales.week],
                ...(days === 7 ? [] : [[`Last ${days} days`, sales.period] as const]),
              ] as const
            ).map(([label, { orders: count, revenue }]) => (
              <div key={label}>
                <dt className="text-umber">{label}</dt>
                <dd>
                  <span className="text-xl font-extrabold">{rupees(revenue)}</span> <span className="text-umber">{plural(count, "order")}</span>
                </dd>
              </div>
            ))}
          </dl>
          <SalesChart days={sales.days} />
        </Card>
        <Card title="Best sellers">
          {topProducts.length ? (
            <ol>
              {topProducts.map(({ name, size, packs, revenue }) => (
                <li key={name + size} className="flex justify-between gap-3 border-b border-sand px-4 py-2.5 last:border-0">
                  <span>
                    <strong>{name}</strong> <span className="text-umber">{size}</span>
                  </span>
                  <span className="text-right whitespace-nowrap">
                    {plural(packs, "pack")}
                    <span className="block text-xs text-umber">{rupees(revenue)}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-4 py-10 text-center text-umber">No sales in this time</p>
          )}
          <p className="border-t border-sand px-4 py-2.5 text-umber">Stock on the shelf is worth {rupees(stock.value)}</p>
        </Card>
      </div>

      <Card title="Newest orders" action={<Link to="/orders" className="font-semibold hover:underline">All orders</Link>}>
        {recentOrders.length ? (
          <Table columns={["Order", "Customer", "Status", { label: "Total", right: true }, { label: "Placed", right: true }]}>
            {recentOrders.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link to={`/orders/${order.id}`} className="font-semibold hover:underline">
                    {order.number}
                  </Link>
                </td>
                <td>{order.customer}</td>
                <td>
                  <OrderBadge status={order.status} title={order.statusTitle} />
                </td>
                <td className="text-right tabular-nums">{rupees(order.total)}</td>
                <td className="text-right whitespace-nowrap text-umber">{ago(order.createdAt)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="px-4 py-10 text-center text-umber">Orders appear here as soon as customers place them.</p>
        )}
      </Card>
    </div>
  );
}

const dayName = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
/** Rounds up to a number that is easy to read on the axis. */
function niceTop(value: number) {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return [1, 2, 4, 5, 10].map((factor) => factor * step).find((top) => top >= value)!;
}

function SalesChart({ days }: { days: Dashboard["sales"]["days"] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...days.map(({ revenue }) => revenue));
  if (!highest) return <p className="px-4 py-16 text-center text-umber">No sales in this time</p>;
  const top = niceTop(highest);
  const chosen = active === null ? null : days[active];
  return (
    <figure className="p-4" aria-label="Sales per day">
      <div className="relative ml-14 h-48" onPointerLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="absolute inset-x-0 border-t border-sand" style={{ bottom: `${part * 100}%` }}>
            <span className="absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-umber">{rupees(top * part)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex">
          {days.map(({ day, revenue }, index) => (
            <div key={day} className="flex h-full flex-1 items-end justify-center px-px" onPointerEnter={() => setActive(index)}>
              <div
                className={`w-full max-w-6 rounded-t ${active === index ? "bg-forest" : "bg-[#5d7a4a]"}`}
                style={{ height: revenue ? `max(${(revenue / top) * 100}%, 2px)` : 0 }}
              />
            </div>
          ))}
        </div>
        {chosen && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-sand bg-white px-3 py-2 whitespace-nowrap shadow-lg"
            style={active < days.length / 2 ? { left: `${((active + 1) / days.length) * 100}%` } : { right: `${(1 - active / days.length) * 100}%` }}
          >
            <strong className="block">{rupees(chosen.revenue)}</strong>
            <span className="text-umber">
              {dayName(chosen.day)} · {plural(chosen.orders, "order")}
            </span>
          </div>
        )}
      </div>
      <div className="mt-2 ml-14 flex justify-between text-xs text-umber">
        <span>{dayName(days[0]!.day)}</span>
        <span>{dayName(days[Math.floor(days.length / 2)]!.day)}</span>
        <span>Today</span>
      </div>
      <details className="mt-3">
        <summary className="text-umber hover:text-ink">Show as table</summary>
        <div className="max-h-60 overflow-y-auto">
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
