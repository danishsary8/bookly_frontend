import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "../client";
import { toQueryParams } from "./catalog";
import type { Order, OrderDocument, OrderStatus, Paginated, Resource, ReturnRequest } from "../types";
import type { StaffLoginHistoryItem, StaffRole, StaffUser } from "./staff";

/*
 * Staff operations (phase 9b): orders, returns, reviews, coupons, customers, staff
 * members, exchange rates, audit log. Types follow the backend resources
 * (StaffOrderResource, StaffReturnResource, StaffReviewResource, CouponResource,
 * StaffCustomerResource, StaffMemberResource, ExchangeRateController, AuditLogController).
 */

type Person = { id: number; name: string; email: string; phone?: string | null };

/** One payment row of an order (KHQR: one row per QR; backend StaffOrderResource, KHQR payments design 2026-11-02). */
export interface StaffPayment {
  id: number;
  provider: "cod" | "bakong" | "stripe" | "paypal";
  status: "pending" | "succeeded" | "failed" | "refunded";
  amount: string;
  currency: string;
  reference: string | null;
  paid_at: string | null;
  how: "bakong" | "test" | "staff" | null;
  paid_after_cancel: boolean;
  additional_payment?: boolean;
  created_at: string;
}

export type StaffOrder = Omit<Order, "status_history"> & {
  customer?: Person;
  /** Missing on an API without KHQR payments. */
  payments?: StaffPayment[];
  staff_note?: string | null;
  status_history?: Array<{ status: string; note: string | null; changed_by: { id: number; name: string } | null; created_at: string }>;
  allowed_next_statuses: OrderStatus[];
};

/** POST /staff/orders/bulk-status: each order changes on its own; the ones that could not move come back with the reason. */
export type BulkStatusTarget = "processing" | "shipped" | "delivered";
export interface BulkStatusResult {
  status: BulkStatusTarget;
  updated: Array<{ id: number; order_number: string; status: OrderStatus }>;
  failed: Array<{ id: number; order_number: string | null; reason: string }>;
}

export type StaffReturn = ReturnRequest & { customer?: Person; handled_by?: { id: number; name: string } | null; refunded_by?: { id: number; name: string } | null };

export interface StaffReview {
  id: number;
  book: { id: number; title: string | null };
  customer: { id: number; name: string | null; email: string | null };
  rating: number;
  comment: string | null;
  is_visible: boolean;
  created_at: string;
}

export type CouponType = "percentage" | "fixed";
export interface Coupon {
  id: number;
  code: string;
  type: CouponType;
  value: string;
  min_order_amount: string | null;
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  /** Set for store credit (a refund paid as a coupon): only this customer can use it. */
  store_credit_for?: { id: number; name: string | null } | null;
}
export type CouponInput = Partial<{
  code: string;
  type: CouponType;
  value: string;
  min_order_amount: string | null;
  max_uses: number | null;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
}>;

/** Automatic offer (backend docs/superpowers/specs/2026-10-31-offers-design.md 6.7). */
export type OfferStatus = "live" | "scheduled" | "paused" | "ended" | "used_up" | "no_books";
export type OfferTargetType = "book" | "category" | "series";
export interface OfferTarget {
  type: OfferTargetType;
  id: number;
  label: string | null;
  in_trash: boolean;
}
export interface Offer {
  gift_id?: number | null;
  gift_quantity?: number;
  min_subtotal?: string | null;
  amount_off?: string | null;
  /** Set offer: every volume of the target series in one order. */
  whole_series?: boolean;
  free_delivery?: boolean;
  id: number;
  name: string;
  type: "buy_n_percent" | "buy_n_amount" | "gift" | "bundle_price";
  /** Bundle offers: the price of any `min_quantity` covered books together. */
  bundle_price?: string | null;
  applies_to: "all" | "selected";
  min_quantity: number;
  percent_off: string;
  starts_at: string | null;
  ends_at: string | null;
  max_orders: number | null;
  used_count: number;
  is_active: boolean;
  status: OfferStatus;
  targets: OfferTarget[];
  orders_count: number;
}
export type OfferInput = Partial<{
  type: "buy_n_percent" | "buy_n_amount" | "gift" | "bundle_price";
  bundle_price: string | null;
  gift_id: number | null;
  gift_quantity: number;
  min_subtotal: string | null;
  amount_off: string | null;
  whole_series: boolean;
  free_delivery: boolean;
  name: string;
  applies_to: "all" | "selected";
  min_quantity: number;
  percent_off: string;
  starts_at: string | null;
  ends_at: string | null;
  max_orders: number | null;
  is_active: boolean;
  targets: Array<{ type: OfferTargetType; id: number }>;
}>;
export type OfferFilters = { q?: string; status?: OfferStatus; page?: number; per_page?: number };

