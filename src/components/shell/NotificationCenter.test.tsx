import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ordersApi } from "@/api/endpoints/orders";
import { promotionsApi } from "@/api/endpoints/promotions";
import { clearSession, setSession } from "@/api/session";
import { renderWithProviders } from "@/test/render";
import { NotificationCenter } from "./NotificationCenter";

afterEach(() => {
  clearSession("customer");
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
    const promotion = await screen.findByRole("button", { name: /New Year 2027/ });
    expect(orders).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Shop now" })).not.toBeInTheDocument();
    fireEvent.click(promotion);
    expect(screen.getByRole("heading", { name: "New Year 2027" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Shop now" })).toHaveAttribute("href", "/books");
    expect(screen.queryByRole("button", { name: "Copy code" })).not.toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem("bookly.announcements.read")).toBe("[7]"));
    fireEvent.click(screen.getByRole("button", { name: "Back to announcements" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /New Year 2027/ })).toHaveFocus());
  });

  it("opens coupon artwork in place and keeps the copy action when the image fails", async () => {
    vi.spyOn(promotionsApi, "announcements").mockResolvedValue([
      {
        id: 8,
        title_en: "Happy New Year",
        title_km: null,
        body_en: null,
        body_km: null,
        image_url: "/new-year.webp",
        cta_label_en: "Shop the sale",
        cta_label_km: null,
        cta_url: "/books",
        starts_at: null,
        ends_at: null,
        offer: null,
        coupon_code: "NEWYEAR27",
      },
    ]);

    renderWithProviders(<NotificationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByRole("button", { name: /Happy New Year/ }));

    const banner = screen.getByRole("img", { name: "Happy New Year" });
    expect(banner).toHaveAttribute("src", "/new-year.webp");
    expect(banner.parentElement).toContainElement(screen.getByRole("button", { name: "Copy code" }));
    expect(screen.queryByText("NEWYEAR27")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shop the sale" })).toHaveAttribute("href", "/books");

    fireEvent.error(banner);
    expect(screen.queryByRole("img", { name: "Happy New Year" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();
  });

  it("gives verified shoppers an orders link even when there are no updates", async () => {
    setSession("customer", { user: { id: 1, verified: true }, expiresAt: null, token: "fixture" });
    vi.spyOn(ordersApi, "notifications").mockResolvedValue([]);
    vi.spyOn(promotionsApi, "announcements").mockResolvedValue([]);

    renderWithProviders(<NotificationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText(/New order updates will appear/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View my orders" })).toHaveAttribute("href", "/account/orders");
  });

  it("shows placed and shipped updates with links to their timelines", async () => {
    setSession("customer", { user: { id: 1, verified: true }, expiresAt: null, token: "fixture" });
    vi.spyOn(ordersApi, "notifications").mockResolvedValue([
      { id: 3, order_id: 4, order_number: "BOOK-4", status: "pending", created_at: "2026-12-28T12:00:00Z", read: false },
      { id: 5, order_id: 6, order_number: "BOOK-6", status: "shipped", created_at: "2026-12-28T11:00:00Z", read: false },
    ]);
    vi.spyOn(promotionsApi, "announcements").mockResolvedValue([]);
    const read = vi.spyOn(ordersApi, "markNotificationRead").mockResolvedValue(undefined);

    renderWithProviders(<NotificationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByRole("link", { name: /Order placed/ })).toHaveAttribute("href", "/account/orders/4#order-tracking");
    const tracking = screen.getByRole("link", { name: /Track this order/ });
    expect(tracking).toHaveAttribute("href", "/account/orders/6#order-tracking");
    fireEvent.click(tracking);
    await waitFor(() => expect(read).toHaveBeenCalledWith(5));
  });
});
