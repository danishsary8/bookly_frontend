import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, BookHeart, BookOpen, BookX, Building2, CalendarClock, Check, Clock3, Eye, Globe, Heart, Plus, RotateCcw, Share2, ShoppingBag, Truck, Wallet } from "lucide-react";
import { Popover } from "radix-ui";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { catalogQueries } from "@/api/endpoints/catalog";
import { ebookQueries } from "@/api/endpoints/ebooks";
import { readingListsApi } from "@/api/endpoints/readingLists";
import { stockAlertQueries, stockAlertsApi } from "@/api/endpoints/stockAlerts";
import { ApiError } from "@/api/errors";
import { useSession } from "@/api/session";
import type { BookCard, BookDetail, Customer } from "@/api/types";
import { BookCover } from "@/components/catalog/BookCover";
import { BookStage } from "@/components/catalog/BookStage";
import { BookShelf } from "@/components/catalog/BookShelf";
import { VolumePicker } from "@/components/catalog/VolumePicker";
import { BookShareModal } from "@/components/catalog/BookShareModal";
import { FormatPicker } from "@/components/catalog/FormatPicker";
import { ReviewsSection } from "@/components/catalog/ReviewsSection";
import { YourReview } from "@/features/reviews/YourReview";
import { coverLayoutId, type BookPreviewState } from "@/components/catalog/coverMorph";
import { pickVariant, useAddToCart, useWishlist } from "@/components/catalog/useCatalogActions";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CtaGlare } from "@/components/CtaGlare";
import { EmptyState } from "@/components/EmptyState";
import { MorphCover } from "@/components/MorphCover";
import { QuantityStepper } from "@/components/QuantityStepper";
import { StarRating } from "@/components/StarRating";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JsonLd } from "@/components/seo/JsonLd";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import useSkeletonVisible from "@/hooks/useSkeletonVisible";
import { categoryLabel } from "@/lib/categoryLabel";
import { withNext } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { formatMoney, useCurrency } from "@/stores/currency";
import { addRecentlyViewed, clearRecentlyViewed, useRecentlyViewed } from "@/stores/recentlyViewed";
import { toast } from "@/stores/toast";
import { formatName, useT } from "@/i18n";
import { BookOfferLine } from "@/features/offers/offerText";
import { LowStockBadge } from "@/components/BookBadge";
import "./book-detail.css";

/*
 * /books/:id. Layout (MASTER 5/7 split): cover panel | title, authors, rating,
 * format picker, price, quantity, Add to cart (the page's one vermilion CTA),
 * wishlist and service notes. Then Description / Details / Reviews tabs and
 * shelves: more by the author, the series, recently viewed. A card click shows
 * its data at once (router state) while the full book loads; below 1024px a
 * purchase bar sticks to the bottom once the main button scrolls away.
 */

const MAX_QTY = 10;
const DIGITAL = new Set(["ebook", "audiobook"]);

// The API sends a language as a word ("English") or a code ("km"); words use the same names as the catalogue filters.
function displayLanguage(value: string | null | undefined, locale: string | string[], names: Record<string, string>) {
  if (!value) return "—";
  if (names[value]) return names[value];
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(value)) return value;
  try { return new Intl.DisplayNames(locale, { type: "language" }).of(value) ?? value; }
  catch { return value; }
}

