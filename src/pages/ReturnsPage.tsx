import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../app/api";
import { useNews } from "../app/useNews";
import type { ReturnRequest, ReturnStatus } from "../app/types";
import { Badge, Button, Card, Dialog, Field, Load, NewTag, PageHead, Pager, Table, Tabs, Textarea, type Tone, useAction, useFilters } from "../components/ui";
import { dayTime, rupees } from "../lib/format";

const statusTexts: Record<ReturnStatus, [string, Tone]> = {
  requested: ["New", "blue"], approved: ["Refund to pay", "orange"], completed: ["Done", "green"], rejected: ["Rejected", "red"],
};

export default function ReturnsPage() {
  const { id } = useParams();
  const news = useNews();
  const navigate = useNavigate();
  const { get, page, set } = useFilters();
  const query = api.useReturnsQuery({ status: get("status"), page });
  const { items = [], meta } = query.data ?? {};
  return (
    <>
      <PageHead title="Returns" />
      <Card>
        <div className="border-b border-sand p-3">
          <Tabs
            value={get("status")}
            onChange={(status) => set({ status })}
            options={[{ value: "", label: "All" }, ...Object.entries(statusTexts).map(([value, [label]]) => ({ value, label, isNew: value === "requested" && news.countIn("/returns") > 0 }))]}
          />
        </div>
        <Load query={query} empty={!items.length && "No reports. Customers can report a problem within 48 hours after delivery."}>
          <Table columns={["Order", "Customer", "Problem", "Wants", "Status", { label: "Reported", right: true }]}>
            {items.map((request) => (
              <tr key={request.id} className="hover:bg-linen">
                <td><Link to={`/returns/${request.id}`} className="font-bold hover:underline">{request.orderNumber}</Link>
                  {news.of(`/returns/${request.id}`) && <NewTag />}
                </td>
                <td>{request.customer}</td>
                <td>{request.reasonText}</td>
                <td>{request.wanted === "refund" ? "Refund" : "Replacement"}</td>
                <td><Badge tone={statusTexts[request.status][1]}>{statusTexts[request.status][0]}</Badge></td>
                <td className="text-right whitespace-nowrap text-umber">{dayTime(request.createdAt)}</td>
              </tr>
            ))}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
      {id && <ReturnDialog key={id} id={id} onClose={() => navigate("/returns")} />}
    </>
  );
}

function ReturnDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const query = api.useReturnRequestQuery(id);
  return (
    <Dialog wide title="Report of a customer" onClose={onClose}>
      <Load query={query}>{query.data && <Details request={query.data} />}</Load>
    </Dialog>
  );
}

function Details({ request }: { request: ReturnRequest }) {
  const [note, setNote] = useState("");
  const [decide, { isLoading }] = api.useDecideReturnMutation();
  const run = useAction();
  const answer = (decision: "replacement" | "refund" | "reject", text: string) =>
    run(decide({ id: request.id, decision, note }).unwrap(), text);
  return (
    <div className="flex flex-col gap-4 p-5">
      <p className="flex flex-wrap items-center gap-2">
        <Link to={`/orders/${request.orderId}`} className="font-bold underline">{request.orderNumber}</Link>
        {request.customer}
        <Badge tone={statusTexts[request.status][1]}>{statusTexts[request.status][0]}</Badge>
      </p>
      <div>
        <strong>{request.reasonText}</strong>
        <p className="whitespace-pre-line">{request.details}</p>
      </div>
      <ul className="rounded-lg bg-linen p-3">
        {request.items.map((item) => (
          <li key={item.itemId}>{item.quantity} × {item.name}, {item.size}</li>
        ))}
        <li className="text-umber">Value {rupees(request.value)}. The customer wants a {request.wanted}.</li>
      </ul>
      {request.photoIds.length > 0 && (
        <div className="flex flex-wrap gap-2">{request.photoIds.map((photo) => <Photo key={photo} id={photo} />)}</div>
      )}
      {request.status === "requested" ? (
        <>
          <Field label="Note to the customer" hint="Needed if you reject the report.">
            <Textarea value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button busy={isLoading} disabled={!note.trim()} onClick={() => answer("reject", "The report was rejected.")}>Reject</Button>
            <Button look={request.wanted === "refund" ? "primary" : "plain"} busy={isLoading} onClick={() => answer("refund", "Approved. Pay the refund, then note it on the order.")}>Refund</Button>
            <Button look={request.wanted === "replacement" ? "primary" : "plain"} busy={isLoading} onClick={() => answer("replacement", "A replacement order was made.")}>Send replacement</Button>
          </div>
        </>
      ) : (
        <p>
          {request.status === "approved" && <>Pay the refund, then note it on the <Link to={`/orders/${request.orderId}`} className="font-semibold underline">order</Link>.</>}
          {request.replacementOrderId && <>Replacement: <Link to={`/orders/${request.replacementOrderId}`} className="font-semibold underline">{request.replacementNumber}</Link></>}
          {request.staffNote && <span className="block text-umber">Note: {request.staffNote}</span>}
        </p>
      )}
    </div>
  );
}

function Photo({ id }: { id: string }) {
  const { data } = api.useFileQuery(`/returns/photos/${id}`);
  return data ? (
    <a href={data} target="_blank" rel="noreferrer"><img src={data} alt="Photo from the customer" className="h-36 rounded-lg" /></a>
  ) : (
    <span className="block size-36 rounded-lg bg-linen" />
  );
}
