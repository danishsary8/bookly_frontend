import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { accountApi } from "@/api/endpoints/account";
import { cartApi } from "@/api/endpoints/cart";
import { catalogApi } from "@/api/endpoints/catalog";
import { ebookApi } from "@/api/endpoints/ebooks";
import { ApiError } from "@/api/errors";
import { clearSession, setSession } from "@/api/session";
import type { BookCard, BookDetail, Paginated } from "@/api/types";
import { Toaster } from "@/components/ui/toaster";
import LegacyBrowseRedirect from "@/routes/LegacyBrowseRedirect";
import { setLanguage } from "@/i18n";
import { renderWithProviders } from "@/test/render";
import { setCurrency } from "@/stores/currency";
import { clearRecentlyViewed, getRecentlyViewed } from "@/stores/recentlyViewed";
import { dismissToast } from "@/stores/toast";
import BookDetailPage from "./BookDetailPage";
import BooksPage from "./BooksPage";
import CategoryPage from "./CategoryPage";

const card = (id: number, title: string, extra: Partial<BookCard> = {}): BookCard => ({
  id,
  title,
  authors: [{ id: 1, name: "Jane Austen" }],
  price_from_usd: "8.99",
  price_from_khr: "36859",
  formats: ["paperback"],
  in_stock: true,
  rating_avg: null,
  review_count: 0,
  ...extra,
});

const page = (books: BookCard[], total = books.length): Paginated<BookCard> =>
  ({ data: books, meta: { current_page: 1, last_page: Math.max(1, Math.ceil(total / 24)), per_page: 24, total, from: books.length ? 1 : null, to: books.length || null }, links: {} }) as Paginated<BookCard>;

const Where = () => {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
};

beforeEach(() => {
  setCurrency("USD");
  clearSession("customer");
  clearRecentlyViewed();
  vi.spyOn(catalogApi, "categories").mockResolvedValue([
    { id: 1, name: "Fiction", slug: "fiction", parent_id: null, books_count: 6 },
    { id: 2, name: "Classics", slug: "classics", parent_id: null, books_count: 14 },
    { id: 3, name: "Fantasy", slug: "fantasy", parent_id: 1, books_count: 4 },
  ]);
  vi.spyOn(catalogApi, "categoryTree").mockResolvedValue([
    { id: 1, name: "Fiction", slug: "fiction", parent_id: null, sort_order: 10, icon: null, books_count: 2, total_books: 6, children: [
      { id: 3, name: "Fantasy", slug: "fantasy", parent_id: 1, sort_order: 10, icon: null, books_count: 4, total_books: 4, children: [] },
    ] },
    { id: 2, name: "Classics", slug: "classics", parent_id: null, sort_order: 20, icon: null, books_count: 14, total_books: 14, children: [] },
  ]);
  vi.spyOn(catalogApi, "publishers").mockResolvedValue(page([]) as never);
  vi.spyOn(accountApi, "wishlist").mockResolvedValue(page([]));
});

afterEach(() => {
  vi.restoreAllMocks();
  dismissToast();
});

