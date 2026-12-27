import { Link } from "react-router";
import { api } from "../app/api";
import type { Notice } from "../app/types";
import { useNews } from "../app/useNews";
import DateInput from "../components/DateInput";
import { Badge, Card, DownloadButton, Load, methodTexts, NewTag, OrderBadge, PageHead, Pager, PaymentBadge, SearchBox, Table, Tabs, useFilters } from "../components/ui";
import { dayTime, rupees } from "../lib/format";

const views = [
  ["", "All"], ["pack", "To pack"], ["ship", "To ship"], ["waiting", "Waiting for stock"], ["payment", "Waiting for payment"],
  ["transit", "On the way"], ["delivered", "Delivered"], ["refund", "Refund due"], ["closed", "Cancelled & returned"],
] as const;

/** The tab where the order of a message is now. */
const viewOf = ({ type, body }: Notice) =>
  ({
    order_cancelled: "closed", order_ready: "pack", stock_shortage: "waiting",
    new_order: body.includes("waiting for payment") ? "payment" : body.includes("waiting for stock") ? "waiting" : "pack",
  })[type];

export default function OrdersPage() {
  const news = useNews();
  const newViews = new Set(news.list.map(viewOf));
  const { get, page, set } = useFilters();
  const filters = { q: get("q"), view: get("view"), from: get("from"), to: get("to") };
  const query = api.useOrdersQuery({ ...filters, page });
  const { items = [], meta } = query.data ?? {};
  const search = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return (
    <>
      <PageHead title="Orders">
        <DownloadButton url={`/orders/export?${search}`} name="orders" />
      </PageHead>
      <Card>
        <div className="flex flex-col gap-3 border-b border-sand p-3">
          <Tabs
            value={filters.view}
            onChange={(view) => set({ view })}
            options={views.map(([value, label]) => ({ value, label, count: value ? meta?.counts?.[value] : undefined, isNew: newViews.has(value) && Boolean(meta?.counts?.[value]) }))}
          />
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={filters.q} onChange={(q) => set({ q })} placeholder="Number, name, phone, email" />
            <DateInput placeholder="From" value={filters.from} max={filters.to} other={filters.to} onChange={(from) => set({ from })} className="w-39! rounded-full!" />
            <span className="text-umber">to</span>
            <DateInput placeholder="To" value={filters.to} min={filters.from} other={filters.from} onChange={(to) => set({ to })} className="w-39! rounded-full!" />
          </div>
        </div>
        <Load query={query} empty={!items.length && "No orders found"}>
          <Table columns={["Order", "Customer", "Status", "Payment", { label: "Packs", right: true }, { label: "Total", right: true }, { label: "Placed", right: true }]}>
            {items.map((order) => (
              <tr key={order.id} className="hover:bg-linen">
                <td>
                  <Link to={`/orders/${order.id}`} className="font-bold hover:underline">
                    {order.number}
                  </Link>
                  {news.of(`/orders/${order.id}`) && <NewTag />}
                </td>
                <td>
                  {order.customer}
                  <span className="block text-xs text-umber">
                    {order.city} · {order.phone}
                  </span>
                </td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <OrderBadge status={order.status} title={order.statusTitle} />
                    {order.isWaiting && <Badge tone="amber">Waiting for stock</Badge>}
                    {order.isReplacement && <Badge>Replacement</Badge>}
                  </span>
                </td>
                <td>
                  <PaymentBadge status={order.paymentStatus} />
                  <span className="block text-xs text-umber">{methodTexts[order.paymentMethod]}</span>
                </td>
                <td className="text-right tabular-nums">{order.packs}</td>
                <td className="text-right font-semibold tabular-nums">{rupees(order.total)}</td>
                <td className="text-right whitespace-nowrap text-umber">{dayTime(order.createdAt)}</td>
              </tr>
            ))}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
    </>
  );
}
