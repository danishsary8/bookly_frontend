import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Barcode, Check, CircleSlash, RotateCcw, ScanSearch, Search, Send, ShoppingBag } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { catalogQueries } from "@/api/endpoints/catalog";
import type { BookCard } from "@/api/types";
import { BookCover } from "@/components/catalog/BookCover";
import { BookGrid } from "@/components/catalog/BookGrid";
import { useAvailability } from "@/components/catalog/useAvailability";
import { authorNames } from "@/components/catalog/bookMeta";
import { CatalogueHeader } from "@/components/catalog/CatalogueHeader";
import { RelatedShelf } from "@/components/catalog/RelatedShelf";
import { useAddToCart } from "@/components/catalog/useCatalogActions";
import { CtaGlare } from "@/components/CtaGlare";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineError } from "@/components/ui/error-state";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { contact } from "@/content/shop";
import { FocusFrame } from "@/features/snap/FocusFrame";
import { setSnapPhoto, useSnapPhoto, type SnapPhoto } from "@/features/snap/photo";
import { SnapChooser } from "@/features/snap/SnapChooser";
import { SnapMenu } from "@/features/snap/SnapMenu";
import { snap, SnapError, WHOLE, type Box, type SnapStep } from "@/features/snap/snapClient";
import { sure, type CoverBook, type SnapResult } from "@/features/snap/matcher/match";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { formatName, useT } from "@/i18n";
import { SEARCH_MAX_LENGTH } from "@/lib/catalog";
import { addRecentSearch } from "@/stores/recentSearches";
import { formatMoney, useCurrency } from "@/stores/currency";
import { cn } from "@/lib/utils";

/*
 * /search/photo (design-system pages/header.md "Search by photo"). The photo stays in memory; the search runs on this
 * device (features/snap) and gives book numbers, then prices and stock are read live from the API.
 * - best: one book, "Is this your book?"   - close: several, the shopper chooses
 * - none, but its title was read: "Same title, different cover?", the shopper checks
 * - none: say so, offer the frame, a title search and covers that only look alike (never called a match)
 */

const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export default function PhotoSearchPage() {
  const { dict } = useT();
  const t = dict.snap;
  const photo = useSnapPhoto();
  useDocumentTitle(t.title, { noindex: true });
  return (
    <div className="container-shell pb-16">
      <CatalogueHeader
        crumbs={[{ label: dict.pages.home, to: "/" }, { label: dict.search.title, to: "/search" }, { label: t.title }]}
        title={t.title}
        lead={photo ? undefined : t.lead}
      />
      {photo ? <PhotoSearch key={photo.id} photo={photo} /> : <SnapChooser onPhoto={setSnapPhoto} className="max-w-md" />}
    </div>
  );
}

