import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { catalogApi } from "@/api/endpoints/catalog";
import type { BookCard, SearchSuggestions } from "@/api/types";
import { renderWithProviders } from "@/test/render";
import { SearchNotices } from "./SearchNotices";

const book = (title: string): BookCard => ({ id: 1, title, authors: [{ id: 1, name: "Arthur Conan Doyle" }], price_from_usd: "4.99", price_from_khr: "20459", cover_image_url: null });
const answer = (didYouMean: string | null): SearchSuggestions => ({ query: "", books: [], authors: [], categories: [], series: [], did_you_mean: didYouMean, trending: [] });

afterEach(() => vi.restoreAllMocks());

describe("SearchNotices", () => {
  it("uses the API's did-you-mean spelling for a typo-tolerant search", async () => {
    const suggest = vi.spyOn(catalogApi, "suggest").mockResolvedValue(answer("sherlock holmes"));
    renderWithProviders(<SearchNotices q="sherlok holmes" typoTolerant books={[book("Sherlock Holmes Stories")]} />);

    const link = await screen.findByRole("link", { name: "sherlock holmes" });
    expect(link).toHaveAttribute("href", "/search?q=sherlock%20holmes");
    expect(suggest).toHaveBeenCalledWith("sherlok holmes");
  });

  it("guesses from the books shown when the API has no suggestion endpoint", async () => {
    vi.spyOn(catalogApi, "suggest").mockRejectedValue(new Error("404"));
    renderWithProviders(<SearchNotices q="frankenstien" typoTolerant books={[book("Frankenstein")]} />);

    expect(await screen.findByRole("link", { name: /frankenstein/i })).toBeInTheDocument();
  });

  it("asks nothing when the search matched exactly", () => {
    const suggest = vi.spyOn(catalogApi, "suggest");
    renderWithProviders(<SearchNotices q="dune" typoTolerant={false} books={[book("Dune")]} />);

    expect(suggest).not.toHaveBeenCalled();
  });
});
