import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/i18n";
import { reportError } from "@/lib/monitoring";
import { api, http, newIdempotencyKey, SESSION_EXPIRED_EVENT, sessionKindFor } from "./client";
import { ApiError } from "./errors";
import { getToken, setSession } from "./session";

vi.mock("@/lib/monitoring", () => ({ reportError: vi.fn() }));

const sent: InternalAxiosRequestConfig[] = [];
const respond = (status: number, data: unknown = {}): AxiosAdapter => async (config) => {
  sent.push(config);
  const response = { status, data, headers: {}, statusText: "", config };
  if (status >= 400) {
    const { AxiosError } = await import("axios");
    throw new AxiosError("fail", "ERR_BAD_RESPONSE", config, undefined, response);
  }
  return response;
};

afterEach(() => {
  sent.length = 0;
  window.localStorage.clear();
  http.defaults.adapter = undefined;
});

describe("sessionKindFor", () => {
  it("uses the staff session for staff routes only", () => {
    expect(sessionKindFor("/staff/orders")).toBe("staff");
    expect(sessionKindFor("staff/auth/me")).toBe("staff");
    expect(sessionKindFor("/books")).toBe("customer");
    expect(sessionKindFor("/staffing")).toBe("customer");
  });
});

describe("http client", () => {
  it("sends the matching Bearer token", async () => {
    setSession("customer", { token: "customer-token", expiresAt: null, user: {} });
    setSession("staff", { token: "staff-token", expiresAt: null, user: {} });
    http.defaults.adapter = respond(200, { data: [] });

    await api.get("/cart");
    await api.get("/staff/orders");

    expect(sent[0].headers.Authorization).toBe("Bearer customer-token");
    expect(sent[1].headers.Authorization).toBe("Bearer staff-token");
  });

  it("sends no Authorization header when logged out", async () => {
    http.defaults.adapter = respond(200, {});
    await api.get("/books");
    expect(sent[0].headers.Authorization).toBeUndefined();
  });

  it("sends Accept-Language matching the current i18n language", async () => {
    http.defaults.adapter = respond(200, {});
    setLanguage("km");
    await api.get("/books");
    expect(sent[0].headers["Accept-Language"]).toBe("km");

    setLanguage("en");
    await api.get("/books");
    expect(sent[1].headers["Accept-Language"]).toBe("en");
  });

  it("ends the session and announces it when the API rejects the token", async () => {
    setSession("customer", { token: "old", expiresAt: null, user: {} });
    http.defaults.adapter = respond(401, { message: "Unauthenticated." });
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);

    await expect(api.get("/me")).rejects.toBeInstanceOf(ApiError);

    expect(getToken("customer")).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it("keeps the session on a failed login (no token was sent)", async () => {
    http.defaults.adapter = respond(401, { message: "Invalid email or password." });
    const error = await api.post("/auth/login", {}).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: "unauthenticated", message: "Invalid email or password." });
  });

  it("ignores a delayed rejection of an old token after a new login", async () => {
    setSession("customer", { token: "old", expiresAt: null, user: {} });
    let rejectOld: (() => Promise<unknown>) | undefined;
    http.defaults.adapter = (config) => new Promise((_resolve, reject) => {
      rejectOld = async () => {
        const { AxiosError } = await import("axios");
        reject(new AxiosError("fail", "ERR_BAD_RESPONSE", config, undefined, { status: 401, data: {}, headers: {}, statusText: "", config }));
      };
    });
    const request = api.get("/me").catch((error: unknown) => error);
    await vi.waitFor(() => expect(rejectOld).toBeDefined());
    setSession("customer", { token: "new", expiresAt: null, user: {} });
    await rejectOld!();
    expect(await request).toBeInstanceOf(ApiError);
    expect(getToken("customer")).toBe("new");
  });
});

describe("newIdempotencyKey", () => {
  it("matches the API's allowed format and is unique", () => {
    const a = newIdempotencyKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,100}$/);
    expect(newIdempotencyKey()).not.toBe(a);
  });
});

describe("error reporting", () => {
  afterEach(() => vi.mocked(reportError).mockClear());

  it("reports server errors with the request, status and request id", async () => {
    http.defaults.adapter = async (config) => {
      const { AxiosError } = await import("axios");
      throw new AxiosError("fail", "ERR_BAD_RESPONSE", config, undefined, { status: 500, data: {}, headers: { "x-request-id": "req-1" }, statusText: "", config });
    };
    await expect(api.get("/books?page=2")).rejects.toBeInstanceOf(ApiError);
    expect(reportError).toHaveBeenCalledTimes(1);
    const [error, details] = vi.mocked(reportError).mock.calls[0];
    expect((error as Error).message).toBe("API GET /books → 500");
    expect(details?.tags).toMatchObject({ api_status: 500, api_method: "GET", api_path: "/books", request_id: "req-1" });
  });

  it("doesn't report the visitor's own mistakes or being offline", async () => {
    http.defaults.adapter = respond(422, { message: "The email has already been taken." });
    await expect(api.post("/auth/register", {})).rejects.toBeInstanceOf(ApiError);

    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    http.defaults.adapter = async (config) => {
      const { AxiosError } = await import("axios");
      throw new AxiosError("Network Error", "ERR_NETWORK", config);
    };
    await expect(api.get("/books")).rejects.toBeInstanceOf(ApiError);
    online.mockRestore();

    expect(reportError).not.toHaveBeenCalled();
  });

  it("parses JSON error bodies returned as a Blob (e.g. reader pages and file exports)", async () => {
    http.defaults.adapter = async (config) => {
      const { AxiosError } = await import("axios");
      const blob = new Blob([JSON.stringify({ message: "Device limit reached.", code: "device_limit" })], { type: "application/json" });
      throw new AxiosError("fail", "ERR_BAD_RESPONSE", config, undefined, { status: 403, data: blob, headers: {}, statusText: "Forbidden", config });
    };
    const err = await http.get("/reader/1/pages/1", { responseType: "blob" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(403);
    expect((err as ApiError).message).toBe("Device limit reached.");
  });
});
