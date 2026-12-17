import { afterEach, describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { setLanguage } from "@/i18n";
import { BookCard } from "./BookCard";
import type { BookCard as Book } from "@/api/types";

const sampleBook = (extra: Partial<Book> = {}): Book => ({
  id: 1,
  title: "Test Book",
  formats: ["paperback"],
  price_from_usd: "12.00",
  price_from_khr: "49200",
  ...extra,
});

describe("BookCard audience tag", () => {
  it("shows real stock and sales supplied by the API", () => {
    renderWithProviders(<BookCard book={sampleBook({ low_stock_remaining: 3, sold_count: 8 })} />);
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
    expect(screen.getByText("8 sold in the last 90 days")).toBeInTheDocument();
  });

  it("does not invent scarcity or sales when signals are absent", () => {
    renderWithProviders(<BookCard book={sampleBook()} />);
    expect(screen.queryByText(/Only .* left/)).not.toBeInTheDocument();
    expect(screen.queryByText(/sold in the last/)).not.toBeInTheDocument();
  });

  it("labels only dated offers as limited", () => {
    const { rerender } = renderWithProviders(<BookCard book={sampleBook({ offer: { min_quantity: 2, percent_off: "10.00", ends_at: "2030-01-01T00:00:00Z" } })} />);
    expect(screen.getByText(/Limited/)).toBeInTheDocument();
    rerender(<BookCard book={sampleBook({ offer: { min_quantity: 2, percent_off: "10.00", ends_at: null } })} />);
    expect(screen.queryByText(/Limited/)).not.toBeInTheDocument();
  });

  afterEach(() => {
    act(() => setLanguage("en"));
  });

  it("renders quiet tag for level when level is set", () => {
    renderWithProviders(<BookCard book={sampleBook({ level: "B1" })} />);
    expect(screen.getByText("B1")).toBeInTheDocument();
  });

  it("renders quiet tag for school grade when grade is set", () => {
    renderWithProviders(<BookCard book={sampleBook({ school_grade: 9 })} />);
    expect(screen.getByText("Grade 9")).toBeInTheDocument();
  });

  it("renders level when both level and school grade are set", () => {
    renderWithProviders(<BookCard book={sampleBook({ level: "B2", school_grade: 11 })} />);
    expect(screen.getByText("B2")).toBeInTheDocument();
  });

  it("renders Khmer grade label when language is set to km", () => {
    act(() => setLanguage("km"));
    renderWithProviders(<BookCard book={sampleBook({ school_grade: 12 })} />);
    expect(screen.getByText("ថ្នាក់ទី 12")).toBeInTheDocument();
  });

  it("renders 'Similar in theme' badge when recommendation_reason is similar in English", () => {
    renderWithProviders(<BookCard book={sampleBook({ recommendation_reason: "similar" })} />);
    expect(screen.getByText("Similar in theme")).toBeInTheDocument();
  });

  it("renders 'ប្រធានបទស្រដៀងគ្នា' badge when recommendation_reason is similar in Khmer", () => {
    act(() => setLanguage("km"));
    renderWithProviders(<BookCard book={sampleBook({ recommendation_reason: "similar" })} />);
    expect(screen.getByText("ប្រធានបទស្រដៀងគ្នា")).toBeInTheDocument();
  });

  it("does not render theme badge when recommendation_reason is absent", () => {
    renderWithProviders(<BookCard book={sampleBook()} />);
    expect(screen.queryByText("Similar in theme")).not.toBeInTheDocument();
    expect(screen.queryByText("ប្រធានបទស្រដៀងគ្នា")).not.toBeInTheDocument();
  });

  it.each([
    ["series", "Same series", "ស៊េរីដដែល"],
    ["also_bought", "Bought together", "ទិញជាមួយគ្នា"],
    ["same_author", "Same author", "អ្នកនិពន្ធដដែល"],
    ["same_category", "Similar topic", "ប្រធានបទជិតគ្នា"],
    ["popular", "Popular now", "ពេញនិយម"],
  ] as const)("says why a related book is listed: %s", (reason, en, km) => {
    const { unmount } = renderWithProviders(<BookCard book={sampleBook({ recommendation_reason: reason })} />);
    expect(screen.getByText(en)).toBeInTheDocument();
    unmount();
    act(() => setLanguage("km"));
    renderWithProviders(<BookCard book={sampleBook({ recommendation_reason: reason })} />);
    expect(screen.getByText(km)).toBeInTheDocument();
  });

  it("shows no reason badge for a reason it does not know", () => {
    const { container } = renderWithProviders(<BookCard book={sampleBook({ recommendation_reason: "mystery" as never })} />);
    expect(container.querySelector("[data-reason]")).toBeNull();
  });
});
