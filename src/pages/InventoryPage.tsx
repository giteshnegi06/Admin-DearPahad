import { History, PackagePlus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import type { MovementType, SalePolicy, StockRow } from "../app/types";
import DateInput from "../components/DateInput";
import {
  Badge, Button, Card, Dialog, DownloadButton, Field, FormDialog, Input, Load, PageHead, Pager, SearchBox, Select, Table, Tabs, Thumb, type Tone, useFilters,
} from "../components/ui";
import { byProduct, day, dayTime, plural } from "../lib/format";

const views = [
  ["", "All"], ["low", "Low"], ["out", "Out of stock"], ["waiting", "Customers waiting"], ["backorder", "Backorder"], ["preorder", "Pre-order"],
] as const;
export const policyTexts: Record<SalePolicy, string> = { deny: "Sold out", backorder: "Backorder", preorder: "Pre-order" };
const movementTexts: Record<MovementType, string> = {
  received: "Received", sold: "Sold", returned: "Came back", damaged: "Damaged", expired: "Expired", correction: "Counted",
};
type Open = { what: "change" | "settings" | "history"; row: StockRow } | { what: "delivery" | "all-history" } | null;

export default function InventoryPage() {
  const { get, page, set } = useFilters();
  const query = api.useStockQuery({ q: get("q"), view: get("view"), page, limit: 100 });
  const { items = [], meta } = query.data ?? {};
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <>
      <PageHead title="Inventory">
        <DownloadButton url="/inventory/export" name="stock" />
        <Button onClick={() => setOpen({ what: "all-history" })}>
          <History /> History
        </Button>
        <Button look="primary" onClick={() => setOpen({ what: "delivery" })}>
          <PackagePlus /> Receive delivery
        </Button>
      </PageHead>
      <Card>
        <div className="flex flex-col gap-3 border-b border-sand p-3">
          <Tabs
            value={get("view")}
            onChange={(view) => set({ view })}
            options={views.map(([value, label]) => ({ value, label, count: value ? meta?.counts?.[value] : undefined }))}
          />
          <SearchBox value={get("q")} onChange={(q) => set({ q })} placeholder="Product or SKU" />
        </div>
        <Load query={query} empty={!items.length && "No products found"}>
          <Table
            columns={[
              "Product", "Size", { label: <abbr title="Packs in the store room" className="no-underline">On hand</abbr>, right: true },
              { label: <abbr title="Promised to orders that have not shipped" className="no-underline">Reserved</abbr>, right: true },
              { label: <abbr title="On hand minus reserved: can be sold now" className="no-underline">Available</abbr>, right: true },
              { label: <abbr title="Sold, but not arrived yet" className="no-underline">Waiting</abbr>, right: true },
              "Status", { label: <span className="sr-only">Actions</span> },
            ]}
          >
            {byProduct(items).flatMap((sizes) =>
              sizes.map((row, index) => (
                <tr
                  key={row.variantId}
                  className={`[&>td]:py-2! ${index ? "" : "border-forest/25!"} ${row.available === 0 ? "[&>td:not([rowspan])]:bg-[#f8dfd6]/70" : row.available <= row.lowStockThreshold ? "[&>td:not([rowspan])]:bg-[#fbecc8]/60" : ""}`}
                >
                  {index === 0 && (
                    <td rowSpan={sizes.length} className="align-top">
                      <span className="flex items-start gap-3 max-sm:w-28 max-sm:flex-col max-sm:gap-1.5">
                        <Thumb src={row.image} className={sizes.length > 1 ? "size-16" : "size-10"} />
                        <span className="leading-snug">
                          <Link to={`/products/${row.productId}`} className="font-bold hover:underline">{row.name}</Link>
                          <span className="block text-xs text-umber">
                            {row.category}
                            {row.productStatus !== "active" && ` · ${row.productStatus}`}
                          </span>
                        </span>
                      </span>
                    </td>
                  )}
                  <td className="leading-snug whitespace-nowrap">
                    <strong>{row.size}</strong>
                    <span className="block text-xs text-umber">
                      {row.sku}
                      {!row.isActive && " · size removed"}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{row.onHand}</td>
                  <td className="text-right text-umber tabular-nums">{row.reserved}</td>
                  <td className="text-right text-base font-extrabold tabular-nums">
                    {row.available}
                    {row.available <= row.lowStockThreshold && <span className="block text-xs font-normal whitespace-nowrap text-umber">alert at {row.lowStockThreshold}</span>}
                  </td>
                  <td className="text-right tabular-nums">{row.waiting || <span className="text-umber">0</span>}</td>
                  <td><StockBadge row={row} /></td>
                  <td>
                    <span className="flex justify-end gap-1">
                      <Button onClick={() => setOpen({ what: "change", row })}>Change stock</Button>
                      <Button look="quiet" aria-label={`Settings of ${row.name}, ${row.size}`} title="Low stock, backorder, pre-order" className="px-2" onClick={() => setOpen({ what: "settings", row })}>
                        <SlidersHorizontal />
                      </Button>
                      <Button look="quiet" aria-label={`History of ${row.name}, ${row.size}`} title="History" className="px-2" onClick={() => setOpen({ what: "history", row })}>
                        <History />
                      </Button>
                    </span>
                  </td>
                </tr>
              )),
            )}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
      {open?.what === "change" && <ChangeDialog row={open.row} onClose={close} />}
      {open?.what === "settings" && <SettingsDialog row={open.row} onClose={close} />}
      {open?.what === "history" && <HistoryDialog row={open.row} onClose={close} />}
      {open?.what === "all-history" && <HistoryDialog onClose={close} />}
      {open?.what === "delivery" && <DeliveryDialog onClose={close} />}
    </>
  );
}