describe("BooksPage", () => {
  it("reads filters from the URL, sends them to the API and shows the result count", async () => {
    const books = vi.spyOn(catalogApi, "books").mockResolvedValue(page([card(1, "Emma"), card(2, "Persuasion")], 2));
    renderWithProviders(
      <Routes>
        <Route path="/books" element={<BooksPage />} />
      </Routes>,
      { route: "/books?category_id=2&in_stock=1&sort=title" },
    );
    expect(await screen.findByRole("link", { name: "Emma" })).toBeInTheDocument();
    expect(books).toHaveBeenCalledWith(expect.objectContaining({ category_id: 2, in_stock: true, sort: "title", per_page: 30 }));
    expect(screen.getByText("Showing 1–2 of 2 books")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Remove filter: Classics" })).toBeInTheDocument();
  });

  it("says when results are close spellings, not exact matches", async () => {
    vi.spyOn(catalogApi, "books").mockResolvedValue({ ...page([card(5, "Frankenstein")]), search: { typo_tolerant: true } });
    renderWithProviders(
      <Routes>
        <Route path="/books" element={<BooksPage />} />
      </Routes>,
      { route: "/books?q=frankenstien" },
    );
    expect(await screen.findByRole("link", { name: "Frankenstein" })).toBeInTheDocument();
    expect(screen.getByText(/No exact match for "frankenstien"\. Showing books with a similar spelling\./)).toBeInTheDocument();
    // "Did you mean" is built from the titles the API sent back.
    expect(screen.getByRole("link", { name: "frankenstein" })).toHaveAttribute("href", "/search?q=frankenstein");
  });

  it("shows no spelling notice for exact matches", async () => {
    vi.spyOn(catalogApi, "books").mockResolvedValue({ ...page([card(5, "Frankenstein")]), search: { typo_tolerant: false } });
    renderWithProviders(
      <Routes>
        <Route path="/books" element={<BooksPage />} />
      </Routes>,
      { route: "/books?q=frankenstein" },
    );
    expect(await screen.findByRole("link", { name: "Frankenstein" })).toBeInTheDocument();
    expect(screen.queryByText(/No exact match/)).not.toBeInTheDocument();
  });

  it("writes a filter change to the URL and resets the page", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([card(1, "Emma")]));
    renderWithProviders(
      <>
        <Routes>
          <Route path="/books" element={<BooksPage />} />
        </Routes>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </>,
      { route: "/books?page=2" },
    );
    const chips = await screen.findByRole("navigation", { name: "Category" });
    await user.click(await within(chips).findByRole("button", { name: /Fiction/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/books?category_id=1");
  });

  it("shows sub-categories of the chosen category and hides choices that would show nothing", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "books").mockResolvedValue({
      ...page([card(1, "Emma")]),
      facets: { formats: { paperback: 6, ebook: 2 }, languages: { English: 6 }, categories: { "1": 6 }, school_grades: { "9": 2 }, levels: {}, with_age: 0 },
    });
    renderWithProviders(
      <>
        <Routes>
          <Route path="/books" element={<BooksPage />} />
        </Routes>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </>,
      { route: "/books" },
    );
    const sidebar = await screen.findByRole("complementary", { name: "Filters" });
    const chips = await screen.findByRole("navigation", { name: "Category" });
    await within(chips).findByRole("button", { name: /Fiction/ });
    expect(within(chips).queryByRole("button", { name: /Classics/ })).not.toBeInTheDocument(); // 0 with these filters
    expect(within(sidebar).queryByRole("radio", { name: /Hardcover/ })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole("radio", { name: /Khmer/ })).not.toBeInTheDocument();
    expect(within(sidebar).getByRole("radio", { name: /Grade 9/ })).toBeInTheDocument();
    expect(within(sidebar).queryByRole("group", { name: "English level" })).not.toBeInTheDocument();
    expect(within(sidebar).queryByText("Reader age")).not.toBeInTheDocument();
    expect(within(sidebar).getByRole("switch", { name: "Has an ebook" })).toBeInTheDocument();
    expect(within(chips).queryByRole("button", { name: /Fantasy/ })).not.toBeInTheDocument();

    await user.click(within(chips).getByRole("button", { name: /Fiction/ }));
    expect(await within(chips).findByRole("button", { name: /Fantasy/ })).toBeInTheDocument();
    // With a category chosen, the other categories stay (counts are the categories' own totals).
    expect(within(chips).getByRole("button", { name: /Classics/ })).toBeInTheDocument();
    expect(within(chips).getByRole("button", { name: /^Fiction/ })).toHaveTextContent("6");
    await user.click(within(chips).getByRole("button", { name: /Fantasy/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/books?category_id=3");
    // Inside a category, grades are one-tap chips above the results instead of a panel group.
    expect(within(sidebar).queryByRole("radio", { name: /Grade 9/ })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "School grade" })).getByRole("button", { name: "Grade 9" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/books?category_id=3&school_grade=9");
  });

  it("offers to remove the filter when nothing matches", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([]));
    renderWithProviders(
      <>
        <Routes>
          <Route path="/books" element={<BooksPage />} />
        </Routes>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </>,
      { route: "/books?format=audiobook" },
    );
    expect(await screen.findByRole("heading", { name: "No books match these filters" })).toBeInTheDocument();
    const empty = screen.getByRole("heading", { name: "No books match these filters" }).parentElement!;
    await user.click(within(empty).getByRole("button", { name: "Remove filter: Audiobook" }));
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/books$/);
  });

  it("asks a signed-out visitor to sign in before adding to cart", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([card(1, "Emma")]));
    const add = vi.spyOn(cartApi, "addItem");
    renderWithProviders(
      <>
        <Routes>
          <Route path="/books" element={<BooksPage />} />
        </Routes>
        <Toaster />
      </>,
      { route: "/books" },
    );
    await user.click(await screen.findByRole("button", { name: "Add Emma to cart" }));
    const notifications = screen.getByRole("region", { name: "Notifications" });
    expect(await within(notifications).findByRole("status")).toHaveTextContent("Sign in to add books to your cart");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Fbooks");
    expect(add).not.toHaveBeenCalled();
  });
});

