import { queryOptions } from "@tanstack/react-query";
import { api } from "../client";
import type { Resource, SearchInsightRow } from "../types";

/** GET /staff/search-insights (catalog:view): most searched terms and searches that found no books. */
export type SearchInsights = { days: number; top: SearchInsightRow[]; no_results: SearchInsightRow[] };

export const searchInsightsApi = {
  get: (days: number) => api.get<Resource<SearchInsights>>("/staff/search-insights", { params: { days } }).then((r) => r.data),
};

export const searchInsightsQueries = {
  get: (days: number) => queryOptions({ queryKey: ["staff", "search-insights", days], queryFn: () => searchInsightsApi.get(days) }),
};
