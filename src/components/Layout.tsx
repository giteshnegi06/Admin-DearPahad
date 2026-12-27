import {
  Bell, Boxes, CalendarDays, ExternalLink, LayoutDashboard, LogOut, Menu, MessageSquareWarning, Package, Search, Settings, ShoppingCart, Tags, Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { api } from "../app/api";
import { signedOut } from "../app/session";
import { useAppDispatch, useMe } from "../app/store";
import { useLive } from "../app/useLive";
import { useNews, useReadOnVisit } from "../app/useNews";
import { ago, storeUrl } from "../lib/format";
import { Button, Input } from "./ui";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/orders", label: "Orders", icon: ShoppingCart, count: "orders", todo: "To pack or to ship" },
  { to: "/inventory", label: "Inventory", icon: Boxes, count: "stock", todo: "Low or sold out" },
  { to: "/products", label: "Products", icon: Package },
  { to: "/categories", label: "Categories", icon: Tags },
  { to: "/returns", label: "Returns", icon: MessageSquareWarning, count: "returns", todo: "To answer" },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export default function Layout() {
  useLive();
  useReadOnVisit();
  const { countIn } = useNews();
  const { data: unread = 0 } = api.useUnreadQuery();
  const me = useMe();
  const dispatch = useAppDispatch();
  const [logout] = api.useLogoutMutation();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data } = api.useDashboardQuery(30);
  const counts = {
    orders: data && data.orders.pack + data.orders.ship,
    stock: data && data.stock.low + data.stock.out,
    returns: data?.openReturns,
  };
  const newIn = (to: string) => (to === "/notifications" ? unread : countIn(to));
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  const today = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

  return (
    <>
      <div aria-hidden className="backdrop no-print" />
      <div className="lg:m-3 lg:grid lg:min-h-[calc(100dvh-24px)] lg:grid-cols-[232px_1fr] lg:gap-3 lg:rounded-[36px] lg:border lg:border-white/80 lg:p-3 print:m-0 print:block print:border-0 print:p-0">
        {open && <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-forest/40 backdrop-blur-xs lg:hidden" />}
        <aside
          className={`no-print glass fixed inset-y-3 left-3 z-40 flex w-60 flex-col gap-5 overflow-y-auto rounded-[28px] p-3 pt-5 transition-transform max-lg:bg-ivory lg:sticky lg:top-6 lg:h-[calc(100dvh-48px)] lg:w-auto lg:translate-x-0 ${open ? "" : "-translate-x-[calc(100%+12px)] max-lg:invisible"}`}
        >
          <Link to="/" className="px-2.5">
            <img src="/logo-primary-hd.svg" alt="Dear Pahad" className="h-9" />
          </Link>
          <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
            {links.map(({ to, label, icon: Icon, ...link }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex h-11 shrink-0 items-center gap-3 rounded-full px-3.5 font-semibold transition-colors ${isActive ? "bg-forest text-white shadow-[0_6px_18px_rgb(27_46_33/0.28)]" : "text-umber hover:bg-white/80 hover:text-ink"}`
                }
              >
                <Icon className="size-4.5 shrink-0" strokeWidth={1.75} />
                {label}
                <span className="ml-auto flex shrink-0 gap-1 text-center text-xs leading-5 font-bold whitespace-nowrap">
                  {newIn(to) > 0 && <span className="rounded-full bg-rust px-2 text-white">{newIn(to) > 99 ? "99+" : newIn(to)}{to !== "/notifications" && " new"}</span>}
                  {"count" in link && Boolean(counts[link.count]) && (
                    <span title={link.todo} className="min-w-6 rounded-full bg-[#e9b872] px-1.5 text-forest">{counts[link.count]}</span>
                  )}
                </span>
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2.5 rounded-full bg-white/70 p-1.5">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-clay font-serif text-lg font-bold text-white uppercase">
              {me?.name.trim()[0]}
            </span>
            <p className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-semibold">{me?.name}</span>
              <span className="text-xs text-umber">{me?.role === "admin" ? "Admin" : "Staff"}</span>
            </p>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-umber transition-colors hover:bg-forest hover:text-white"
              onClick={async () => {
                await logout();
                dispatch(signedOut());
                dispatch(api.util.resetApiState());
              }}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="no-print sticky top-0 z-20 flex items-center gap-2 p-3 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-z-1 before:h-22 before:mask-linear-[black_55%,transparent] before:backdrop-blur-md sm:gap-3 lg:top-3">
            <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)} className="glass relative flex size-11 shrink-0 items-center justify-center rounded-full lg:hidden">
              <Menu className="size-5" />
              {unread > 0 && <span className="absolute top-0.5 right-0.5 size-2.5 rounded-full bg-rust" />}
            </button>
            <GlobalSearch />
            <span className="glass ml-auto hidden h-11 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap xl:flex">
              <CalendarDays className="size-4 text-umber" /> {today}
            </span>
            <a href={storeUrl} target="_blank" rel="noreferrer" className="glass hidden h-11 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap transition-colors hover:text-clay max-xl:ml-auto sm:flex">
              <ExternalLink className="size-4 text-umber" /> Open shop
            </a>
            <BellMenu />
          </header>
          <main className="mx-auto flex max-w-[1500px] flex-col gap-4 p-3 pt-1 print:p-0">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}

/** Closes a menu on a click elsewhere or with Escape. */
function useOutside(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const click = (event: PointerEvent) => !ref.current?.contains(event.target as Node) && onClose();
    const key = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("keydown", key);
    };
  });
  return ref;
}

function GlobalSearch() {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useOutside(() => setOpen(false));
  useEffect(() => {
    const timer = setTimeout(() => setAsked(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const { currentData: data, isFetching } = api.useSearchQuery(asked, { skip: asked.length < 2 });
  const groups = data && [
    { title: "Orders", items: data.orders.map((o) => ({ id: o.id, to: `/orders/${o.id}`, name: o.number, info: `${o.customer} · ${o.statusTitle}` })) },
    { title: "Products", items: data.products.map((p) => ({ id: p.id, to: `/products/${p.id}`, name: p.name, info: p.skus ?? "" })) },
    { title: "Customers", items: data.customers.map((c) => ({ id: c.id, to: `/customers/${c.id}`, name: c.name || "No name yet", info: c.email ?? (c.phone ? `+91 ${c.phone}` : "") })) },
  ].filter(({ items }) => items.length);
  const navigate = useNavigate();
  const close = () => {
    setOpen(false);
    setText("");
  };
  return (
    <div ref={ref} className="relative max-w-md flex-1">
      <span aria-hidden className="pointer-events-none absolute top-0 left-0 z-1 flex size-11 items-center justify-center rounded-full bg-forest text-white">
        <Search className="size-4.5" />
      </span>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const first = groups?.[0]?.items[0];
          if (first && asked === text.trim()) {
            navigate(first.to);
            close();
          }
        }}
      >
        <Input
          type="search"
          aria-label="Search orders, products and customers"
          placeholder="Search orders, products, customers"
          value={text}
          maxLength={100}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          className="glass h-11! rounded-full! pl-14!"
        />
      </form>
      {open && asked.length >= 2 && (
        <div className="absolute top-13 right-0 left-0 max-h-[70vh] overflow-y-auto rounded-3xl border border-sand bg-[#fdfbf6] p-2.5 shadow-xl">
          {groups?.map(({ title, items }) => (
            <div key={title}>
              <p className="px-2 pt-2 pb-1 text-xs font-semibold text-umber">{title}</p>
              {items.map(({ id, to, name, info }) => (
                <Link key={id} to={to} onClick={close} className="block rounded-xl px-2 py-1.5 hover:bg-linen">
                  <span className="font-semibold">{name}</span> <span className="text-umber">{info}</span>
                </Link>
              ))}
            </div>
          ))}
          {!groups?.length && <p className="p-3 text-umber">{isFetching || !data ? "Searching…" : `Nothing found for “${asked}”`}</p>}
        </div>
      )}
    </div>
  );
}

function BellMenu() {
  const [open, setOpen] = useState(false);
  const ref = useOutside(() => setOpen(false));
  const { data: unread = 0 } = api.useUnreadQuery();
  const { data } = api.useNoticesQuery({ limit: 8 }, { skip: !open });
  const [read] = api.useReadNoticeMutation();
  return (
    <div ref={ref} className="relative max-sm:ml-auto">
      <button
        type="button"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="relative flex size-11 items-center justify-center rounded-full bg-forest text-white transition-colors hover:bg-moss"
      >
        <Bell className="size-4.5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-rust px-1 text-center text-[11px] leading-5 font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute top-13 right-0 w-96 max-w-[calc(100vw-24px)] overflow-hidden rounded-3xl border border-sand bg-[#fdfbf6] shadow-xl">
          <div className="flex items-center justify-between border-b border-sand px-4 py-2">
            <strong className="font-serif text-xl">Notifications</strong>
            <Button look="quiet" disabled={!unread} onClick={() => read()}>
              Mark all as read
            </Button>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {data?.items.map((notice) => (
              <li key={notice.id} className="border-b border-sand last:border-0">
                <Link
                  to={notice.link ?? "/notifications"}
                  onClick={() => {
                    if (!notice.readAt) read(notice.id);
                    setOpen(false);
                  }}
                  className={`block px-4 py-2.5 hover:bg-linen ${notice.readAt ? "text-umber" : ""}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <strong>{notice.title}</strong>
                    <span className="shrink-0 text-xs text-umber">{ago(notice.createdAt)}</span>
                  </span>
                  {notice.body}
                </Link>
              </li>
            ))}
            {data?.items.length === 0 && <li className="p-6 text-center text-umber">No notifications yet</li>}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-sand px-4 py-2.5 text-center font-semibold hover:bg-linen">
            Show all
          </Link>
        </div>
      )}
    </div>
  );
}
