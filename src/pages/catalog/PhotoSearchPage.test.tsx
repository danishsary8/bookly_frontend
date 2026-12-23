import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { cartApi } from "@/api/endpoints/cart";
import { accountApi } from "@/api/endpoints/account";
import { catalogApi } from "@/api/endpoints/catalog";
import { ApiError } from "@/api/errors";
import type { BookCard, BookDetail, Paginated } from "@/api/types";
import { contact } from "@/content/shop";
import { LiveSearch } from "@/components/shell/LiveSearch";
import type { Scored } from "@/features/snap/matcher/match";
import { setSnapPhoto } from "@/features/snap/photo";
import * as client from "@/features/snap/snapClient";
import { renderWithProviders } from "@/test/render";
import { setCurrency } from "@/stores/currency";
import PhotoSearchPage from "./PhotoSearchPage";

vi.mock("@/features/snap/snapClient", async (original) => ({ ...(await original<typeof client>()), snap: vi.fn(), warmUp: vi.fn() }));
const snap = vi.mocked(client.snap);

const card = (id: number, title: string, extra: Partial<BookCard> = {}): BookCard => ({ id, title, authors: [{ id: 1, name: "Jane Austen" }], price_from_usd: "8.99", price_from_khr: "36859", formats: ["paperback"], in_stock: true, rating_avg: null, review_count: 0, ...extra });
const page = (books: BookCard[], extra = {}) => ({ data: books, meta: { current_page: 1, last_page: 1, per_page: 24, total: books.length }, links: {}, ...extra }) as unknown as Paginated<BookCard>;
const cover = (id: number, inSeries = false) => ({ id, title: `Cover ${id}`, cover: `https://img.test/${id}.jpg`, inSeries });
const scored = (id: number, score: number, inSeries = false) => ({ book: cover(id, inSeries), score, elsewhere: score }) as unknown as Scored;
const photo = (name = "cover.jpg", type = "image/jpeg") => new File(["x"], name, { type });
const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const open = (route = "/search/photo") =>
  renderWithProviders(<><LiveSearch id="s" /><Where /><Routes><Route path="/search/photo" element={<PhotoSearchPage />} /><Route path="*" element={null} /></Routes></>, { route });

let books: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  setCurrency("USD");
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
  books = vi.spyOn(catalogApi, "books").mockImplementation(async (filters) => {
    const ids = filters?.ids ? String(filters.ids).split(",").map(Number) : [];
    return page(ids.sort((a, b) => a - b).map((id) => card(id, `Book ${id}`)));
  });
  vi.spyOn(catalogApi, "recommendations").mockResolvedValue([card(90, "Popular book")]);
  vi.spyOn(accountApi, "wishlist").mockResolvedValue(page([]) as never);
});
afterEach(() => {
  act(() => setSnapPhoto(null));
  vi.restoreAllMocks();
  snap.mockReset();
});