describe("BookDetailPage", () => {
  const detail: BookDetail = {
    ...card(7, "Pride and Prejudice", { formats: ["paperback", "hardcover"] }),
    description: "A classic.",
    categories: [{ id: 2, name: "Classics", slug: "classics" }],
    publisher: { id: 3, name: "Riverside Classics" },
    series: null,
    variants: [
      { id: 71, format: "hardcover", price_usd: "20.99", price_khr: "86059", in_stock: true, isbn: "111" },
      { id: 72, format: "paperback", price_usd: "12.99", price_khr: "53259", in_stock: true, isbn: "222" },
    ],
  };

  const renderDetail = (route = "/books/7") =>
    renderWithProviders(
      <>
        <Routes>
          <Route path="/books/:id" element={<BookDetailPage />} />
        </Routes>
        <Toaster />
      </>,
      { route },
    );

  beforeEach(() => {
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([]));
    vi.spyOn(catalogApi, "related").mockResolvedValue([]);
    vi.spyOn(catalogApi, "bookReviews").mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1, per_page: 5, total: 0, rating_summary: { average: null, count: 0, distribution: {} } } } as never);
  });

  it("only asks for the ebook reader and preview when the book has an ebook", async () => {
    const preview = vi.spyOn(ebookApi, "previewMeta").mockResolvedValue({ page_count: 10, preview_pages: 3 } as never);
    const meta = vi.spyOn(ebookApi, "meta").mockResolvedValue({} as never);
    setSession("customer", { token: "t", expiresAt: null, user: { id: 1, name: "Dara" } });
    vi.spyOn(catalogApi, "book").mockResolvedValue(detail);
    const printOnly = renderDetail();
    await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
    expect(preview).not.toHaveBeenCalled();
    expect(meta).not.toHaveBeenCalled();
    printOnly.unmount();

    vi.spyOn(catalogApi, "book").mockResolvedValue({
      ...detail,
      formats: ["paperback", "ebook"],
      variants: [...detail.variants!, { id: 73, format: "ebook", price_usd: "5.99", price_khr: "24559", in_stock: true, isbn: "333" }],
    });
    renderDetail();
    await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
    await waitFor(() => expect(preview).toHaveBeenCalledWith(7));
    expect(meta).toHaveBeenCalledWith(7);
  });

  it("names the book's language in Khmer when the API sends the English word", async () => {
    setLanguage("km");
    try {
      vi.spyOn(catalogApi, "book").mockResolvedValue({ ...detail, language: "English" } as BookDetail);
      renderDetail();
      expect((await screen.findAllByText("ភាសាអង់គ្លេស")).length).toBeGreaterThan(0);
      expect(screen.queryByText("English", { selector: "dd" })).not.toBeInTheDocument();
    } finally {
      setLanguage("en");
    }
  });

  it("preselects the cheapest format, switches price, and remembers the book", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "book").mockResolvedValue(detail);
    renderDetail();
    expect(await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Paperback/ })).toBeChecked();
    expect(screen.getByText("$12.99", { selector: "p" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Hardcover/ }));
    expect(screen.getByText("$20.99", { selector: "p" })).toBeInTheDocument();
    await waitFor(() => expect(getRecentlyViewed()[0]?.id).toBe(7));
  });

  it("adds the chosen format and quantity to the cart when signed in", async () => {
    const user = userEvent.setup();
    vi.spyOn(catalogApi, "book").mockResolvedValue(detail);
    const add = vi.spyOn(cartApi, "addItem").mockResolvedValue({ id: 1, item_count: 2, items: [{ id: 9, book_variant_id: 72, format: "paperback", quantity: 2 }] });
    setSession("customer", { token: "t", expiresAt: null, user: { id: 1, name: "Dara" } });
    renderDetail();
    await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
    await user.click(screen.getByRole("button", { name: "Increase quantity" }));
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(add).toHaveBeenCalledWith(72, 2);
    expect(await within(screen.getByRole("region", { name: "Notifications" })).findByRole("status")).toHaveTextContent("Added to cart");
  });

  it("shows audience information and category hierarchy in details list", async () => {
    const audienceBook: BookDetail = {
      ...detail,
      age_min: 8,
      age_max: 12,
      school_grade: 9,
      level: "B1",
      categories: [{ id: 5, name: "Fantasy", slug: "fantasy" }],
    };
    vi.spyOn(catalogApi, "book").mockResolvedValue(audienceBook);
    vi.spyOn(catalogApi, "categories").mockResolvedValue([
      { id: 1, name: "Fiction", slug: "fiction", parent_id: null },
      { id: 5, name: "Fantasy", slug: "fantasy", parent_id: 1 },
    ] as never);

    renderDetail();
    expect(await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" })).toBeInTheDocument();

    const detailsTab = screen.getByRole("tab", { name: "Details" });
    await userEvent.click(detailsTab);

    const fantasyLinks = screen.getAllByRole("link", { name: "Fantasy" });
    expect(fantasyLinks.some((l) => l.getAttribute("href") === "/categories/fantasy")).toBe(true);
    const fictionLinks = screen.getAllByRole("link", { name: "Fiction" });
    expect(fictionLinks.some((l) => l.getAttribute("href") === "/categories/fiction")).toBe(true);

    const ageLink = screen.getByRole("link", { name: "8–12" });
    expect(ageLink).toHaveAttribute("href", "/books?age=8");

    const gradeLink = screen.getByRole("link", { name: "Grade 9" });
    expect(gradeLink).toHaveAttribute("href", "/books?school_grade=9");

    const levelLink = screen.getByRole("link", { name: "Level B1" });
    expect(levelLink).toHaveAttribute("href", "/books?level=B1");
  });

  it("shows age with plus when no max age is set", async () => {
    const openAgeBook: BookDetail = {
      ...detail,
      age_min: 8,
      age_max: null,
    };
    vi.spyOn(catalogApi, "book").mockResolvedValue(openAgeBook);
    renderDetail();
    expect(await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Details" }));
    const ageLink = screen.getByRole("link", { name: "8+" });
    expect(ageLink).toHaveAttribute("href", "/books?age=8");
  });

  describe("You may also like", () => {
    const inSeries: BookDetail = { ...detail, series: { id: 4, name: "Bennet Family", order: 2 } as BookDetail["series"] };
    const similarShelf = () => screen.queryByRole("region", { name: "You may also like" });
    const titlesIn = (shelf: HTMLElement) => within(shelf).getAllByRole("listitem").map((li) => within(li).getAllByRole("link")[0].textContent);

    const setup = (related: BookCard[] | Promise<BookCard[]>, book: BookDetail = inSeries) => {
      vi.spyOn(catalogApi, "book").mockResolvedValue(book);
      vi.spyOn(catalogApi, "series").mockResolvedValue({ id: 4, name: "Bennet Family", books: [card(7, "Pride and Prejudice"), card(8, "Series Two")] } as never);
      vi.spyOn(catalogApi, "books").mockResolvedValue(page([card(7, "Pride and Prejudice"), card(10, "By The Author")]));
      return vi.spyOn(catalogApi, "related").mockImplementation(() => (related instanceof Promise ? related : Promise.resolve(related)));
    };

    it("asks for 12 books and leaves out the book itself and books the series and author rows show", async () => {
      const related = setup([card(8, "Series Two"), card(7, "Pride and Prejudice"), card(10, "By The Author"), card(11, "Persuasion"), card(12, "Emma")]);
      renderDetail();
      await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
      const shelf = await screen.findByRole("region", { name: "You may also like" });
      expect(await within(shelf).findByRole("link", { name: "Persuasion" })).toBeInTheDocument();
      expect(within(shelf).getAllByRole("listitem")).toHaveLength(2);
      expect(within(shelf).queryByRole("link", { name: "Series Two" })).not.toBeInTheDocument();
      expect(within(shelf).queryByRole("link", { name: "By The Author" })).not.toBeInTheDocument();
      expect(within(shelf).getByText("More like this")).toBeInTheDocument();
      expect(related).toHaveBeenCalledWith(7, 12);
      // The rows above still show their books.
      expect(within(screen.getByRole("region", { name: "Bennet Family" })).getByRole("link", { name: "Series Two" })).toBeInTheDocument();
    });

    it("hides the whole row when fewer than 2 books are left after removing repeats", async () => {
      setup([card(8, "Series Two"), card(10, "By The Author"), card(11, "Persuasion")]);
      renderDetail();
      await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
      await screen.findByRole("region", { name: "Bennet Family" });
      await waitFor(() => expect(screen.queryByText("Loading you may also like…")).not.toBeInTheDocument());
      expect(similarShelf()).not.toBeInTheDocument();
      expect(screen.queryByText("More like this")).not.toBeInTheDocument();
    });

    it("shows the shelf skeleton while the list is loading, then nothing if it comes back empty", async () => {
      let finish: (books: BookCard[]) => void = () => {};
      setup(new Promise<BookCard[]>((resolve) => (finish = resolve)));
      renderDetail();
      await screen.findByRole("heading", { level: 1, name: "Pride and Prejudice" });
      expect(await screen.findByText("Loading you may also like…")).toBeInTheDocument();
      finish([]);
      await waitFor(() => expect(similarShelf()).not.toBeInTheDocument());
    });

    it("keeps the shelves out of sight until the book arrives, but already asks for the list", async () => {
      let finish: (book: BookDetail) => void = () => {};
      vi.spyOn(catalogApi, "book").mockReturnValue(new Promise<BookDetail>((resolve) => (finish = resolve)));
      const related = vi.spyOn(catalogApi, "related").mockResolvedValue([card(11, "Persuasion"), card(12, "Emma")]);
      renderDetail();
      await waitFor(() => expect(related).toHaveBeenCalledWith(7, 12));
      // Nothing from the lower shelves sits on the empty page (it would jump down when the book shows).
      expect(screen.getByText("Loading you may also like…")).not.toBeVisible();
      expect(similarShelf()).not.toBeInTheDocument();
      finish({ ...detail, authors: [] });
      const shelf = await screen.findByRole("region", { name: "You may also like" });
      expect(within(shelf).getByRole("link", { name: "Emma" })).toBeInTheDocument();
    });

    it("shows what there is when the API returns fewer than 12, in the API's order", async () => {
      setup([card(12, "Emma"), card(11, "Persuasion"), card(13, "Sanditon")], { ...detail, authors: [] });
      renderDetail();
      const shelf = await screen.findByRole("region", { name: "You may also like" });
      await within(shelf).findByRole("link", { name: "Emma" });
      expect(titlesIn(shelf)).toEqual(["Emma", "Persuasion", "Sanditon"]);
    });
  });

  it("shows a not-found page for a missing book", async () => {
    vi.spyOn(catalogApi, "book").mockRejectedValue(new ApiError({ kind: "not_found", status: 404, message: "We couldn't find that." }));
    renderDetail("/books/999");
    expect(await screen.findByRole("heading", { level: 1, name: "We couldn't find that book" })).toBeInTheDocument();
  });
});