function DetailSkeleton() {
  const { dict } = useT();
  return (
    <SkeletonGroup label={dict.book.loading} className="grid gap-5 sm:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start lg:grid-cols-12 lg:gap-12">
      <div className="relative grid min-h-[20rem] place-items-center rounded-2xl border border-border/60 bg-card/50 p-6 sm:min-h-[26rem] lg:col-span-5 lg:min-h-[34rem]">
        <Skeleton className="mx-auto aspect-[2/3] w-full max-w-[240px] rounded-[4px] shadow-xl sm:max-w-[280px]" />
      </div>
      <div className="grid content-start gap-4 lg:col-span-7">
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <Skeleton className="h-10 w-4/5 rounded-lg sm:h-12" />
        <Skeleton className="h-4 w-1/3 rounded-full" />
        <Skeleton className="h-5 w-32 rounded-full" />
        <div className="mt-2 grid gap-4 rounded-2xl border border-border bg-card p-5">
          <Skeleton className="h-10 w-28 rounded-md" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-12 w-28 shrink-0 rounded-xl" />
            <Skeleton className="h-12 flex-1 rounded-xl" />
          </div>
          <div className="grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-3">
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg" />
          </div>
        </div>
      </div>
    </SkeletonGroup>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="detail-spec-row grid grid-cols-[minmax(6rem,0.4fr)_minmax(0,1fr)] gap-4 border-t border-border py-4 first:border-t-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}

function BookFavorite({ book }: { book: BookCard }) {
  const wishlist = useWishlist();
  const { dict } = useT();
  const saved = wishlist.isSaved(book.id);
  const label = saved ? dict.book.inFavourites : dict.book.addToFavourites;
  return <Button variant="outline" size="lg" onClick={() => wishlist.toggle(book)} aria-pressed={saved} aria-label={`${label}: ${book.title ?? ""}`} className="detail-cover-favorite"><Heart className={cn("size-[18px]", saved && "fill-current")} aria-hidden="true" /><span>{label}</span></Button>;
}

function AddToReadingListMenu({ bookId }: { bookId: number }) {
  const { dict } = useT();
  const session = useSession<Customer>("customer");
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const lists = useQuery({
    queryKey: ["reading-lists", "own"],
    queryFn: readingListsApi.own,
    enabled: Boolean(session?.token && open),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["reading-lists"] });

  const toggleBook = useMutation({
    mutationFn: async ({ listId, hasBook }: { listId: number; hasBook: boolean }) => {
      if (hasBook) {
        await readingListsApi.removeBook(listId, bookId);
      } else {
        await readingListsApi.add(listId, bookId);
      }
      return !hasBook;
    },
    onSuccess: (added) => {
      refresh();
      toast.success(added ? dict.readingLists.added : dict.readingLists.removed);
    },
    onError: (err) => toast.error(ApiError.from(err).message),
  });

  const createAndAdd = useMutation({
    mutationFn: async () => {
      const created = await readingListsApi.create({ title: newTitle.trim() });
      await readingListsApi.add(created.id, bookId);
      return created;
    },
    onSuccess: () => {
      setNewTitle("");
      refresh();
      toast.success(dict.readingLists.createdAndAdded);
    },
    onError: (err) => toast.error(ApiError.from(err).message),
  });

  const label = dict.readingLists.title;

  if (!session?.token) {
    return (
      <Button
        variant="outline"
        size="icon-lg"
        className="detail-share-button"
        onClick={() => navigate(withNext("/login", location.pathname))}
        aria-label={label}
        title={label}
      >
        <BookHeart className="size-5" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="outline" size="icon-lg" className="detail-share-button" aria-label={label} title={label}>
          <BookHeart className="size-5" aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="nav-pop z-(--z-popover) grid w-72 gap-3 rounded-2xl border border-border bg-card p-4 text-foreground shadow-overlay outline-none"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
            <Link to="/account/lists" className="text-xs font-semibold text-primary underline-offset-4 hover:underline">
              {dict.readingLists.manageShort}
            </Link>
          </div>
          {lists.isPending ? (
            <p className="py-2 text-xs text-muted-foreground">{dict.common.loading}</p>
          ) : (lists.data?.length ?? 0) > 0 ? (
            <ul className="grid max-h-44 gap-1 overflow-y-auto">
              {lists.data?.map((list) => {
                const hasBook = list.books.some((entry) => entry.book?.id === bookId);
                return (
                  <li key={list.id}>
                    <button
                      type="button"
                      disabled={toggleBook.isPending}
                      onClick={() => toggleBook.mutate({ listId: list.id, hasBook })}
                      className={cn(
                        "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        hasBook && "bg-lapis-tint/60 font-semibold text-primary",
                      )}
                    >
                      <span className="truncate">{list.title}</span>
                      {hasBook ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">{dict.accountEmpty.listsTitle}</p>
          )}
          <form
            className="flex gap-1.5 border-t border-border pt-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (newTitle.trim() && !createAndAdd.isPending) createAndAdd.mutate();
            }}
          >
            <input
              type="text"
              required
              maxLength={100}
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder={dict.readingLists.listTitle}
              aria-label={dict.readingLists.listTitle}
              className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button type="submit" size="sm" className="h-9 px-2.5 text-xs" loading={createAndAdd.isPending} disabled={!newTitle.trim()}>
              <Plus className="size-3.5" aria-hidden="true" />
              {dict.readingLists.create}
            </Button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Purchase({ book }: { book: BookDetail }) {
  const currency = useCurrency();
  const { dict } = useT();
  const b = dict.book;
  const cart = useAddToCart();
  const session = useSession<Customer>("customer");
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();

  const variants = book.variants ?? [];
  const [variantId, setVariantId] = useState<number | undefined>(() => pickVariant(variants)?.id ?? variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [shareOpen, setShareOpen] = useState(false);
  const variant = variants.find((v) => v.id === variantId);
  const digital = DIGITAL.has(variant?.format ?? "");
  const buyable = Boolean(variant && (variant.in_stock !== false || variant.is_preorder || variant.is_backorder));
  const adding = cart.pendingBookId === book.id;

  const alerts = useQuery({
    ...stockAlertQueries.list(),
    enabled: Boolean(session?.token),
  });

  const activeAlert = alerts.data?.find((a) => a.book_variant_id === variant?.id && !a.notified_at);

  // Only an ebook has a reader; asking for any other book is a guaranteed 404.
  const hasEbook = variants.some((v) => v.format === "ebook");

  const readerInfo = useQuery({
    ...ebookQueries.meta(book.id!),
    enabled: Boolean(session?.token && book.id && hasEbook),
    retry: false,
  });

  const previewInfo = useQuery({
    ...ebookQueries.previewMeta(book.id!),
    enabled: Boolean(book.id && hasEbook),
    retry: false,
  });


  const createAlert = useMutation({
    mutationFn: (id: number) => stockAlertsApi.create(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockAlertQueries.all() });
      toast.success(b.alertSet);
    },
    onError: (err) => {
      toast.error(ApiError.from(err).message);
    },
  });

  const deleteAlert = useMutation({
    mutationFn: (id: number) => stockAlertsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockAlertQueries.all() });
      toast.success(b.alertRemoved);
    },
    onError: (err) => {
      toast.error(ApiError.from(err).message);
    },
  });

  const onAlertClick = () => {
    if (!session?.token) {
      navigate(withNext("/login", location.pathname));
      return;
    }
    if (variant?.id) {
      createAlert.mutate(variant.id);
    }
  };

  const mainButton = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    if (showBar) root.style.setProperty("--bottom-bar", "4.75rem");
    else root.style.removeProperty("--bottom-bar");
    return () => {
      root.style.removeProperty("--bottom-bar");
    };
  }, [showBar]);
  // A scroll check rather than an IntersectionObserver: a jump from below the fold to above it
  // (End key, a fast fling) never crosses the observer's threshold and would leave the bar hidden.
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const el = mainButton.current;
      const footer = document.querySelector("footer");
      const footerInView = footer ? footer.getBoundingClientRect().top < window.innerHeight : false;
      if (el) setShowBar(el.getBoundingClientRect().bottom < 0 && !footerInView);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const add = () => variant?.id && cart.add(book, variant.id, digital ? 1 : quantity);

  return (
    <div className="book-purchase grid gap-6">
      <div className="detail-price-block grid gap-2">
        <div className="detail-price-heading">
        <p className="font-display text-[2.441rem] leading-none tabular-nums text-foreground">
          {variant ? formatMoney(variant.price_usd, variant.price_khr, currency) : formatMoney(book.price_from_usd, book.price_from_khr, currency)}
        </p>
        {/* Low stock and "sold in 90 days" sit on the price line (one row less above the buy button). */}
        {variant?.low_stock_remaining || book.sold_count ? (
          <div className="detail-price-chips flex flex-wrap items-center gap-2">
            {variant?.low_stock_remaining ? <LowStockBadge remaining={variant.low_stock_remaining} /> : null}
            {book.sold_count ? <span className="rounded-full bg-lapis-tint px-2.5 py-0.5 text-sm font-medium text-primary">{dict.shopExtras.sold(book.sold_count)}</span> : null}
          </div>
        ) : null}
        <p className={cn("text-sm", buyable ? "text-success" : "text-destructive")}>
          {!variant ? b.notAvailable : !buyable ? dict.bookDetail.outOfStock : digital ? b.download : dict.bookDetail.inStock}
        </p>
        </div>
        {buyable ? <BookOfferLine offer={book.offer} className="mt-1" /> : null}
      </div>

      {variants.length > 0 ? <FormatPicker variants={variants} value={variantId} onChange={setVariantId} name={`format-${book.id}`} /> : null}

      {variant?.is_preorder ? (
        <p className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary">
          <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
          <span>{variant.release_date ? dict.preorder.shipsFrom(variant.release_date) : dict.preorder.preorderBadge}</span>
        </p>
      ) : variant?.is_backorder ? (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-muted-foreground">
          <Clock3 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{dict.preorder.shipsInAbout}</span>
        </p>
      ) : null}

      <div ref={mainButton} className="detail-purchase-actions flex flex-wrap items-center gap-3">
        {!digital && buyable ? <QuantityStepper value={quantity} onChange={setQuantity} max={MAX_QTY} label={b.quantityFor(book.title ?? "")} /> : null}
        {!digital && !buyable ? (
          activeAlert ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-2/60 px-4 py-2.5">
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Bell className="size-4 text-primary" aria-hidden="true" />
                {b.weWillEmailYou}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteAlert.mutate(activeAlert.id!)}
                disabled={deleteAlert.isPending}
                loading={deleteAlert.isPending}
                className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                {b.undoAlert}
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="lg"
              onClick={onAlertClick}
              disabled={createAlert.isPending}
              loading={createAlert.isPending}
              className="min-w-[12rem] flex-1 sm:flex-none gap-2"
            >
              <Bell className="size-4 text-primary" aria-hidden="true" />
              {b.tellMeWhenBack}
            </Button>
          )
        ) : (
          <CtaGlare className="detail-cart-glare min-w-[12rem] flex-1">
            <Button variant="cta" size="lg" className="detail-add-button w-full" onClick={add} disabled={!buyable} loading={adding}>
              {!adding ? <ShoppingBag aria-hidden="true" /> : null}
              {adding
                ? b.adding
                : variant?.is_preorder
                  ? dict.preorder.preorderNow
                  : variant?.is_backorder
                    ? dict.preorder.orderNowBackorder
                    : dict.bookDetail.addToCart}
            </Button>
          </CtaGlare>
        )}
        {book.id ? <AddToReadingListMenu bookId={book.id} /> : null}
        <Button variant="outline" size="icon-lg" className="detail-share-button" onClick={() => setShareOpen(true)} aria-label={b.shareBook} title={b.shareBook}>
          <Share2 className="size-5" aria-hidden="true" />
        </Button>
      </div>

      {readerInfo.data?.owned ? (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="size-5 text-primary shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold">{dict.ebook.readNow}</span>
          </div>
          <Link to={`/read/${book.id}`} state={{ from: location.pathname + location.search }} className={cn(buttonVariants({ variant: "cta", size: "sm" }), "gap-1.5")}>
            <BookOpen className="size-4" aria-hidden="true" /> {dict.ebook.readNow}
          </Link>
        </div>
      ) : previewInfo.data ? (
        <div className="flex items-center gap-2">
          <Link
            to={`/read/${book.id}/preview`}
            state={{ from: location.pathname + location.search }}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5 text-xs font-semibold")}
          >
            <Eye className="size-3.5" aria-hidden="true" /> {dict.ebook.readPreview}
          </Link>
        </div>
      ) : null}

      <ul className="detail-promises grid text-sm sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-[1fr_1.6fr_1fr]">
        <li className="flex items-center">
          <span className="detail-promise-icon" aria-hidden="true"><Wallet /></span>
          <span>
            <span className="block font-semibold">{b.cod}</span>
            <span className="text-muted-foreground">{b.codLead}</span>
          </span>
        </li>
        <li className="flex items-center">
          <span className="detail-promise-icon" aria-hidden="true"><Truck /></span>
          <span>
            <span className="block font-semibold">{b.delivery}</span>
            <span className="text-muted-foreground">{b.deliveryLead}</span>
          </span>
        </li>
        <li className="flex items-center">
          <span className="detail-promise-icon" aria-hidden="true"><RotateCcw /></span>
          <span>
            <span className="block font-semibold">{b.returns}</span>
            <span className="text-muted-foreground">{b.returnsLead}</span>
          </span>
        </li>
      </ul>

      {/* Sticky purchase bar on small screens once the main button is out of view. */}
      <div
        aria-hidden={!showBar}
        className={cn(
          "fixed inset-x-0 bottom-0 z-(--z-header) border-t border-border bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm transition-transform duration-(--dur-toggle) lg:hidden",
          showBar ? "translate-y-0" : "pointer-events-none translate-y-full",
        )}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{book.title}</p>
            <p className="text-sm tabular-nums text-muted-foreground">
              {variant ? `${formatName(dict, variant.format)} · ${formatMoney(variant.price_usd, variant.price_khr, currency)}` : null}
            </p>
          </div>
          {!digital && !buyable ? (
            activeAlert ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Bell className="size-3.5 text-primary" aria-hidden="true" />
                  {b.weWillEmailYou}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteAlert.mutate(activeAlert.id!)}
                  disabled={deleteAlert.isPending}
                  tabIndex={showBar ? 0 : -1}
                  className="h-7 text-xs"
                >
                  {b.undoAlert}
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={onAlertClick}
                disabled={createAlert.isPending}
                tabIndex={showBar ? 0 : -1}
                className="gap-1.5"
              >
                <Bell className="size-3.5 text-primary" aria-hidden="true" />
                {b.tellMeWhenBack}
              </Button>
            )
          ) : (
            <Button variant="cta" onClick={add} disabled={!buyable} loading={adding} tabIndex={showBar ? 0 : -1}>
              {adding
                ? b.adding
                : variant?.is_preorder
                  ? dict.preorder.preorderNow
                  : variant?.is_backorder
                    ? dict.preorder.orderNowBackorder
                    : dict.bookDetail.addToCart}
            </Button>
          )}
        </div>
      </div>

      <BookShareModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        book={book}
      />
    </div>
  );
}

