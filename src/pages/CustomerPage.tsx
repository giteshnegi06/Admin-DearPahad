import { Ban, CircleCheck } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../app/api";
import type { Customer } from "../app/types";
import { Badge, Card, FormDialog, IconButton, Load, OrderBadge, PageHead, PaymentBadge, Table, useAction } from "../components/ui";
import { day, dayTime, rupees } from "../lib/format";

export default function CustomerPage() {
  const { id = "" } = useParams();
  const query = api.useCustomerQuery(id);
  return <Load query={query}>{query.currentData && <Content customer={query.currentData} />}</Load>;
}

function Content({ customer }: { customer: Customer }) {
  const [asking, setAsking] = useState(false);
  const [setStatus] = api.useCustomerStatusMutation();
  const run = useAction();
  const blocked = customer.status === "blocked";
  return (
    <div className="flex flex-col gap-5">
      <PageHead title={<span className="flex items-center gap-2.5">{customer.name || "No name yet"}{blocked && <Badge tone="red">Blocked</Badge>}</span>}>
        {blocked ? (
          <IconButton onClick={() => run(setStatus({ id: customer.id, status: "active" }).unwrap(), "The customer can sign in again.")} label="Unblock"><CircleCheck /></IconButton>
        ) : (
          <IconButton danger label="Block" onClick={() => setAsking(true)}><Ban /></IconButton>
        )}
      </PageHead>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <Card title="Orders">
          {customer.orders.length ? (
            <Table columns={["Order", "Status", "Payment", { label: "Total", right: true }, { label: "Placed", right: true }]}>
              {customer.orders.map((order) => (
                <tr key={order.id}>
                  <td><Link to={`/orders/${order.id}`} className="font-bold hover:underline">{order.number}</Link></td>
                  <td><OrderBadge status={order.status} title={order.statusTitle} /></td>
                  <td><PaymentBadge status={order.paymentStatus} /></td>
                  <td className="text-right tabular-nums">{rupees(order.total)}</td>
                  <td className="text-right whitespace-nowrap text-umber">{dayTime(order.createdAt)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <p className="px-4 py-10 text-center text-umber">No orders yet</p>
          )}
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="Contact">
            <p className="p-4 break-words">
              {customer.email ? <a href={`mailto:${customer.email}`} className="hover:underline">{customer.email}</a> : "No email"}
              <br />
              {customer.phone ? <a href={`tel:+91${customer.phone}`} className="hover:underline">+91 {customer.phone}</a> : "No phone number"}
              {customer.phoneVerified && <> <Badge tone="green">Verified</Badge></>}
              <span className="mt-2 block text-umber">
                Joined {day(customer.createdAt)}
                {customer.lastLoginAt && `, last signed in ${day(customer.lastLoginAt)}`}
              </span>
            </p>
          </Card>
          <Card title="Addresses">
            {customer.addresses.map((address) => (
              <p key={address.id} className="border-b border-sand p-4 last:border-0">
                <strong>{address.label}</strong> {address.isDefault && <Badge>Default</Badge>}
                <br />
                {[address.name, address.line1, address.line2, address.landmark, address.city, `${address.state} ${address.pincode}`].filter(Boolean).join(", ")}
              </p>
            ))}
            {!customer.addresses.length && <p className="p-4 text-umber">None saved</p>}
          </Card>
        </div>
      </div>
      {asking && <BlockDialog customer={customer} onClose={() => setAsking(false)} />}
    </div>
  );
}

export function BlockDialog({ customer, onClose }: { customer: { id: string; name: string | null }; onClose: () => void }) {
  const [setStatus] = api.useCustomerStatusMutation();
  return (
    <FormDialog danger title={`Block ${customer.name || "this customer"}?`} submit="Block" onClose={onClose} onSubmit={() => setStatus({ id: customer.id, status: "blocked" }).unwrap()}>
      <p>They are signed out everywhere at once and cannot sign in or order any more. Their open orders stay as they are. You can unblock them at any time.</p>
    </FormDialog>
  );
}