function PhotoSearch({ photo }: { photo: SnapPhoto }) {
  const { dict } = useT();
  const t = dict.snap;
  const [frame, setFrame] = useState(WHOLE);
  const [searched, setSearched] = useState(WHOLE);
  const [step, setStep] = useState<SnapStep | "opening">("opening");
  const [unreadable, setUnreadable] = useState(false);
  const search = useQuery({
    // Kept while the shopper looks at a book, so Back shows the same answer at once.
    queryKey: ["snap", photo.id, searched],
    queryFn: () => {
      setStep("opening");
      return snap(photo.file, searched, setStep);
    },
    staleTime: Infinity,
    retry: false,
    networkMode: "always", // the search itself needs no internet once the covers are here
  });
  const busy = search.isFetching;
  const moved = !sameBox(frame, searched);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      {/* Phones: the buttons sit beside a small photo, so the answer shows without scrolling. */}
      <aside className="flex items-start gap-4 md:grid md:content-start md:justify-items-start md:gap-3" aria-label={t.yourPhoto}>
        {unreadable ? null : (
          <div className="max-w-[60%] shrink-0 md:max-w-full">
            <FocusFrame src={photo.url} box={frame} onChange={setFrame} busy={busy} onUnreadable={() => setUnreadable(true)} />
          </div>
        )}
        <div className="flex min-w-0 flex-col items-start gap-3 md:flex-row md:flex-wrap [&_button]:max-w-full [&_button]:whitespace-normal">
          {unreadable ? null : <p className="text-sm text-muted-foreground md:w-full">{t.frameHelp}</p>}
          {moved ? (
            <Button onClick={() => setSearched(frame)} className="h-auto min-h-11 py-2 max-md:px-3 max-md:[&_svg]:hidden">
              <Search aria-hidden="true" /> {t.searchArea}
            </Button>
          ) : null}
          {!moved && !sameBox(searched, WHOLE) ? (
            <Button variant="outline" className="h-auto min-h-11 py-2 max-md:px-3" onClick={() => { setFrame(WHOLE); setSearched(WHOLE); }}>{t.wholePhoto}</Button>
          ) : null}
          <SnapMenu align="start">
            <Button variant="outline">
              <ScanSearch aria-hidden="true" /> {t.newPhoto}
            </Button>
          </SnapMenu>
        </div>
      </aside>

      <section className="min-w-0" aria-busy={busy}>
        {busy ? (
          <Working label={t.steps[step]} />
        ) : search.isError ? (
          <Failed error={search.error} onRetry={() => void search.refetch()} />
        ) : !search.data ? null : "isbn" in search.data ? (
          <ByIsbn isbn={search.data.isbn} />
        ) : search.data.result.kind === "none" ? (
          <NotFound {...(search.data.result.problem ? t.problems[search.data.result.problem] : { title: t.none, lead: t.noneLead })} similar={search.data.similar} titled={search.data.titled} />
        ) : (
          <Matches result={search.data.result} />
        )}
      </section>
    </div>
  );
}

function Heading({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  // Announced when it appears: the answer comes seconds after the photo was chosen.
  return (
    <div role="status">
      <h2 className="flex items-center gap-3 font-display text-[1.563rem] leading-tight text-foreground">{icon}{children}</h2>
    </div>
  );
}

function Working({ label }: { label: string }) {
  return (
    <div className="grid gap-5">
      <p role="status" className="font-display text-[1.563rem] leading-tight">{label}</p>
      <BestSkeleton />
    </div>
  );
}

function BestSkeleton() {
  return (
    <div className="flex max-w-2xl gap-5 rounded-xl border border-border bg-card p-4 sm:p-6" aria-hidden="true">
      <Skeleton className="aspect-[2/3] w-28 shrink-0 sm:w-40" />
      <div className="grid flex-1 content-start gap-3 pt-1">
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-3 h-6 w-20" />
      </div>
    </div>
  );
}

function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { dict } = useT();
  const t = dict.snap.errors;
  const reason = error instanceof SnapError ? error.reason : "failed";
  return (
    <div className="grid max-w-xl gap-6">
      <div role="alert" className="grid justify-items-start gap-2">
        <h2 className="flex items-center gap-3 font-display text-[1.563rem] leading-tight">
          <AlertTriangle className="size-6 shrink-0 text-destructive" aria-hidden="true" /> {t[reason]}
        </h2>
        <p className="text-muted-foreground">{t[`${reason}Lead`]}</p>
      </div>
      {reason === "unreadable" ? null : (
        <Button className="justify-self-start" onClick={onRetry}>
          <RotateCcw aria-hidden="true" /> {dict.ui.tryAgain}
        </Button>
      )}
      <TypeTitle />
    </div>
  );
}

function TypeTitle() {
  const { dict } = useT();
  const t = dict.snap;
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = text.trim();
    if (!q) return;
    addRecentSearch(q);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  return (
    <form onSubmit={submit} className="grid max-w-md gap-1.5">
      <label htmlFor="snap-title" className="text-sm font-semibold">{t.typeTitle}</label>
      <div className="flex gap-2">
        <input
          id="snap-title"
          type="search"
          maxLength={SEARCH_MAX_LENGTH}
          enterKeyHint="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t.typePlaceholder}
          className="h-12 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        />
        <Button type="submit" size="lg" variant="outline">{dict.search.title}</Button>
      </div>
    </form>
  );
}

