import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, Layers, Search, SpellCheck, Tag, TrendingUp, UserRound, X, type LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { catalogQueries } from "@/api/endpoints/catalog";
import type { BookCard, SearchSuggestions } from "@/api/types";
import { CoverThumb } from "@/components/CoverThumb";
import { SkeletonRow } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import useSkeletonVisible from "@/hooks/useSkeletonVisible";
import { highlightParts } from "@/lib/highlight";
import { categoryLabel } from "@/lib/categoryLabel";
import { cn } from "@/lib/utils";
import { searchPath } from "./nav";
import { formatMoney, useCurrency } from "@/stores/currency";
import { SNAP_READY, SnapFieldButton } from "@/features/snap/SnapMenu";
import { addRecentSearch, clearRecentSearches, removeRecentSearch, useRecentSearches } from "@/stores/recentSearches";
import { useT } from "@/i18n";

/*
 * MASTER §6.20 header live search, an ARIA 1.2 combobox:
 * - 250ms debounce, at least 2 characters. GET /search/suggest gives grouped options (pages/header.md "Search
 *   suggestions"): "Did you mean …?" first, then Books, Authors, Categories, Series, then "See all results". An API
 *   without /search/suggest falls back to up to 6 books from GET /books.
 * - The empty, focused box shows recent searches, then trending searches and popular categories.
 * - ↑/↓ move through the options (aria-activedescendant keeps focus in the field),
 *   Enter opens the active option or, with none, the full results page.
 * - The lens at the end of the field searches by photo (pages/header.md "Search by photo").
 * - Esc clears the field, a second Esc closes; "/" anywhere focuses the header field.
 */

const MIN_QUERY = 2;
const LIMIT = 6;

/** One row of the flat option list (↑/↓ move through all groups in this order). */
type Option =
  | { kind: "book"; key: string; to: string; book: BookCard }
  | {
      kind: "author" | "category" | "series";
      key: string;
      to: string;
      label: string;
      detail?: string;
    }
  | {
      kind: "didYouMean";
      key: string;
      to: string;
      label: string;
      search: string;
    }
  | { kind: "seeAll"; key: string; to: string; search: string };

const GROUP_ICONS: Record<"author" | "category" | "series", LucideIcon> = {
  author: UserRound,
  category: Tag,
  series: Layers,
};

function buildOptions(s: SearchSuggestions | undefined, books: BookCard[], query: string, authorBooks: (n: number) => string, lang: string): Option[] {
  const options: Option[] = [];
  if (s?.did_you_mean)
    options.push({
      kind: "didYouMean",
      key: "dym",
      to: searchPath(s.did_you_mean),
      label: s.did_you_mean,
      search: s.did_you_mean,
    });
  for (const book of books)
    if (book.id)
      options.push({
        kind: "book",
        key: `b${book.id}`,
        to: `/books/${book.id}`,
        book,
      });
  for (const a of s?.authors ?? [])
    options.push({
      kind: "author",
      key: `a${a.id}`,
      to: `/authors/${a.id}`,
      label: a.name,
      detail: authorBooks(a.books_count),
    });
  for (const c of s?.categories ?? [])
    options.push({
      kind: "category",
      key: `c${c.id}`,
      to: `/categories/${c.slug}`,
      label: categoryLabel(c, lang),
    });
  for (const x of s?.series ?? [])
    options.push({
      kind: "series",
      key: `s${x.id}`,
      to: `/series/${x.id}`,
      label: x.name,
    });
  options.push({
    kind: "seeAll",
    key: "all",
    to: searchPath(query),
    search: query,
  });
  return options;
}

type LiveSearchProps = {
  id: string;
  /** The header field listens for the "/" shortcut; the mobile-menu one doesn't. */
  shortcut?: boolean;
  /** Called after navigating, e.g. to close the mobile menu. */
  onNavigate?: () => void;
  className?: string;
  inputClassName?: string;
};