/** Seasonal collection, staff view (owner 2026-11-01; backend StaffCollectionResource). */
export type BookCollectionStatus = "live" | "scheduled" | "hidden" | "ended";
export interface StaffBookCollection {
  id: number;
  slug: string;
  title_en: string;
  title_km: string | null;
  title_zh?: string | null;
  description_en: string | null;
  description_km: string | null;
  description_zh?: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  position: number;
  status: BookCollectionStatus;
  books: Array<{ id: number; title: string; in_trash: boolean }>;
}
export type BookCollectionInput = Partial<{
  slug: string;
  title_en: string;
  title_km: string | null;
  title_zh: string | null;
  description_en: string | null;
  description_km: string | null;
  description_zh: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  position: number;
  /** The full ordered list of book ids. */
  books: number[];
}>;
export type BookCollectionFilters = { q?: string; page?: number; per_page?: number };

export interface CustomerNote {
  id: number;
  customer_id: number;
  body: string;
  author: { id: number | null; name: string };
  created_at: string;
}

export interface CustomerTagSuggestion {
  name: string;
  count: number;
  customer_count: number;
}

export interface StaffCustomer {
  id: number;
  name: string;
  /** Null for Facebook customers who signed up with a phone number only. */
  email: string | null;
  phone: string | null;
  /** The number proven in the Telegram bot (+85512345678), if any. */
  phone_number?: string | null;
  phone_verified?: boolean;
  email_verified: boolean;
  /** Email or phone proven: a real account that can order. */
  verified?: boolean;
  is_active: boolean;
  tags?: string[];
  login_methods: string[];
  orders_count?: number;
  stats?: { orders_by_status: Record<string, number>; returns_count: number; reviews_count: number; lifetime_spent_usd?: string; last_order_at: string | null };
  recent_orders?: Order[];
  created_at: string;
  /** Unfinished sign-ups only: when the account is deleted unless the customer enters their code. */
  removal_at: string | null;
  /** Closed by the customer: when, and when their details are erased (until then an admin can reopen it). */
  closed_at?: string | null;
  erase_at?: string | null;
}

/** The customer list also counts every tab (same search; active applies to open accounts). */
export type StaffCustomerPage = Paginated<StaffCustomer> & {
  meta: Paginated<StaffCustomer>["meta"] & { counts?: { verified: number; unverified: number; closed?: number } };
};

export type StaffMember = StaffUser & { is_active: boolean; updated_at: string };

export interface ExchangeRate {
  id: number;
  rate: string;
  effective_at: string;
  is_current: boolean;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  source?: "audit" | "inventory" | "orders";
  context?: { book_id: number; book_title: string | null; sku: string | null } | null;
  staff: { id: number; name: string; email: string } | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string;
}

type Meta = { current_page: number; last_page: number; total: number; per_page?: number };

export type OrderFilters = { status?: OrderStatus | "waiting"; payment_method?: "cod" | "khqr"; q?: string; from?: string; to?: string; page?: number; per_page?: number };
export type ReturnFilters = { status?: string; q?: string; page?: number; per_page?: number };
export type ReviewFilters = { visible?: boolean | null; q?: string; max_rating?: number; page?: number; per_page?: number };
export type CouponFilters = { q?: string; public_only?: 1; active?: boolean | null; page?: number; per_page?: number };
export type CustomerFilters = { q?: string; tag?: string; active?: boolean | null; verified?: boolean | null; closed?: boolean; page?: number; per_page?: number };
export type MemberFilters = { q?: string; role?: StaffRole; active?: boolean | null; page?: number; per_page?: number };
export type AuditFilters = { q?: string; source?: "audit" | "inventory" | "orders" | "all"; actor?: "system" | "staff"; staff_user_id?: number; action?: string; entity_type?: string; entity_id?: number; from?: string; to?: string; page?: number; per_page?: number };

/** Booleans that may be "not filtered" (null): 1 / 0 for the API, omitted when null. */
const bool = (v: boolean | null | undefined) => (v === true ? 1 : v === false ? 0 : undefined);

