import { TriangleAlert, X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "../app/store";
import { hide, type Toast } from "../app/toasts";

export default function Toasts() {
  const toasts = useAppSelector((state) => state.toasts);
  return (
    <div aria-live="polite" className="no-print fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-32px)] flex-col gap-2">
      {toasts.map((toast) => (
        <Item key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

const edges = { good: "border-l-[#4d7a3e]", bad: "border-l-rust", news: "border-l-clay", stock: "border-l-rust" };
/** A warning about stock stays longer: somebody has to do something about it. */
const seconds = { good: 3.5, bad: 7, news: 7, stock: 15 };
function Item({ toast: { id, title, text, link, kind } }: { toast: Toast }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const timer = setTimeout(() => dispatch(hide(id)), seconds[kind] * 1000);
    return () => clearTimeout(timer);
  }, [id, kind, dispatch]);
  const content = (
    <>
      {title && <strong className="block">{title}</strong>}
      {text}
    </>
  );
  return (
    <div className={`flex items-start gap-2 rounded-2xl border border-l-4 border-sand bg-[#fdfbf6] p-3.5 shadow-xl ${edges[kind]}`}>
      {kind === "stock" && <TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-rust" />}
      {link ? (
        <Link to={link} className="flex-1 hover:underline" onClick={() => dispatch(hide(id))}>
          {content}
        </Link>
      ) : (
        <p className="flex-1">{content}</p>
      )}
      <button type="button" aria-label="Close" onClick={() => dispatch(hide(id))} className="text-umber hover:text-ink">
        <X className="size-4" />
      </button>
    </div>
  );
}
