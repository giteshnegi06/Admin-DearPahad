import { type BaseQueryFn, createApi, type FetchArgs, fetchBaseQuery, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { apiUrl } from "../lib/format";
import { session, signedIn, signedOut } from "./session";
import type * as T from "./types";

type State = { session: ReturnType<typeof session.getInitialState> };
const send = fetchBaseQuery({
  baseUrl: `${apiUrl}/api/v1/admin`,
  credentials: "include",
  prepareHeaders: (headers, { getState }) => {
    const { token } = (getState() as State).session;
    if (token) headers.set("Authorization", `Bearer ${token}`);
  },
});

let refreshing: Promise<boolean> | null = null;
/** Gets a new access token with the refresh cookie. Requests that fail together share one refresh. */
export function refreshSession(api: Parameters<typeof send>[1]) {
  refreshing ??= (async () => {
    const { data, error } = await send({ url: "/auth/refresh", method: "POST" }, api, {});
    if (data) api.dispatch(signedIn((data as { data: { accessToken: string; user: T.User } }).data));
    // Without network the person stays signed in and can try again.
    else if (typeof error?.status === "number") api.dispatch(signedOut());
    return Boolean(data);
  })().finally(() => (refreshing = null));
  return refreshing;
}

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  let result = await send(args, api, extra);
  const url = typeof args === "string" ? args : args.url;
  if (result.error?.status === 401 && !/^\/auth\/(login|refresh|logout)/.test(url) && (await refreshSession(api)))
    result = await send(args, api, extra);
  return result;
};

type One<D> = { data: D };
type Many<D> = { data: D[]; meta: T.Meta };
const one = <D>({ data }: One<D>) => data;
const many = <D>({ data, meta }: Many<D>): T.Page<D> => ({ items: data, meta });
type Query = Record<string, string | number | undefined>;
/** Leaves out empty filters. */
const params = (query: Query) => Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));

const tags = ["Dashboard", "Order", "Stock", "Product", "Category", "Return", "Customer", "Notice", "Staff", "Settings", "Audit"] as const;
/** What can look different after an order, or stock, has changed. */
export const orderTags = ["Order", "Stock", "Dashboard", "Return", "Product", "Customer"] as const;

