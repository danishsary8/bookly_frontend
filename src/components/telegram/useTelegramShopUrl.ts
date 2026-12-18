import { useQuery } from "@tanstack/react-query";
import { shopFeaturesQuery } from "@/api/endpoints/credit";

/** https://t.me/<bot> when the shop runs its Telegram bot, else null. */
export function useTelegramShopUrl(): string | null {
  const features = useQuery(shopFeaturesQuery());
  const bot = features.data?.telegram_bot;
  return bot ? `https://t.me/${bot}` : null;
}
