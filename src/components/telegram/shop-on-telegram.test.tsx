import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { creditApi } from "@/api/endpoints/credit";
import { OrderSourceBadge } from "@/components/orders/OrderSourceBadge";
import { renderWithProviders } from "@/test/render";
import { ShopOnTelegramCard, ShopOnTelegramLink } from "./ShopOnTelegram";

afterEach(() => vi.restoreAllMocks());

describe("Shop on Telegram", () => {
  it("links to the bot when the shop names one", async () => {
    vi.spyOn(creditApi, "features").mockResolvedValue({
      referrals: false,
      telegram_bot: "BooklyBot",
    });
    renderWithProviders(<ShopOnTelegramLink />);
    const link = await screen.findByRole("link", { name: /shop on telegram/i });
    expect(link).toHaveAttribute("href", "https://t.me/BooklyBot");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("shows nothing while the bot is off", async () => {
    const features = vi
      .spyOn(creditApi, "features")
      .mockResolvedValue({ referrals: false, telegram_bot: null });
    const { container } = renderWithProviders(<ShopOnTelegramCard />);
    await vi.waitFor(() => expect(features).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("the account card explains it and opens the bot", async () => {
    vi.spyOn(creditApi, "features").mockResolvedValue({
      referrals: false,
      telegram_bot: "BooklyBot",
    });
    renderWithProviders(<ShopOnTelegramCard />);
    expect(
      await screen.findByRole("heading", { name: /shop on telegram/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open the bot/i })).toHaveAttribute(
      "href",
      "https://t.me/BooklyBot",
    );
  });
});

describe("features", () => {
  it("keeps only a valid bot username", async () => {
    const { api } = await import("@/api/client");
    vi.spyOn(api, "get").mockResolvedValue({
      data: { referrals: true, telegram_bot: "bad name/../x" },
    });
    await expect(creditApi.features()).resolves.toEqual({
      referrals: true,
      telegram_bot: null,
    });
  });
});

describe("OrderSourceBadge", () => {
  it("marks orders placed in Telegram", () => {
    renderWithProviders(<OrderSourceBadge source="telegram" />);
    expect(screen.getByText("Telegram")).toBeInTheDocument();
  });

  it("shows nothing for website orders", () => {
    const { container } = renderWithProviders(
      <OrderSourceBadge source="website" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
