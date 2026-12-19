import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/api/client";
import { getToken, setSession } from "@/api/session";
import { dismissToast, getToasts } from "@/stores/toast";
import { watchStaffActivity } from "./staffActivity";

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  dismissToast();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function start(workspace = true) {
  vi.useFakeTimers();
  setSession("customer", { token: "shop", expiresAt: null, user: {} });
  setSession("staff", { token: "first", expiresAt: null, user: {} });
  stop = watchStaffActivity(workspace);
}

it("warns then expires staff without polling or ending customer sessions", () => {
  const post = vi.spyOn(api, "post").mockResolvedValue(undefined);
  start(false);
  vi.advanceTimersByTime(28 * 60000);
  expect(getToasts().at(-1)?.title).toMatch(/sign out/i);
  window.dispatchEvent(new Event("keydown"));
  vi.advanceTimersByTime(2 * 60000);
  expect(post).not.toHaveBeenCalled();
  expect(localStorage.getItem("bookly.session.staff")).toBeNull();
  expect(getToken("customer")).toBe("shop");
});

it("extends only after acknowledged workspace input and throttles repeated events", async () => {
  const post = vi.spyOn(api, "post").mockResolvedValue(undefined);
  start();
  vi.advanceTimersByTime(20 * 60000);
  window.dispatchEvent(new Event("keydown"));
  window.dispatchEvent(new Event("pointerdown"));
  await vi.advanceTimersByTimeAsync(11 * 60000);
  expect(post).toHaveBeenCalledTimes(1);
  expect(getToken("staff")).toBe("first");
  vi.advanceTimersByTime(19 * 60000);
  expect(getToken("staff")).toBeNull();
});

it("does not restore the previous session after a new login", async () => {
  vi.spyOn(api, "post").mockResolvedValue(undefined);
  start();
  vi.advanceTimersByTime(60000);
  window.dispatchEvent(new Event("keydown"));
  setSession("staff", { token: "next", expiresAt: null, user: {} });
  await vi.advanceTimersByTimeAsync(1);
  expect(getToken("staff")).toBe("next");
});

it("initializes older staff records only once across reloads", () => {
  vi.useFakeTimers();
  localStorage.setItem("bookly.session.staff", JSON.stringify({ token: "old", expiresAt: null, user: {} }));
  stop = watchStaffActivity(true);
  vi.advanceTimersByTime(20 * 60000);
  expect(getToken("staff")).toBe("old");
  stop();
  stop = watchStaffActivity(true);
  vi.advanceTimersByTime(10 * 60000);
  expect(getToken("staff")).toBeNull();
});

it("does not extend idle time when the activity request fails", async () => {
  vi.spyOn(api, "post").mockRejectedValue(new Error("Offline"));
  start();
  vi.advanceTimersByTime(29 * 60000);
  window.dispatchEvent(new Event("keydown"));
  await vi.advanceTimersByTimeAsync(60000);
  expect(getToken("staff")).toBeNull();
});
