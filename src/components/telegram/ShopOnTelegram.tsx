import { ArrowUpRight, Send } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useTelegramShopUrl } from "./useTelegramShopUrl";

/** Footer contact line: "Shop on Telegram". */
export function ShopOnTelegramLink({ className }: { className?: string }) {
  const { dict } = useT();
  const url = useTelegramShopUrl();
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      <Send className="size-4" aria-hidden="true" />
      <span>{dict.telegramShop.title}</span>
      <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </a>
  );
}

/** Account overview card: what the bot does, and a button to open it. */
export function ShopOnTelegramCard() {
  const { dict } = useT();
  const t = dict.telegramShop;
  const url = useTelegramShopUrl();
  if (!url) return null;
  return (
    <section
      aria-labelledby="shop-on-telegram"
      className="account-recent-card flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5"
    >
      <span className="account-recent-icon" aria-hidden="true">
        <Send className="size-4" />
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <h2
          id="shop-on-telegram"
          className="text-[15.5px] font-bold tracking-tight text-foreground"
        >
          {t.title}
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {t.lead}
        </p>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          buttonVariants({ variant: "default", size: "sm" }),
          "rounded-full px-4",
        )}
      >
        {t.open} <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </a>
    </section>
  );
}
