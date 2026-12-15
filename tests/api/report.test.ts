import { afterEach, describe, expect, it, vi } from "vitest";
import {
  envelopeTarget,
  parseDsn,
  POST,
  resetRateLimits,
} from "../../api/report";

const DSN = "https://abc123@o4512.ingest.us.sentry.io/4512208";
const envelope = (dsn: string) =>
  `${JSON.stringify({ event_id: "1", dsn })}\n{"type":"event"}\n{"message":"boom"}`;
const post = (body: string) =>
  POST(new Request("https://bookly.test/api/report", { method: "POST", body }));

afterEach(() => {
  resetRateLimits();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("error-report tunnel", () => {
  it("reads the host and project from a DSN and from an envelope header", () => {
    expect(parseDsn(DSN)).toEqual({
      host: "o4512.ingest.us.sentry.io",
      projectId: "4512208",
    });
    expect(parseDsn("http://k@o1.ingest.sentry.io/1")).toBeNull();
    expect(parseDsn("nonsense")).toBeNull();
    expect(envelopeTarget(envelope(DSN))).toEqual({
      host: "o4512.ingest.us.sentry.io",
      projectId: "4512208",
    });
    expect(envelopeTarget("not json\n{}")).toBeNull();
  });

  it("forwards Bookly's own envelopes to Sentry unchanged", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const body = envelope(DSN);

    const response = await post(body);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://o4512.ingest.us.sentry.io/api/4512208/envelope/",
      expect.objectContaining({ method: "POST", body }),
    );
  });

  it("refuses envelopes for any other project, and does nothing until configured", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    expect((await post(envelope(DSN))).status).toBe(503);

    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    expect(
      (await post(envelope("https://k@o999.ingest.us.sentry.io/4512208")))
        .status,
    ).toBe(400);
    expect(
      (await post(envelope("https://k@o4512.ingest.us.sentry.io/1"))).status,
    ).toBe(400);
    expect((await post("garbage")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes on Sentry's own refusals", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 429 }),
    );
    expect((await post(envelope(DSN))).status).toBe(429);
  });

  it("rejects payloads larger than 200 KB with 413", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    const oversizedBody = envelope(DSN) + "x".repeat(205 * 1024);
    const response = await post(oversizedBody);
    expect(response.status).toBe(413);
  });

  it("counts bytes, not characters (Khmer is 3 bytes each)", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    // 70,000 Khmer characters: under 200K characters, but about 205 KB.
    const response = await post(envelope(DSN) + "ក".repeat(70_000));
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate limits to 30 requests per minute per IP", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 200 }),
    );
    const postWithIp = (ip: string) =>
      POST(
        new Request("https://bookly.test/api/report", {
          method: "POST",
          headers: { "x-forwarded-for": ip },
          body: envelope(DSN),
        }),
      );

    for (let i = 0; i < 30; i++) {
      const res = await postWithIp("1.2.3.4");
      expect(res.status).toBe(200);
    }

    const blocked = await postWithIp("1.2.3.4");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();

    const otherIp = await postWithIp("5.6.7.8");
    expect(otherIp.status).toBe(200);
  });

  it("ignores spoofed leftmost X-Forwarded-For and prefers trusted edge headers", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));

    for (let i = 0; i < 30; i++) {
      const res = await POST(
        new Request("https://bookly.test/api/report", {
          method: "POST",
          headers: { "x-forwarded-for": `10.0.0.${i}, 203.0.113.9` },
          body: envelope(DSN),
        }),
      );
      expect(res.status).toBe(200);
    }

    const blocked = await POST(
      new Request("https://bookly.test/api/report", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.99, 203.0.113.9" },
        body: envelope(DSN),
      }),
    );
    expect(blocked.status).toBe(429);
  });

  it("returns 502 instead of throwing when upstream Sentry fetch fails", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"));
    const res = await post(envelope(DSN));
    expect(res.status).toBe(502);
  });
});
