import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../app/api";
import type { Category } from "../app/types";
import ImageInput from "../components/ImageInput";
import { Badge, Button, Card, Check, Field, FormDialog, Input, Load, PageHead, Table, Textarea, Thumb, useAction } from "../components/ui";

export default function CategoriesPage() {
  const query = api.useCategoriesQuery();
  const [open, setOpen] = useState<Category | "new" | null>(null);
  const [remove] = api.useDeleteCategoryMutation();
  const run = useAction();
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
                    <Button onClick={() => setOpen(category)}>Change</Button>
                    {!category.productCount && (
                      <Button look="quiet" onClick={() => run(remove(category.id).unwrap(), `${category.name} was deleted.`)}>Delete</Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        </Load>
      </Card>
      {open && <Editor category={open === "new" ? undefined : open} position={query.data?.length ?? 0} onClose={() => setOpen(null)} />}
    </>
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
