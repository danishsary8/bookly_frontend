import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "../client";
import { toQueryParams } from "./catalog";
import type { Cart, OrderStatus, Order, OrderDocument, OwnReview, Paginated, Resource, ReturnableItems, ReturnRequest } from "../types";

export type { SchemaStorefrontOrderUpdate as OrderUpdate } from "../schema";
import type { SchemaStorefrontOrderUpdate } from "../schema";

export interface ReturnLineInput {
  order_item_id: number;
  quantity: number;
  reason?: string;
}

export interface ReviewInput {
  rating: number;
  comment?: string | null;
}

/** POST /orders/{id}/reorder: what went back into the cart, what could not (with the API's reason), and the new cart. */
export interface ReorderResult {
  /** `requested_quantity` and `note` come from APIs with partial "Buy again" (owner 2026-11-02); older ones leave them out. */
  added: { book_variant_id: number; title: string | null; quantity: number; requested_quantity?: number; note?: string | null }[];
  skipped: { book_variant_id: number | null; title: string | null; reason: string }[];
  cart: Cart;
}

export const orderKeys = {
  orders: (params: object) => ["orders", toQueryParams(params)] as const,
  order: (id: number) => ["orders", id] as const,
  returnable: (orderId: number) => ["orders", orderId, "returnable"] as const,
  returns: (params: object) => ["returns", toQueryParams(params)] as const,
  return: (id: number) => ["returns", id] as const,
  reviews: (params: object) => ["my-reviews", toQueryParams(params)] as const,
};

export const ordersApi = {
  notifications: (signal?: AbortSignal) => api.get<Resource<SchemaStorefrontOrderUpdate[]>>("/order-notifications", { signal }).then((r) => r.data),
  markNotificationRead: (id: number) => api.post(`/order-notifications/${id}/read`),
  orders: (params: { status?: OrderStatus; page?: number; per_page?: number } = {}) =>
    api.get<Paginated<Order>>("/orders", { params: toQueryParams(params) }),
  order: (id: number) => api.get<Resource<Order>>(`/orders/${id}`).then((r) => r.data),
  invoice: (id: number) => api.get<Resource<OrderDocument>>(`/orders/${id}/invoice`).then((r) => r.data),
  cancel: (id: number, reason?: string) => api.post<Resource<Order>>(`/orders/${id}/cancel`, reason ? { reason } : {}).then((r) => r.data),
  reorder: (id: number) => api.post<Resource<ReorderResult>>(`/orders/${id}/reorder`).then((r) => r.data),

  returnable: (orderId: number) => api.get<Resource<ReturnableItems>>(`/orders/${orderId}/returnable-items`).then((r) => r.data),
  requestReturn: (orderId: number, reason: string, items: ReturnLineInput[]) =>
    api.post<Resource<ReturnRequest>>(`/orders/${orderId}/returns`, { reason, items }).then((r) => r.data),
  returns: (params: { page?: number; per_page?: number } = {}) =>
    api.get<Paginated<ReturnRequest>>("/returns", { params: toQueryParams(params) }),
  return: (id: number) => api.get<Resource<ReturnRequest>>(`/returns/${id}`).then((r) => r.data),
  withdrawReturn: (id: number) => api.delete(`/returns/${id}`),

  myReviews: (params: { page?: number; per_page?: number } = {}) =>
    api.get<Paginated<OwnReview>>("/reviews", { params: toQueryParams(params) }),
  createReview: (bookId: number, input: ReviewInput) => api.post<Resource<OwnReview>>(`/books/${bookId}/reviews`, input).then((r) => r.data),
  updateReview: (id: number, input: Partial<ReviewInput>) => api.patch<Resource<OwnReview>>(`/reviews/${id}`, input).then((r) => r.data),
  deleteReview: (id: number) => api.delete(`/reviews/${id}`),
};

/*
 * Auto refresh for customers (owner 2026-11-02): an order or return that is still moving is asked again every 60 s
 * (only while the tab is visible) and when the customer comes back to the tab, so "Shipped" or "Refunded" shows by
 * itself. Finished ones are not asked again.
 */
export const CUSTOMER_REFRESH_MS = 60_000;
const OPEN_ORDER = new Set(["pending", "paid", "processing", "shipped"]);
const OPEN_RETURN = new Set(["requested", "approved"]);
const orderOpen = (o: { status?: string | null } | undefined) => Boolean(o?.status && OPEN_ORDER.has(o.status));
const returnOpen = (r: { status?: string | null } | undefined) => Boolean(r?.status && OPEN_RETURN.has(r.status));
const whileOpen = <T,>(open: (data: T | undefined) => boolean) => ({
  refetchInterval: (query: { state: { data: T | undefined } }) => (open(query.state.data) ? CUSTOMER_REFRESH_MS : false),
  refetchOnWindowFocus: (query: { state: { data: T | undefined } }) => open(query.state.data),
});

export const orderQueries = {
  orders: (params: Parameters<typeof ordersApi.orders>[0] = {}) =>
    queryOptions({
      queryKey: orderKeys.orders(params),
      queryFn: () => ordersApi.orders(params),
      placeholderData: keepPreviousData,
      ...whileOpen<Awaited<ReturnType<typeof ordersApi.orders>>>((page) => Boolean(page?.data.some(orderOpen))),
    }),
  order: (id: number) => queryOptions({ queryKey: orderKeys.order(id), queryFn: () => ordersApi.order(id), ...whileOpen<Order>(orderOpen) }),
  invoice: (id: number) => queryOptions({ queryKey: [...orderKeys.order(id), "invoice"] as const, queryFn: () => ordersApi.invoice(id) }),
  returnable: (orderId: number) => queryOptions({ queryKey: orderKeys.returnable(orderId), queryFn: () => ordersApi.returnable(orderId) }),
  returns: (params: Parameters<typeof ordersApi.returns>[0] = {}) =>
    queryOptions({
      queryKey: orderKeys.returns(params),
      queryFn: () => ordersApi.returns(params),
      ...whileOpen<Awaited<ReturnType<typeof ordersApi.returns>>>((page) => Boolean(page?.data.some(returnOpen))),
    }),
  return: (id: number) => queryOptions({ queryKey: orderKeys.return(id), queryFn: () => ordersApi.return(id), ...whileOpen<ReturnRequest>(returnOpen) }),
  myReviews: (params: Parameters<typeof ordersApi.myReviews>[0] = {}) =>
    queryOptions({ queryKey: orderKeys.reviews(params), queryFn: () => ordersApi.myReviews(params) }),
};
