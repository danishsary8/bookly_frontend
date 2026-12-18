import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assistantApi, type AssistantAnswer } from "@/api/endpoints/assistant";
import { en } from "@/i18n/en";
import { renderWithProviders } from "@/test/render";
import { AssistantPanel } from "./AssistantPanel";

const reply = (over: Partial<AssistantAnswer>): AssistantAnswer => ({ intent: "books", text: "Here are matching books.", link: "/books", books: [], handoff: false, ...over });

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

const send = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.type(screen.getByLabelText(en.assistant.question), text);
  await user.click(screen.getByRole("button", { name: en.assistant.send }));
};

it("sends the last answer's context with the next question", async () => {
  const ask = vi
    .spyOn(assistantApi, "ask")
    .mockResolvedValueOnce(reply({ text: "Manga for you.", context: { filters: { category_id: 4 } } }))
    .mockResolvedValueOnce(reply({ text: "Cheaper manga.", context: { filters: { category_id: 4, max_price: "10.00" } } }));
  const user = userEvent.setup();
  renderWithProviders(<AssistantPanel />);

  await send(user, "manga");
  await screen.findByText("Manga for you.");
  await send(user, "cheaper ones");
  await screen.findByText("Cheaper manga.");

  expect(ask).toHaveBeenNthCalledWith(1, "manga", null);
  expect(ask).toHaveBeenNthCalledWith(2, "cheaper ones", { filters: { category_id: 4 } });
});

it("shows the API's follow-up suggestions and sends one when clicked", async () => {
  const ask = vi
    .spyOn(assistantApi, "ask")
    .mockResolvedValueOnce(reply({ text: "Books found.", suggestions: ["Under $10", "In Khmer"], context: { filters: { q: "dune" } } }))
    .mockResolvedValueOnce(reply({ text: "Under ten." }));
  const user = userEvent.setup();
  renderWithProviders(<AssistantPanel />);

  await send(user, "dune");
  await user.click(await screen.findByRole("button", { name: "Under $10" }));

  await screen.findByText("Under ten.");
  expect(ask).toHaveBeenLastCalledWith("Under $10", { filters: { q: "dune" } });
});

it("explains when the books are not an exact match", async () => {
  vi.spyOn(assistantApi, "ask").mockResolvedValue(reply({ notice: "No exact match, so these use a similar spelling." }));
  const user = userEvent.setup();
  renderWithProviders(<AssistantPanel />);

  await send(user, "frankenstien");

  expect(await screen.findByText("No exact match, so these use a similar spelling.")).toBeInTheDocument();
});

it("forgets the context when the chat is cleared", async () => {
  const ask = vi.spyOn(assistantApi, "ask").mockResolvedValue(reply({ text: "Manga for you.", context: { filters: { category_id: 4 } } }));
  const user = userEvent.setup();
  renderWithProviders(<AssistantPanel />);

  await send(user, "manga");
  await screen.findByText("Manga for you.");
  await user.click(screen.getByRole("button", { name: en.assistant.clearChat }));
  await send(user, "cheaper");

  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  expect(ask).toHaveBeenLastCalledWith("cheaper", null);
});

it("labels links to an author page and to one book", async () => {
  vi.spyOn(assistantApi, "ask")
    .mockResolvedValueOnce(reply({ intent: "author", text: "Books by Jane Austen:", link: "/authors/3" }))
    .mockResolvedValueOnce(reply({ intent: "similar", text: "If you liked Emma…", link: "/books/12" }));
  const user = userEvent.setup();
  renderWithProviders(<AssistantPanel />);

  await send(user, "books by jane austen");
  expect(await screen.findByText("See all books by this author")).toBeInTheDocument();
  await send(user, "books like emma");
  expect(await screen.findByText("Open this book")).toBeInTheDocument();
});
