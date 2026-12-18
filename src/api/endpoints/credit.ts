import { queryOptions } from "@tanstack/react-query";
import { api } from "../client";
import type { components } from "../schema";

export type ReferralSummary = components["schemas"]["ReferralSummary"];
/** `telegram_bot`: the Bookly bot's @username (no "@") for "Shop on Telegram" links, or null when the bot is off. */
export interface ShopFeatures {
  referrals: boolean;
  telegram_bot: string | null;
}

const BOT_USERNAME = /^[A-Za-z0-9_]{5,32}$/;

export const creditApi = {
  features: () =>
    api
      .get<{ data: Partial<ShopFeatures> }>("/shop/features")
      .then((r): ShopFeatures => {
        const bot = r?.data?.telegram_bot;
        return {
          referrals: r?.data?.referrals === true,
          telegram_bot:
            typeof bot === "string" && BOT_USERNAME.test(bot) ? bot : null,
        };
      }),
  referrals: (device: string | undefined, page = 1) =>
    api
      .get<{
        data: ReferralSummary;
      }>("/me/referrals", { headers: device ? { "X-Bookly-Device": device } : {}, params: { page } })
      .then((r) => r.data),
};
export const shopFeaturesQuery = () =>
  queryOptions({
    queryKey: ["shop-features"],
    queryFn: creditApi.features,
    staleTime: 60_000,
    retry: false,
  });
