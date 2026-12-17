import { Ban, Compass, Layers, PenLine, ShoppingBag, Sparkles, Tag, TrendingUp, type LucideIcon } from "lucide-react";
import { useT, type Translations } from "@/i18n";
import { cn } from "@/lib/utils";

/*
 * MASTER §6.3: badges that differ by *form*, not just colour: a notched tag (Sale),
 * a square block (New), a tinted chip with a 3-segment meter (Low stock) and a
 * dashed outline (Out of stock). Each always carries an icon and written text.
 */

/** A dictionary word inside the badges (they are plain arrow components). */
function Word({ pick }: { pick: (dict: Translations) => string }) {
  const { dict } = useT();
  return <>{pick(dict)}</>;
}

const base = "inline-flex h-6 items-center gap-1.5 whitespace-nowrap px-2 text-xs font-bold uppercase leading-none tracking-[0.12em]";

export const SaleBadge = ({ label, className }: { label?: string; className?: string }) => (
  <span className={cn(base, "rounded-r-md bg-accent pl-3.5 text-accent-foreground [clip-path:polygon(8px_0,100%_0,100%_100%,8px_100%,0_50%)]", className)}>
    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
    {label ?? <Word pick={(d) => d.cards.sale} />}
  </span>
);

export const NewBadge = ({ className }: { className?: string }) => (
  <span className={cn(base, "rounded-none bg-primary text-primary-foreground", className)}>
    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
    <Word pick={(d) => d.cards.new} />
  </span>
);

export const LowStockBadge = ({ remaining, className }: { remaining: number; className?: string }) => (
  <span className={cn(base, "rounded-md bg-warning-tint text-warning", className)}>
    <span className="inline-flex gap-0.5" aria-hidden="true">
      <i className="block h-2.5 w-1 rounded-[1px] bg-current" />
      <i className="block h-2.5 w-1 rounded-[1px] bg-current opacity-30" />
      <i className="block h-2.5 w-1 rounded-[1px] bg-current opacity-30" />
    </span>
    <Word pick={(d) => d.cards.onlyLeft(remaining)} />
  </span>
);

export const OutOfStockBadge = ({ className }: { className?: string }) => (
  <span className={cn(base, "rounded-md border-[1.5px] border-dashed border-muted-foreground text-muted-foreground", className)}>
    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
    <Word pick={(d) => d.cards.outOfStock} />
  </span>
);

type ReasonWord = "similarTheme" | "reasonSeries" | "reasonAlsoBought" | "reasonSameAuthor" | "reasonSameCategory" | "reasonPopular";

/** Why a related book is listed (GET /books/{id}/related `recommendation_reason`). */
const REASONS: Record<string, { icon: LucideIcon; word: ReasonWord }> = {
  similar: { icon: Compass, word: "similarTheme" },
  series: { icon: Layers, word: "reasonSeries" },
  also_bought: { icon: ShoppingBag, word: "reasonAlsoBought" },
  same_author: { icon: PenLine, word: "reasonSameAuthor" },
  same_category: { icon: Tag, word: "reasonSameCategory" },
  popular: { icon: TrendingUp, word: "reasonPopular" },
};

/** Small chip on related-book cards; renders nothing for a reason it does not know. */
export const ReasonBadge = ({ reason, className }: { reason: string | null | undefined; className?: string }) => {
  const known = reason ? REASONS[reason] : undefined;
  if (!known) return null;
  const Icon = known.icon;
  return (
    <span
      data-reason={reason}
      className={cn(
        "inline-flex h-5.5 items-center gap-1.5 whitespace-nowrap rounded-md bg-secondary px-2 text-[11px] font-semibold text-secondary-foreground shadow-xs border border-border/50",
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
      <Word pick={(d) => d.cards[known.word]} />
    </span>
  );
};

const LOW_STOCK_THRESHOLD = 5;

/** Stock badge for a known stock number; renders nothing when comfortably in stock. */
export const StockBadge = ({ stock, className }: { stock: number | undefined; className?: string }) => {
  if (stock === undefined || !Number.isFinite(stock)) return null;
  if (stock <= 0) return <OutOfStockBadge className={className} />;
  if (stock <= LOW_STOCK_THRESHOLD) return <LowStockBadge remaining={stock} className={className} />;
  return null;
};
