import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { setLanguage } from "@/i18n";
import { renderWithProviders } from "@/test/render";
import { FreeShippingBar } from "./FreeShippingBar";

/* The bar's words come from en.ts / km.ts (`freeShipping`), not from the component. */
afterEach(() => setLanguage("en"));

describe("FreeShippingBar", () => {
  it("says how much more is needed, then that delivery is free", () => {
    const { rerender } = renderWithProviders(<FreeShippingBar subtotalUsd="47.00" thresholdUsd="50.00" />);
    expect(screen.getByRole("region", { name: "Free delivery progress" })).toHaveTextContent("Add $3.00 more for FREE delivery (orders over $50.00)");
    rerender(<FreeShippingBar subtotalUsd="52.00" thresholdUsd="50.00" />);
    expect(screen.getByText("You've unlocked free delivery")).toBeInTheDocument();
  });

  it("speaks Khmer", () => {
    setLanguage("km");
    renderWithProviders(<FreeShippingBar subtotalUsd="47.00" thresholdUsd="50.00" />);
    expect(screen.getByRole("region", { name: "វឌ្ឍនភាពសម្រាប់ការដឹកជញ្ជូនឥតគិតថ្លៃ" })).toHaveTextContent(/បន្ថែម \$3\.00 ទៀត/);
  });

  it("is free at any amount when an offer gives free delivery", () => {
    renderWithProviders(<FreeShippingBar subtotalUsd="24.00" thresholdUsd="50.00" free />);
    expect(screen.getByText("You've unlocked free delivery")).toBeInTheDocument();
  });

  it("treats non-finite subtotals as $0 instead of NaN", () => {
    renderWithProviders(<FreeShippingBar subtotalUsd="NaN" thresholdUsd="50.00" />);
    expect(screen.getByRole("region", { name: "Free delivery progress" })).toHaveTextContent("Add $50.00 more for FREE delivery (orders over $50.00)");
  });
});
