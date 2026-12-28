import { Ban, CircleCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../app/api";
import type { Product, ProductStatus } from "../app/types";
import { Badge, Button, Card, FormDialog, IconButton, Load, PageHead, Pager, SearchBox, Select, Table, Tabs, Thumb, type Tone, useAction, useFilters } from "../components/ui";
import { rupees } from "../lib/format";

export const statusTexts: Record<ProductStatus, [string, Tone]> = {
  active: ["On sale", "green"], paused: ["Paused", "amber"], draft: ["Draft", "blue"], archived: ["Archived", "gray"],
};

export default function ProductsPage() {
  const { get, page, set } = useFilters();
  const navigate = useNavigate();
  const { data: categories = [] } = api.useCategoriesQuery();
  const query = api.useProductsQuery({ q: get("q"), status: get("status"), categoryId: get("category"), page });
  const { items = [], meta } = query.data ?? {};
  const [setStatus] = api.useProductStatusMutation();
  const [deleting, setDeleting] = useState<Pick<Product, "id" | "name" | "status"> | null>(null);
  const run = useAction();
  return (
    <>
      <PageHead title="Products">
        <Button look="primary" onClick={() => navigate("/products/new")}>
          <Plus /> Add product
        </Button>
      </PageHead>
      <Card>
        <div className="flex flex-col gap-3 border-b border-sand p-3">
          <Tabs
            value={get("status")}
            onChange={(status) => set({ status })}
            options={[{ value: "", label: "All" }, ...Object.entries(statusTexts).map(([value, [label]]) => ({ value, label }))]}
          />
          <div className="flex flex-wrap gap-2">
            <SearchBox value={get("q")} onChange={(q) => set({ q })} placeholder="Name, Hindi name or SKU" />
            <Select aria-label="Category" value={get("category")} onChange={(event) => set({ category: event.target.value })} className="w-48!">
              <option value="">All categories</option>
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </Select>
          </div>
        </div>
        <Load query={query} empty={!items.length && "No products found"}>
          <Table columns={["Product", "Category", "Status", { label: "Price from", right: true }, { label: "Available", right: true }, { label: <span className="sr-only">Actions</span> }]}>
            {items.map((product) => (
              <tr key={product.id} className="hover:bg-linen">
                <td>
                  <Link to={`/products/${product.id}`} className="flex items-center gap-3 hover:underline">
                    <Thumb src={product.image} />
                    <span>
                      <strong>{product.name}</strong>
                      <span className="block text-xs text-umber">{[product.localName, `${product.sizes} sizes`].filter(Boolean).join(" · ")}</span>
                    </span>
                  </Link>
                </td>
                <td>{product.category}</td>
                <td><Badge tone={statusTexts[product.status][1]}>{statusTexts[product.status][0]}</Badge></td>
                <td className="text-right tabular-nums">{product.priceFrom === null ? "–" : rupees(product.priceFrom)}</td>
                <td className="text-right tabular-nums">{product.available}</td>
                <td>
                  <span className="flex justify-end gap-1">
                    <IconButton label={`Change ${product.name}`} onClick={() => navigate(`/products/${product.id}`)}><Pencil /></IconButton>
                    {product.status === "active" ? (
                      <IconButton label={`Pause ${product.name}`} onClick={() => run(setStatus({ id: product.id, status: "paused" }).unwrap(), `${product.name} is paused.`)}><Ban /></IconButton>
                    ) : (
                      <IconButton label={`Put ${product.name} on sale`} onClick={() => run(setStatus({ id: product.id, status: "active" }).unwrap(), `${product.name} is on sale.`)}><CircleCheck /></IconButton>
                    )}
                    <IconButton danger label={`Delete ${product.name}`} onClick={() => setDeleting(product)}><Trash2 /></IconButton>
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        </Load>
        <Pager meta={meta} onPage={(next) => set({ page: next })} />
      </Card>
      {deleting && <DeleteDialog product={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

/** The first delete moves a product to the archive, the second one removes it for good. */
function DeleteDialog({ product: { id, name, status }, onClose }: { product: Pick<Product, "id" | "name" | "status">; onClose: () => void }) {
  const [setStatus] = api.useProductStatusMutation();
  const [remove] = api.useDeleteProductMutation();
  const forGood = status === "archived";
  return (
    <FormDialog
      danger
      title={forGood ? `Delete ${name} for good?` : `Delete ${name}?`}
      submit={forGood ? "Delete for good" : "Delete"}
      onClose={onClose}
      onSubmit={() => (forGood ? remove(id).unwrap() : setStatus({ id, status: "archived" }).unwrap())}
    >
      <p>
        {forGood
          ? "Its sizes, photos and stock history go with it. This cannot be undone. A product that was ever ordered stays in the archive."
          : "It leaves the shop and this list. You find it under Archived, where you can bring it back or delete it for good."}
      </p>
    </FormDialog>
  );
}