function NotFound({ title, lead, similar = [], titled = [], icon }: { title: string; lead: string; similar?: CoverBook[]; titled?: CoverBook[]; icon?: ReactNode }) {
  const { dict } = useT();
  const alike = useBooks(similar);
  const same = useBooks(titled);
  const showSame = titled.length > 0 && !same.isError && (same.isPending || same.books.length > 0);
  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <Heading icon={icon}>{showSame ? dict.snap.sameTitle : title}</Heading>
        <p className="max-w-prose text-muted-foreground">{showSame ? dict.snap.sameTitleLead : lead}</p>
      </div>
      {showSame ? <BookGrid books={same.books} loading={same.isPending} skeletonCount={titled.length} layout="sidebar" instancePrefix="titled" /> : null}
      <div className="grid justify-items-start gap-4">
        <TypeTitle />
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {dict.snap.ask}
          <a
            href={contact.telegramHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Send className="size-4" aria-hidden="true" /> {dict.snap.askLink}
          </a>
        </p>
      </div>
      {showSame ? null : similar.length > 0 && !alike.isError && (alike.isPending || alike.books.length > 0) ? (
        <section aria-labelledby="snap-similar" className="grid gap-4">
          <h2 id="snap-similar" className="font-display text-xl">{dict.snap.similar}</h2>
          <BookGrid books={alike.books} loading={alike.isPending} skeletonCount={Math.min(similar.length, 4)} layout="sidebar" instancePrefix="alike" />
        </section>
      ) : (
        <RelatedShelf id="snap-popular" title={dict.catalogue.popularNow} source={{ kind: "similar" }} seeAllHref="/books?sort=best_selling" />
      )}
    </div>
  );
}

/** The shop's live data for these books, in the same order. A book that is no longer sold is left out. */
function useBooks(covers: CoverBook[]) {
  const ids = covers.map((c) => c.id);
  const query = useQuery({ ...catalogQueries.books({ ids: ids.join(","), per_page: 24 }), enabled: ids.length > 0, placeholderData: undefined });
  const byId = new Map((query.data?.data ?? []).map((book) => [book.id, book]));
  return { ...query, books: ids.flatMap((id) => byId.get(id) ?? []) };
}