export const opsKeys = {
  orders: (f: object) => ["staff", "orders", toQueryParams(f)] as const,
  order: (id: number) => ["staff", "order", id] as const,
  returns: (f: object) => ["staff", "returns", toQueryParams(f)] as const,
  return: (id: number) => ["staff", "return", id] as const,
  reviews: (f: object) => ["staff", "reviews", toQueryParams(f)] as const,
  coupons: (f: object) => ["staff", "coupons", toQueryParams(f)] as const,
  offers: (f: object) => ["staff", "offers", toQueryParams(f)] as const,
  collections: (f: object) => ["staff", "collections", toQueryParams(f)] as const,
  customers: (f: object) => ["staff", "customers", toQueryParams(f)] as const,
  customer: (id: number) => ["staff", "customer", id] as const,
  customerNotes: (id: number) => ["staff", "customer", id, "notes"] as const,
  customerTags: (q?: string) => ["staff", "customer-tags", q ?? ""] as const,
  members: (f: object) => ["staff", "members", toQueryParams(f)] as const,
  memberLoginHistory: (id: number, params: object = {}) => ["staff", "members", id, "login-history", toQueryParams(params)] as const,
  rates: (page: number) => ["staff", "rates", page] as const,
  audit: (f: object) => ["staff", "audit", toQueryParams(f)] as const,
};

/** How a refund was paid back. */
export type RefundMethod = "cash" | "bank_transfer" | "store_credit";

export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = { cash: "Cash", bank_transfer: "Bank transfer", store_credit: "Store credit" };

