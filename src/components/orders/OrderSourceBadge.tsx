import { Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n";

/** Marks an order placed in the Bookly Telegram bot (website orders get no badge). Icon and text, never colour alone. */
export function OrderSourceBadge({
  source,
  className,
}: {
  source: string | null | undefined;
  className?: string;
}) {
  const { dict } = useT();
  if (source !== "telegram") return null;
  return (
    <Badge tone="neutral" shape="tint" size="sm" className={className}>
      <Send className="size-3.5" aria-hidden="true" />
      {dict.ordersList.telegram}
    </Badge>
  );
}
