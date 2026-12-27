import type { ReactNode } from "react";
import { api } from "../app/api";
import type { Order } from "../app/types";
import { day, picture, plural, rupees, storeUrl } from "../lib/format";
import { methodTexts } from "./ui";

/** Prints the slip of the open order. A PDF gets the order number as its name. */
export function printSlip({ number }: Order) {
  const { title } = document;
  document.title = `Packing slip ${number}`;
  addEventListener("afterprint", () => (document.title = title), { once: true });
  print();
}

const Label = ({ children }: { children: ReactNode }) => <p className="mb-1 text-[11px] font-bold tracking-wider text-umber uppercase">{children}</p>;
const Lines = ({ lines }: { lines: (string | null | undefined)[] }) =>
  lines.filter(Boolean).map((line, index) => (
    <span key={index} className="block">{line}</span>
  ));
const Row = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 py-0.5">
    <dt className="text-umber">{name}</dt>
    <dd className="text-right font-semibold">{children}</dd>
  </div>
);

/** One A4 page for the parcel, shown only on paper. Longer orders go on to the next page. */
export default function PackingSlip({ order }: { order: Order }) {
  const { data: settings } = api.useSettingsQuery();
  const { address, items } = order;
  const care = settings?.customerCare;
  const packs = items.reduce((sum, { quantity }) => sum + quantity, 0);
  const collect = order.paymentMethod === "cod" && order.paymentStatus === "pending" ? order.total : 0;
  return (
    <article className="slip print-only text-[13px] leading-normal text-black">
      <header className="flex items-end justify-between border-b-2 border-forest pb-4">
        <img src="/logo-primary-hd.svg" alt="Dear Pahad" className="h-11" />
        <h1 className="font-serif text-3xl leading-none font-bold">Packing slip</h1>
      </header>

      <div className="mt-5 grid grid-cols-[1.35fr_1fr] gap-4">
        <section className="rounded-2xl border border-black/70 p-4 text-base">
          <Label>Deliver to</Label>
          <strong className="block text-xl leading-tight">{address.name}</strong>
          <Lines lines={[address.line1, address.line2, address.landmark && `Landmark: ${address.landmark}`, `${address.city}, ${address.state}`]} />
          <p className="mt-1.5 flex flex-wrap gap-x-5 text-lg font-bold tabular-nums">
            <span>PIN {address.pincode}</span>
            <span>+91 {address.phone}</span>
          </p>
        </section>
        <section className="rounded-2xl border border-black/25 p-4">
          <Label>Order</Label>
          <strong className="block text-xl leading-tight">{order.number}</strong>
          <dl className="mt-1.5">
            <Row name="Ordered">{day(order.createdAt)}</Row>
            {order.estimatedDelivery && <Row name="Deliver by">{day(order.estimatedDelivery.to)}</Row>}
            <Row name="Payment">{methodTexts[order.paymentMethod] ?? order.paymentMethod}</Row>
            {order.courier && <Row name="Courier">{order.courier}</Row>}
            {order.trackingNumber && <Row name="Tracking">{order.trackingNumber}</Row>}
          </dl>
        </section>
      </div>

      <section className={`mt-4 flex items-center justify-between rounded-2xl px-4 py-3 ${collect ? "border-2 border-black" : "border border-black/25"}`}>
        <div>
          <strong className="block text-base">{collect ? "Cash on delivery" : order.isReplacement ? "Replacement" : "Already paid"}</strong>
          {collect ? "Collect this amount when you hand over the parcel." : "Do not collect any money."}
        </div>
        {collect > 0 && <strong className="text-3xl tabular-nums">{rupees(collect)}</strong>}
      </section>

      <table className="mt-5 w-full border-collapse text-left [&_td]:border-b [&_td]:border-black/20 [&_td]:py-2 [&_th]:border-b [&_th]:border-black [&_th]:pb-1.5 [&_th]:text-[11px] [&_th]:tracking-wider [&_th]:uppercase">
        <thead>
          <tr>
            <th className="w-8">#</th>
            <th>Product</th>
            <th>SKU</th>
            <th className="w-16 text-center">Packs</th>
            <th className="w-16 text-right">Packed</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={item.id} className="break-inside-avoid">
              <td className="text-umber tabular-nums">{index + 1}</td>
              <td>
                <span className="flex items-center gap-3">
                  {item.image && <img src={picture(item.image)} alt="" className="size-11 object-contain" />}
                  <span>
                    <strong className="block text-sm">{item.name}</strong>
                    {item.size}
                  </span>
                </span>
              </td>
              <td>{item.sku}</td>
              <td className="text-center text-lg font-bold tabular-nums">{item.quantity}</td>
              <td>
                <span className="ml-auto block size-5 rounded border-[1.5px] border-black" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2.5 text-right">
        <strong>{plural(packs, "pack")}</strong> in this parcel
      </p>

      {order.customerNote && (
        <section className="mt-4 break-inside-avoid rounded-2xl border border-black/25 p-4">
          <Label>Note from the customer</Label>
          <p className="whitespace-pre-line">{order.customerNote}</p>
        </section>
      )}

      <footer className="mt-auto break-inside-avoid pt-8">
        <div className="grid grid-cols-3 gap-6">
          {["Packed by", "Checked by", "Date"].map((name) => (
            <p key={name} className="border-b border-black/60 pb-7 text-umber">{name}</p>
          ))}
        </div>
        <div className="mt-6 flex items-end justify-between gap-8">
          <div>
            <strong className="block font-serif text-xl">Thank you for your order!</strong>
            {settings && `Something wrong with your parcel? Tell us within ${settings.reportHours} hours after delivery.`}
          </div>
          <address className="shrink-0 text-right not-italic">
            <strong className="block">{care?.businessName || "Dear Pahad"}</strong>
            <span className="block max-w-64">{care?.address}</span>
            <Lines lines={[care?.phone, care?.email, new URL(storeUrl).host]} />
          </address>
        </div>
        <img src="/ridge.webp" alt="" className="mt-4 h-20 w-full object-cover object-bottom opacity-40" />
      </footer>
    </article>
  );
}
