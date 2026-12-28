import { Check, Megaphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import { useMe } from "../app/store";
import { Button, Card, Field, FormDialog, IconButton, Input, Load, PageHead, Pager, Tabs, Textarea, useAction, useFilters } from "../components/ui";
import { dayTime, plural } from "../lib/format";

export default function NotificationsPage() {
  const isAdmin = useMe()?.role === "admin";
  const { get, page, set } = useFilters();
  const query = api.useNoticesQuery({ unread: get("unread"), page });
  const { items = [], meta } = query.data ?? {};
  const [read, { isLoading }] = api.useReadNoticeMutation();
  const [remove] = api.useDeleteNoticeMutation();
  const run = useAction();
  const [writing, setWriting] = useState(false);
  return (
    <>
      <PageHead title="Notifications">
        <Button busy={isLoading} onClick={() => read()}>Mark all as read</Button>
        {isAdmin && <Button look="primary" onClick={() => setWriting(true)}><Megaphone /> Message to customers</Button>}
      </PageHead>
      <Card>
        <div className="border-b border-sand p-3">
          <Tabs value={get("unread")} onChange={(unread) => set({ unread })} options={[{ value: "", label: "All" }, { value: "true", label: "Unread" }]} />
        </div>
        <Load query={query} empty={!items.length && "Nothing here. New orders, low stock and reports of customers appear at once."}>
          <ul>
            {items.map((notice) => (
              <li key={notice.id} className="flex items-start gap-3 border-b border-sand px-4 py-3 last:border-0">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${notice.readAt ? "" : "bg-rust"}`}>
                  {!notice.readAt && <span className="sr-only">Unread</span>}
                </span>
                <div className="min-w-0 flex-1">
                  {notice.link ? (
                    <Link to={notice.link} onClick={() => !notice.readAt && read(notice.id)} className="font-bold hover:underline">{notice.title}</Link>
                  ) : (
                    <strong>{notice.title}</strong>
                  )}
                  <p className="text-umber">{notice.body}</p>
                </div>
                <span className="text-xs whitespace-nowrap text-umber">{dayTime(notice.createdAt)}</span>
                <span className="-my-1.5 flex shrink-0 justify-end gap-1 sm:w-21">
                  {!notice.readAt && <IconButton label={`Mark “${notice.title}” as read`} onClick={() => read(notice.id)}><Check /></IconButton>}
                  <IconButton danger label={`Delete “${notice.title}”`} onClick={() => run(remove(notice.id).unwrap(), "The notification was deleted.")}><Trash2 /></IconButton>
                </span>
              </li>
            ))}
          </ul>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
      {writing && <BroadcastDialog onClose={() => setWriting(false)} />}
    </>
  );
}

function BroadcastDialog({ onClose }: { onClose: () => void }) {
  const [send] = api.useBroadcastMutation();
  const run = useAction();
  return (
    <FormDialog
      title="Message to all customers"
      submit="Send to all customers"
      onClose={onClose}
      onSubmit={async (data) => {
        const { sentTo } = await send({ title: String(data.get("title")), body: String(data.get("body")), link: String(data.get("link")) }).unwrap();
        await run(Promise.resolve(), `Sent to ${plural(sentTo, "customer")}.`);
      }}
    >
      <p className="text-umber">It appears under the bell of every customer. It cannot be taken back.</p>
      <Field label="Title"><Input name="title" required minLength={3} maxLength={80} /></Field>
      <Field label="Text"><Textarea name="body" required minLength={3} maxLength={400} /></Field>
      <Field label="Page to open (optional)"><Input name="link" pattern="/([^/].*)?" title="A page of the shop, such as /shop" placeholder="/shop/walnuts" /></Field>
    </FormDialog>
  );
}
