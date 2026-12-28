import { queryOptions } from "@tanstack/react-query";
import { api } from "../client";
import { updateSessionUser } from "../session";
import { toQueryParams } from "./catalog";
import type { Address, AddressInput, Customer, MessageResponse, Resource, WishlistPageData, WishlistReadingStatus } from "../types";

export const accountKeys = {
  all: ["account"] as const,
  me: () => ["account", "me"] as const,
  addresses: () => ["account", "addresses"] as const,
  wishlist: (params: object) => ["account", "wishlist", toQueryParams(params)] as const,
  storeCredits: () => ["account", "store-credits"] as const,
  sessions: () => ["account", "sessions"] as const,
};

/** One device that is signed in to the account (Account → Sign-in & security). */
export interface CustomerSession {
  id: number;
  /** "Chrome on Windows"; null for sign-ins saved before devices were recorded. */
  device: string | null;
  ip_address: string | null;
  signed_in_at: string | null;
  last_used_at: string | null;
  expires_at: string | null;
  is_current: boolean;
}

/** A refund paid as a one-use coupon that only this customer can use. */
export interface StoreCredit {
  id: number;
  code: string;
  amount_usd: string;
  expires_at: string | null;
  used: boolean;
  expired: boolean;
  created_at: string;
}

/**
 * Address body. The API also accepts null for the optional text fields (to clear
 * them on edit); the OpenAPI schema doesn't say so, hence the widening here.
 */
export type AddressPayload = Omit<AddressInput, "address_line2" | "state" | "postal_code"> & {
  address_line2?: string | null;
  state?: string | null;
  postal_code?: string | null;
};

export const accountApi = {
  sessions: () => api.get<{ data: CustomerSession[] }>("/me/sessions").then((r) => r.data),
  signOutSession: (id: number) => api.delete<{ message: string }>(`/me/sessions/${id}`),
  signOutOtherSessions: () => api.post<{ message: string; signed_out: number }>("/me/sessions/sign-out-others", {}),
  me: () => api.get<Resource<Customer>>("/me").then((r) => r.data),
  /** "Download my data": everything the account shows, as one JSON object (5 per hour). */
  exportData: () => api.get<Record<string, unknown>>("/me/export"),
  /** The "stop these emails" link in a cart reminder (no sign-in). */
  stopCartReminders: (customer: number, token: string) =>
    api.post<{ message: string }>("/cart-reminders/stop", { customer, token }),
  updateProfile: async (input: { name?: string; phone?: string | null; locale?: "en" | "km" | "zh-CN"; telegram_order_updates?: boolean; price_drop_alerts?: boolean; cart_reminders?: boolean }) => {
    const customer = (await api.patch<Resource<Customer>>("/me", input)).data;
    updateSessionUser("customer", customer);
    return customer;
  },
  disconnectTelegram: async () => {
    const customer = (await api.delete<Resource<Customer>>("/me/telegram")).data;
    updateSessionUser("customer", customer);
    return customer;
  },
  /** current_password is not needed for accounts created with Google/Facebook (has_password false). */
  changePassword: (input: { current_password?: string; password: string; password_confirmation: string }) =>
    api.put<MessageResponse>("/me/password", input),
  /** Closes the account (password, or a fresh Google/Facebook token for accounts without one). */
  closeAccount: (input: { confirm: "DELETE"; password?: string; provider?: "google" | "facebook"; access_token?: string }) =>
    api.delete<MessageResponse & { erase_at?: string }>("/me", { data: input }),
  /** Emails a code to a new address; nothing changes until it comes back (password needed when the account has one). */
  sendEmailCode: (input: { email: string; password?: string; turnstile_token?: string }) =>
    api.post<MessageResponse & { email?: string }>("/me/email", input),
  /** Saves the new address as verified (other devices are signed out) and refreshes the stored profile. */
  confirmEmail: async (code: string) => {
    const response = await api.post<MessageResponse & { customer?: Customer }>("/me/email/verify", { code });
    if (response.customer) updateSessionUser("customer", response.customer);
    return response;
  },
  /** Connects Google/Facebook with a fresh token from its popup (plus the password when the account has one). */
  connect: async (provider: "google" | "facebook", input: { access_token: string; password?: string }) => {
    const response = await api.post<MessageResponse & { customer?: Customer }>(`/me/connections/${provider}`, input);
    if (response.customer) updateSessionUser("customer", response.customer);
    return response;
  },
  /** Refused (422, reason last_way_in) when it's the only way left to sign in. */
  disconnect: async (provider: "google" | "facebook") => {
    const response = await api.delete<MessageResponse & { customer?: Customer }>(`/me/connections/${provider}`);
    if (response.customer) updateSessionUser("customer", response.customer);
    return response;
  },

  addresses: () => api.get<Resource<Address[]>>("/addresses").then((r) => r.data),
  createAddress: (input: AddressPayload) => api.post<Resource<Address>>("/addresses", input).then((r) => r.data),
  updateAddress: (id: number, input: Partial<AddressPayload>) => api.patch<Resource<Address>>(`/addresses/${id}`, input).then((r) => r.data),
  deleteAddress: (id: number) => api.delete(`/addresses/${id}`),

  wishlist: (params: { page?: number; per_page?: number; status?: WishlistReadingStatus } = {}) =>
    api.get<WishlistPageData>("/wishlist", { params: toQueryParams(params) }),
  addToWishlist: (bookId: number, status?: WishlistReadingStatus) =>
    api.post<MessageResponse & { book_id: number; status?: WishlistReadingStatus }>("/wishlist", { book_id: bookId, ...(status ? { status } : {}) }),
  updateWishlistStatus: (bookId: number, status: WishlistReadingStatus) =>
    api.patch<MessageResponse & { book_id: number; status: WishlistReadingStatus }>(`/wishlist/${bookId}`, { status }),
  removeFromWishlist: (bookId: number) => api.delete(`/wishlist/${bookId}`),

  storeCredits: () => api.get<Resource<StoreCredit[]>>("/me/store-credits").then((r) => r.data),
};

export const accountQueries = {
  me: () => queryOptions({ queryKey: accountKeys.me(), queryFn: accountApi.me }),
  addresses: () => queryOptions({ queryKey: accountKeys.addresses(), queryFn: accountApi.addresses }),
  wishlist: (params: Parameters<typeof accountApi.wishlist>[0] = {}) =>
    queryOptions({ queryKey: accountKeys.wishlist(params), queryFn: () => accountApi.wishlist(params) }),
  storeCredits: () => queryOptions({ queryKey: accountKeys.storeCredits(), queryFn: accountApi.storeCredits }),
  sessions: () => queryOptions({ queryKey: accountKeys.sessions(), queryFn: accountApi.sessions }),
};
