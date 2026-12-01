import { useQuery } from "@tanstack/react-query";
import { catalogQueries } from "@/api/endpoints/catalog";
import { BookShelf } from "@/components/catalog/BookShelf";
import { useT } from "@/i18n";

/*
 * Home: "សៀវភៅខ្មែរ" (owner 2026-12-01). Khmer-language books in their own featured band between the category tiles
 * and New arrivals: warm paper, a thin gold rule with a small Khmer-style lattice along the top, and the same book row
 * as New arrivals so it matches the page. The title is always in Khmer; the eyebrow names it in the reader's language.
 * Hidden when the shop has no Khmer books yet.
 */
export function KhmerShelf({ enabled = true }: { enabled?: boolean }) {
  const { dict } = useT();
  const t = dict.home;
  // Earliest uploads first (owner 2026-12-01): the API sorts newest first, so take up to 100 and read them backwards.
  const books = useQuery({ ...catalogQueries.books({ language: "Khmer", sort: "newest", per_page: 100 }), enabled });
  const firstUploaded = books.data ? [...books.data.data].reverse().slice(0, 12) : undefined;
  if (books.isSuccess && books.data.data.length === 0) return null;

  return (
    <section aria-label={t.khmerBooksLabel} className="khmer-band relative overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--gold)_35%,transparent)] px-4 pb-2 pt-7 sm:px-8 sm:pt-9">
      <span aria-hidden="true" className="khmer-band-rule pointer-events-none absolute inset-x-0 top-0 h-3" />
      <BookShelf
        id="khmer-books"
        eyebrow={t.khmerBooksEyebrow}
        title="សៀវភៅខ្មែរ"
        books={firstUploaded}
        loading={books.isPending}
        error={books.isError ? books.error : undefined}
        onRetry={() => books.refetch()}
        seeAllHref="/books?language=Khmer"
        seeAllLabel={t.khmerBooksAll}
      />
    </section>
  );
}
