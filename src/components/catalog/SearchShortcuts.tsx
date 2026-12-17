import { useQuery } from "@tanstack/react-query";
import { Layers, PenLine, Tag, TrendingUp, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { catalogQueries } from "@/api/endpoints/catalog";
import { useT } from "@/i18n";

const MAX = 4;
const chip =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Shortcut = { key: string; to: string; label: string; Icon: LucideIcon };

/*
 * Under the search results (pages/catalogue-v2.md §3): links to the author, series or category the words matched,
 * from GET /search/suggest (usually cached by the header box). With no results, trending searches instead, so the
 * page is never a dead end. An API without /search/suggest shows nothing here.
 */
export function SearchShortcuts({ q, empty }: { q: string; empty: boolean }) {
  const { dict } = useT();
  const c = dict.catalogue;
  const term = q.trim();
  const matched = useQuery({ ...catalogQueries.suggest(term), enabled: term.length >= 2 });
  const idle = useQuery({ ...catalogQueries.suggest(""), enabled: empty });

  const shortcuts: Shortcut[] = matched.isSuccess
    ? [
        ...matched.data.authors.map((a) => ({ key: `a${a.id}`, to: `/authors/${a.id}`, label: a.name, Icon: PenLine })),
        ...matched.data.series.map((s) => ({ key: `s${s.id}`, to: `/series/${s.id}`, label: s.name, Icon: Layers })),
        ...matched.data.categories.map((cat) => ({ key: `c${cat.id}`, to: `/categories/${cat.slug}`, label: cat.name, Icon: Tag })),
      ].slice(0, MAX)
    : [];
  const trending = empty && idle.isSuccess ? idle.data.trending.filter((t) => t !== term.toLowerCase()).slice(0, 6) : [];

  if (shortcuts.length > 0) {
    return (
      <nav aria-label={c.goTo} className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-muted-foreground">{c.goTo}</span>
        {shortcuts.map(({ key, to, label, Icon }) => (
          <Link key={key} to={to} className={chip}>
            <Icon className="size-4 text-primary" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    );
  }
  if (trending.length > 0) {
    return (
      <nav aria-label={c.alsoSearched} className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <TrendingUp className="size-4" aria-hidden="true" />
          {c.alsoSearched}
        </span>
        {trending.map((t) => (
          <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className={chip}>
            {t}
          </Link>
        ))}
      </nav>
    );
  }
  return null;
}