export const opsApi = {
  orders: (f: OrderFilters = {}) => api.get<Paginated<StaffOrder>>("/staff/orders", { params: toQueryParams(f) }),
  order: (id: number) => api.get<Resource<StaffOrder>>(`/staff/orders/${id}`).then((r) => r.data),
  setOrderStatus: (id: number, status: OrderStatus, note?: string) =>
    api.post<Resource<StaffOrder>>(`/staff/orders/${id}/status`, { status, ...(note ? { note } : {}) }).then((r) => r.data),
  setStaffNote: (id: number, staff_note: string | null) =>
    api.patch<Resource<StaffOrder>>(`/staff/orders/${id}/staff-note`, { staff_note }).then((r) => r.data),
  /** (admin) A KHQR order waiting for payment becomes paid; note required (audit log). */
  markOrderPaid: (id: number, note: string, paymentId: number) => api.post<Resource<StaffOrder>>(`/staff/orders/${id}/mark-paid`, { note, payment_id: paymentId }).then((r) => r.data),
  /** CSV of every order placed between the two days (Phnom Penh), at most 366 days. */
  bulkOrderStatus: (ids: number[], status: BulkStatusTarget, note?: string) =>
    api.post<{ data: BulkStatusResult }>("/staff/orders/bulk-status", { ids, status, ...(note ? { note } : {}) }).then((r) => r.data),
  /** Print data for invoices and packing slips, in the order asked (the API takes up to 50; unknown ids are left out). */
  orderDocuments: (ids: number[]) => api.get<{ data: OrderDocument[] }>("/staff/orders/documents", { params: { ids } }).then((r) => r.data),
  exportOrders: (from: string, to: string) => api.get<Blob>("/staff/orders/export", { params: { from, to }, responseType: "blob" }),

  returns: (f: ReturnFilters = {}) => api.get<Paginated<StaffReturn>>("/staff/returns", { params: toQueryParams(f) }),
  return: (id: number) => api.get<Resource<StaffReturn>>(`/staff/returns/${id}`).then((r) => r.data),
  approveReturn: (id: number, note?: string) => api.post<Resource<StaffReturn>>(`/staff/returns/${id}/approve`, note ? { note } : {}).then((r) => r.data),
  rejectReturn: (id: number, note: string) => api.post<Resource<StaffReturn>>(`/staff/returns/${id}/reject`, { note }).then((r) => r.data),
  refundReturn: (id: number, input: { method: RefundMethod; reference?: string; note?: string }) =>
    api.post<Resource<StaffReturn>>(`/staff/returns/${id}/refund`, input).then((r) => r.data),

  reviews: (f: ReviewFilters = {}) => api.get<Paginated<StaffReview>>("/staff/reviews", { params: toQueryParams({ ...f, visible: bool(f.visible) }) }),
  hideReview: (id: number) => api.post<Resource<StaffReview>>(`/staff/reviews/${id}/hide`, {}).then((r) => r.data),
  showReview: (id: number) => api.post<Resource<StaffReview>>(`/staff/reviews/${id}/show`, {}).then((r) => r.data),

  coupons: (f: CouponFilters = {}) => api.get<Paginated<Coupon>>("/staff/coupons", { params: toQueryParams({ ...f, active: bool(f.active) }) }),
  createCoupon: (input: CouponInput) => api.post<Resource<Coupon>>("/staff/coupons", input).then((r) => r.data),
  updateCoupon: (id: number, input: CouponInput) => api.patch<Resource<Coupon>>(`/staff/coupons/${id}`, input).then((r) => r.data),
  deleteCoupon: (id: number) => api.delete(`/staff/coupons/${id}`),

  offers: (f: OfferFilters = {}) => api.get<Paginated<Offer>>("/staff/offers", { params: toQueryParams(f) }),
  offer: (id: number) => api.get<Resource<Offer>>(`/staff/offers/${id}`).then((r) => r.data),
  collection: (id: number) => api.get<Resource<StaffBookCollection>>(`/staff/collections/${id}`).then((r) => r.data),
  createOffer: (input: OfferInput) => api.post<Resource<Offer>>("/staff/offers", input).then((r) => r.data),
  updateOffer: (id: number, input: OfferInput) => api.patch<Resource<Offer>>(`/staff/offers/${id}`, input).then((r) => r.data),
  deleteOffer: (id: number) => api.delete(`/staff/offers/${id}`),
  collections: (f: BookCollectionFilters = {}) => api.get<Paginated<StaffBookCollection>>("/staff/collections", { params: toQueryParams(f) }),
  createCollection: (input: BookCollectionInput) => api.post<Resource<StaffBookCollection>>("/staff/collections", input).then((r) => r.data),
  updateCollection: (id: number, input: BookCollectionInput) => api.patch<Resource<StaffBookCollection>>(`/staff/collections/${id}`, input).then((r) => r.data),
  deleteCollection: (id: number) => api.delete(`/staff/collections/${id}`),

  customers: (f: CustomerFilters = {}) =>
    api.get<StaffCustomerPage>("/staff/customers", { params: toQueryParams({ ...f, active: bool(f.active), verified: bool(f.verified), closed: f.closed ? 1 : undefined }) }),
  /** Admins: reopen an account the customer closed, within its 30 days (audit-logged; the customer is emailed). */
  reopenCustomer: (id: number) => api.post<Resource<StaffCustomer>>(`/staff/customers/${id}/reopen`, {}).then((r) => r.data),
  /** Admins: close a customer account. Requires password, 2FA code, and confirmation of email/phone. */
  closeCustomer: (id: number, input: { password: string; code: string; confirm: string }) =>
    api.post<Resource<StaffCustomer>>(`/staff/customers/${id}/close`, input).then((r) => r.data),
  customer: (id: number) => api.get<Resource<StaffCustomer>>(`/staff/customers/${id}`).then((r) => r.data),
  customerNotes: (customerId: number) =>
    api.get<{ data: CustomerNote[] }>(`/staff/customers/${customerId}/notes`).then((r) => r.data),
  addCustomerNote: (customerId: number, body: string) =>
    api.post<Resource<CustomerNote>>(`/staff/customers/${customerId}/notes`, { body }).then((r) => r.data),
  deleteCustomerNote: (noteId: number) =>
    api.delete(`/staff/customer-notes/${noteId}`),
  updateCustomerTags: (customerId: number, tags: string[]) =>
    api.put<{ tags: string[] }>(`/staff/customers/${customerId}/tags`, { tags }),
  customerTagSuggestions: (q?: string) =>
    api.get<{ data: CustomerTagSuggestion[] }>("/staff/customer-tags", { params: q ? { q } : undefined }).then((r) => r.data),
  resendCustomerVerification: (customerId: number) =>
    api.post<{ message: string }>(`/staff/customers/${customerId}/resend-verification`, {}),
  /** Admins: delete an unfinished sign-up now (frees its email). Verified customers are refused. */
  deleteCustomer: (id: number) => api.delete(`/staff/customers/${id}`),
  setCustomerActive: (id: number, active: boolean) =>
    api.post<Resource<StaffCustomer>>(`/staff/customers/${id}/${active ? "activate" : "deactivate"}`, {}).then((r) => r.data),

  members: (f: MemberFilters = {}) => api.get<Paginated<StaffMember>>("/staff/members", { params: toQueryParams({ ...f, active: bool(f.active) }) }),
  inviteMember: (input: { name: string; email: string; role: StaffRole; permissions?: string[] }) =>
    api.post<Resource<StaffMember>>("/staff/members", input).then((r) => r.data),
  updateMember: (id: number, input: { name?: string; role?: StaffRole; permissions?: string[] }) =>
    api.patch<Resource<StaffMember>>(`/staff/members/${id}`, input).then((r) => r.data),
  setMemberActive: (id: number, active: boolean) =>
    api.post<Resource<StaffMember>>(`/staff/members/${id}/${active ? "activate" : "deactivate"}`, {}).then((r) => r.data),
  resetMemberTwoFactor: (id: number) => api.post<Resource<StaffMember>>(`/staff/members/${id}/reset-two-factor`, {}).then((r) => r.data),
  resendInvitation: (id: number) => api.post<{ message: string }>(`/staff/members/${id}/resend-invitation`, {}),
  memberLoginHistory: (id: number, params: { page?: number; per_page?: number } = {}) =>
    api.get<Paginated<StaffLoginHistoryItem>>(`/staff/members/${id}/login-history`, { params: toQueryParams(params) }),

  rates: (page = 1) => api.get<{ data: ExchangeRate[]; meta: Meta & { current_rate: string | null } }>("/staff/exchange-rates", { params: { page } }),
  addRate: (rate: string, effective_at?: string) => api.post<Resource<ExchangeRate>>("/staff/exchange-rates", { rate, ...(effective_at ? { effective_at } : {}) }).then((r) => r.data),

  audit: (f: AuditFilters = {}) =>
    api.get<{ data: AuditEntry[]; meta: Meta & { entity_types: string[]; actions?: string[]; actors?: { id: number; name: string }[]; sources?: string[]; timezone?: string } }>("/staff/audit-logs", { params: toQueryParams(f) }),
};

