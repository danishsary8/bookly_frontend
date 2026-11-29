import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallPrompt } from "./InstallPrompt";
import { SNOOZE_MS, wasDismissedRecently } from "@/lib/installPrompt";

function fireInstallEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => { window.dispatchEvent(event); });
  return event;
}

const renderAt = (path = "/") =>
  render(<MemoryRouter initialEntries={[path]}><InstallPrompt /></MemoryRouter>);

describe("InstallPrompt", () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
  afterEach(() => { vi.useRealTimers(); });

  it("shows after a short delay once the browser offers install", async () => {
    renderAt();
    const event = fireInstallEvent();
    expect(event.defaultPrevented).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.getByRole("dialog")).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Install" })); });
    expect(event.prompt).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Not now hides it for 14 days", () => {
    renderAt();
    fireInstallEvent();
    act(() => { vi.advanceTimersByTime(20_000); });
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(wasDismissedRecently()).toBe(true);
    expect(wasDismissedRecently(Date.now() + SNOOZE_MS + 1)).toBe(false);
  });

  it("never shows on checkout or admin", () => {
    renderAt("/checkout");
    fireInstallEvent();
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
