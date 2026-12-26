import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { catalogApi } from "@/api/endpoints/catalog";
import { readingListsApi } from "@/api/endpoints/readingLists";
import { collectionsApi, type SeasonalCollection } from "@/api/endpoints/collections";
import { ApiError } from "@/api/errors";
import type { BookCard } from "@/api/types";
import { setLanguage } from "@/i18n";
import { renderWithProviders } from "@/test/render";
import HomePage from "@/pages/HomePage";
import CollectionPage from "./CollectionPage";

/* Seasonal collections in the shop (owner 2026-11-01): home row(s) and /collections/:slug. */

const book = (id: number, title: string): BookCard => ({ id, title, authors: [], formats: ["paperback"], in_stock: true, price_from_usd: "10.00", price_from_khr: null, rating_avg: null, review_count: 0 });
const rain: SeasonalCollection = {
  id: 1, slug: "rainy-season-reads", title_en: "Rainy season reads", title_km: "សៀវភៅរដូវវស្សា", description_en: "Cosy books for wet afternoons.",
  description_km: null, ends_at: "2026-11-30T16:59:59Z", books_count: 2, books: [book(5, "The Sign of the Four"), book(1, "Pride and Prejudice")],
};
const exam: SeasonalCollection = { ...rain, id: 2, slug: "exam-season", title_en: "Exam season", title_km: null, books: [book(9, "The Art of War")] };

const app = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/collections/:slug" element={<CollectionPage />} />
    </Routes>,
    { route },
  );

const quietHome = () => {
  vi.spyOn(catalogApi, "rows").mockResolvedValue([{ id: "new_arrivals", total: 1, books: [book(30, "A new arrival")] }]);
  vi.spyOn(readingListsApi, "picks").mockResolvedValue([]);
  // The home page takes New arrivals from the books list (sort=newest), so it needs one book to show the row.
  vi.spyOn(catalogApi, "books").mockResolvedValue({ data: [book(30, "A new arrival")], links: {}, meta: { current_page: 1, last_page: 1, per_page: 10, total: 1, from: 1, to: 1 } } as never);
  vi.spyOn(catalogApi, "categories").mockResolvedValue([]);
};

afterEach(() => {
  vi.restoreAllMocks();
  setLanguage("en");
});

it("shows a catalogue skeleton during the first load and a manual retry", async () => {
  quietHome();
  vi.spyOn(collectionsApi, "live").mockResolvedValue([rain]);
  const books = vi.mocked(catalogApi.books);
  const fail: Array<() => void> = [];
  books.mockImplementation(() => new Promise((_, reject) => {
    fail.push(() => reject(new ApiError({ kind: "network", message: "Bookly is unreachable." })));
  }));
  const user = userEvent.setup();
  app("/");
  expect(screen.getByText("Please wait while we load the books…")).toBeVisible();
  await waitFor(() => expect(fail).toHaveLength(3));
  fail.forEach(reject => reject());
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByRole("heading", { name: "Bookly couldn’t load" })).toBeVisible();

  const complete: Array<() => void> = [];
  books.mockImplementation(() => new Promise(resolve => {
    complete.push(() => resolve({ data: [book(408, "Atomic Habits")], meta: { total: 1 } } as never));
  }));
  await user.click(retry);
  expect(await screen.findByText("Please wait while we load the books…")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  await waitFor(() => expect(complete).toHaveLength(3));
  complete.forEach(resolve => resolve());
  expect(await screen.findByRole("region", { name: "Rainy season reads" })).toBeVisible();
  expect(screen.queryByText("Please wait while we load the books…")).toBeNull();
});

describe("seasonal collections", () => {
  it("shows each live collection as a home row with a See all link, in order", async () => {
    quietHome();
    vi.spyOn(collectionsApi, "live").mockResolvedValue([rain, exam]);
    app("/");
    const row = await screen.findByRole("region", { name: "Rainy season reads" });
    expect(within(row).getByRole("heading", { name: "The Sign of the Four" })).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: /See all/ })).toHaveAttribute("href", "/collections/rainy-season-reads");
    const second = screen.getByRole("region", { name: "Exam season" });
    expect(row.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // the API's order
  });

  it("uses the Khmer title, and falls back to English when there is none", async () => {
    setLanguage("km");
    quietHome();
    vi.spyOn(collectionsApi, "live").mockResolvedValue([rain, exam]);
    app("/");
    expect(await screen.findByRole("region", { name: "សៀវភៅរដូវវស្សា" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Exam season" })).toBeInTheDocument();
  });

  it("shows no row when the API has no collections (404)", async () => {
    quietHome();
    vi.spyOn(collectionsApi, "live").mockRejectedValue(new ApiError({ kind: "not_found", status: 404, message: "Not found." }));
    app("/");
    await screen.findByRole("region", { name: /New arrivals/ });
    expect(screen.queryByText("Seasonal pick")).not.toBeInTheDocument();
  });

  it("collection page: title, description, end date and its books", async () => {
    vi.spyOn(collectionsApi, "bySlug").mockResolvedValue(rain);
    app("/collections/rainy-season-reads");
    expect(await screen.findByRole("heading", { level: 1, name: "Rainy season reads" })).toBeInTheDocument();
    expect(screen.getByText("Cosy books for wet afternoons.")).toBeInTheDocument();
    expect(screen.getByText("Until 30 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("2 books")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all books" })).toHaveAttribute("href", "/books");
    expect(screen.getByRole("heading", { level: 2, name: "The Sign of the Four" })).toBeInTheDocument();
  });

  it("collection page says not found for a hidden or unknown collection", async () => {
    vi.spyOn(collectionsApi, "bySlug").mockRejectedValue(new ApiError({ kind: "not_found", status: 404, message: "Not found." }));
    app("/collections/old-one");
    expect(await screen.findByRole("link", { name: "All books" })).toHaveAttribute("href", "/books");
  });
});
