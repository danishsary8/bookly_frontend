import { KhmerShelf } from "@/components/home/KhmerShelf";
import { useQuery } from "@tanstack/react-query";
import { QrCode, RotateCcw, Truck, Wallet } from "lucide-react";
import { catalogQueries } from "@/api/endpoints/catalog";
import { BookShelf } from "@/components/catalog/BookShelf";
import { collectionQueries, collectionText } from "@/api/endpoints/collections";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { HomeHero, type HeroBook } from "@/components/home/HomeHero";
import { Skeleton } from "@/components/ui/skeleton";
import { ContinueStrip } from "@/components/home/ContinueStrip";
import { TopRated } from "@/components/home/TopRated";
import { ComingSoon } from "@/components/home/ComingSoon";
import { readingListsApi } from "@/api/endpoints/readingLists";
import { ShelfHero } from "@/components/home/ShelfHero";
import { StaffPicks } from "@/components/home/StaffPicks";
import { interleave, useCategoryLanes } from "@/components/home/useMixedPicks";
import AnimatedContent from "@/components/AnimatedContent";
import { JsonLd } from "@/components/seo/JsonLd";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useRecentlyViewed } from "@/stores/recentlyViewed";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { ApiError } from "@/api/errors";
import { ErrorState } from "@/components/ui/error-state";

/*
 * Home (pages/home.md): search-first hero → 3D shelf → continue strip → categories → staff picks →
 * series spotlight → authors → recently viewed. Each section loads on its own,
 * so a slow or failing request only affects that section.
 */


const promises = [
  { Icon: Wallet, title: "cod", text: "codText" },
  { Icon: QrCode, title: "khqr", text: "khqrText" },
  { Icon: Truck, title: "delivery", text: "deliveryText" },
  { Icon: RotateCcw, title: "returns", text: "returnsText" },
] as const;

// Owner's hero selections: Atomic Habits, then The 48 Laws of Power.
const HERO_SPOTLIGHT_IDS = [408, 409];