function Matches({ result }: { result: SnapResult }) {
  const { dict } = useT();
  const t = dict.snap;
  const covers = result.books.map(({ book }) => book);
  const found = useBooks(covers);
  if (found.isSuccess && found.books.length === 0) return <NotFound title={t.none} lead={t.noneLead} />;
  const [first] = result.books;
  // One volume of a series is as good a match as a best one; its other volumes may share the cover, so they follow below.
  const heading = covers.length > 1 ? t.close : sure(result) ? t.best : t.maybe;
  return (
    <div className="grid gap-5">
      <Heading>{heading}</Heading>
      {found.isError ? (
        <>
          <InlineError error={found.error} onRetry={() => void found.refetch()} className="max-w-2xl" />
          {/* The search worked; only prices are missing. */}
          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {covers.map((c) => (
              <li key={c.id}>
                <Link to={`/books/${c.id}`} className="grid gap-2 rounded-md font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                  <BookCover src={c.cover} title={c.title} />
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : covers.length > 1 ? (
        <BookGrid books={found.books} loading={found.isPending} skeletonCount={Math.min(covers.length, 4)} layout="sidebar" instancePrefix="snap" />
      ) : found.isPending ? (
        <SkeletonGroup label={dict.cards.loadingBooks}><BestSkeleton /></SkeletonGroup>
      ) : (
        <BestMatch book={found.books[0]} />
      )}
      {covers.length === 1 && found.isSuccess ? <Others book={first.book} /> : null}
    </div>
  );
}

/** Below a single answer: the other volumes of its series, and books like it. */
function Others({ book: { id, inSeries } }: { book: CoverBook }) {
  const { dict } = useT();
  const detail = useQuery({ ...catalogQueries.book(id), enabled: inSeries });
  const series = detail.data?.series?.id;
  return (
    <>
      {series ? <RelatedShelf id="snap-series" title={dict.snap.otherVolumes} source={{ kind: "filter", filters: { series_id: series }, exclude: [id] }} className="mt-6" /> : null}
      <RelatedShelf id="snap-more" title={dict.snap.notThis} source={{ kind: "similar", seeds: [id], exclude: [id] }} className="mt-6" />
    </>
  );
}

function ByIsbn({ isbn }: { isbn: string }) {
  const { dict } = useT();
  const t = dict.snap;
  const query = useQuery({ ...catalogQueries.books({ q: isbn, per_page: 6 }), placeholderData: undefined });
  if (query.isPending) return <Working label={t.steps.looking} />;
  if (query.isError)
    return (
      <div className="grid gap-6">
        <InlineError error={query.error} onRetry={() => void query.refetch()} className="max-w-2xl" />
        <TypeTitle />
      </div>
    );
  // A similar number is another book.
  const books = query.data.search?.typo_tolerant ? [] : query.data.data;
  if (books.length === 0) return <NotFound title={t.noIsbn} lead={t.noIsbnLead(isbn)} icon={<Barcode className="size-6 shrink-0 text-primary" aria-hidden="true" />} />;
  return (
    <div className="grid gap-5">
      <Heading>{books.length === 1 ? t.best : t.close}</Heading>
      {books.length === 1 ? <BestMatch book={books[0]} /> : <BookGrid books={books} layout="sidebar" instancePrefix="snap" />}
    </div>
  );
}

function BestMatch({ book }: { book: BookCard }) {
  const { dict } = useT();
  const currency = useCurrency();
  const cart = useAddToCart({ openDrawer: true });
  const href = `/books/${book.id}`;
  const title = book.title ?? dict.cards.untitled;
  const available = book.in_stock !== false;
  const adding = cart.pendingBookId === book.id;
  const authors = authorNames(book.authors);
  const availability = useAvailability(book); // pre-order date or digital only
  return (
    <article className="flex max-w-2xl gap-5 rounded-xl border border-border bg-card p-4 sm:gap-7 sm:p-6">
      <Link to={href} tabIndex={-1} aria-hidden="true" className="w-28 shrink-0 self-start shadow-lift sm:w-44">
        <BookCover src={book.cover_image_url} title={title} eager />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <h3 className="font-display text-xl leading-tight [overflow-wrap:anywhere] sm:text-2xl">
          <Link to={href} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{title}</Link>
        </h3>
        {authors ? <p className="text-muted-foreground">{dict.homePage.by(authors)}</p> : null}
        <p className="text-sm text-muted-foreground">{(book.formats ?? []).map((f) => formatName(dict, f)).join(" · ")}</p>
        <p className="mt-2 text-xl font-semibold tabular-nums">
          {(book.formats?.length ?? 0) > 1 ? <span className="mr-1 text-sm font-normal text-muted-foreground">{dict.cards.from}</span> : null}
          {formatMoney(book.price_from_usd, book.price_from_khr, currency)}
        </p>
        <p className={cn("flex items-center gap-1.5 text-sm font-semibold", available ? "text-success" : "text-muted-foreground")}>
          {available ? <Check className="size-4" aria-hidden="true" /> : <CircleSlash className="size-4" aria-hidden="true" />}
          {available ? (availability ?? dict.bookDetail.inStock) : dict.bookDetail.outOfStock}
        </p>
        <div className="mt-4 flex w-full flex-col gap-3 sm:mt-auto sm:max-w-xs">
          {available ? (
            <CtaGlare block>
              <Button variant="cta" size="lg" className="w-full" loading={adding} onClick={() => cart.add(book)}>
                {adding ? null : <ShoppingBag aria-hidden="true" />}
                {dict.bookDetail.addToCart}
              </Button>
            </CtaGlare>
          ) : null}
          <Link to={href} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>{dict.snap.details}</Link>
        </div>
      </div>
    </article>
  );
}
