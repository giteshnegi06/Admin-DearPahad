import { Link } from "react-router";
import { api } from "../app/api";
import { Badge, Card, Load, PageHead, Pager, SearchBox, Table, Tabs, useFilters } from "../components/ui";
import { day, rupees } from "../lib/format";

export default function CustomersPage() {
  const { get, page, set } = useFilters();
  const query = api.useCustomersQuery({ q: get("q"), status: get("status"), page });
  const { items = [], meta } = query.data ?? {};
  return (
    <>
      <PageHead title="Customers" />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-sand p-3">
          <SearchBox value={get("q")} onChange={(q) => set({ q })} placeholder="Name, email or phone" />
          <Tabs value={get("status")} onChange={(status) => set({ status })} options={[{ value: "", label: "All" }, { value: "blocked", label: "Blocked" }]} />
        </div>
        <Load query={query} empty={!items.length && "No customers found"}>
          <Table columns={["Customer", "Phone", { label: "Orders", right: true }, { label: "Spent", right: true }, { label: "Last order", right: true }, { label: "Joined", right: true }]}>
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
              </tr>
            ))}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
    </>
  );
}