describe("LegacyBrowseRedirect", () => {
  it.each([
    ["/browse?search=dune", "/search?q=dune"],
    ["/browse", "/books"],
  ])("sends %s to %s", (from, to) => {
    renderWithProviders(
      <Routes>
        <Route path="/browse" element={<LegacyBrowseRedirect />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      { route: from },
    );
    expect(screen.getByTestId("where")).toHaveTextContent(to);
  });
});

describe("CategoryPage", () => {
  it("shows sub-categories as links on a top-level category page", async () => {
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([]));
    renderWithProviders(
      <Routes>
        <Route path="/categories/:slug" element={<CategoryPage />} />
      </Routes>,
      { route: "/categories/fiction" },
    );

    const subNav = await screen.findByRole("navigation", { name: "Sub-categories" });
    const subLink = within(subNav).getByRole("link", { name: /Fantasy/ });
    expect(subLink).toHaveAttribute("href", "/categories/fantasy");
    expect(subLink).toHaveTextContent(/Fantasy\s*4/);
    expect(within(subNav).queryByRole("link", { name: /All Fiction/ })).not.toBeInTheDocument();
  });

  it("links a sub-category page to its parent and siblings", async () => {
    vi.spyOn(catalogApi, "books").mockResolvedValue(page([]));
    renderWithProviders(
      <Routes>
        <Route path="/categories/:slug" element={<CategoryPage />} />
      </Routes>,
      { route: "/categories/fantasy" },
    );

    const subNav = await screen.findByRole("navigation", { name: "Sub-categories" });
    expect(within(subNav).getByRole("link", { name: "All Fiction" })).toHaveAttribute("href", "/categories/fiction");
    expect(within(subNav).getByRole("link", { name: /Fantasy/ })).toHaveAttribute("aria-current", "page");
    // The parent is in the breadcrumb too.
    expect(within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole("link", { name: "Fiction" })).toHaveAttribute("href", "/categories/fiction");
  });
});
