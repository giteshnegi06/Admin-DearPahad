export type User = { id: string; username: string | null; email: string; name: string; phone: string | null; role: "customer" | "staff" | "admin"; createdAt: string };
export type Meta = { page: number; limit: number; total: number; pages: number; counts?: Record<string, number> };
export type Page<T> = { items: T[]; meta: Meta };

export type OrderStatus =
  | "pending_payment" | "confirmed" | "packed" | "on_the_way" | "out_for_delivery" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "pending" | "paid" | "refund_due" | "partly_refunded" | "refunded" | "not_needed";
export type OrderRow = {
  id: string; number: string; status: OrderStatus; statusTitle: string; paymentMethod: string; paymentStatus: PaymentStatus;
  total: number; customer: string; city: string; phone: string; packs: number; isWaiting: boolean; isReplacement: boolean; createdAt: string;
};
export type Address = {
  name: string; phone: string; line1: string; line2: string | null; landmark: string | null; city: string; state: string; pincode: string;
};
export type Order = {
  id: string; number: string; userId: string | null; status: OrderStatus; statusTitle: string; paymentMethod: string;
  paymentStatus: PaymentStatus; isReplacement: boolean; replacementFor: string | null;
  items: {
    id: string; slug: string; name: string; size: string; sku: string; image: string | null; price: number; originalPrice: number | null;
    quantity: number; lineTotal: number; kind: "in_stock" | "backorder" | "preorder"; waiting: number; expectedDate: string | null;
  }[];
  subtotal: number; shipping: number; total: number; email: string | null; address: Address; customerNote: string | null; staffNote: string | null;
  courier: string | null; trackingNumber: string | null; trackingUrl: string | null; payBefore: string | null; cancelReason: string | null;
  estimatedDelivery: { from: string; to: string } | null; canCancel: boolean; canChangeAddress: boolean; canPack: boolean; createdAt: string;
  events: { status: OrderStatus; title: string; note: string | null; isInternal: boolean; actor: string | null; createdAt: string }[];
  payments: { id: string; kind: "payment" | "refund"; method: string; amount: number; reference: string | null; recordedBy: string | null; createdAt: string }[];
  returns: { id: string; status: ReturnStatus; reason: string; createdAt: string }[];
  replacements: { id: string; number: string; status: OrderStatus }[];
};

export type SalePolicy = "deny" | "backorder" | "preorder";
export type StockRow = {
  variantId: string; productId: string; name: string; size: string; sku: string; image: string | null; category: string; productStatus: string;
  isActive: boolean; price: number; onHand: number; reserved: number; available: number; waiting: number; lowStockThreshold: number;
  salePolicy: SalePolicy; oversellLimit: number | null; expectedDate: string | null;
};
export type MovementType = "received" | "sold" | "returned" | "damaged" | "expired" | "correction";
export type Movement = {
  id: string; type: MovementType; quantity: number; onHandAfter: number; note: string | null; createdAt: string; name: string; size: string;
  sku: string; orderId: string | null; orderNumber: string | null; actor: string | null;
};
export type WaitingOrder = { id: string; number: string; customer: string; quantity: number; waiting: number; kind: string; createdAt: string };

export type ProductStatus = "draft" | "active" | "paused" | "archived";
export type ProductRow = {
  id: string; name: string; localName: string | null; slug: string; image: string | null; status: ProductStatus; category: string;
  sizes: number; priceFrom: number | null; available: number; waiting: number;
};
export type ProductSize = {
  id?: string; label: string; sku: string; price: number; originalPrice: number | null; onHand?: number; reserved?: number; waiting?: number;
  openingStock?: number; lowStockThreshold: number; salePolicy: SalePolicy; oversellLimit: number | null; expectedDate: string | null;
};
export type Product = {
  id: string; name: string; localName: string | null; slug: string; categoryId: string; status: ProductStatus; image: string | null;
  photos: { src: string; alt: string }[]; badges: string[]; intro: string; description: string; usageTitle: string; usageText: string;
  notFood: boolean; position: number; searchKeywords: string; seoTitle: string | null; seoDescription: string | null; sizes: ProductSize[];
};
export type Category = {
  id: string; name: string; slug: string; description: string; image: string | null; position: number; isActive: boolean;
  seoTitle: string | null; seoDescription: string | null; productCount: number;
};

export type ReturnStatus = "requested" | "approved" | "rejected" | "completed";
export type ReturnRequest = {
  id: string; orderId: string; orderNumber: string; customer: string; reasonText: string; details: string; wanted: "replacement" | "refund";
  status: ReturnStatus; outcome: string | null; staffNote: string | null; replacementNumber: string | null; replacementOrderId: string | null;
  value: number; items: { itemId: string; name: string; size: string; quantity: number }[]; photoIds: string[]; createdAt: string;
};

export type CustomerRow = {
  id: string; name: string; email: string | null; phone: string | null; status: "active" | "blocked"; createdAt: string; orders: number; spent: number;
  lastOrderAt: string | null;
};
export type Customer = Omit<CustomerRow, "orders" | "spent" | "lastOrderAt"> & {
  lastLoginAt: string | null;
  phoneVerified: boolean;
  addresses: (Address & { id: string; label: string; isDefault: boolean })[];
  orders: { id: string; number: string; status: OrderStatus; statusTitle: string; paymentStatus: PaymentStatus; total: number; createdAt: string }[];
};
/** The marks change with their subject, see useLive. */
export type Updates = Record<"orders" | "returns" | "stock" | "products" | "customers", string> & {
  unread: number;
  newest: Pick<Notice, "id" | "title" | "body" | "link" | "createdAt"> | null;
};
export type Notice = { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };

export type Dashboard = {
  orders: Record<"payment" | "pack" | "waiting" | "ship" | "transit" | "refund", number>;
  stock: { low: number; out: number; waitingPacks: number; value: number };
  openReturns: number;
  sales: Record<"today" | "week" | "period", { orders: number; revenue: number }> & { days: { day: string; orders: number; revenue: number }[] };
  topProducts: { name: string; size: string; packs: number; revenue: number }[];
  recentOrders: { id: string; number: string; customer: string; status: OrderStatus; statusTitle: string; total: number; createdAt: string }[];
};
export type SearchResult = {
  orders: { id: string; number: string; customer: string; statusTitle: string }[];
  products: { id: string; name: string; skus: string | null }[];
  customers: { id: string; name: string; email: string | null; phone: string | null }[];
};
export type Settings = {
  freeShippingFrom: number; shippingFee: number; codEnabled: boolean; onlinePaymentsEnabled: boolean; paymentHoldMinutes: number;
  guestCheckout: boolean; dispatchDays: number; deliveryDaysMin: number; deliveryDaysMax: number; remoteDeliveryDaysMin: number;
  remoteDeliveryDaysMax: number; reportHours: number;
  customerCare: { businessName: string; address: string; email: string; phone: string; grievanceOfficer: string } | null;
};
export type DeliveryRule = { prefix: string; label: string; isServiceable: boolean; isRemote: boolean; codAllowed: boolean };
export type Staff = { id: string; name: string; username: string | null; email: string; role: "staff" | "admin"; status: "active" | "blocked"; lastLoginAt: string | null };
export type AuditEntry = { id: string; action: string; entity: string; details: Record<string, unknown>; ip: string | null; createdAt: string; actor: string | null };
