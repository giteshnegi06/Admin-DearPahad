import {
  Bell, Boxes, ExternalLink, LayoutDashboard, LogOut, Menu, MessageSquareWarning, Package, Search, Settings, ShoppingCart, Tags, Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { api } from "../app/api";
import { signedOut } from "../app/session";
import { useAppDispatch, useMe } from "../app/store";
import { useLive } from "../app/useLive";
import { ago, storeUrl } from "../lib/format";
import { Button, Input } from "./ui";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/orders", label: "Orders", icon: ShoppingCart, count: "orders" },
  { to: "/inventory", label: "Inventory", icon: Boxes, count: "stock" },
  { to: "/products", label: "Products", icon: Package },
  { to: "/categories", label: "Categories", icon: Tags },
  { to: "/returns", label: "Returns", icon: MessageSquareWarning, count: "returns" },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export default function Layout() {
  useLive();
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
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[224px_1fr] print:block">
      {open && <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-forest/45 lg:hidden" />}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-56 flex-col gap-6 overflow-y-auto bg-forest px-3 py-5 text-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${open ? "" : "-translate-x-full max-lg:invisible"}`}
      >
        <Link to="/" className="px-2">
          <img src="/logo-reversed-hd.svg" alt="Dear Pahad" className="h-9" />
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
          {links.map(({ to, label, icon: Icon, ...link }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex h-10 items-center gap-2.5 rounded-lg px-2.5 font-semibold ${isActive ? "bg-white/15" : "text-white/75 hover:bg-white/8 hover:text-white"}`
              }
            >
              <Icon className="size-4.5" />
              {label}
              {"count" in link && Boolean(counts[link.count]) && (
                <span className="ml-auto rounded-md bg-[#e9b872] px-1.5 text-xs font-bold text-forest">{counts[link.count]}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/15 px-2 pt-4 text-white/75">
          <a href={storeUrl} target="_blank" rel="noreferrer" className="mb-4 flex items-center gap-2 hover:text-white">
            <ExternalLink className="size-4" /> Open shop
          </a>
          <p className="truncate font-semibold text-white">{me?.name}</p>
          <p className="truncate text-xs">{me?.role === "admin" ? "Admin" : "Staff"}</p>
          <button
            type="button"
            className="mt-3 flex items-center gap-2 hover:text-white"
            onClick={async () => {
              await logout();
              dispatch(signedOut());
              dispatch(api.util.resetApiState());
            }}
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-15 items-center gap-2 border-b border-sand bg-cream/95 px-4 backdrop-blur sm:px-6">
          <Button look="quiet" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)} className="-ml-2 px-2 lg:hidden">
            <Menu />
          </Button>
          <GlobalSearch />
          <BellMenu />
        </header>
        <main className="mx-auto flex max-w-[1400px] flex-col gap-5 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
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
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-umber" />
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
          className="pl-9"
        />
      </form>
      {open && asked.length >= 2 && (
        <div className="absolute top-11 right-0 left-0 max-h-[70vh] overflow-y-auto rounded-xl border border-sand bg-white p-2 shadow-xl">
          {groups?.map(({ title, items }) => (
            <div key={title}>
              <p className="px-2 pt-2 pb-1 text-xs font-semibold text-umber">{title}</p>
              {items.map(({ id, to, name, info }) => (
                <Link key={id} to={to} onClick={close} className="block rounded-lg px-2 py-1.5 hover:bg-linen">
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
    <div ref={ref} className="relative ml-auto">
      <Button look="quiet" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(!open)} className="relative px-2.5">
        <Bell className="size-5!" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-rust px-1 text-center text-[11px] leading-5 font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Button>
      {open && (
        <div className="absolute top-11 right-0 w-96 max-w-[calc(100vw-32px)] rounded-xl border border-sand bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-sand px-4 py-2">
            <strong>Notifications</strong>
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
