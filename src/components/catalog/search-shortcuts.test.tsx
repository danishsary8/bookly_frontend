import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { catalogApi } from "@/api/endpoints/catalog";
import type { SearchSuggestions } from "@/api/types";
import { renderWithProviders } from "@/test/render";
import { SearchShortcuts } from "./SearchShortcuts";

const answer = (over: Partial<SearchSuggestions> = {}): SearchSuggestions => ({ query: "", books: [], authors: [], categories: [], series: [], did_you_mean: null, trending: [], ...over });

afterEach(() => vi.restoreAllMocks());

describe("SearchShortcuts", () => {
  it("links to the author, series and category the search matched", async () => {
    vi.spyOn(catalogApi, "suggest").mockResolvedValue(
      answer({ authors: [{ id: 108, name: "J.K. Rowling", books_count: 2 }], series: [{ id: 8, name: "Harry Potter" }], categories: [{ id: 4, name: "Fantasy", slug: "fantasy" }] }),
    );
    renderWithProviders(<SearchShortcuts q="rowling" empty={false} />);

    const nav = await screen.findByRole("navigation", { name: "Go to" });
    expect(within(nav).getByRole("link", { name: /J\.K\. Rowling/ })).toHaveAttribute("href", "/authors/108");
    expect(within(nav).getByRole("link", { name: /Harry Potter/ })).toHaveAttribute("href", "/series/8");
    expect(within(nav).getByRole("link", { name: /Fantasy/ })).toHaveAttribute("href", "/categories/fantasy");
  });

  it("shows at most four shortcuts", async () => {
    vi.spyOn(catalogApi, "suggest").mockResolvedValue(
      answer({ authors: [1, 2, 3].map((id) => ({ id, name: `Author ${id}`, books_count: 1 })), series: [1, 2].map((id) => ({ id, name: `Series ${id}` })) }),
    );
    renderWithProviders(<SearchShortcuts q="x y" empty={false} />);

    const nav = await screen.findByRole("navigation", { name: "Go to" });
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
  });

  it("offers trending searches, without the current one, when nothing was found", async () => {
    vi.spyOn(catalogApi, "suggest").mockImplementation(async (q: string) => (q === "" ? answer({ trending: ["harry potter", "zzqxv", "manga"] }) : answer()));
    renderWithProviders(<SearchShortcuts q="zzqxv" empty />);

    const nav = await screen.findByRole("navigation", { name: "People also search for" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["harry potter", "manga"]);
    expect(links[0]).toHaveAttribute("href", "/search?q=harry%20potter");
  });

  it("renders nothing when the API has no suggestions endpoint", async () => {
    vi.spyOn(catalogApi, "suggest").mockRejectedValue(new Error("404"));
    const { container } = renderWithProviders(<SearchShortcuts q="rowling" empty />);

    await new Promise((r) => setTimeout(r, 30));
    expect(container).toBeEmptyDOMElement();
  });
});
