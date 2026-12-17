import { afterEach, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "@/api/errors";
import { searchInsightsApi } from "@/api/endpoints/searchInsights";
import { renderWithProviders } from "@/test/render";
import SearchInsightsPage from "./SearchInsightsPage";

afterEach(() => vi.restoreAllMocks());

const row = (term: string, searches: number, last_results: number) => ({ term, searches, last_results, last_searched_at: "2026-12-16T09:00:00Z" });

it("lists the most searched terms and the searches that found nothing", async () => {
  vi.spyOn(searchInsightsApi, "get").mockResolvedValue({ days: 30, top: [row("harry potter", 12, 4)], no_results: [row("khmer comics", 7, 0)] });
  renderWithProviders(<SearchInsightsPage />);

  const top = await screen.findByRole("table", { name: "Most searched" });
  expect(within(top).getByRole("cell", { name: "harry potter" })).toBeInTheDocument();
  expect(within(top).getByRole("cell", { name: "12" })).toBeInTheDocument();
  const empty = screen.getByRole("table", { name: "Searches with no results" });
  expect(within(empty).getByRole("cell", { name: "khmer comics" })).toBeInTheDocument();
  expect(within(empty).getByRole("link", { name: /Try on the shop/ })).toHaveAttribute("href", "/search?q=khmer%20comics");
});

it("loads another time window when a different period is picked", async () => {
  const get = vi.spyOn(searchInsightsApi, "get").mockResolvedValue({ days: 30, top: [], no_results: [] });
  const user = userEvent.setup();
  renderWithProviders(<SearchInsightsPage />);

  await screen.findAllByText("No searches in this period yet.");
  await user.click(screen.getByRole("radio", { name: "7 days" }));

  expect(get).toHaveBeenCalledWith(30);
  expect(get).toHaveBeenLastCalledWith(7);
});

it("says the report needs the API update when the endpoint is missing", async () => {
  vi.spyOn(searchInsightsApi, "get").mockRejectedValue(new ApiError({ kind: "not_found", status: 404, message: "Not found" }));
  renderWithProviders(<SearchInsightsPage />);

  expect(await screen.findByText(/not available on this server yet/)).toBeInTheDocument();
});
