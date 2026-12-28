import { Ban, CircleCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import { Badge, Card, IconButton, Load, PageHead, Pager, SearchBox, Table, Tabs, useAction, useFilters } from "../components/ui";
import { day, rupees } from "../lib/format";
import { BlockDialog } from "./CustomerPage";

export default function CustomersPage() {
  const { get, page, set } = useFilters();
  const query = api.useCustomersQuery({ q: get("q"), status: get("status"), page });
  const { items = [], meta } = query.data ?? {};
  const [blocking, setBlocking] = useState<(typeof items)[number] | null>(null);
  const [setStatus] = api.useCustomerStatusMutation();
  const run = useAction();
  return (
    <>
      <PageHead title="Customers" />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-sand p-3">
          <SearchBox value={get("q")} onChange={(q) => set({ q })} placeholder="Name, email or phone" />
          <Tabs value={get("status")} onChange={(status) => set({ status })} options={[{ value: "", label: "All" }, { value: "blocked", label: "Blocked" }]} />
        </div>
        <Load query={query} empty={!items.length && "No customers found"}>
          <Table columns={["Customer", "Phone", { label: "Orders", right: true }, { label: "Spent", right: true }, { label: "Last order", right: true }, { label: "Joined", right: true }, { label: <span className="sr-only">Actions</span> }]}>
            {items.map((customer) => (
              <tr key={customer.id} className="hover:bg-linen">
                <td>
                  <Link to={`/customers/${customer.id}`} className="font-bold hover:underline">{customer.name || "No name yet"}</Link>{" "}
                  {customer.status === "blocked" && <Badge tone="red">Blocked</Badge>}
                  <span className="block text-xs text-umber">{customer.email ?? "No email"}</span>
                </td>
                <td>{customer.phone ?? "–"}</td>
                <td className="text-right tabular-nums">{customer.orders}</td>
                <td className="text-right tabular-nums">{rupees(customer.spent)}</td>
                <td className="text-right whitespace-nowrap">{customer.lastOrderAt ? day(customer.lastOrderAt) : "–"}</td>
                <td className="text-right whitespace-nowrap text-umber">{day(customer.createdAt)}</td>
                <td className="text-right">
                  {customer.status === "blocked" ? (
                    <IconButton label={`Unblock ${customer.name || "this customer"}`} onClick={() => run(setStatus({ id: customer.id, status: "active" }).unwrap(), "The customer can sign in again.")}><CircleCheck /></IconButton>
                  ) : (
                    <IconButton danger label={`Block ${customer.name || "this customer"}`} onClick={() => setBlocking(customer)}><Ban /></IconButton>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
      {blocking && <BlockDialog customer={blocking} onClose={() => setBlocking(null)} />}
    </>
  );
}
