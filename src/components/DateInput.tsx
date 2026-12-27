import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

/** Days are texts such as 2026-12-27, as the API uses them. All sums are in UTC, so no day gets lost. */
const toText = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (day: string, count: number) => {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return toText(date);
};
/** The 31st becomes the last day of a shorter month. */
const addMonths = (day: string, count: number) => {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return toText(new Date(Date.UTC(year, month - 1 + count, Math.min(date, last))));
};
const write = (day: string, options: Intl.DateTimeFormatOptions) => new Date(day).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const months = Array.from({ length: 12 }, (_, month) => write(toText(new Date(Date.UTC(2026, month, 1))), { month: "short" }));
const size = { width: 312, height: 392 };

type DateInputProps = {
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
  /** The other end of a period. The days between get a colour. */
  other?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
};

/** A date field with the shop's own calendar. */
export default function DateInput({ value, onChange, min, max, other, placeholder = "Choose a day", required, className = "" }: DateInputProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>({});
  /** The day the keyboard is on. Its month is the one that shows. */
  const [cursor, setCursor] = useState(value || today());
  const [pickMonth, setPickMonth] = useState(false);

  // The calendar lies above everything, also above dialogs, so it has to follow its field.
  useEffect(() => {
    if (!open) return;
    const follow = () => {
      const { left, top, bottom } = button.current!.getBoundingClientRect();
      const below = bottom + 8;
      const above = top - 8 - size.height;
      setPlace({
        left: Math.max(8, Math.min(left, innerWidth - size.width - 8)),
        top: below + size.height <= innerHeight - 8 || above < 8 ? Math.max(8, Math.min(below, innerHeight - size.height - 8)) : above,
      });
    };
    follow();
    addEventListener("scroll", follow, true);
    addEventListener("resize", follow);
    return () => {
      removeEventListener("scroll", follow, true);
      removeEventListener("resize", follow);
    };
  }, [open]);
  useEffect(() => {
    if (open && !pickMonth) panel.current?.querySelector<HTMLElement>("[data-cursor]")?.focus({ preventScroll: true });
  }, [open, cursor, pickMonth]);

  const isOff = (day: string) => Boolean((min && day < min) || (max && day > max));
  const choose = (day: string) => {
    onChange(day);
    panel.current?.hidePopover();
    button.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    setCursor(next());
  };

  const [year, month] = cursor.split("-").map(Number) as [number, number];
  const first = `${cursor.slice(0, 7)}-01`;
  const start = addDays(first, -new Date(first).getUTCDay());
  const [from, to] = [value, other].filter(Boolean).sort() as [string?, string?];
  const now = today();
  const step = pickMonth ? 12 : 1;

  return (
    <span className="relative block">
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-label={value ? `${placeholder}: ${write(value, { dateStyle: "long" })}` : placeholder}
        className={`flex h-10 w-full items-center gap-2 rounded-xl border border-forest/20 bg-white/80 px-3.5 text-left whitespace-nowrap transition-colors hover:bg-white ${open ? "border-forest! bg-white" : ""} ${className}`}
      >
        <CalendarDays className="size-4 shrink-0 text-umber" />
        <span className={`flex-1 ${value ? "" : "text-umber"}`}>{value ? write(value, { day: "numeric", month: "short", year: "numeric" }) : placeholder}</span>
      </button>
      {/* The browser checks this one before a form is sent. */}
      {required && <input required tabIndex={-1} aria-hidden value={value} onChange={() => {}} onFocus={() => button.current?.focus()} className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0" />}
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Calendar"
        onToggle={(event) => {
          const isOpen = event.newState === "open";
          if (isOpen) {
            setCursor(value || (isOff(now) ? (min ?? max ?? now) : now));
            setPickMonth(false);
          }
          setOpen(isOpen);
        }}
        // A click between the days must not reach the label around the field.
        onClick={(event) => event.preventDefault()}
        style={{ ...place, width: size.width, visibility: open ? undefined : "hidden" }}
        className="glass inset-auto m-0 rounded-3xl bg-ivory/85 p-4 text-ink shadow-[0_18px_50px_rgb(27_46_33/0.25),inset_0_1px_0_white]!"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-expanded={pickMonth}
            onClick={() => setPickMonth(!pickMonth)}
            className="mr-auto rounded-full px-2.5 py-1 font-serif text-xl leading-tight font-bold lining-nums transition-colors hover:bg-forest/7"
          >
            {pickMonth ? year : write(first, { month: "long", year: "numeric" })}
          </button>
          {[-1, 1].map((way) => (
            <button
              key={way}
              type="button"
              aria-label={`${way < 0 ? "Previous" : "Next"} ${pickMonth ? "year" : "month"}`}
              onClick={() => setCursor(addMonths(cursor, way * step))}
              className="flex size-9 items-center justify-center rounded-full border border-sand bg-white/70 transition-colors hover:bg-forest hover:text-white"
            >
              {way < 0 ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
            </button>
          ))}
        </div>

        {pickMonth ? (
          <div className="mt-3 grid h-[264px] grid-cols-3 gap-2">
            {months.map((name, index) => (
              <button
                key={name}
                type="button"
                aria-pressed={index + 1 === month}
                onClick={() => {
                  setCursor(addMonths(cursor, index + 1 - month));
                  setPickMonth(false);
                }}
                className={`rounded-2xl font-semibold transition-colors ${index + 1 === month ? "bg-forest text-white" : "hover:bg-forest/8"}`}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-3 h-[264px]" onKeyDown={onKeyDown}>
            <div aria-hidden className="grid h-8 grid-cols-7 text-center text-xs font-semibold text-umber">
              {weekdays.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: 42 }, (_, index) => {
                const day = addDays(start, index);
                const isChosen = day === value;
                const isEnd = isChosen || day === other;
                const isBetween = Boolean(from && to && day >= from && day <= to && from !== to);
                return (
                  <span
                    key={day}
                    className={`flex h-9.5 items-center justify-center ${isBetween ? "bg-forest/10" : ""} ${day === from ? "rounded-l-full" : ""} ${day === to ? "rounded-r-full" : ""}`}
                  >
                    <button
                      type="button"
                      disabled={isOff(day)}
                      aria-pressed={isChosen}
                      aria-current={day === now ? "date" : undefined}
                      aria-label={write(day, { dateStyle: "full" })}
                      data-cursor={day === cursor || undefined}
                      tabIndex={day === cursor ? 0 : -1}
                      onClick={() => choose(day)}
                      className={`flex size-9 items-center justify-center rounded-full tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                        isChosen ? "bg-forest font-bold text-white" : isEnd ? "bg-moss/25 font-bold" : `enabled:hover:bg-forest/12 ${day.slice(0, 7) === cursor.slice(0, 7) ? "" : "text-umber/70"}`
                      } ${day === now && !isChosen ? "font-bold text-rust ring-1 ring-rust/50 ring-inset" : ""}`}
                    >
                      {Number(day.slice(8))}
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-2 flex justify-between border-t border-sand pt-2.5">
          <button type="button" disabled={!value} onClick={() => choose("")} className="rounded-full px-3.5 py-1.5 font-semibold text-umber transition-colors enabled:hover:bg-forest/7 disabled:opacity-40">
            Clear
          </button>
          <button type="button" disabled={isOff(now)} onClick={() => choose(now)} className="rounded-full bg-forest px-4 py-1.5 font-semibold text-white transition-colors enabled:hover:bg-moss disabled:opacity-40">
            Today
          </button>
        </div>
      </div>
    </span>
  );
}
