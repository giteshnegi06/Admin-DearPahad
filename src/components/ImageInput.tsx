import { ImagePlus } from "lucide-react";
import { useId } from "react";
import { api } from "../app/api";
import { useAction } from "./ui";

/** Uploads pictures at once and hands back their addresses. */
export default function ImageInput({ label, multiple, onAdd }: { label: string; multiple?: boolean; onAdd: (sources: string[]) => void }) {
  const id = useId();
  const [upload, { isLoading }] = api.useUploadMutation();
  const run = useAction();
  return (
    <span className="inline-flex">
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        disabled={isLoading}
        className="peer sr-only"
        onChange={async ({ target }) => {
          const files = [...(target.files ?? [])];
          target.value = "";
          if (files.length) await run(upload(files).unwrap().then((saved) => onAdd(saved.map(({ src }) => src))), "Uploaded. Save to keep it.");
        }}
      />
      <label
        htmlFor={id}
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-sand bg-white/80 px-4.5 font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-clay hover:bg-white"
      >
        <ImagePlus className="size-4" /> {isLoading ? "Uploading…" : label}
      </label>
    </span>
  );
}
