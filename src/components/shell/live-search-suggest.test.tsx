import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { catalogApi } from "@/api/endpoints/catalog";
import type { BookCard, SearchSuggestions } from "@/api/types";
import { renderWithProviders } from "@/test/render";
import { setCurrency } from "@/stores/currency";
import { clearRecentSearches } from "@/stores/recentSearches";
import { LiveSearch } from "./LiveSearch";

const book = (id: number, title: string): BookCard => ({
  id,
  title,
  authors: [{ id: 1, name: "J. R. R. Tolkien" }],
  price_from_usd: "4.99",
  price_from_khr: "20459",
  cover_image_url: null,
});

const suggestions = (over: Partial<SearchSuggestions> = {}): SearchSuggestions => ({
  query: "tolk",
  books: [book(7, "The Hobbit")],
  authors: [{ id: 3, name: "J. R. R. Tolkien", books_count: 4 }],
  categories: [{ id: 5, name: "Tolkien Studies", slug: "tolkien-studies" }],
  series: [{ id: 9, name: "Tolkien Legendarium" }],
  did_you_mean: null,
  trending: [],
  ...over,
});

const Where = () => {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
};

const renderSearch = () =>
  renderWithProviders(
    <>
      <LiveSearch id="s" />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </>,
  );

beforeEach(() => {
  setCurrency("USD");
  clearRecentSearches();
});

afterEach(() => vi.restoreAllMocks());

describe("LiveSearch suggestions", () => {
  it("groups books, authors, categories and series under headings", async () => {
    const user = userEvent.setup();
    const suggest = vi.spyOn(catalogApi, "suggest").mockResolvedValue(suggestions());
    renderSearch();

    await user.type(screen.getByRole("combobox", { name: "Search books" }), "tolk");

    const listbox = await screen.findByRole("listbox");
    expect(await within(listbox).findByRole("option", { name: /The Hobbit/ })).toBeInTheDocument();
    expect(suggest).toHaveBeenCalledWith("tolk");
    expect(within(listbox).getByRole("group", { name: "Books" })).toBeInTheDocument();
    expect(within(listbox).getByRole("group", { name: "Authors" })).toBeInTheDocument();
    expect(within(listbox).getByRole("group", { name: "Categories" })).toBeInTheDocument();
    expect(within(listbox).getByRole("group", { name: "Series" })).toBeInTheDocument();
    expect(within(listbox).getByRole("option", { name: /J\. R\. R\..*4 books/ })).toBeInTheDocument();
  });

  it("walks down across the groups in order with the arrow keys", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "suggest").mockResolvedValue(suggestions());
    renderSearch();
    const input = screen.getByRole("combobox", { name: "Search books" });

    await user.type(input, "tolk");
    await screen.findByRole("option", { name: /The Hobbit/ });
    const order = [];
    for (let i = 0; i < 5; i++) {
      await user.keyboard("{ArrowDown}");
      order.push(document.getElementById(input.getAttribute("aria-activedescendant") ?? "")?.textContent ?? "");
    }

    expect(order[0]).toMatch(/The Hobbit/);
    expect(order[1]).toMatch(/Tolkien.*4 books/);
    expect(order[2]).toMatch(/Tolkien Studies/);
    expect(order[3]).toMatch(/Tolkien Legendarium/);
    expect(order[4]).toMatch(/See all results/);
  });

  it("opens an author, a category and a series page", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "suggest").mockResolvedValue(suggestions());
    renderSearch();
    const input = screen.getByRole("combobox", { name: "Search books" });

    await user.type(input, "tolk");
    await user.click(await screen.findByRole("option", { name: /4 books/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/authors/3");

    await user.clear(input);
    await user.type(input, "tolk");
    await user.click(await screen.findByRole("option", { name: /Studies/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/categories/tolkien-studies");

    await user.clear(input);
    await user.type(input, "tolk");
    await user.click(await screen.findByRole("option", { name: /Legendarium/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/series/9");
  });

  it("offers the server's did-you-mean spelling first", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "suggest").mockResolvedValue(
      suggestions({ query: "frankenstien", did_you_mean: "frankenstein", books: [book(4, "Frankenstein")], authors: [], categories: [], series: [] }),
    );
    renderSearch();
    const input = screen.getByRole("combobox", { name: "Search books" });

    await user.type(input, "frankenstien");
    const option = await screen.findByRole("option", { name: /Did you mean.*frankenstein/i });
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBe(option.id);
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/search?q=frankenstein");
  });

  it("shows trending searches when the empty box gets focus", async () => {
    const user = userEvent.setup();
    const suggest = vi.spyOn(catalogApi, "suggest").mockResolvedValue(suggestions({ query: "", books: [], authors: [], series: [], trending: ["harry potter", "dune"] }));
    renderSearch();

    await user.click(screen.getByRole("combobox", { name: "Search books" }));

    expect(await screen.findByText("Trending searches")).toBeInTheDocument();
    expect(suggest).toHaveBeenCalledWith("");
    await user.click(screen.getByRole("button", { name: "harry potter" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/search?q=harry%20potter");
  });

  it("never shows an older term's answer under a newer term", async () => {
    const user = userEvent.setup();
    let releaseOld: (value: SearchSuggestions) => void = () => undefined;
    vi.spyOn(catalogApi, "suggest").mockImplementation((q: string) =>
      q === "dun"
        ? new Promise<SearchSuggestions>((resolve) => (releaseOld = resolve))
        : Promise.resolve(suggestions({ query: q, books: [book(2, "Dune Messiah")], authors: [], categories: [], series: [] })),
    );
    renderSearch();
    const input = screen.getByRole("combobox", { name: "Search books" });

    await user.type(input, "dun");
    await new Promise((r) => setTimeout(r, 300));
    await user.type(input, "e m");
    expect(await screen.findByRole("option", { name: /essiah/ })).toBeInTheDocument();
    releaseOld(suggestions({ query: "dun", books: [book(1, "Old Answer")], authors: [], categories: [], series: [] }));
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.queryByRole("option", { name: /Old Answer/ })).not.toBeInTheDocument();
  });

  it("falls back to the plain book search when suggestions are unavailable", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "suggest").mockRejectedValue(new Error("404"));
    const books = vi.spyOn(catalogApi, "books").mockResolvedValue({
      data: [book(7, "The Hobbit")],
      meta: { current_page: 1, last_page: 1, per_page: 6, total: 1, from: 1, to: 1 },
      links: {},
    } as never);
    renderSearch();

    await user.type(screen.getByRole("combobox", { name: "Search books" }), "hobb");

    expect(await screen.findByRole("option", { name: /\$4\.99/ })).toBeInTheDocument();
    expect(books).toHaveBeenCalledWith(expect.objectContaining({ q: "hobb" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
