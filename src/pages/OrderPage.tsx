import { Printer } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../app/api";
import type { Address, Order, OrderStatus } from "../app/types";
import {
  Badge, Button, Card, Check, Field, FormDialog, Input, Load, methodTexts, OrderBadge, PageHead, PaymentBadge, Select, Textarea, Thumb, useAction,
} from "../components/ui";
import { day, dayTime, rupees } from "../lib/format";

type Open = "ship" | "cancel" | "returned" | "payment" | "refund" | "address" | "note" | null;

export default function OrderPage() {
  const { id = "" } = useParams();
  const query = api.useOrderQuery(id);
  return <Load query={query}>{query.currentData && <Content key={id} order={query.currentData} />}</Load>;
}

/** The one step that usually comes next. */
const nextStep: Partial<Record<OrderStatus, { label: string; status: OrderStatus; done: string }>> = {
  confirmed: { label: "Mark as packed", status: "packed", done: "The order is packed." },
  on_the_way: { label: "Out for delivery", status: "out_for_delivery", done: "The parcel is out for delivery." },
  out_for_delivery: { label: "Mark as delivered", status: "delivered", done: "The order is delivered." },
};

function Content({ order }: { order: Order }) {
  const [open, setOpen] = useState<Open>(null);
  const [change, { isLoading }] = api.useChangeOrderMutation();
  const run = useAction();
  const send = (action: "status" | "payment" | "refund" | "address" | "staff-note", body: object) =>
    change({ id: order.id, action, body }).unwrap();
  const move = (status: OrderStatus, text: string) => run(send("status", { status }), text);
  const { status, address } = order;
  const next = nextStep[status];
  const paid = order.payments.reduce((sum, { kind, amount }) => sum + (kind === "payment" ? amount : -amount), 0);
  const isClosed = ["delivered", "cancelled", "returned"].includes(status);

  return (
    <>
      <div className="no-print flex flex-col gap-5">
        <PageHead
          title={
            <span className="flex flex-wrap items-center gap-2.5">
              {order.number}
              <OrderBadge status={status} title={order.statusTitle} />
              <PaymentBadge status={order.paymentStatus} />
              {order.isReplacement && order.replacementFor && (
                <Link to={`/orders/${order.replacementFor}`}>
                  <Badge>Replacement, see first order</Badge>
                </Link>
              )}
            </span>
          }
        >
          {!["pending_payment", "cancelled"].includes(status) && (
            <Button onClick={() => window.print()}>
              <Printer /> Packing slip
            </Button>
          )}
          {order.canCancel && <Button onClick={() => setOpen("cancel")}>Cancel order</Button>}
          {status === "packed" && (
            <Button busy={isLoading} onClick={() => move("confirmed", "The order is unpacked again.")}>
              Unpack
            </Button>
          )}
          {status === "out_for_delivery" && (
            <Button busy={isLoading} onClick={() => move("on_the_way", "The parcel is on the way again.")}>
              Delivery failed
            </Button>
          )}
          {(status === "on_the_way" || status === "out_for_delivery") && <Button onClick={() => setOpen("returned")}>Came back to us</Button>}
          {status === "pending_payment" && (
            <Button look="primary" onClick={() => setOpen("payment")}>
              Mark as paid
            </Button>
          )}
          {status === "packed" && (
            <Button look="primary" onClick={() => setOpen("ship")}>
              Hand to courier
            </Button>
          )}
          {next && (
            <Button look="primary" busy={isLoading} disabled={status === "confirmed" && !order.canPack} onClick={() => move(next.status, next.done)}>
              {next.label}
            </Button>
          )}
          {isClosed && paid > 0 && (
            <Button look={order.paymentStatus === "refund_due" ? "primary" : "plain"} onClick={() => setOpen("refund")}>
              Note a refund
            </Button>
          )}
        </PageHead>

        {status === "confirmed" && !order.canPack && (
          <Note>
            This order waits for stock. As soon as you receive the missing packs under <Link to="/inventory?view=waiting" className="font-semibold underline">Inventory</Link>, they are given to
            the oldest waiting orders and you get a notification.
          </Note>
        )}
        {order.payBefore && <Note>If no payment is noted before {dayTime(order.payBefore)}, the order is cancelled and its stock released.</Note>}
        {order.cancelReason && <Note>Cancelled: {order.cancelReason}</Note>}
        {order.returns.map((request) => (
          <Note key={request.id}>
            The customer reported a problem ({request.status}).{" "}
            <Link to={`/returns/${request.id}`} className="font-semibold underline">
              Open report
            </Link>
          </Note>
        ))}

        <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
          <div className="flex min-w-0 flex-col gap-5">
            <Card title="Products">
              <ul>
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 border-b border-sand px-4 py-3">
                    <Thumb src={item.image} className="size-12" />
                    <div className="min-w-0 flex-1">
                      <strong>{item.name}</strong>, {item.size}
                      <span className="block text-xs text-umber">
                        {item.sku} · {rupees(item.price)} each
                      </span>
                      {item.waiting > 0 && (
                        <Badge tone="amber">
                          {item.waiting} of {item.quantity} not in stock yet{item.kind === "preorder" ? " (pre-order)" : ""}
                          {item.expectedDate && `, expected ${day(item.expectedDate)}`}
                        </Badge>
                      )}
                    </div>
                    <span className="tabular-nums">× {item.quantity}</span>
                    <strong className="w-20 text-right tabular-nums">{rupees(item.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
              <dl className="ml-auto grid max-w-64 grid-cols-2 gap-y-1 px-4 py-3 [&_dd]:text-right [&_dd]:tabular-nums">
                <dt className="text-umber">Products</dt>
                <dd>{rupees(order.subtotal)}</dd>
                <dt className="text-umber">Delivery</dt>
                <dd>{order.shipping ? rupees(order.shipping) : "Free"}</dd>
                <dt className="font-bold">Total</dt>
                <dd className="font-bold">{rupees(order.total)}</dd>
              </dl>
            </Card>

            <Card title="History">
              <ol className="flex flex-col gap-3 p-4">
                {[...order.events].reverse().map((event) => (
                  <li key={event.createdAt} className="flex gap-3">
                    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${event.isInternal ? "bg-umber/40" : "bg-moss"}`} />
                    <div>
                      <strong>{event.isInternal ? (event.note ?? "Unpacked") : event.title}</strong>
                      {!event.isInternal && event.note && ` · ${event.note}`}
                      <span className="block text-xs text-umber">
                        {dayTime(event.createdAt)}
                        {event.actor && ` · ${event.actor}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Card title="Delivery" action={order.canChangeAddress && <Button look="quiet" onClick={() => setOpen("address")}>Change</Button>}>
              <div className="flex flex-col gap-3 p-4">
                <AddressText address={address} />
                {order.estimatedDelivery && (
                  <p className="text-umber">
                    Expected {day(order.estimatedDelivery.from)} to {day(order.estimatedDelivery.to)}
                  </p>
                )}
                {(order.courier || order.trackingNumber) && (
                  <p>
                    {order.courier} {order.trackingNumber}
                    {order.trackingUrl && (
                      <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="ml-1 font-semibold underline">
                        Track
                      </a>
                    )}
                  </p>
                )}
                {order.customerNote && <p className="rounded-lg bg-linen p-3">“{order.customerNote}”</p>}
              </div>
            </Card>
            <Card title="Customer">
              <p className="p-4 break-words">
                {order.userId ? (
                  <Link to={`/customers/${order.userId}`} className="font-semibold underline">
                    {address.name}
                  </Link>
                ) : (
                  <>{address.name} (no account)</>
                )}
                <br />
                {order.email && (
                  <>
                    <a href={`mailto:${order.email}`} className="hover:underline">{order.email}</a>
                    <br />
                  </>
                )}
                <a href={`tel:+91${address.phone}`} className="hover:underline">+91 {address.phone}</a>
              </p>
            </Card>
            <Card title="Payment">
              <div className="flex flex-col gap-2 p-4">
                <p>{methodTexts[order.paymentMethod]}</p>
                {order.payments.map((payment) => (
                  <p key={payment.id}>
                    <strong>
                      {payment.kind === "refund" ? "Refund" : "Paid"} {rupees(payment.amount)}
                    </strong>{" "}
                    {methodTexts[payment.method] ?? payment.method}
                    <span className="block text-xs text-umber">
                      {payment.reference} · {dayTime(payment.createdAt)}
                      {payment.recordedBy && ` · ${payment.recordedBy}`}
                    </span>
                  </p>
                ))}
                {order.replacements.map((replacement) => (
                  <Link key={replacement.id} to={`/orders/${replacement.id}`} className="font-semibold underline">
                    Replacement {replacement.number}
                  </Link>
                ))}
              </div>
            </Card>
            <Card title="Staff note" action={<Button look="quiet" onClick={() => setOpen("note")}>{order.staffNote ? "Change" : "Add"}</Button>}>
              <p className="p-4 whitespace-pre-line text-umber">{order.staffNote ?? "Only staff can see it."}</p>
            </Card>
          </div>
        </div>
      </div>

      <PackingSlip order={order} />
      <Dialogs order={order} open={open} paid={paid} send={send} onClose={() => setOpen(null)} />
    </>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-[#ecd9a4] bg-[#fdf5df] px-4 py-3">{children}</p>;

const AddressText = ({ address }: { address: Address }) => (
  <address className="not-italic">
    <strong>{address.name}</strong>
    {[address.line1, address.line2, address.landmark, `${address.city}, ${address.state} ${address.pincode}`].filter(Boolean).map((text) => (
      <span key={text} className="block">{text}</span>
    ))}
    <span className="block">+91 {address.phone}</span>
  </address>
);

/** Shown only on paper. */
const PackingSlip = ({ order }: { order: Order }) => (
  <div className="print-only text-black">
    <img src="/logo-primary-hd.svg" alt="" className="mb-6 h-12" />
    <div className="mb-6 flex justify-between gap-8">
      <div className="text-lg">
        <p className="mb-1 text-sm">Deliver to</p>
        <AddressText address={order.address} />
      </div>
      <p className="text-right">
        <strong className="block text-xl">{order.number}</strong>
        {day(order.createdAt)}
        <br />
        {order.paymentMethod === "cod" && order.paymentStatus === "pending" ? <strong>Collect {rupees(order.total)} in cash</strong> : "Already paid"}
      </p>
    </div>
    <table className="w-full border-collapse text-left [&_td]:border-t [&_td]:py-2">
      <thead>
        <tr>
          <th>Packed</th>
          <th>Product</th>
          <th>SKU</th>
          <th className="text-right">Packs</th>
        </tr>
      </thead>
      <tbody>
        {order.items.map((item) => (
          <tr key={item.id}>
            <td>☐</td>
            <td>{item.name}, {item.size}</td>
            <td>{item.sku}</td>
            <td className="text-right">{item.quantity}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {order.customerNote && <p className="mt-4">Note: {order.customerNote}</p>}
  </div>
);

type DialogsProps = {
  order: Order;
  open: Open;
  paid: number;
  send: (action: "status" | "payment" | "refund" | "address" | "staff-note", body: object) => Promise<unknown>;
  onClose: () => void;
};
function Dialogs({ order, open, paid, send, onClose }: DialogsProps) {
  switch (open) {
    case "ship":
      return (
        <FormDialog title="Hand to courier" submit="Mark as on the way" onClose={onClose} onSubmit={(data) => send("status", { status: "on_the_way", ...Object.fromEntries(data) })}>
          <p className="text-umber">The packs leave the stock, and the customer gets these details.</p>
          <Field label="Courier">
            <Input name="courier" required maxLength={80} defaultValue={order.courier ?? ""} placeholder="Delhivery" />
          </Field>
          <Field label="Tracking number">
            <Input name="trackingNumber" maxLength={80} defaultValue={order.trackingNumber ?? ""} />
          </Field>
          <Field label="Tracking link">
            <Input name="trackingUrl" type="url" maxLength={500} defaultValue={order.trackingUrl ?? ""} placeholder="https://" />
          </Field>
        </FormDialog>
      );
    case "cancel":
      return (
        <FormDialog danger title="Cancel this order?" submit="Cancel order" onClose={onClose} onSubmit={(data) => send("status", { status: "cancelled", note: data.get("note") })}>
          <p>
            Its stock becomes free again.{order.paymentStatus === "paid" && ` ${rupees(order.total)} have to be refunded.`} This cannot be undone.
          </p>
          <Field label="Reason" hint="The customer will see it.">
            <Textarea name="note" required maxLength={300} />
          </Field>
        </FormDialog>
      );
    case "returned":
      return (
        <FormDialog
          title="The parcel came back"
          submit="Save"
          onClose={onClose}
          onSubmit={(data) => send("status", { status: "returned", note: data.get("note"), restock: data.get("restock") === "on" })}
        >
          <Field label="Reason" hint="The customer will see it.">
            <Input name="note" maxLength={300} placeholder="Nobody could be reached" />
          </Field>
          <Check name="restock" label="The packs are unopened and go back on the shelf" />
        </FormDialog>
      );
    case "payment":
      return (
        <FormDialog title="Mark as paid" submit={`${rupees(order.total)} received`} onClose={onClose} onSubmit={(data) => send("payment", Object.fromEntries(data))}>
          <p className="text-umber">Check first that the money has really arrived.</p>
          <Field label="Paid by">
            <Select name="method" defaultValue={order.paymentMethod}>
              {["upi", "card", "netbanking"].map((method) => (
                <option key={method} value={method}>{methodTexts[method]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Transaction number">
            <Input name="reference" required minLength={3} maxLength={120} />
          </Field>
        </FormDialog>
      );
    case "refund":
      return (
        <FormDialog
          title="Note a refund"
          submit="Save refund"
          onClose={onClose}
          onSubmit={(data) => send("refund", { amount: Number(data.get("amount")), method: data.get("method"), reference: data.get("reference") })}
        >
          <p>This does not move any money. Pay the refund first, then enter it here. At most {rupees(paid)} can be refunded.</p>
          <Field label="Amount in ₹">
            <Input name="amount" type="number" step="0.01" min="0.01" max={paid} required defaultValue={paid} />
          </Field>
          <Field label="Paid by">
            <Select name="method">
              {["upi", "bank", "card", "netbanking"].map((method) => (
                <option key={method} value={method}>{methodTexts[method]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Transaction number">
            <Input name="reference" required minLength={3} maxLength={120} />
          </Field>
        </FormDialog>
      );
    case "address":
      return (
        <FormDialog title="Change the address" submit="Save address" onClose={onClose} onSubmit={(data) => send("address", Object.fromEntries(data))}>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["name", "Name", true], ["phone", "Mobile number", true], ["line1", "Address", true], ["line2", "Address line 2", false],
                ["landmark", "Landmark", false], ["city", "City", true], ["state", "State", true], ["pincode", "PIN code", true],
              ] as const
            ).map(([name, label, required]) => (
              <Field key={name} label={label}>
                <Input name={name} required={required} defaultValue={order.address[name] ?? ""} />
              </Field>
            ))}
          </div>
        </FormDialog>
      );
    case "note":
      return (
        <FormDialog title="Staff note" submit="Save note" onClose={onClose} onSubmit={(data) => send("staff-note", { note: data.get("note") })}>
          <Textarea name="note" aria-label="Note" rows={5} maxLength={1000} defaultValue={order.staffNote ?? ""} />
        </FormDialog>
      );
    default:
      return null;
  }
}
