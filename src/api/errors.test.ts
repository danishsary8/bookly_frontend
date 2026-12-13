import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/i18n";
import { ApiError, errorMessage } from "./errors";

const httpError = (status: number, data: unknown, headers: Record<string, string> = {}) => {
  const response = { status, data, headers, statusText: "", config: { headers: new AxiosHeaders() } } as AxiosResponse;
  return new AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, response);
};

describe("ApiError.from", () => {
  it("maps validation errors with their fields", () => {
    const error = ApiError.from(httpError(422, { message: "The email has already been taken.", errors: { email: ["The email has already been taken."] } }));
    expect(error.kind).toBe("validation");
    expect(error.field("email")).toBe("The email has already been taken.");
    expect(error.field("name")).toBeUndefined();
  });

  it("tells unverified customers and staff without 2FA apart from other 403s", () => {
    expect(ApiError.from(httpError(403, { message: "Please verify your email address first." })).kind).toBe("email_unverified");
    expect(ApiError.from(httpError(403, { message: "Set up 2FA", two_factor_setup_required: true })).kind).toBe("two_factor_setup_required");
    expect(ApiError.from(httpError(403, { message: "This action is unauthorized." })).kind).toBe("forbidden");
    // The reason travels with the error, so a page can offer "Sign in again".
    expect(ApiError.from(httpError(403, { message: "For your safety, sign in again first.", reason: "sign_in_again" })).data.reason).toBe("sign_in_again");
  });

  it("says long waits in minutes", () => {
    expect(ApiError.from(httpError(429, {}, { "retry-after": "900" })).message).toBe("Too many attempts. Please wait 15 minutes and try again.");
    expect(ApiError.from(httpError(429, {}, { "retry-after": "42" })).message).toBe("Too many attempts. Please wait 42 seconds and try again.");
  });

  it("reads Retry-After on 429 and the request id on any error", () => {
    const error = ApiError.from(httpError(429, { message: "Too Many Attempts." }, { "retry-after": "42", "x-request-id": "abc-123" }));
    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(42);
    expect(error.message).toContain("42 seconds");
    expect(error.requestId).toBe("abc-123");
  });

  it("never shows server internals for 5xx", () => {
    const error = ApiError.from(httpError(500, { message: "SQLSTATE[42P01] relation missing" }));
    expect(error.kind).toBe("server");
    expect(error.message).not.toContain("SQLSTATE");
  });

  it("shows the API's explanation for a 503, but not the framework's default text", () => {
    expect(ApiError.from(httpError(503, { message: "We couldn't send the email just now. Please try again in a few minutes." })).message).toMatch(/couldn't send the email/);
    expect(ApiError.from(httpError(503, { message: "Service Unavailable" })).message).toMatch(/something went wrong on our side/i);
  });

  it("never shows axios or JavaScript error text to customers", () => {
    expect(ApiError.from(httpError(400, {})).message).not.toMatch(/request failed|status code/i);
    const bug = ApiError.from(new TypeError("Cannot read properties of undefined (reading 'id')"));
    expect(bug.message).not.toMatch(/undefined|TypeError/);
    expect(bug.kind).toBe("unexpected");
  });

  it("treats a missing response as a network problem", () => {
    const error = ApiError.from(new AxiosError("Network Error", "ERR_NETWORK"));
    expect(error.kind).toBe("network");
    expect(errorMessage(error)).toMatch(/can't reach/i);
  });

  it("maps 401, 404, 409 and unexpected statuses", () => {
    expect(ApiError.from(httpError(401, { message: "Unauthenticated." })).kind).toBe("unauthenticated");
    expect(ApiError.from(httpError(404, { message: "No query results" })).message).toBe("We couldn't find that.");
    expect(ApiError.from(httpError(409, { message: "Already reviewed" })).kind).toBe("conflict");
    expect(ApiError.from(httpError(405, { message: "Method not allowed" })).kind).toBe("unexpected");
  });
});

describe("ApiError messages in Khmer", () => {
  afterEach(() => setLanguage("en"));

  it("uses the shopper's language for the messages the app writes itself", () => {
    setLanguage("km");
    expect(ApiError.from(httpError(404, { message: "No query results" })).message).toBe("រកមិនឃើញទេ។");
    expect(ApiError.from(httpError(500, {})).message).toBe("មានបញ្ហានៅខាងយើង។ សូមព្យាយាមម្តងទៀតបន្តិចទៀត។");
    expect(ApiError.from(new AxiosError("Network Error", "ERR_NETWORK")).message).toBe("មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេ Bookly បានទេ។ សូមពិនិត្យការតភ្ជាប់របស់អ្នក ហើយព្យាយាមម្តងទៀត។");
    expect(ApiError.from(httpError(429, {}, { "retry-after": "900" })).message).toBe("ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំ 15 នាទី ហើយព្យាយាមម្តងទៀត។");
    expect(ApiError.from(httpError(429, {})).message).toBe("ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំបន្តិច ហើយព្យាយាមម្តងទៀត។");
  });
});