export function LiveSearch({ id, shortcut = false, onNavigate, className, inputClassName }: LiveSearchProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const currency = useCurrency();
  const { dict, lang } = useT();
  const listboxId = `${id}-results`;
  const optionId = (index: number) => `${id}-option-${index}`;
  const hintId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const term = useDebouncedValue(query.trim(), 250);
  const enabled = term.length >= MIN_QUERY;
  // Keyed by term: a slow answer for an older term never shows under a newer one.
  const suggest = useQuery({
    ...catalogQueries.suggest(term),
    enabled,
    placeholderData: undefined,
  });
  // Older API without /search/suggest: the plain book search, as before.
  const fallback = useQuery({
    ...catalogQueries.books({ q: term, sort: "relevance", per_page: LIMIT }),
    enabled: enabled && suggest.isError,
    placeholderData: undefined,
    staleTime: 60_000,
  });
  const results = suggest.isError ? fallback : suggest;
  const books: BookCard[] = !enabled ? [] : suggest.isError ? (fallback.data?.data ?? []) : (suggest.data?.books ?? []);
  const total = suggest.isError ? (fallback.data?.meta?.total ?? books.length) : null;
  const options = enabled && results.isSuccess ? buildOptions(suggest.isError ? undefined : suggest.data, books, query.trim(), dict.shell.authorBooks, lang) : [];
  const matchCount = options.filter((o) => o.kind !== "seeAll" && o.kind !== "didYouMean").length;
  const waiting =
    query.trim().length >= MIN_QUERY && (query.trim() !== term || results.isFetching || (suggest.isError && !fallback.isFetched)) && matchCount === 0;
  const showSkeleton = useSkeletonVisible(waiting);
  const recentSearches = useRecentSearches();
  const expanded = open && query.trim().length >= MIN_QUERY;
  const idle = useQuery({
    ...catalogQueries.suggest(""),
    enabled: open && query.trim().length < MIN_QUERY,
    staleTime: 10 * 60_000,
  });
  const trending = idle.data?.trending ?? [];
  const popular = idle.data?.categories ?? [];
  const showRecent = open && query.trim().length < MIN_QUERY && (recentSearches.length > 0 || trending.length > 0 || popular.length > 0);
  const optionCount = waiting ? 0 : Math.max(options.length, 1); // always at least "See all results"

  // Close when the route changes (a result was opened) and on a click outside.
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!expanded && !showRecent) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [expanded, showRecent]);

  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  const go = (to: string) => {
    setOpen(false);
    setActive(-1);
    navigate(to);
    onNavigate?.();
  };

  const choose = (option: Option) => {
    if (option.kind === "seeAll" || option.kind === "didYouMean") addRecentSearch(option.search);
    go(option.to);
  };

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    const option = active >= 0 ? options[active] : undefined;
    if (option) return choose(option);
    addRecentSearch(q);
    go(searchPath(q));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        if (!expanded) return setOpen(true);
        event.preventDefault();
        if (optionCount > 0) setActive((i) => (i + 1) % optionCount);
        break;
      case "ArrowUp":
        if (!expanded) return;
        event.preventDefault();
        if (optionCount > 0) setActive((i) => (i <= 0 ? optionCount - 1 : i - 1));
        break;
      case "Enter":
        event.preventDefault();
        submit();
        break;
      case "Escape":
        if (expanded || showRecent) {
          event.preventDefault();
          setOpen(false);
          setActive(-1);
        } else if (query) {
          event.preventDefault();
          setQuery("");
        }
        break;
    }
  };

  return (
    <div ref={rootRef} role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {dict.nav.search}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        aria-describedby={shortcut ? hintId : undefined}
        placeholder={dict.nav.searchPlaceholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={cn(
          "h-11 w-full rounded-md border border-input bg-card pl-10 text-base text-foreground text-ellipsis placeholder:text-muted-foreground/80",
          SNAP_READY ? (query ? "pr-[5.75rem]" : "pr-14 lg:pr-20") : "pr-11",
          "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          inputClassName,
        )}
      />
      {shortcut ? (
        <>
          <span id={hintId} className="sr-only">
            {dict.shell.slashHint}
          </span>
          {query ? null : (
            <kbd
              aria-hidden="true"
              className={cn("pointer-events-none absolute top-1/2 hidden -translate-y-1/2 rounded border border-border px-1.5 font-sans text-xs text-muted-foreground lg:block", SNAP_READY ? "right-14" : "right-3")}
            >
              /
            </kbd>
          )}
        </>
      ) : null}
      {query ? (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          aria-label={dict.shell.clearSearch}
          className={cn("absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring", SNAP_READY ? "right-12" : "right-0")}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <SnapFieldButton onOpen={() => setOpen(false)} onNavigate={onNavigate} />

      {showRecent ? (
        <div
          className="ui-pop absolute inset-x-0 top-[calc(100%+6px)] z-(--z-popover) min-w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-overlay"
          data-state="open"
        >
          {recentSearches.length > 0 ? (
            <>
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {dict.search.recentSearches}
                </span>
                <button type="button" onClick={() => clearRecentSearches()} className="text-xs font-semibold text-primary underline-offset-4 hover:underline">
                  {dict.search.clearRecent}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-full border border-border bg-surface-2/60 text-sm text-foreground transition-colors hover:border-primary/40 hover:bg-lapis-tint/40"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(item);
                        addRecentSearch(item);
                        go(searchPath(item));
                      }}
                      className="px-3 py-1 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-l-full"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      aria-label={`${dict.shell.clearSearch}: ${item}`}
                      onClick={() => removeRecentSearch(item)}
                      className="grid size-7 place-items-center rounded-r-full pr-1 text-muted-foreground hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            </>
          ) : null}
          <ChipGroup
            icon={TrendingUp}
            label={dict.shell.trending}
            items={trending.map((t) => ({
              key: t,
              label: t,
              onClick: () => {
                setQuery(t);
                addRecentSearch(t);
                go(searchPath(t));
              },
            }))}
          />
          <ChipGroup
            icon={Tag}
            label={dict.shell.popularCategories}
            items={popular.map((c) => ({
              key: String(c.id),
              label: categoryLabel(c, lang),
              onClick: () => go(`/categories/${c.slug}`),
            }))}
          />
        </div>
      ) : null}

      {expanded ? (
        <div
          className="ui-pop absolute inset-x-0 top-[calc(100%+6px)] z-(--z-popover) min-w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-overlay"
          data-state="open"
        >
          {!waiting && results.isError ? (
            <div role="alert" className="px-4 py-3 text-sm text-muted-foreground">
              {dict.shell.searchDown}{" "}
              <button type="button" onClick={() => results.refetch()} className="font-semibold text-primary underline-offset-4 hover:underline">
                {dict.ui.tryAgain}
              </button>
            </div>
          ) : null}
          <div id={listboxId} role="listbox" aria-label={dict.shell.suggestions} className="max-h-[min(28rem,70dvh)] overflow-y-auto p-1.5">
            {showSkeleton ? (
              <div role="option" aria-disabled="true" aria-selected="false" className="grid gap-3 p-2">
                <span className="sr-only">{dict.shell.searching}</span>
                <SkeletonRow className="[&>div:first-child]:h-12 [&>div:first-child]:w-8" />
                <SkeletonRow className="[&>div:first-child]:h-12 [&>div:first-child]:w-8" />
                <SkeletonRow className="[&>div:first-child]:h-12 [&>div:first-child]:w-8" />
              </div>
            ) : null}

            {!waiting && !results.isError && enabled && results.isSuccess && matchCount === 0 ? (
              <div role="option" aria-disabled="true" aria-selected="false" className="px-3 py-3 text-sm text-muted-foreground">
                {dict.shell.noMatch(term)}
              </div>
            ) : null}

            {waiting
              ? null
              : groupOptions(options).map((group) => {
                  const label =
                    group.kind === "book"
                      ? dict.shell.groupBooks
                      : group.kind === "author"
                        ? dict.shell.groupAuthors
                        : group.kind === "category"
                          ? dict.shell.groupCategories
                          : group.kind === "series"
                            ? dict.shell.groupSeries
                            : undefined;
                  const rows = group.items.map(({ option, index }) => (
                    <div
                      key={option.key}
                      id={optionId(index)}
                      role="option"
                      aria-selected={active === index}
                      onPointerMove={() => setActive(index)}
                      onClick={() => choose(option)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2",
                        option.kind === "seeAll" && "mt-1 justify-between border-t border-border px-3 py-3 text-sm font-semibold text-primary",
                        active === index && "bg-secondary",
                      )}
                    >
                      <OptionBody
                        option={option}
                        term={term}
                        currency={currency}
                        seeAll={dict.shell.seeAll(total && total > LIMIT ? total : null, query.trim())}
                        didYouMean={dict.shell.didYouMean}
                      />
                    </div>
                  ));
                  if (!label) return rows;
                  const headingId = `${id}-group-${group.kind}`;
                  return (
                    <div key={group.kind} role="group" aria-labelledby={headingId} className="pt-1 first:pt-0">
                      <div
                        id={headingId}
                        role="presentation"
                        className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground"
                      >
                        {label}
                      </div>
                      {rows}
                    </div>
                  );
                })}
          </div>
        </div>
      ) : null}
      <p className="sr-only" role="status" aria-live="polite">
        {expanded && !waiting && enabled && results.isSuccess ? `${matchCount} suggestions` : ""}
      </p>
    </div>
  );
}

