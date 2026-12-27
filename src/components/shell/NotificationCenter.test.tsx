import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ordersApi } from "@/api/endpoints/orders";
import { promotionsApi } from "@/api/endpoints/promotions";
import { clearSession } from "@/api/session";
import { renderWithProviders } from "@/test/render";
import { NotificationCenter } from "./NotificationCenter";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("storefront notifications", () => {
  it("shows a guest the live announcement and remembers when they open it", async () => {
    clearSession("customer");
    const orders = vi.spyOn(ordersApi, "notifications");
    vi.spyOn(promotionsApi, "announcements").mockResolvedValue([
      {
        id: 7,
        title_en: "New Year 2027",
        title_km: null,
        body_en: "10% off your first order",
        body_km: null,
        image_url: null,
        cta_label_en: null,
        cta_label_km: null,
        cta_url: "/books",
        starts_at: null,
        ends_at: null,
        offer: null,
      },
    ]);

    renderWithProviders(<NotificationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const promotion = await screen.findByRole("link", { name: /New Year 2027/ });
    expect(promotion).toHaveAttribute("href", "/books");
    expect(orders).not.toHaveBeenCalled();
    fireEvent.click(promotion);
    await waitFor(() => expect(localStorage.getItem("bookly.announcements.read")).toBe("[7]"));
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });
});
