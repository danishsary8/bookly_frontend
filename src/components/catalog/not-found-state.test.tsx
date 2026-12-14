import { afterEach, describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { setLanguage } from "@/i18n";
import { NotFoundState } from "./NotFoundState";

// The same box is shown for orders, returns and admin records, not only catalogue items.
describe("NotFoundState wording", () => {
  afterEach(() => {
    act(() => setLanguage("en"));
  });

  it("does not say an order was removed from the catalogue", () => {
    renderWithProviders(<NotFoundState what="order" backTo="/account/orders" backLabel="See all your orders" />);
    expect(screen.getByRole("heading", { name: "We couldn't find that order" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/catalogue/i);
  });

  it("does not mention the catalogue in Khmer either", () => {
    act(() => setLanguage("km"));
    renderWithProviders(<NotFoundState what="ការបញ្ជាទិញ" backTo="/account/orders" backLabel="x" />);
    expect(document.body.textContent).not.toContain("កាតាឡុក");
  });
});