export const api = createApi({
  baseQuery,
  tagTypes: tags,
  refetchOnReconnect: true,
  endpoints: (b) => ({
    login: b.mutation<{ accessToken: string; user: T.User }, { login: string; password: string }>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      transformResponse: one<{ accessToken: string; user: T.User }>,
    }),
    logout: b.mutation<unknown, void>({ query: () => ({ url: "/auth/logout", method: "POST" }) }),
    restore: b.query<null, void>({
      queryFn: async (_, store) => {
        await refreshSession(store);
        return { data: null };
      },
    }),
    changeMe: b.mutation<T.User, { name: string; username: string | null; email: string; currentPassword: string }>({
      query: (body) => ({ url: "/auth/me", method: "PUT", body }),
      transformResponse: one<T.User>,
      invalidatesTags: (user) => (user ? ["Staff", "Audit"] : []),
    }),
    changePassword: b.mutation<unknown, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: "/auth/change-password", method: "POST", body }),
    }),

    dashboard: b.query<T.Dashboard, number>({
      query: (days) => ({ url: "/dashboard", params: { days } }),
      transformResponse: one<T.Dashboard>,
      providesTags: ["Dashboard"],
    }),
    search: b.query<T.SearchResult, string>({
      query: (q) => ({ url: "/search", params: { q } }),
      transformResponse: one<T.SearchResult>,
      keepUnusedDataFor: 10,
    }),

    orders: b.query<T.Page<T.OrderRow>, Query>({
      query: (query) => ({ url: "/orders", params: params(query) }),
      transformResponse: many<T.OrderRow>,
      providesTags: ["Order"],
    }),
    order: b.query<T.Order, string>({ query: (id) => `/orders/${id}`, transformResponse: one<T.Order>, providesTags: ["Order"] }),
    /** Everything that is done to one order: status, payment, refund, address, staff-note. */
    changeOrder: b.mutation<T.Order, { id: string; action: "status" | "payment" | "refund" | "address" | "staff-note"; body: object }>({
      query: ({ id, action, body }) => ({
        url: `/orders/${id}/${action}`,
        method: action === "address" || action === "staff-note" ? "PUT" : "POST",
        body,
      }),
      transformResponse: one<T.Order>,
      invalidatesTags: (_, error) => (error ? ["Order"] : [...orderTags]),
    }),

    stock: b.query<T.Page<T.StockRow>, Query>({
      query: (query) => ({ url: "/inventory", params: params(query) }),
      transformResponse: many<T.StockRow>,
      providesTags: ["Stock"],
    }),
    movements: b.query<T.Page<T.Movement>, Query>({
      query: (query) => ({ url: "/inventory/movements", params: params(query) }),
      transformResponse: many<T.Movement>,
      providesTags: ["Stock"],
    }),
    waitingOrders: b.query<T.WaitingOrder[], string>({
      query: (id) => `/inventory/${id}/waiting`,
      transformResponse: one<T.WaitingOrder[]>,
      providesTags: ["Stock"],
    }),
    changeStock: b.mutation<unknown, { variantId: string; type: T.MovementType; quantity: number; note?: string }[]>({
      query: (changes) => ({ url: "/inventory/changes", method: "POST", body: { changes } }),
      invalidatesTags: [...orderTags],
    }),
    stockSettings: b.mutation<unknown, { variantId: string } & Pick<T.StockRow, "lowStockThreshold" | "salePolicy" | "oversellLimit" | "expectedDate">>({
      query: ({ variantId, ...body }) => ({ url: `/inventory/${variantId}/settings`, method: "PUT", body }),
      invalidatesTags: [...orderTags],
    }),

    products: b.query<T.Page<T.ProductRow>, Query>({
      query: (query) => ({ url: "/products", params: params(query) }),
      transformResponse: many<T.ProductRow>,
      providesTags: ["Product"],
    }),
    product: b.query<T.Product, string>({ query: (id) => `/products/${id}`, transformResponse: one<T.Product>, providesTags: ["Product"] }),
    saveProduct: b.mutation<T.Product, { id?: string; body: object }>({
      query: ({ id, body }) => ({ url: id ? `/products/${id}` : "/products", method: id ? "PUT" : "POST", body }),
      transformResponse: one<T.Product>,
      invalidatesTags: (_, error) => (error ? [] : ["Product", "Stock", "Category", "Dashboard"]),
    }),
    productStatus: b.mutation<unknown, { id: string; status: T.ProductStatus }>({
      query: ({ id, status }) => ({ url: `/products/${id}/status`, method: "PATCH", body: { status } }),
      invalidatesTags: ["Product", "Stock", "Category", "Dashboard"],
    }),
    deleteProduct: b.mutation<unknown, string>({
      query: (id) => ({ url: `/products/${id}`, method: "DELETE" }),
      invalidatesTags: (_, error) => (error ? [] : ["Product", "Stock", "Category", "Dashboard"]),
    }),
    upload: b.mutation<{ src: string }[], File[]>({
      query: (files) => {
        const body = new FormData();
        files.forEach((file) => body.append("images", file));
        return { url: "/uploads", method: "POST", body };
      },
      transformResponse: one<{ src: string }[]>,
    }),
    categories: b.query<T.Category[], void>({
      query: () => "/categories",
      transformResponse: one<T.Category[]>,
      providesTags: ["Category"],
    }),
    saveCategory: b.mutation<unknown, { id?: string; body: object }>({
      query: ({ id, body }) => ({ url: id ? `/categories/${id}` : "/categories", method: id ? "PUT" : "POST", body }),
      invalidatesTags: (_, error) => (error ? [] : ["Category", "Product"]),
    }),
    deleteCategory: b.mutation<unknown, { id: string; moveTo?: string }>({
      query: ({ id, moveTo }) => ({ url: `/categories/${id}`, method: "DELETE", params: params({ moveTo }) }),
      invalidatesTags: (_, error) => (error ? [] : ["Category", "Product", "Stock"]),
    }),

    returns: b.query<T.Page<T.ReturnRequest>, Query>({
      query: (query) => ({ url: "/returns", params: params(query) }),
      transformResponse: many<T.ReturnRequest>,
      providesTags: ["Return"],
    }),
    returnRequest: b.query<T.ReturnRequest, string>({
      query: (id) => `/returns/${id}`,
      transformResponse: one<T.ReturnRequest>,
      providesTags: ["Return"],
    }),
    decideReturn: b.mutation<unknown, { id: string; decision: "replacement" | "refund" | "reject"; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/returns/${id}/decision`, method: "POST", body }),
      invalidatesTags: [...orderTags],
    }),

    customers: b.query<T.Page<T.CustomerRow>, Query>({
      query: (query) => ({ url: "/customers", params: params(query) }),
      transformResponse: many<T.CustomerRow>,
      providesTags: ["Customer"],
    }),
    customer: b.query<T.Customer, string>({ query: (id) => `/customers/${id}`, transformResponse: one<T.Customer>, providesTags: ["Customer"] }),
    customerStatus: b.mutation<unknown, { id: string; status: "active" | "blocked" }>({
      query: ({ id, status }) => ({ url: `/customers/${id}/status`, method: "PATCH", body: { status } }),
      invalidatesTags: ["Customer"],
    }),

    notices: b.query<T.Page<T.Notice>, Query>({
      query: (query) => ({ url: "/notifications", params: params(query) }),
      transformResponse: many<T.Notice>,
      providesTags: ["Notice"],
    }),
    updates: b.query<T.Updates, void>({ query: () => "/updates", transformResponse: one<T.Updates> }),
    unread: b.query<number, void>({
      query: () => "/notifications/unread-count",
      transformResponse: ({ data }: One<{ unread: number }>) => data.unread,
      providesTags: ["Notice"],
    }),
    /** Without an id: all of them. */
    deleteNotice: b.mutation<unknown, string>({
      query: (id) => ({ url: `/notifications/${id}`, method: "DELETE" }),
      invalidatesTags: ["Notice"],
    }),
    readNotice: b.mutation<unknown, string | void>({
      query: (id) => ({ url: id ? `/notifications/${id}/read` : "/notifications/read-all", method: "PATCH" }),
      invalidatesTags: ["Notice"],
    }),
    broadcast: b.mutation<{ sentTo: number }, { title: string; body: string; link: string }>({
      query: (body) => ({ url: "/notifications/broadcast", method: "POST", body }),
      transformResponse: one<{ sentTo: number }>,
    }),

    settings: b.query<T.Settings, void>({ query: () => "/settings", transformResponse: one<T.Settings>, providesTags: ["Settings"] }),
    saveSettings: b.mutation<unknown, Partial<T.Settings>>({
      query: (body) => ({ url: "/settings", method: "PATCH", body }),
      invalidatesTags: ["Settings", "Audit"],
    }),
    deliveryRules: b.query<T.DeliveryRule[], void>({
      query: () => "/delivery-rules",
      transformResponse: one<T.DeliveryRule[]>,
      providesTags: ["Settings"],
    }),
    saveDeliveryRule: b.mutation<unknown, T.DeliveryRule>({
      query: (body) => ({ url: "/delivery-rules", method: "PUT", body }),
      invalidatesTags: ["Settings", "Audit"],
    }),
    deleteDeliveryRule: b.mutation<unknown, string>({
      query: (prefix) => ({ url: `/delivery-rules/${prefix}`, method: "DELETE" }),
      invalidatesTags: ["Settings", "Audit"],
    }),
    staff: b.query<T.Staff[], void>({ query: () => "/staff", transformResponse: one<T.Staff[]>, providesTags: ["Staff"] }),
    addStaff: b.mutation<{ password: string }, { name: string; email: string; role: string }>({
      query: (body) => ({ url: "/staff", method: "POST", body }),
      transformResponse: one<{ password: string }>,
      invalidatesTags: ["Staff", "Audit"],
    }),
    changeStaff: b.mutation<{ password: string | null }, { id: string; role?: string; status?: string; resetPassword?: boolean }>({
      query: ({ id, ...body }) => ({ url: `/staff/${id}`, method: "PATCH", body }),
      transformResponse: one<{ password: string | null }>,
      invalidatesTags: ["Staff", "Audit"],
    }),
    audit: b.query<T.Page<T.AuditEntry>, Query>({
      query: (query) => ({ url: "/audit-log", params: params(query) }),
      transformResponse: many<T.AuditEntry>,
      providesTags: ["Audit"],
    }),

    /** A file that needs the access token: a CSV list or a customer's photo. Gives its address in memory. */
    file: b.query<string, string>({
      query: (url) => ({ url, responseHandler: async (response) => (response.ok ? URL.createObjectURL(await response.blob()) : response.json()) }),
      keepUnusedDataFor: 0,
      onCacheEntryAdded: async (_, { cacheDataLoaded, cacheEntryRemoved }) => {
        try {
          const { data } = await cacheDataLoaded;
          await cacheEntryRemoved;
          URL.revokeObjectURL(data);
        } catch {
          // The file was never loaded.
        }
      },
    }),
  }),
});