export default function HomePage() {
  useDocumentTitle("Bookly");
  const { dict, lang } = useT();
  const h = dict.homePage;
  // Hero carousel (owner 2026-11-11): 20 books dealt in turns from staff picks + the most popular books, and from the
  // best sellers of each big category (self-help, comics, kids …), so the slides mix genres.
  const popular = useQuery(catalogQueries.books({ sort: "best_selling", per_page: 15 }));
  const spotlight = useQuery(catalogQueries.books({ ids: HERO_SPOTLIGHT_IDS.join(","), per_page: HERO_SPOTLIGHT_IDS.length }));
  const newest = useQuery(catalogQueries.books({ sort: "newest", per_page: 12 }));
  // Start the hero and new arrivals together. Optional requests wait for an initial catalogue response.
  const coreQueries = [popular, spotlight, newest];
  const sectionsEnabled = coreQueries.some(query => query.data !== undefined);
  const catalogueLoading = !sectionsEnabled && coreQueries.some(query => query.fetchStatus === "fetching");
  const cataloguePaused = !sectionsEnabled && coreQueries.some(query => query.fetchStatus === "paused");
  const catalogueError = !sectionsEnabled && !catalogueLoading
    ? coreQueries.find(query => query.error)?.error
      ?? (cataloguePaused ? new ApiError({ kind: "network", message: dict.ui.offlineHint }) : null)
    : null;
  const retryCatalogue = () => {
    for (const query of coreQueries) void query.refetch({ cancelRefetch: false });
  };
  const heroWaiting = popular.isPending || spotlight.isPending || popular.isFetching || spotlight.isFetching;
  const snapshot = useQuery({
    queryKey: ["home-book-snapshot"],
    queryFn: async ({ signal }): Promise<HeroBook[]> => {
      const result = await fetch(`${import.meta.env.BASE_URL}home-books.json`, { signal });
      if (!result.ok || !result.headers.get("content-type")?.includes("application/json")) return [];
      const books: unknown = await result.json();
      return Array.isArray(books) ? books : [];
    },
    enabled: import.meta.env.PROD && (heroWaiting || !sectionsEnabled),
    staleTime: Infinity,
    retry: false,
  });
  const picks = useQuery({ queryKey: ["reading-lists", "picks"], queryFn: readingListsApi.picks, enabled: sectionsEnabled });
  const collections = useQuery({ ...collectionQueries.live(), enabled: sectionsEnabled });
  const picked = (picks.data ?? []).flatMap((list) => list.books.flatMap((entry) => (entry.book ? [entry.book] : [])));
  const mixed = useCategoryLanes({ enabled: sectionsEnabled });
  const spotlightBooks = HERO_SPOTLIGHT_IDS.flatMap((id) => spotlight.data?.data.find((book) => book.id === id) ?? []);
  const featured = [...spotlightBooks, ...interleave([[...picked, ...(popular.data?.data ?? [])], ...mixed.lanes], 20)]
    .filter((book, index, books) => books.findIndex((other) => other.id === book.id) === index)
    .slice(0, 20);
  const heroLoading = featured.length === 0 && (catalogueLoading || popular.isFetching || spotlight.isFetching || (sectionsEnabled && (picks.isPending || mixed.pending)));
  const categories = useQuery({ ...catalogQueries.categories(), enabled: sectionsEnabled });
  const recent = useRecentlyViewed();
  const heroBooks = featured.length ? featured : heroWaiting || popular.isError || spotlight.isError ? snapshot.data ?? [] : [];

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "BookStore",
    name: "Bookly",
    description:
      "Bookly is an online bookshop in Cambodia: paperbacks, hardcovers and ebooks, prices in dollars or riel, delivered to your door with cash on delivery.",
    url: typeof window !== "undefined" ? window.location.origin : "https://bookly.com",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${typeof window !== "undefined" ? window.location.origin : ""}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
    <div className="home-paper overflow-x-clip pb-16">
      <JsonLd data={websiteJsonLd} />
      <HomeHero
        featured={heroBooks}
        label={dict.home.popularBooks}
        loading={heroLoading}
      />
      {sectionsEnabled ? <>
      {/* The 3D shelf sits on the same page colour as everything else (one calm background, no band). */}
      <ShelfHero />
      <div className="container-shell grid gap-14 pb-10 pt-10 sm:gap-20 sm:pt-14 lg:gap-24 lg:pt-16">
        {/* Order (pages/home.md): hero → shelf → continue → categories → new arrivals → top rated → coming soon → staff picks / seasonal → promises. */}
        <ContinueStrip books={recent} />
        <AnimatedContent distance={32} duration={0.7} threshold={0.15}>
          <section aria-labelledby="categories-title">
            <CategoryTiles categories={categories.data} loading={categories.isPending} headingId="categories-title" eyebrow={h.browse} title={h.byCategory} allHref="/books" allLabel={h.allBooks} />
          </section>
        </AnimatedContent>
        <AnimatedContent distance={32} duration={0.7} threshold={0.1}>
          <KhmerShelf enabled={sectionsEnabled} />
        </AnimatedContent>
        <AnimatedContent distance={32} duration={0.7} threshold={0.1}>
          <BookShelf
            id="new-arrivals"
            eyebrow={h.justIn}
            title={h.newArrivals}
            books={newest.data?.data}
            loading={!newest.data && (newest.isPending || newest.isFetching)}
            error={!newest.data && !newest.isFetching && newest.isError ? newest.error : undefined}
            onRetry={() => newest.refetch()}
            seeAllHref="/books?sort=newest"
          />
        </AnimatedContent>
        <AnimatedContent distance={32} duration={0.7} threshold={0.1}>
          <TopRated />
        </AnimatedContent>
        <AnimatedContent distance={32} duration={0.7} threshold={0.1}>
          <ComingSoon />
        </AnimatedContent>
        <StaffPicks />
        {(collections.data ?? []).map((c) => {
          const text = collectionText(c, lang);
          return (
            <BookShelf
              key={c.id}
              id={`collection-${c.slug}`}
              eyebrow={dict.collections.eyebrow}
              title={text.title}
              books={c.books}
              seeAllHref={`/collections/${c.slug}`}
              seeAllLabel={dict.collections.seeAll}
            />
          );
        })}
        {/* Why shop here (home refresh 2026-11-11): a lapis band in the hero's and bookplate's language — a fine gold frame,
            the label in gold, four promises with gold-ringed icons, divided by gold hairlines. Facts only. */}
        <section aria-labelledby="promises-title" className="hero-lapis promise-band relative overflow-hidden rounded-3xl p-2 sm:p-3">
          <div className="promise-frame relative grid gap-6 rounded-[1.1rem] px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] lg:items-center lg:gap-10 lg:py-10">
            <div>
              <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-gold">
                <span className="h-px w-8 bg-current opacity-70" aria-hidden="true" />
                Bookly
              </p>
              <h2 id="promises-title" className="mt-3 font-display text-[1.9rem] leading-[1.1] text-on-lapis">
                {h.why}
              </h2>
            </div>
            <ul className="grid gap-x-5 gap-y-6 min-[360px]:grid-cols-2 sm:gap-x-8 xl:grid-cols-4">
              {promises.map(({ Icon, title, text }, i) => (
                <li key={title} className={cn("group grid content-start gap-3", i > 0 && "xl:border-l xl:border-gold/25 xl:pl-8")}>
                  <span className="grid size-10 place-items-center rounded-full text-gold ring-1 ring-gold/50 sm:size-12 transition-[transform,background-color] duration-300 group-hover:-translate-y-0.5 group-hover:bg-gold/10 motion-reduce:transform-none">
                    <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-balance font-display text-[1.05rem] leading-tight text-on-lapis sm:text-[1.2rem]">{h[title]}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-on-lapis-muted">{h[text]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
      </> : catalogueError ? (
        <div className="container-shell">
          <ErrorState error={catalogueError} showHomeLink={false} onRetry={cataloguePaused ? undefined : retryCatalogue} />
        </div>
      ) : (
        <div className="container-shell py-12">
          <p role="status" className="mb-5 text-sm font-medium text-muted-foreground">{dict.ui.catalogueLoading}</p>
          <div aria-busy="true" className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map(index => (
              <div key={index} aria-hidden="true" className={cn("space-y-3", index > 1 && "hidden sm:block", index > 3 && "sm:hidden lg:block")}>
                <Skeleton className="aspect-[2/3] w-full rounded-lg" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
    </>
  );
}
