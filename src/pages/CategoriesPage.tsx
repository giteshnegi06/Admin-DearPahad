import { Ban, CircleCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import type { Category } from "../app/types";
import ImageInput from "../components/ImageInput";
import { Badge, Button, Card, Check, Field, FormDialog, IconButton, Input, Load, PageHead, Select, Table, Textarea, Thumb, useAction } from "../components/ui";

export default function CategoriesPage() {
  const query = api.useCategoriesQuery();
  const [open, setOpen] = useState<Category | "new" | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [save, saving] = api.useSaveCategoryMutation();
  const run = useAction();
  /** Shows a category in the shop, or hides it. The rest of it stays as it is. */
  const toggle = ({ id, productCount, ...category }: Category) => {
    const isActive = !category.isActive;
    return run(
      save({ id, body: { ...category, isActive } }).unwrap(),
      isActive ? `${category.name} is shown in the shop again.` : `${category.name} and its products are hidden in the shop.`,
    );
  };
  return (
    <>
      <PageHead title="Categories">
        <Button look="primary" onClick={() => setOpen("new")}><Plus /> Add category</Button>
      </PageHead>
      <Card>
        <Load query={query} empty={!query.data?.length && "No categories yet"}>
          <Table columns={["Category", "Web address", { label: "Products", right: true }, "Shown", { label: <span className="sr-only">Actions</span> }]}>
            {query.data?.map((category) => (
              <tr key={category.id}>
                <td>
                  <span className="flex items-center gap-3"><Thumb src={category.image} /><strong>{category.name}</strong></span>
                </td>
                <td className="text-umber">{category.slug}</td>
                <td className="text-right">
                  <Link to={`/products?category=${category.id}`} className="font-semibold underline">{category.productCount}</Link>
                </td>
                <td><Badge tone={category.isActive ? "green" : "gray"}>{category.isActive ? "Yes" : "Hidden"}</Badge></td>
                <td>
                  <span className="flex justify-end gap-1">
                    <IconButton label={`Change ${category.name}`} onClick={() => setOpen(category)}><Pencil /></IconButton>
                    <IconButton label={`${category.isActive ? "Disable" : "Enable"} ${category.name}`} disabled={saving.isLoading} onClick={() => toggle(category)}>
                      {category.isActive ? <Ban /> : <CircleCheck />}
                    </IconButton>
                    <IconButton danger label={`Delete ${category.name}`} onClick={() => setDeleting(category)}><Trash2 /></IconButton>
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        </Load>
      </Card>
      {open && <Editor category={open === "new" ? undefined : open} position={query.data?.length ?? 0} onClose={() => setOpen(null)} />}
      {deleting && <DeleteDialog category={deleting} others={(query.data ?? []).filter(({ id }) => id !== deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

/** Every product needs a category, so the products move to another one first. */
function DeleteDialog({ category, others, onClose }: { category: Category; others: Category[]; onClose: () => void }) {
  const [remove] = api.useDeleteCategoryMutation();
  const count = category.productCount;
  const products = count === 1 ? "1 product" : `${count} products`;
  return (
    <FormDialog
      danger
      title={`Delete ${category.name}?`}
      submit="Delete"
      disabled={count > 0 && !others.length}
      onClose={onClose}
      onSubmit={(data) => remove({ id: category.id, moveTo: String(data.get("moveTo") ?? "") || undefined }).unwrap()}
    >
      <p>The category is gone for good. To take it out of the shop only for a while, use Disable.</p>
      {others.length > 0 && (
        <Field
          label={count ? `Move its ${products} to` : "Move archived products to"}
          hint={count ? "No product is deleted. Archived products move too." : "Only needed if archived products are still in this category."}
        >
          <Select name="moveTo" required={count > 0} defaultValue="">
            <option value="">{count ? "Choose a category" : "No archived products"}</option>
            {others.map(({ id, name, isActive }) => <option key={id} value={id}>{isActive ? name : `${name} (hidden)`}</option>)}
          </Select>
        </Field>
      )}
      {count > 0 && !others.length && <p>Add another category first, for its {products}.</p>}
    </FormDialog>
  );
}

function Editor({ category, position, onClose }: { category?: Category; position: number; onClose: () => void }) {
  const [save] = api.useSaveCategoryMutation();
  const [image, setImage] = useState(category?.image ?? null);
  return (
    <FormDialog
      title={category ? category.name : "New category"}
      submit="Save"
      onClose={onClose}
      onSubmit={(data) =>
        save({
          id: category?.id,
          body: { ...Object.fromEntries(data), position: Number(data.get("position")), isActive: data.get("isActive") === "on", image },
        }).unwrap()
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input name="name" required minLength={2} maxLength={80} defaultValue={category?.name} /></Field>
        <Field label="Web address"><Input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Small letters, numbers and single hyphens" placeholder="dry-fruits" defaultValue={category?.slug} /></Field>
      </div>
      <Field label="Description"><Textarea name="description" rows={2} maxLength={500} defaultValue={category?.description} /></Field>
      <div className="flex items-center gap-3">
        <Thumb src={image} className="size-16" />
        <ImageInput label="Upload picture" onAdd={([src]) => setImage(src!)} />
      </div>
      <Field label="Title in search results"><Input name="seoTitle" maxLength={120} defaultValue={category?.seoTitle ?? ""} /></Field>
      <Field label="Text in search results"><Textarea name="seoDescription" rows={2} maxLength={320} defaultValue={category?.seoDescription ?? ""} /></Field>
      <Field label="Place in the list" hint="Smaller numbers come first"><Input name="position" type="number" min={0} step={1} defaultValue={category?.position ?? position} /></Field>
      <Check name="isActive" defaultChecked={category?.isActive ?? true} label="Show in the shop. Hiding it also hides its products." />
    </FormDialog>
  );
}