/** Fewer than this many similar books left after removing repeats: the row is not worth showing. */
const MIN_SIMILAR = 2;

/*
 * "You may also like": the API's similar books (series, bought together, topic, best sellers), minus the
 * current book and every book the series and author rows above already show. Asks for 12 so enough stay
 * after the repeats go. While this list or the rows it depends on are loading it shows the shelf skeleton;
 * once loaded with fewer than 2 books left it renders nothing at all (no heading, no gap).
 */
function SimilarBooks({ bookId, alreadyShown, othersLoading }: { bookId: number; alreadyShown: BookCard[]; othersLoading: boolean }) {
  const { dict } = useT();
  const related = useQuery(catalogQueries.related(bookId, 12));
  const loading = related.isPending || othersLoading;

  const skip = new Set([bookId, ...alreadyShown.map((other) => other.id)]);
  const books = (related.data ?? []).filter((other) => !skip.has(other.id));

  if (!loading && books.length < MIN_SIMILAR) return null;

  return (
    <BookShelf
      id="similar"
      eyebrow={dict.book.similarEyebrow}
      title={dict.book.similarTitle}
      books={loading ? undefined : books}
      loading={loading}
    />
  );
}

/** A pill that goes back one page, or to the catalogue when the book was opened directly (no history in the app). */
function BackButton() {
  const navigate = useNavigate();
  const { dict } = useT();
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate("/books"));
  return (
    <button
      type="button"
      onClick={back}
      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card pl-3 pr-4 text-sm font-semibold text-foreground shadow-[0_1px_2px_rgb(20_32_122/0.06)] outline-none transition-[background-color,border-color,transform] duration-150 hover:border-foreground/25 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {dict.common.back}
    </button>
  );
}