function StockBadge({ row: { available, lowStockThreshold, salePolicy, expectedDate } }: { row: StockRow }) {
  const [tone, text]: [Tone, string] =
    available > lowStockThreshold ? ["green", "In stock"]
    : available > 0 ? ["amber", "Low"]
    : salePolicy === "deny" ? ["red", "Sold out"]
    : ["blue", policyTexts[salePolicy]];
  return (
    <>
      <Badge tone={tone}>{text}</Badge>
      {salePolicy !== "deny" && (
        <span className="block text-xs whitespace-nowrap text-umber">
          {available > 0 && `then ${policyTexts[salePolicy].toLowerCase()}`}
          {expectedDate && ` from ${day(expectedDate)}`}
        </span>
      )}
    </>
  );
}

const changes: { type: Exclude<MovementType, "sold">; label: string; hint: string }[] = [
  { type: "received", label: "Received new packs", hint: "Waiting orders get them first, the oldest order before the others." },
  { type: "correction", label: "Counted the shelf", hint: "Enter the number of packs that are really there, reserved ones included." },
  { type: "damaged", label: "Remove damaged packs", hint: "If reserved packs are lost, the newest orders wait for new ones." },
  { type: "expired", label: "Remove expired packs", hint: "If reserved packs are lost, the newest orders wait for new ones." },
  { type: "returned", label: "Packs came back", hint: "Only for unopened packs that can be sold again." },
];
function ChangeDialog({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const [save] = api.useChangeStockMutation();
  const [type, setType] = useState(changes[0]!.type);
  const [quantity, setQuantity] = useState("");
  const { hint } = changes.find((change) => change.type === type)!;
  const count = Number(quantity);
  const after = type === "correction" ? count : type === "damaged" || type === "expired" ? row.onHand - count : row.onHand + count;
  return (
    <FormDialog
      title={`${row.name}, ${row.size}`}
      submit="Save"
      onClose={onClose}
      onSubmit={(data) => save([{ variantId: row.variantId, type, quantity: count, note: String(data.get("note")) }]).unwrap()}
    >
      <p>
        On hand <strong>{row.onHand}</strong> · reserved <strong>{row.reserved}</strong> · waiting <strong>{row.waiting}</strong>
      </p>
      <Field label="What happened?" hint={hint}>
        <Select value={type} onChange={(event) => setType(event.target.value as typeof type)}>
          {changes.map((change) => (
            <option key={change.type} value={change.type}>{change.label}</option>
          ))}
        </Select>
      </Field>
      <Field label={type === "correction" ? "Packs counted" : "Packs"} hint={quantity !== "" && (after < 0 ? `Only ${row.onHand} packs are in stock.` : `On hand afterwards: ${after}`)}>
        <Input type="number" inputMode="numeric" required autoFocus min={type === "correction" ? 0 : 1} max={1_000_000} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </Field>
      <Field label="Note" hint="For example the batch or the supplier's invoice number.">
        <Input name="note" maxLength={300} />
      </Field>
    </FormDialog>
  );
}

export function PolicyFields({
  value, onChange, required = true,
}: {
  value: Pick<StockRow, "lowStockThreshold" | "salePolicy" | "oversellLimit" | "expectedDate">;
  onChange: (changes: Partial<StockRow>) => void;
  required?: boolean;
}) {
  const { salePolicy } = value;
  return (
    <>
      <Field label="Warn me when available packs fall to">
        <Input type="number" min={0} step={1} required={required} value={value.lowStockThreshold} onChange={(e) => onChange({ lowStockThreshold: Number(e.target.value) })} />
      </Field>
      <Field label="When nothing is left">
        <Select value={salePolicy} onChange={(e) => onChange({ salePolicy: e.target.value as SalePolicy })}>
          <option value="deny">Show “Sold out”</option>
          <option value="backorder">Keep selling as a backorder</option>
          <option value="preorder">Sell as a pre-order</option>
        </Select>
      </Field>
      {salePolicy !== "deny" && (
        <>
          <Field label={salePolicy === "preorder" ? "Ships from" : "New stock expected (optional)"}>
            <DateInput required={salePolicy === "preorder"} value={value.expectedDate ?? ""} onChange={(day) => onChange({ expectedDate: day || null })} />
          </Field>
          <Field label="Most packs that may wait (optional)" hint="Empty: no limit">
            <Input type="number" min={1} step={1} value={value.oversellLimit ?? ""} onChange={(e) => onChange({ oversellLimit: e.target.value ? Number(e.target.value) : null })} />
          </Field>
        </>
      )}
    </>
  );
}
function SettingsDialog({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const [save] = api.useStockSettingsMutation();
  const { data: waiting = [] } = api.useWaitingOrdersQuery(row.variantId);
  const [value, setValue] = useState({
    lowStockThreshold: row.lowStockThreshold, salePolicy: row.salePolicy, oversellLimit: row.oversellLimit, expectedDate: row.expectedDate,
  });
  return (
    <FormDialog title={`${row.name}, ${row.size}`} submit="Save" onClose={onClose} onSubmit={() => save({ variantId: row.variantId, ...value }).unwrap()}>
      <PolicyFields value={value} onChange={(next) => setValue({ ...value, ...next } as typeof value)} />
      {waiting.length > 0 && (
        <div>
          <strong>{plural(waiting.length, "order")} waiting, in the order they are served</strong>
          <ol className="mt-1 max-h-48 overflow-y-auto">
            {waiting.map((order) => (
              <li key={order.id} className="flex justify-between border-t border-sand py-1.5">
                <span>
                  <Link to={`/orders/${order.id}`} className="font-semibold underline">{order.number}</Link> {order.customer}
                </span>
                {plural(order.waiting, "pack")}
              </li>
            ))}
          </ol>
        </div>
      )}
    </FormDialog>
  );
}

function HistoryDialog({ row, onClose }: { row?: StockRow; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const query = api.useMovementsQuery({ variantId: row?.variantId, page });
  const { items = [], meta } = query.data ?? {};
  return (
    <Dialog wide title={row ? `History: ${row.name}, ${row.size}` : "Stock history"} onClose={onClose}>
      <Load query={query} empty={!items.length && "Nothing has changed yet"}>
        <Table columns={["When", ...(row ? [] : ["Product"]), "What", { label: "Packs", right: true }, { label: "On hand after", right: true }, "Details"]}>
          {items.map((item) => (
            <tr key={item.id}>
              <td className="whitespace-nowrap text-umber">{dayTime(item.createdAt)}</td>
              {!row && <td>{item.name}, {item.size}</td>}
              <td>{movementTexts[item.type]}</td>
              <td className={`text-right font-bold tabular-nums ${item.quantity < 0 ? "text-rust" : ""}`}>{item.quantity > 0 ? `+${item.quantity}` : item.quantity}</td>
              <td className="text-right tabular-nums">{item.onHandAfter}</td>
              <td>
                {item.orderId && <Link to={`/orders/${item.orderId}`} className="font-semibold underline">{item.orderNumber}</Link>} {item.note}
                {item.actor && <span className="block text-xs text-umber">{item.actor}</span>}
              </td>
            </tr>
          ))}
        </Table>
      </Load>
      <Pager meta={meta} onPage={setPage} />
    </Dialog>
  );
}

/** One form for a whole delivery: enter the packs of everything that arrived and save once. */
function DeliveryDialog({ onClose }: { onClose: () => void }) {
  const [filter, setFilter] = useState("");
  const query = api.useStockQuery({ limit: 100, q: filter });
  const [save] = api.useChangeStockMutation();
  const [packs, setPacks] = useState<Record<string, string>>({});
  const entered = Object.entries(packs).filter(([, value]) => Number(value) > 0);
  const rows = (query.data?.items ?? []).filter(({ isActive }) => isActive);
  const total = entered.reduce((sum, [, value]) => sum + Number(value), 0);
  return (
    <FormDialog
      wide
      title="Receive a delivery"
      submit={total ? `Add ${plural(total, "pack")}` : "Add packs"}
      disabled={!total}
      onClose={onClose}
      onSubmit={(data) =>
        save(entered.map(([variantId, value]) => ({ variantId, type: "received", quantity: Number(value), note: String(data.get("note")) }))).unwrap()
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="self-end">
          <SearchBox value={filter} onChange={setFilter} placeholder="Find a product" />
        </div>
        <Field label="Note for all">
          <Input name="note" maxLength={300} placeholder="Supplier, invoice, batch" />
        </Field>
      </div>
      <Load query={query} empty={!rows.length && "No products found"}>
        <Table columns={["Product", { label: "Available", right: true, className: "max-sm:hidden" }, { label: "Waiting", right: true, className: "max-sm:hidden" }, { label: "Packs received", right: true }]}>
          {rows.map((row) => (
            <tr key={row.variantId}>
              <td>
                <strong>{row.name}</strong>, {row.size} <span className="text-xs text-umber">{row.sku}</span>
              </td>
              <td className="text-right tabular-nums max-sm:hidden">{row.available}</td>
              <td className="text-right tabular-nums max-sm:hidden">{row.waiting}</td>
              <td className="text-right">
                <Input
                  type="number" min={0} max={1_000_000} step={1} inputMode="numeric" className="w-24! text-right"
                  aria-label={`Packs of ${row.name}, ${row.size}`}
                  value={packs[row.variantId] ?? ""}
                  onChange={(event) => setPacks({ ...packs, [row.variantId]: event.target.value })}
                />
              </td>
            </tr>
          ))}
        </Table>
      </Load>
    </FormDialog>
  );
}
