import { Archive, ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../app/api";
import type { Category, Product, ProductSize } from "../app/types";
import ImageInput from "../components/ImageInput";
import { Badge, Button, Card, Check, Field, IconButton, Input, Load, PageHead, Select, Textarea, Thumb, useAction } from "../components/ui";
import { problemOf, storeUrl } from "../lib/format";
import { PolicyFields } from "./InventoryPage";
import { statusTexts } from "./ProductsPage";

const newSize: ProductSize = {
  label: "", sku: "", price: 0, originalPrice: null, openingStock: 0, lowStockThreshold: 10, salePolicy: "deny", oversellLimit: null, expectedDate: null,
};
const emptyProduct: Omit<Product, "id"> = {
  name: "", localName: null, slug: "", categoryId: "", status: "draft", image: null, photos: [], badges: [], intro: "", description: "",
  usageTitle: "How to enjoy it", usageText: "", notFood: false, position: 0, searchKeywords: "", seoTitle: null, seoDescription: null, sizes: [newSize],
};
const toSlug = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export default function ProductPage() {
  const { id = "new" } = useParams();
  const isNew = id === "new";
  const query = api.useProductQuery(id, { skip: isNew, refetchOnMountOrArgChange: true });
  const categories = api.useCategoriesQuery();
  if (!categories.data) return <Load query={categories}>{null}</Load>;
  if (isNew) return <Editor key="new" categories={categories.data} initial={emptyProduct} />;
  // The key starts the form again after saving, with what the server has saved.
  return (
    <Load query={query}>
      {query.currentData && !(query.isFetching && !query.isSuccess) && (
        <Editor key={(query.currentData as Product & { updatedAt: string }).updatedAt + id} id={id} categories={categories.data} initial={query.currentData} />
      )}
    </Load>
  );
}

function Editor({ id, initial, categories }: { id?: string; initial: Omit<Product, "id">; categories: Category[] }) {
  const [product, setProduct] = useState(initial);
  const [error, setError] = useState("");
  const [save, { isLoading }] = api.useSaveProductMutation();
  const [setStatus] = api.useProductStatusMutation();
  const run = useAction();
  const navigate = useNavigate();
  const change = (changes: Partial<Product>) => setProduct((old) => ({ ...old, ...changes }));
  const changeSize = (index: number, changes: Partial<ProductSize>) =>
    change({ sizes: product.sizes.map((size, i) => (i === index ? { ...size, ...changes } : size)) });
  const text = (key: "intro" | "description" | "usageTitle" | "usageText" | "searchKeywords" | "localName" | "seoTitle" | "seoDescription") => ({
    value: product[key] ?? "",
    onChange: (event: { target: { value: string } }) => change({ [key]: event.target.value }),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    // Only what the server knows how to save; the stock numbers are read-only here.
    const body = {
      name: product.name, localName: product.localName, slug: product.slug, categoryId: product.categoryId,
      status: product.status === "archived" ? "paused" : product.status, image: product.image, photos: product.photos,
      badges: product.badges.map((badge) => badge.trim()).filter(Boolean), intro: product.intro, description: product.description,
      usageTitle: product.usageTitle, usageText: product.usageText, notFood: product.notFood, position: product.position,
      searchKeywords: product.searchKeywords, seoTitle: product.seoTitle, seoDescription: product.seoDescription,
      sizes: product.sizes.map(({ onHand: _onHand, reserved: _reserved, waiting: _waiting, ...size }) => size),
    };
    try {
      const saved = await save({ id, body }).unwrap();
      await run(Promise.resolve(), "The product was saved.");
      if (!id) navigate(`/products/${saved.id}`, { replace: true });
    } catch (problem) {
      setError(problemOf(problem));
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <PageHead title={<span className="flex items-center gap-2.5">{id ? initial.name : "New product"}{id && <Badge tone={statusTexts[initial.status][1]}>{statusTexts[initial.status][0]}</Badge>}</span>}>
        {id && initial.status === "active" && (
          <a href={`${storeUrl}/shop/${initial.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 font-semibold text-umber hover:bg-forest/8">
            <ExternalLink className="size-4" /> View in shop
          </a>
        )}
        {id && initial.status !== "archived" && (
          <IconButton label="Move to the archive" onClick={() => run(setStatus({ id, status: "archived" }).unwrap(), "The product is archived.").then((ok) => ok && navigate("/products"))}><Archive /></IconButton>
        )}
        <Button type="submit" look="primary" busy={isLoading}>Save</Button>
      </PageHead>
      {error && <p role="alert" className="rounded-2xl border border-rust/30 bg-[#f8dfd6] px-4 py-3 font-semibold text-[#8a3517]">{error}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Product">
            <Grid>
              <Field label="Name">
                <Input
                  required minLength={2} maxLength={120} value={product.name}
                  // A saved product keeps its address, unless someone changes it on purpose.
                  onChange={({ target: { value } }) => change({ name: value, ...(!id && product.slug === toSlug(product.name) && { slug: toSlug(value) }) })}
                />
              </Field>
              <Field label="Local name (optional)">
                <Input maxLength={120} placeholder="Gutti Ka Tel" {...text("localName")} />
              </Field>
              <Field label="Short text next to the price" className="sm:col-span-2">
                <Textarea maxLength={600} {...text("intro")} />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <Textarea rows={4} maxLength={5000} {...text("description")} />
              </Field>
              <Field label="Title of the usage text">
                <Input maxLength={120} {...text("usageTitle")} />
              </Field>
              <Field label="Badges" hint="Up to 5, separated by commas">
                <Input value={product.badges.join(",")} onChange={(event) => change({ badges: event.target.value ? event.target.value.split(",").map((badge) => badge.trimStart()).slice(0, 5) : [] })} />
              </Field>
              <Field label="How to use it" className="sm:col-span-2">
                <Textarea maxLength={2000} {...text("usageText")} />
              </Field>
            </Grid>
          </Card>

          <Card
            title="Pack sizes and prices"
            action={<Button onClick={() => change({ sizes: [...product.sizes, newSize] })}><Plus /> Add size</Button>}
          >
            <ul>
              {product.sizes.map((size, index) => (
                <li key={size.id ?? `new-${index}`} className="border-b border-sand p-4 last:border-0">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <Field label="Size">
                      <Input required maxLength={40} placeholder="250g" value={size.label} onChange={(e) => changeSize(index, { label: e.target.value })} />
                    </Field>
                    <Field label="SKU">
                      <Input required maxLength={40} placeholder="DP-WAL-250G" value={size.sku} onChange={(e) => changeSize(index, { sku: e.target.value.toUpperCase() })} />
                    </Field>
                    <Field label="Price in ₹">
                      <Input required type="number" min={1} step="0.01" value={size.price || ""} onChange={(e) => changeSize(index, { price: Number(e.target.value) })} />
                    </Field>
                    <Field label="Price before discount">
                      <Input type="number" min={1} step="0.01" value={size.originalPrice ?? ""} onChange={(e) => changeSize(index, { originalPrice: e.target.value ? Number(e.target.value) : null })} />
                    </Field>
                  </div>
                  <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                    {size.id ? (
                      <p className="text-umber">
                        {size.onHand} on hand, {size.reserved} reserved, {size.waiting} waiting ·{" "}
                        <Link to={`/inventory?q=${encodeURIComponent(size.sku)}`} className="font-semibold underline">Change stock</Link>
                      </p>
                    ) : (
                      <Field label="Packs in stock now">
                        <Input type="number" min={0} step={1} value={size.openingStock ?? 0} onChange={(e) => changeSize(index, { openingStock: Number(e.target.value) })} />
                      </Field>
                    )}
                    <IconButton danger label={`Remove the size ${size.label}`.trim()} disabled={product.sizes.length === 1} onClick={() => change({ sizes: product.sizes.filter((_, i) => i !== index) })}>
                      <Trash2 />
                    </IconButton>
                  </div>
                  <details className="mt-1" onInvalidCapture={(event) => (event.currentTarget.open = true)}>
                    <summary className="font-semibold text-umber">Low stock, backorder and pre-order</summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <PolicyFields value={size} onChange={(changes) => changeSize(index, changes)} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Search engines">
            <Grid>
              <Field label="Web address" hint={`${storeUrl}/shop/${product.slug || "…"}. An old address keeps working after a change.`} className="sm:col-span-2">
                <Input required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Small letters, numbers and single hyphens" maxLength={120} value={product.slug} onChange={(e) => change({ slug: e.target.value })} />
              </Field>
              <Field label="Title in search results (optional)" hint={`${(product.seoTitle ?? "").length} characters, best up to 60`}>
                <Input maxLength={120} placeholder={`${product.name || "Name"} | Dear Pahad`} {...text("seoTitle")} />
              </Field>
              <Field label="Other words people search for" hint="Hindi names, other spellings">
                <Input maxLength={500} placeholder="akhrot, akrot" {...text("searchKeywords")} />
              </Field>
              <Field label="Text in search results (optional)" hint={`${(product.seoDescription ?? "").length} characters, best up to 160. Empty: the short text.`} className="sm:col-span-2">
                <Textarea rows={2} maxLength={320} {...text("seoDescription")} />
              </Field>
            </Grid>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Shop">
            <div className="flex flex-col gap-4 p-4">
              <Field label="Status">
                <Select value={product.status} onChange={(event) => change({ status: event.target.value as Product["status"] })}>
                  <option value="draft">Draft</option>
                  <option value="active">On sale</option>
                  <option value="paused">Paused</option>
                  {product.status === "archived" && <option value="archived">Archived</option>}
                </Select>
              </Field>
              <Field label="Category">
                <Select required value={product.categoryId} onChange={(event) => change({ categoryId: event.target.value })}>
                  <option value="" disabled>Choose</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Place in the list" hint="Smaller numbers come first">
                <Input type="number" min={0} step={1} value={product.position} onChange={(event) => change({ position: Number(event.target.value) })} />
              </Field>
              <Check label="Not food (hides the Nutrition panel)" checked={product.notFood} onChange={(event) => change({ notFood: event.target.checked })} />
            </div>
          </Card>
          <Card title="Pack picture">
            <div className="flex flex-wrap items-center gap-4 p-4">
              <Thumb src={product.image} className="size-24" />
              <div className="flex flex-col items-start gap-2">
                <ImageInput label={product.image ? "Replace" : "Upload"} onAdd={([src]) => change({ image: src! })} />
                <span className="text-xs text-umber">Best with a transparent background</span>
              </div>
            </div>
          </Card>
          <Card title="Photos">
            <div className="flex flex-col gap-3 p-4">
              {product.photos.map((photo, index) => {
                const swap = (other: number) => {
                  const photos = [...product.photos];
                  [photos[index], photos[other]] = [photos[other]!, photos[index]!];
                  change({ photos });
                };
                return (
                  <div key={photo.src} className="flex gap-3">
                    <Thumb src={photo.src} className="size-20" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <Input
                        aria-label="What the photo shows" placeholder="What the photo shows" maxLength={200} value={photo.alt}
                        onChange={(e) => change({ photos: product.photos.map((p, i) => (i === index ? { ...p, alt: e.target.value } : p)) })}
                      />
                      <span className="flex">
                        <Button look="quiet" className="px-2" aria-label="Move up" disabled={!index} onClick={() => swap(index - 1)}><ArrowUp /></Button>
                        <Button look="quiet" className="px-2" aria-label="Move down" disabled={index === product.photos.length - 1} onClick={() => swap(index + 1)}><ArrowDown /></Button>
                        <Button look="quiet" className="px-2" aria-label="Remove photo" onClick={() => change({ photos: product.photos.filter((_, i) => i !== index) })}><Trash2 /></Button>
                      </span>
                    </div>
                  </div>
                );
              })}
              <ImageInput multiple label="Add photos" onAdd={(added) => setProduct((old) => ({ ...old, photos: [...old.photos, ...added.map((src) => ({ src, alt: "" }))].slice(0, 10) }))} />
              <span className="text-xs text-umber">Square photos look best. The shop’s cards show the second one.</span>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-4 p-4 sm:grid-cols-2">{children}</div>;