it("starts from the lens in the search field and shows the one matching book", async () => {
  snap.mockResolvedValue({ result: { kind: "best", books: [scored(7, 80)] }, similar: [], titled: [] });
  const user = userEvent.setup();
  open("/books");
  await user.click(screen.getByRole("button", { name: "Search by photo" }));
  expect(await screen.findByText("Your photo stays on your device.")).toBeInTheDocument();
  expect(client.warmUp).toHaveBeenCalled();
  await user.upload(screen.getByLabelText("Choose a photo"), photo());

  expect(await screen.findByRole("heading", { name: "Is this your book?" })).toBeInTheDocument();
  expect(screen.getByTestId("where")).toHaveTextContent("/search/photo");
  expect(await screen.findByRole("link", { name: "Book 7" })).toHaveAttribute("href", "/books/7");
  expect(screen.getAllByText("$8.99")[0]).toBeInTheDocument();
  expect(screen.getByText("In stock")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Not this one? Try these" })).toBeInTheDocument();
  expect(books).toHaveBeenCalledWith(expect.objectContaining({ ids: "7" }));
});

it("refuses a file that is not a photo", async () => {
  open();
  fireEvent.change(screen.getByLabelText("Choose a photo"), { target: { files: [photo("notes.pdf", "application/pdf")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("That file isn't a photo");
  expect(snap).not.toHaveBeenCalled();
});

it("takes a pasted photo but leaves pasted text alone", async () => {
  snap.mockReturnValue(new Promise(() => {}));
  open();
  fireEvent.paste(document.body, { clipboardData: { files: [] } });
  expect(snap).not.toHaveBeenCalled();
  fireEvent.paste(document.body, { clipboardData: { files: [photo("", "image/png")] } });
  expect(await screen.findByText("Opening your photo…")).toBeInTheDocument();
});

it("lets the shopper choose between several books, best first", async () => {
  snap.mockResolvedValue({ result: { kind: "close", books: [scored(9, 40), scored(3, 38)] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "Which one is your book?" })).toBeInTheDocument();
  await screen.findByRole("link", { name: "Book 9" });
  expect(screen.getAllByRole("link", { name: /^Book \d$/ }).map((a) => a.textContent)).toEqual(["Book 9", "Book 3"]);
});

it("is careful with one weak match, and shows the other volumes of a series", async () => {
  vi.spyOn(catalogApi, "book").mockResolvedValue({ id: 5, series: { id: 44, title: "Saga" } } as unknown as BookDetail);
  snap.mockResolvedValue({ result: { kind: "close", books: [scored(5, 21, true)] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "This may be your book" })).toBeInTheDocument();
  await waitFor(() => expect(books).toHaveBeenCalledWith(expect.objectContaining({ series_id: 44 })));
});

it("does not call it the shopper's book when only one band of the cover matches", async () => {
  snap.mockResolvedValue({ result: { kind: "close", books: [{ ...scored(5, 46), elsewhere: 3 }] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "This may be your book" })).toBeInTheDocument();
});

it("does not call a book at the edge of the photo the shopper's book", async () => {
  snap.mockResolvedValue({ result: { kind: "best", books: [{ ...scored(5, 90), outline: [0.7, 0.1, 1, 0.1, 1, 0.5, 0.7, 0.5] }] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "This may be your book" })).toBeInTheDocument();
});

it("offers a title search and covers that look alike when nothing matches", async () => {
  snap.mockResolvedValue({ result: { kind: "none", books: [] }, similar: [cover(12), cover(4)], titled: [] });
  const user = userEvent.setup();
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "We couldn't find this cover" })).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "These look similar" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Book 12" })).toBeInTheDocument();
  expect(screen.queryByText("Is this your book?")).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Or type the title"), "Emma{Enter}");
  expect(screen.getByTestId("where")).toHaveTextContent("/search?q=Emma");
});

it.each([["dark", "This photo is too dark"], ["blurred", "This photo is blurred"]] as const)("says what to do about a %s photo", async (problem, heading) => {
  snap.mockResolvedValue({ result: { kind: "none", books: [], problem }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ask us on Telegram" })).toHaveAttribute("href", contact.telegramHref);
});

it("does not show a matched book that is no longer sold", async () => {
  books.mockResolvedValue(page([]));
  snap.mockResolvedValue({ result: { kind: "best", books: [scored(7, 80)] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "We couldn't find this cover" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Popular book" })).toBeInTheDocument();
});

it("still names the book when prices can't be loaded", async () => {
  books.mockRejectedValue(new ApiError({ kind: "server", status: 503, message: "Down" }));
  snap.mockResolvedValue({ result: { kind: "best", books: [scored(7, 80)] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("link", { name: /Cover 7/ })).toHaveAttribute("href", "/books/7");
  expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
});

it("finds a book by the ISBN of its barcode, and never by a similar number", async () => {
  books.mockResolvedValue(page([card(383, "Secret Wars")]));
  snap.mockResolvedValue({ isbn: "9780785193999" });
  setSnapPhoto(photo());
  const { unmount } = open();
  expect(await screen.findByRole("link", { name: "Secret Wars" })).toBeInTheDocument();
  expect(books).toHaveBeenCalledWith(expect.objectContaining({ q: "9780785193999" }));
  unmount();

  books.mockResolvedValue(page([card(1, "Another book")], { search: { typo_tolerant: true } }));
  act(() => setSnapPhoto(photo("back.jpg")));
  open();
  expect(await screen.findByRole("heading", { name: "We don't have this ISBN" })).toBeInTheDocument();
  expect(screen.queryByText("Another book")).not.toBeInTheDocument();
});

it("searches only the framed part, by keyboard too", async () => {
  snap.mockResolvedValue({ result: { kind: "none", books: [] }, similar: [], titled: [] });
  const user = userEvent.setup();
  setSnapPhoto(photo());
  open();
  await screen.findByRole("heading", { name: "We couldn't find this cover" });
  expect(screen.queryByRole("button", { name: "Search this area" })).not.toBeInTheDocument();
  screen.getByRole("button", { name: "Top left corner" }).focus();
  await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
  await user.click(screen.getByRole("button", { name: "Search this area" }));
  await waitFor(() => expect(snap).toHaveBeenCalledTimes(2));
  expect(snap.mock.lastCall![1]).toMatchObject({ x: expect.closeTo(0.06), y: expect.closeTo(0.03), width: expect.closeTo(0.94), height: expect.closeTo(0.97) });
  await user.click(await screen.findByRole("button", { name: "Use the whole photo" }));
  expect(snap).toHaveBeenCalledTimes(2); // that answer is kept
});

it.each([
  ["unavailable", "Photo search isn't available right now", true],
  ["unreadable", "We can't open this photo", false],
  ["failed", "The search stopped", true],
] as const)("explains when the search is %s", async (reason, title, again) => {
  snap.mockRejectedValue(new client.SnapError(reason));
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent(title);
  expect(!!screen.queryByRole("button", { name: /try again/i })).toBe(again);
  expect(screen.getByLabelText("Or type the title")).toBeInTheDocument();
});

it("asks to sign in like every other Add to cart button", async () => {
  const add = vi.spyOn(cartApi, "addItem");
  snap.mockResolvedValue({ result: { kind: "best", books: [scored(7, 80)] }, similar: [], titled: [] });
  setSnapPhoto(photo());
  open();
  await userEvent.click(await screen.findByRole("button", { name: "Add to cart" }));
  expect(add).not.toHaveBeenCalled();
});

it("offers books with the title that was read, as a question, and drops them when they are no longer sold", async () => {
  const answer = { result: { kind: "none" as const, books: [], problem: "blurred" as const }, similar: [], titled: [cover(7), cover(3)] };
  snap.mockResolvedValue(answer);
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "Same title, different cover?" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Book 7" })).toHaveAttribute("href", "/books/7");
  expect(screen.getAllByRole("link", { name: /^Book \d$/ }).map((a) => a.textContent)).toEqual(["Book 7", "Book 3"]);
  expect(screen.queryByRole("heading", { name: "Is this your book?" })).not.toBeInTheDocument();
  expect(screen.queryByText("Popular book")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ask us on Telegram" })).toBeInTheDocument();
});

it("says that the cover was not found when the book with that title is no longer sold", async () => {
  snap.mockResolvedValue({ result: { kind: "none", books: [] }, similar: [], titled: [cover(7)] });
  books.mockResolvedValue(page([]));
  setSnapPhoto(photo());
  open();
  expect(await screen.findByRole("heading", { name: "We couldn't find this cover" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Same title, different cover?" })).not.toBeInTheDocument();
});