export default function BookDetailPage() {
  const { id } = useParams();
  const bookId = Number(id);
  const valid = Number.isInteger(bookId) && bookId > 0;
  const location = useLocation();
  const { dict, lang, locale } = useT();
  const b = dict.book;
  const preview = (location.state as BookPreviewState | null)?.preview;
  const { hash } = location;
  const query = useQuery({ ...catalogQueries.book(bookId), enabled: valid });
  const book = query.data;
  const shown: BookCard | undefined = book ?? (preview?.id === bookId ? preview : undefined);
  const showSkeleton = useSkeletonVisible(query.isPending && !shown);
  const recentOthers = useRecentlyViewed(bookId);
  const primaryVariant = book?.variants?.[0];
  useDocumentTitle(shown?.title ?? (query.isError ? b.notFoundDoc : null), {
    description: book ? book.description || b.metaBy(book.title ?? "", (book.authors ?? []).map((a) => a.name).join(", ")) : null,
    image: shown?.cover_image_url,
    noindex: query.isError,
    type: "book",
    price: primaryVariant?.price_usd ? { amount: primaryVariant.price_usd, currency: "USD" } : null,
  });

  const jsonLdData = book
    ? {
        "@context": "https://schema.org",
        "@type": "Book",
        name: book.title,
        description: book.description || undefined,
        image: shown?.cover_image_url || undefined,
        author: (book.authors ?? []).map((a) => ({
          "@type": "Person",
          name: a.name,
        })),
        isbn: primaryVariant?.isbn || undefined,
        numberOfPages: book.page_count || undefined,
        bookFormat:
          primaryVariant?.format === "hardcover"
            ? "https://schema.org/Hardcover"
            : primaryVariant?.format === "ebook"
              ? "https://schema.org/EBook"
              : "https://schema.org/Paperback",
        ...(book.rating_avg && book.review_count
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: book.rating_avg,
                reviewCount: book.review_count,
              },
            }
          : {}),
        offers: {
          "@type": "Offer",
          price: primaryVariant?.price_usd ?? book.price_from_usd ?? "0.00",
          priceCurrency: "USD",
          availability:
            primaryVariant && primaryVariant.in_stock !== false
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          url: typeof window !== "undefined" ? window.location.href : undefined,
        },
      }
    : null;

  const categoriesQuery = useQuery(catalogQueries.categories());
  const allCategories = categoriesQuery.data;

  const getCategoryHierarchy = (c: { id?: number; name?: string; name_km?: string | null; name_zh?: string | null; slug?: string }) => {
    const full = allCategories?.find((cat) => (c.id && cat.id === c.id) || (c.slug && cat.slug === c.slug));
    const parent = full?.parent_id ? allCategories?.find((cat) => cat.id === full.parent_id) : null;
    return { parent, current: full ?? c };
  };

  const firstAuthor = book?.authors?.[0];
  const byAuthor = useQuery({ ...catalogQueries.books({ author_id: firstAuthor?.id, per_page: 9 }), enabled: Boolean(firstAuthor?.id) });
  const series = useQuery({ ...catalogQueries.series(book?.series?.id ?? 0), enabled: Boolean(book?.series?.id) });

  useEffect(() => {
    if (book?.id) addRecentlyViewed(book.id);
  }, [book]);

  const notFound = !valid || (query.isError && ApiError.from(query.error).kind === "not_found");
  if (notFound) {
    return (
      <div className="container-shell py-16">
        <EmptyState
          icon={BookX}
          headingLevel="h1"
          title={b.notFound}
          description={b.notFoundLead}
          action={
            <Link to="/books" className={buttonVariants()}>
              {b.browseAll}
            </Link>
          }
        />
      </div>
    );
  }
  if (query.isError && !shown) {
    return (
      <div className="container-shell py-16">
        <ErrorState error={query.error} onRetry={() => query.refetch()} headingLevel="h1" />
      </div>
    );
  }

  const category = book?.categories?.[0];
  const categoryFull = category ? getCategoryHierarchy(category).current : undefined;
  const authors = shown?.authors ?? [];
  const otherByAuthor = (byAuthor.data?.data ?? []).filter((b) => b.id !== bookId).slice(0, 8);
  const otherInSeries = (series.data?.books ?? []).filter((b) => b.id !== bookId);

  return (
    <div className="book-detail-page container-shell pb-24 pt-5 sm:pt-7">
      {/* Back to wherever the reader came from (owner 2026-12-01); straight links open the catalogue instead. */}
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
      <BackButton />
      {/* Phones: the breadcrumb shrinks to its own "Back to …" link, so only the Back button shows there. */}
      <div className="hidden min-w-0 sm:block">
      <Breadcrumb
        items={[
          { label: b.home, to: "/" },
          { label: dict.catalog.title, to: "/books" },
          ...(category ? [{ label: categoryLabel(categoryFull, lang), to: `/categories/${category.slug}` }] : []),
          { label: shown?.title ?? b.book },
        ]}
      />
      </div>
      </div>

      {jsonLdData ? <JsonLd data={jsonLdData} /> : null}

      {!shown ? (
        showSkeleton ? (
          <div className="mt-6">
            <DetailSkeleton />
          </div>
        ) : null
      ) : (
        <article className="detail-product-grid mt-4 grid gap-5 sm:mt-6 sm:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start lg:grid-cols-12 lg:gap-12" aria-labelledby="book-title">
          <div className="detail-stage-cell md:sticky md:top-[calc(var(--header-h)+1rem)] lg:static lg:top-auto lg:col-span-5">
            <BookStage cover={shown.cover_image_url} action={<BookFavorite book={shown} />}>
              <MorphCover layoutId={coverLayoutId(bookId)} className="detail-book-front relative w-full overflow-hidden rounded-[4px] shadow-[0_30px_50px_-24px_rgb(20_16_10/0.6)]">
                <BookCover src={shown.cover_image_url} title={shown.title} alt={b.cover(shown.title ?? "")} eager />
                <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgb(0_0_0/0.22)_0_2%,rgb(255_255_255/0.18)_3%,transparent_8%),linear-gradient(120deg,rgb(255_255_255/0.14),transparent_45%)]" aria-hidden="true" />
              </MorphCover>
            </BookStage>
          </div>

          <div className="detail-product-info grid min-w-0 content-start gap-6 lg:col-span-7">
            <header className="detail-title-block grid gap-4">
              <div className="detail-book-context flex flex-wrap items-center gap-x-4 gap-y-2">
              {book?.series ? <Link to={`/series/${book.series.id}`} className="detail-series-link w-fit text-xs font-medium text-muted-foreground transition-colors hover:text-primary">{book.series.order ? b.bookInSeries(book.series.order) : b.partOf}{" "}{book.series.name}</Link> : null}
              {book?.categories?.length ? (
                <div className="rise" style={{ "--i": 0 } as React.CSSProperties}>
                <p className="detail-category-tags flex flex-wrap gap-2 text-xs font-semibold text-primary">
                  {book.categories.filter((c) => !c.id || !book.categories!.some((child) => child.id !== c.id && getCategoryHierarchy(child).parent?.id === c.id)).map((c) => {
                    const { parent, current } = getCategoryHierarchy(c);
                    return (
                      <span key={c.id ?? c.slug} className="inline-flex items-center rounded-full border border-border bg-card/70 px-3">
                        {parent ? (
                          <>
                            <Link to={`/categories/${parent.slug}`} className="inline-flex min-h-9 items-center underline-offset-4 hover:underline">
                              {categoryLabel(parent, lang)}
                            </Link>
                            <span className="mx-1.5 opacity-60" aria-hidden="true">›</span>
                          </>
                        ) : null}
                        <Link to={`/categories/${c.slug}`} className="inline-flex min-h-9 items-center underline-offset-4 hover:underline">
                          {categoryLabel(current, lang)}
                        </Link>
                      </span>
                    );
                  })}
                </p>
                </div>
              ) : null}
              </div>
              <div className="rise pb-1" style={{ "--i": 1 } as React.CSSProperties}>
                <h1 id="book-title" className="text-balance font-display text-[clamp(2rem,3.4vw,3.35rem)] leading-[1.09] tracking-[-0.035em]">
                  {shown.title}
                </h1>
              </div>
              {authors.length ? (
                <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
                <p className="text-base leading-relaxed text-muted-foreground">
                  {b.by}{" "}
                  {authors.map((a, i) => (
                    <span key={a.id}>
                      {i > 0 ? ", " : null}
                      <Link to={`/authors/${a.id}`} className="inline-block py-1 font-semibold text-foreground underline-offset-4 hover:underline">
                        {a.name}
                      </Link>
                    </span>
                  ))}
                </p>
                </div>
              ) : null}
              <div className="rise" style={{ "--i": 3 } as React.CSSProperties}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <StarRating value={shown.rating_avg} count={shown.review_count} />
              </div>
              </div>
            </header>

            {/* The buy box (pages/catalogue.md): formats, price, stock and selling facts, the one vermilion CTA and the
                promises, on one card on the paper. */}
            {book ? (
              <div className="detail-buy-card">
                <Purchase key={book.id} book={book} />
              </div>
            ) : (
              <Skeleton className="h-56 w-full rounded-2xl" aria-hidden="true" />
            )}
          </div>
        </article>
      )}

      {book && series.data && series.data.books && series.data.books.length > 0 ? (
        <VolumePicker currentBookId={book.id ?? 0} series={series.data} className="detail-volume-picker mt-12" />
      ) : null}

      {book ? (
        <Tabs defaultValue={hash === "#your-review" || hash === "#reviews" ? "reviews" : "description"} className="detail-content-tabs mt-12 sm:mt-16">
          <TabsList aria-label={b.about}>
            <TabsTrigger value="description">{dict.bookDetail.description}</TabsTrigger>
            <TabsTrigger value="details">{dict.bookDetail.details}</TabsTrigger>
            <TabsTrigger value="reviews">
              {dict.bookDetail.reviews}{book.review_count ? <span className="rounded-full bg-lapis-tint px-2 py-0.5 text-xs tabular-nums text-primary">{book.review_count}</span> : null}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="description">
            <div className="detail-story grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div><p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{dict.bookDetail.description}</p><h2 className="font-display text-[clamp(1.6rem,2.5vw,2.2rem)] leading-tight tracking-tight">{b.about}</h2></div>
              <div>
                <div className={cn("detail-story-text max-w-[65ch] whitespace-pre-line text-foreground", (book.description?.length ?? 0) > 160 && "has-dropcap")}>{book.description || b.noDescription}</div>
                <dl className="detail-story-facts grid grid-cols-1 sm:grid-cols-3">
                  <div><dt><Globe aria-hidden="true" />{b.language}</dt><dd>{displayLanguage(book.language, locale, dict.browse.languages)}</dd></div>
                  {book.page_count ? <div><dt><BookOpen aria-hidden="true" />{b.pages}</dt><dd>{book.page_count}</dd></div> : null}
                  {book.publisher ? <div><dt><Building2 aria-hidden="true" />{b.publisher}</dt><dd>{book.publisher.name}</dd></div> : null}
                </dl>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="details">
            <dl className="detail-specifications text-[15px]">
              <Detail label={b.authors}>{authors.map((a) => a.name).join(", ")}</Detail>
              <Detail label={b.publisher}>
                {book.publisher ? (
                  <Link to={`/publishers/${book.publisher.id}`} className="underline-offset-4 hover:underline">
                    {book.publisher.name}
                  </Link>
                ) : null}
              </Detail>
              <Detail label={b.categories}>
                {book.categories?.length ? (
                  <ul className="flex flex-wrap gap-x-3 gap-y-1">
                    {book.categories.map((c) => {
                      const { parent, current } = getCategoryHierarchy(c);
                      return (
                        <li key={c.id ?? c.slug}>
                          {parent ? (
                            <>
                              <Link to={`/categories/${parent.slug}`} className="underline-offset-4 hover:underline">
                                {categoryLabel(parent, lang)}
                              </Link>
                              <span className="mx-1 text-muted-foreground" aria-hidden="true">›</span>
                            </>
                          ) : null}
                          <Link to={`/categories/${c.slug}`} className="underline-offset-4 hover:underline">
                            {categoryLabel(current, lang)}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </Detail>
              <Detail label={b.readerAge}>
                {book.age_min !== null && book.age_min !== undefined ? (
                  <Link to={`/books?age=${book.age_min}`} className="underline-offset-4 hover:underline">
                    {book.age_max && book.age_max !== book.age_min ? `${book.age_min}–${book.age_max}` : `${book.age_min}+`}
                  </Link>
                ) : null}
              </Detail>
              <Detail label={b.schoolGrade}>
                {book.school_grade ? (
                  <Link to={`/books?school_grade=${book.school_grade}`} className="underline-offset-4 hover:underline">
                    {dict.catalogFilters.gradeN(book.school_grade)}
                  </Link>
                ) : null}
              </Detail>
              <Detail label={b.level}>
                {book.level ? (
                  <Link to={`/books?level=${book.level}`} className="underline-offset-4 hover:underline">
                    {dict.catalogFilters.levelN(book.level)}
                  </Link>
                ) : null}
              </Detail>
              <Detail label={b.published}>{book.publish_date ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(book.publish_date)) : null}</Detail>
              <Detail label={b.language}>{displayLanguage(book.language, locale, dict.browse.languages)}</Detail>
              <Detail label={b.pages}>{book.page_count ? book.page_count.toLocaleString("en-US") : null}</Detail>
              <Detail label={b.formats}>{(book.variants ?? []).map((v) => formatName(dict, v.format)).join(", ")}</Detail>
              <Detail label={b.isbn}>
                {(book.variants ?? []).filter((v) => v.isbn).length ? (
                  <ul>
                    {(book.variants ?? []).filter((v) => v.isbn).map((v) => (
                      <li key={v.id} className="tabular-nums">
                        {v.isbn} <span className="text-muted-foreground">({formatName(dict, v.format)})</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Detail>
            </dl>
          </TabsContent>
          <TabsContent value="reviews">
            <div className="grid gap-10">
              <YourReview bookId={book.id!} />
              <ReviewsSection bookId={book.id!} />
            </div>
          </TabsContent>
        </Tabs>
      ) : null}

      {/* The shelves below stay mounted (their lists load alongside the book) but hidden until the book is shown:
          otherwise their skeletons sit at the top of the empty page and jump down when the book arrives. */}
      <div className="detail-related-shelves mt-16 grid gap-14" hidden={!book}>
        {book?.series && otherInSeries.length ? (
          <BookShelf id="series" eyebrow={b.theSeries} title={book.series.name ?? b.inThisSeries} books={otherInSeries} seeAllHref={`/series/${book.series.id}`} seeAllLabel={b.wholeSeries} />
        ) : null}
        {firstAuthor ? (
          <BookShelf
            id="by-author"
            eyebrow={b.sameAuthor}
            title={b.moreBy(firstAuthor.name ?? "")}
            books={otherByAuthor}
            loading={byAuthor.isPending}
            seeAllHref={`/authors/${firstAuthor.id}`}
            seeAllLabel={b.aboutAuthor}
          />
        ) : null}
        {valid ? (
          <SimilarBooks
            bookId={bookId}
            alreadyShown={[...(book?.series ? otherInSeries : []), ...(firstAuthor ? otherByAuthor : [])]}
            othersLoading={
              query.isPending || (Boolean(book?.series?.id) && series.isPending) || (Boolean(firstAuthor?.id) && byAuthor.isPending)
            }
          />
        ) : null}
        <BookShelf
          id="recent"
          eyebrow={b.yourHistory}
          title={b.recentlyViewed}
          books={recentOthers}
          action={
            <Button variant="ghost" size="sm" onClick={clearRecentlyViewed}>
              {b.clearHistory}
            </Button>
          }
        />
      </div>
    </div>
  );
}