function Highlighted({ text, term }: { text: string; term: string }) {
  return highlightParts(text, term).map((part, i) =>
    part.match ? (
      <mark key={i} className="bg-transparent font-semibold text-foreground">
        {part.text}
      </mark>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

type Grouped = {
  kind: Option["kind"];
  items: Array<{ option: Option; index: number }>;
};

/** Consecutive options of one kind form a group (options are already in group order). */
function groupOptions(options: Option[]): Grouped[] {
  const groups: Grouped[] = [];
  options.forEach((option, index) => {
    const last = groups.at(-1);
    if (last && last.kind === option.kind) last.items.push({ option, index });
    else groups.push({ kind: option.kind, items: [{ option, index }] });
  });
  return groups;
}

function OptionBody({
  option,
  term,
  currency,
  seeAll,
  didYouMean,
}: {
  option: Option;
  term: string;
  currency: ReturnType<typeof useCurrency>;
  seeAll: string;
  didYouMean: string;
}) {
  switch (option.kind) {
    case "book": {
      const { book } = option;
      return (
        <>
          <CoverThumb src={book.cover_image_url} className="h-12 w-8" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] text-foreground">
              <Highlighted text={book.title ?? ""} term={term} />
            </span>
            <span className="block truncate text-sm text-muted-foreground">
              {/* Search also matches author names, so bold them too: "austen" shows why Emma is listed. */}
              <Highlighted text={(book.authors ?? []).map((a) => a.name).join(", ")} term={term} />
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{formatMoney(book.price_from_usd, book.price_from_khr, currency)}</span>
        </>
      );
    }
    case "didYouMean":
      return (
        <>
          <SpellCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[15px]">
            {didYouMean} <span className="font-semibold text-primary">{option.label}</span>?
          </span>
        </>
      );
    case "seeAll":
      return (
        <>
          <span className="truncate">{seeAll}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </>
      );
    default: {
      const Icon = GROUP_ICONS[option.kind];
      return (
        <>
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-muted-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] text-foreground">
              <Highlighted text={option.label} term={term} />
            </span>
            {option.detail ? <span className="block truncate text-sm text-muted-foreground">{option.detail}</span> : null}
          </span>
        </>
      );
    }
  }
}

function ChipGroup({ icon: Icon, label, items }: { icon: LucideIcon; label: string; items: Array<{ key: string; label: string; onClick: () => void }> }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-3 first:mt-0">
      <span className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5" aria-hidden="true" />
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className="rounded-full border border-border bg-surface-2/60 px-3 py-1 text-sm font-medium text-foreground outline-none transition-colors hover:border-primary/40 hover:bg-lapis-tint/40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