export const opsQueries = {
  orders: (f: OrderFilters) => queryOptions({ queryKey: opsKeys.orders(f), queryFn: () => opsApi.orders(f), placeholderData: keepPreviousData }),
  order: (id: number) => queryOptions({ queryKey: opsKeys.order(id), queryFn: () => opsApi.order(id) }),
  orderDocuments: (ids: number[]) => queryOptions({ queryKey: ["staff", "orders", "documents", ids] as const, queryFn: () => opsApi.orderDocuments(ids) }),
  returns: (f: ReturnFilters) => queryOptions({ queryKey: opsKeys.returns(f), queryFn: () => opsApi.returns(f), placeholderData: keepPreviousData }),
  return: (id: number) => queryOptions({ queryKey: opsKeys.return(id), queryFn: () => opsApi.return(id) }),
  reviews: (f: ReviewFilters) => queryOptions({ queryKey: opsKeys.reviews(f), queryFn: () => opsApi.reviews(f), placeholderData: keepPreviousData }),
  coupons: (f: CouponFilters) => queryOptions({ queryKey: opsKeys.coupons(f), queryFn: () => opsApi.coupons(f), placeholderData: keepPreviousData }),
  offers: (f: OfferFilters) => queryOptions({ queryKey: opsKeys.offers(f), queryFn: () => opsApi.offers(f), placeholderData: keepPreviousData }),
  collections: (f: BookCollectionFilters) => queryOptions({ queryKey: opsKeys.collections(f), queryFn: () => opsApi.collections(f), placeholderData: keepPreviousData, retry: false }),
  customers: (f: CustomerFilters) => queryOptions({ queryKey: opsKeys.customers(f), queryFn: () => opsApi.customers(f), placeholderData: keepPreviousData }),
  customer: (id: number) => queryOptions({ queryKey: opsKeys.customer(id), queryFn: () => opsApi.customer(id) }),
  customerNotes: (id: number) => queryOptions({ queryKey: opsKeys.customerNotes(id), queryFn: () => opsApi.customerNotes(id) }),
  customerTagSuggestions: (q?: string) => queryOptions({ queryKey: opsKeys.customerTags(q), queryFn: () => opsApi.customerTagSuggestions(q) }),
  members: (f: MemberFilters) => queryOptions({ queryKey: opsKeys.members(f), queryFn: () => opsApi.members(f), placeholderData: keepPreviousData }),
  memberLoginHistory: (id: number, params: { page?: number; per_page?: number } = {}) =>
    queryOptions({ queryKey: opsKeys.memberLoginHistory(id, params), queryFn: () => opsApi.memberLoginHistory(id, params), placeholderData: keepPreviousData }),
  rates: (page: number) => queryOptions({ queryKey: opsKeys.rates(page), queryFn: () => opsApi.rates(page), placeholderData: keepPreviousData }),
  audit: (f: AuditFilters) => queryOptions({ queryKey: opsKeys.audit(f), queryFn: () => opsApi.audit(f), placeholderData: keepPreviousData }),
};
