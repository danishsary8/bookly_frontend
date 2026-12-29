import { LOCALES, type Language } from "@/i18n";

export type DeliveryEstimate = {
  days_min?: number;
  days_max?: number;
  delivery_time_en?: string;
  delivery_time_km?: string;
  delivery_time_zh?: string;
  earliest_date?: string;
  latest_date?: string;
  formatted?: string;
};

// "2026-12-13" as a local calendar day (no time zone shift).
const day = (value?: string): Date | null => {
  if (!value) return null;
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
};

// Khmer first, British English where a browser has no Khmer calendar data (same fallback as the rest of the app).
const chineseDay = new Intl.DateTimeFormat(LOCALES["zh-CN"], { day: "numeric", month: "short" });
const khmerDay = new Intl.DateTimeFormat(LOCALES.km, { weekday: "short", day: "numeric", month: "short" });

/*
 * The API's `formatted` sentence is English only ("Same day or next day (Sun, 13 Dec – Mon, 14 Dec)").
 * In Khmer and Simplified Chinese, build the same sentence from the localized delivery time and dates.
 */
export const deliveryEstimateText = (estimate: DeliveryEstimate | null | undefined, lang: Language): string => {
  if (!estimate) return "";
  const english = estimate.formatted ?? estimate.delivery_time_en ?? "";
  if (lang === "zh-CN") {
    const earliest = day(estimate.earliest_date);
    const latest = day(estimate.latest_date);
    if (!earliest) return estimate.delivery_time_zh ?? english;
    const dates =
      latest && latest.getTime() !== earliest.getTime()
        ? `${chineseDay.format(earliest)}至${chineseDay.format(latest)}`
        : chineseDay.format(earliest);
    return estimate.delivery_time_zh ? `${estimate.delivery_time_zh}（${dates}）` : dates;
  }
  if (lang !== "km" || !estimate.delivery_time_km) return english;
  const earliest = day(estimate.earliest_date);
  const latest = day(estimate.latest_date);
  if (!earliest) return estimate.delivery_time_km;
  const dates =
    latest && latest.getTime() !== earliest.getTime()
      ? `${khmerDay.format(earliest)} – ${khmerDay.format(latest)}`
      : khmerDay.format(earliest);
  return `${estimate.delivery_time_km} (${dates})`;
};
