import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, X } from "lucide-react";
import { type ComponentProps, type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../app/api";
import { useAppDispatch } from "../app/store";
import { show } from "../app/toasts";
import type { OrderStatus, PaymentStatus } from "../app/types";
import { picture, problemOf } from "../lib/format";

const looks = {
  primary: "bg-forest text-white hover:bg-moss",
  plain: "border border-sand bg-white/80 hover:bg-white",
  danger: "bg-rust text-white hover:bg-[#7a3f26]",
  quiet: "text-umber hover:bg-forest/8 hover:text-ink",
};
type ButtonProps = ComponentProps<"button"> & { look?: keyof typeof looks; busy?: boolean };
export const Button = ({ look = "plain", busy, className = "", children, ...props }: ButtonProps) => (
  <button
    type="button"
    {...props}
    disabled={props.disabled || busy}
    className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-4.5 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 ${looks[look]} ${className}`}
  >
    {busy && <Loader2 className="animate-spin" />}
    {children}
  </button>
);
/** Only an icon. Its name is read aloud, and shows when the mouse rests on it. */
export const IconButton = ({ label, danger, className = "", ...props }: Omit<ButtonProps, "look"> & { label: string; danger?: boolean }) => (
  <Button look="quiet" title={label} aria-label={label} {...props} className={`w-10 px-0! [&_svg]:size-4.5 ${danger ? "hover:bg-rust/10! hover:text-rust!" : ""} ${className}`} />
);

const field =
  "w-full rounded-xl border border-forest/20 bg-white/80 px-3.5 text-ink placeholder:text-umber/80 focus:bg-white disabled:bg-linen disabled:text-umber";
export const Input = ({ className = "", ...props }: ComponentProps<"input">) => <input {...props} className={`${field} h-10 ${className}`} />;
export const Textarea = ({ className = "", ...props }: ComponentProps<"textarea">) => (
  <textarea rows={3} {...props} className={`${field} py-2 ${className}`} />
);
/** A real select, so forms and the keyboard work as usual. The look of its list is in index.css. */
export const Select = ({ className = "", ...props }: ComponentProps<"select">) => <select {...props} className={`dropdown ${field} h-10 pr-10 ${className}`} />;
export const Field = ({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) => (
  <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
    <span className="text-[13px] font-semibold">{label}</span>
    {children}
    {hint && <span className="text-xs leading-snug text-umber">{hint}</span>}
  </label>
);
export const Check = ({ label, ...props }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) => (
  <label className="flex cursor-pointer items-start gap-2">
    <input {...props} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-forest" />
    <span>{label}</span>
  </label>
);

export const Card = ({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`glass rounded-3xl ${className}`}>
    {title && (
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-sand px-4 py-2">
        <h2 className="font-serif text-xl leading-tight font-bold lining-nums">{title}</h2>
        {action}
      </header>
    )}
    {children}
  </section>
);
export const PageHead = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="font-serif text-4xl leading-tight font-semibold lining-nums">{title}</h1>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

/** One meaning each: the same colour says the same on every page. */
const tones = {
  /** Good, finished */
  green: "bg-[#d5edcf] text-[#1f5420]",
  /** Waits for something, or needs a look */
  amber: "bg-[#fdeab0] text-[#6b4700]",
  /** Money has to go back */
  orange: "bg-[#ffdcbd] text-[#8a3c00]",
  /** Stopped */
  red: "bg-[#fbd3cd] text-[#97190f]",
  /** Came back */
  rose: "bg-[#fad6e6] text-[#8c1650]",
  /** New, just begun */
  blue: "bg-[#d3e4fb] text-[#124a8c]",
  /** Ready for the next step */
  violet: "bg-[#e4dafb] text-[#54299b]",
  /** Moving, and strong when it arrives today */
  teal: "bg-[#c8ebe7] text-[#0b5650]",
  tealStrong: "bg-[#0f6b63] text-white",
  /** Of no concern */
  gray: "bg-[#e6e2d8] text-umber",
};
export type Tone = keyof typeof tones;
export const Badge = ({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-sans text-xs font-bold whitespace-nowrap ${tones[tone]}`}>
    {tone !== "gray" && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
    {children}
  </span>
);
const orderTones: Record<OrderStatus, Tone> = {
  pending_payment: "amber", confirmed: "blue", packed: "violet", on_the_way: "teal", out_for_delivery: "tealStrong", delivered: "green", cancelled: "red", returned: "rose",
};
export const OrderBadge = ({ status, title }: { status: OrderStatus; title: string }) => <Badge tone={orderTones[status]}>{title}</Badge>;
const paymentTexts: Record<PaymentStatus, [string, Tone]> = {
  pending: ["Not paid yet", "amber"], paid: ["Paid", "green"], refund_due: ["Refund due", "orange"], partly_refunded: ["Partly refunded", "orange"],
  refunded: ["Refunded", "rose"], not_needed: ["Nothing to pay", "gray"],
};
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => <Badge tone={paymentTexts[status][1]}>{paymentTexts[status][0]}</Badge>;
export const methodTexts: Record<string, string> = {
  cod: "Cash on delivery", upi: "UPI", card: "Card", netbanking: "NetBanking", bank: "Bank transfer", none: "Free replacement",
};

export const Thumb = ({ src, className = "size-10" }: { src: string | null; className?: string }) => (
  <span className={`block shrink-0 overflow-hidden rounded-xl bg-white/70 ${className}`}>
    {src && <img src={picture(src)} alt="" loading="lazy" className="size-full object-contain" />}
  </span>
);

type Column = { label: ReactNode; right?: boolean; className?: string } | string;
export const Table = ({ columns, children }: { columns: Column[]; children: ReactNode }) => (
  <div className="relative overflow-x-auto">
    <table className="w-full border-collapse text-left [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_tbody_tr]:border-t [&_tbody_tr]:border-sand">
      <thead>
        <tr className="h-10 text-xs text-umber">
          {columns.map((column, index) => {
            const { label, right, className = "" } = typeof column === "string" ? { label: column } : column;
            return (
              <th key={index} scope="col" className={`font-semibold whitespace-nowrap ${right ? "text-right" : ""} ${className}`}>
                {label}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

/** Shows loading, an error with a retry button, an empty text, or the content. */
export function Load({
  query, empty, children,
}: {
  query: { isLoading: boolean; isFetching?: boolean; error?: unknown; data?: unknown; refetch: () => unknown };
  empty?: string | false;
  children: ReactNode;
}) {
  if (query.data === undefined && query.error)
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <AlertTriangle className="text-rust" />
        <p>{problemOf(query.error)}</p>
        <Button onClick={() => query.refetch()}>Try again</Button>
      </div>
    );
  if (query.data === undefined)
    return (
      <p role="status" className="flex justify-center px-4 py-12 text-umber">
        <Loader2 className="animate-spin" aria-label="Loading" />
      </p>
    );
  if (empty) return <p className="px-4 py-12 text-center text-umber">{empty}</p>;
  // Only the rows get paler: on the whole part it would switch off the glass.
  return <div className={query.isFetching ? "[&_tbody]:opacity-60 [&_tbody]:transition-opacity [&_tbody]:delay-200" : ""}>{children}</div>;
}

/** Filters live in the address, so the Back button and shared links work. A new filter starts at page 1. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (changes: Record<string, string | number | undefined>) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (!("page" in changes)) next.delete("page");
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === "" || value === 1) next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace: true },
    );
  return { get: (key: string) => params.get(key) ?? "", page: Number(params.get("page")) || 1, set };
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const latest = useRef(onChange);
  latest.current = onChange;
  // The Back button or a link can change the search from outside.
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => latest.current(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, value]);
  return (
    <span className="relative block w-full sm:w-72">
      <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-umber" />
      <Input type="search" aria-label={placeholder} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} className="rounded-full! pl-10" maxLength={100} />
    </span>
  );
}

/** Beside something this person has not opened yet. */
export const NewTag = () => <span className="ml-2 inline-block rounded-full bg-rust px-2 text-xs leading-5 font-bold text-white">New</span>;

export const Tabs = ({ options, value, onChange }: { options: { value: string; label: string; count?: number; isNew?: boolean }[]; value: string; onChange: (value: string) => void }) => (
  <div className="relative flex max-w-full gap-0.5 self-start overflow-x-auto rounded-full [scrollbar-width:none] bg-forest/7 p-1" role="group" aria-label="Filter">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className={`flex h-8.5 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold whitespace-nowrap transition-colors ${option.value === value ? "bg-forest text-white" : "text-umber hover:bg-white/70 hover:text-ink"}`}
      >
        {option.label}
        {Boolean(option.count) && (
          <span className={`rounded-full px-1.5 text-xs ${option.isNew ? "bg-rust font-bold text-white" : option.value === value ? "bg-white/20" : "bg-forest/10"}`}>{option.count}</span>
        )}
        {option.isNew && !option.count && <span className="size-2 rounded-full bg-rust" />}
        {option.isNew && <span className="sr-only">(new)</span>}
      </button>
    ))}
  </div>
);

export const Pager = ({ meta, onPage }: { meta: { page: number; pages: number; total: number } | undefined; onPage: (page: number) => void }) =>
  !meta || meta.pages <= 1 ? null : (
    <footer className="flex items-center justify-between border-t border-sand px-4 py-2 text-umber">
      <span>
        Page {meta.page} of {meta.pages} · {meta.total} in all
      </span>
      <span className="flex gap-1">
        <Button look="quiet" aria-label="Previous page" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          <ChevronLeft />
        </Button>
        <Button look="quiet" aria-label="Next page" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>
          <ChevronRight />
        </Button>
      </span>
    </footer>
  );

type DialogProps = { title: string; onClose: () => void; children: ReactNode; wide?: boolean };
/** Mounted means open. */
export function Dialog({ title, onClose, children, wide }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`no-print m-auto max-h-[90dvh] w-[calc(100%-24px)] rounded-3xl bg-[#fdfbf6] p-0 text-ink shadow-2xl ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-sand bg-[#fdfbf6] px-5 py-3">
        <h2 className="font-serif text-2xl leading-tight font-bold lining-nums">{title}</h2>
        <Button look="quiet" aria-label="Close" onClick={onClose} className="px-2">
          <X />
        </Button>
      </header>
      {children}
    </dialog>
  );
}

/** A dialog with a form. Closes when `onSubmit` succeeds and shows the reason when it does not. */
export function FormDialog({
  title, onClose, onSubmit, submit, danger, wide, children, disabled,
}: DialogProps & { onSubmit: (data: FormData) => Promise<unknown>; submit: string; danger?: boolean; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit(new FormData(event.currentTarget));
      onClose();
    } catch (problem) {
      setError(problemOf(problem));
      setBusy(false);
    }
  };
  return (
    <Dialog title={title} onClose={onClose} wide={wide}>
      <form onSubmit={send}>
        <div className="flex flex-col gap-4 p-5">{children}</div>
        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-sand bg-[#fdfbf6] px-5 py-3">
          <p role="alert" className="mr-auto min-w-0 flex-1 text-[13px] font-semibold text-rust">
            {error}
          </p>
          <Button onClick={onClose}>Close</Button>
          <Button type="submit" look={danger ? "danger" : "primary"} busy={busy} disabled={disabled}>
            {submit}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}

/** Runs something and says how it went. */
export function useAction() {
  const dispatch = useAppDispatch();
  return async (work: Promise<unknown>, success: string) => {
    try {
      await work;
      dispatch(show({ kind: "good", text: success }));
      return true;
    } catch (error) {
      dispatch(show({ kind: "bad", text: problemOf(error) }));
      return false;
    }
  };
}

export function DownloadButton({ url, name }: { url: string; name: string }) {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const download = async () => {
    setBusy(true);
    const file = dispatch(api.endpoints.file.initiate(url, { forceRefetch: true }));
    await run(
      file.unwrap().then((href) => {
        Object.assign(document.createElement("a"), { href, download: `${name}-${new Date().toLocaleDateString("en-CA")}.csv` }).click();
      }),
      "The list was downloaded.",
    );
    // The browser needs the file for a moment longer.
    setTimeout(() => file.unsubscribe(), 10_000);
    setBusy(false);
  };
  return (
    <Button onClick={download} busy={busy}>
      Export CSV
    </Button>
  );
}
