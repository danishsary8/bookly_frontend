import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, SearchX, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError } from "@/api/errors";
import { searchInsightsQueries } from "@/api/endpoints/searchInsights";
import type { SearchInsightRow } from "@/api/types";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { AdminPage } from "@/features/admin/AdminPage";
import { Segmented } from "@/features/admin/listKit";
import { Panel } from "@/features/admin/reportKit";
import { useT } from "@/i18n";
import "@/features/admin/dashboard/dashboard.css";

type Days = "7" | "30" | "90";

/** What shoppers search for (GET /staff/search-insights): top searches, and searches that found no books. */
export default function SearchInsightsPage() {
  const { dict } = useT();
  const t = dict.searchInsights;
  const [days, setDays] = useState<Days>("30");
  const query = useQuery(searchInsightsQueries.get(Number(days)));
  const missing = query.isError && ApiError.from(query.error).status === 404;

  return (
    <div className="dash-overview">
      <AdminPage title={t.title} lead={t.lead}>
        {missing ? (
          <Panel id="search-insights-missing" title={t.title} icon={TrendingUp} tone="saffron">
            <p className="text-[15px] text-muted-foreground">{t.missing}</p>
          </Panel>
        ) : (
          <>
            <div className="dash-toolbar">
              <Segmented
                label={t.period}
                value={days}
                options={[
                  { value: "7", label: t.days(7) },
                  { value: "30", label: t.days(30) },
                  { value: "90", label: t.days(90) },
                ]}
                onChange={setDays}
              />
            </div>
            {query.isPending ? (
              <SkeletonGroup label={t.loading} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Skeleton className="h-72 rounded-[20px]" />
                <Skeleton className="h-72 rounded-[20px]" />
              </SkeletonGroup>
            ) : query.isError ? (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Panel id="search-insights-top" title={t.top} icon={TrendingUp}>
                  <InsightTable caption={t.top} rows={query.data.top} />
                </Panel>
                <Panel id="search-insights-none" title={t.noResults} icon={SearchX} tone="saffron">
                  <p className="text-sm text-muted-foreground">{t.noResultsHint}</p>
                  <InsightTable caption={t.noResults} rows={query.data.no_results} tryLink />
                </Panel>
              </div>
            )}
          </>
        )}
      </AdminPage>
    </div>
  );
}

function InsightTable({ caption, rows, tryLink = false }: { caption: string; rows: SearchInsightRow[]; tryLink?: boolean }) {
  const { dict } = useT();
  const t = dict.searchInsights;
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table aria-label={caption} className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
          <tr>
            <th scope="col" className="py-2 pr-3 font-semibold">
              {t.term}
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">
              {t.searches}
            </th>
            {tryLink ? null : (
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                {t.results}
              </th>
            )}
            <th scope="col" className="py-2 font-semibold">
              {t.last}
            </th>
            {tryLink ? (
              <th scope="col">
                <span className="sr-only">{t.tryIt}</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.term} className="border-t border-border/70">
              <td className="max-w-[16rem] break-words py-2.5 pr-3 font-medium">{row.term}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{row.searches}</td>
              {tryLink ? null : <td className="py-2.5 pr-3 text-right tabular-nums">{row.last_results}</td>}
              <td className="whitespace-nowrap py-2.5 text-muted-foreground">
                {row.last_searched_at ? new Date(row.last_searched_at).toLocaleDateString() : "—"}
              </td>
              {tryLink ? (
                <td className="py-2.5 pl-3 text-right">
                  <Link
                    to={`/search?q=${encodeURIComponent(row.term)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {t.tryIt}
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
