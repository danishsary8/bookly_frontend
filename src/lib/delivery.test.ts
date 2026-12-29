import { describe, expect, it } from "vitest";
import { deliveryEstimateText } from "./delivery";

const range = {
  days_min: 0,
  days_max: 1,
  delivery_time_en: "Same day or next day",
  delivery_time_km: "ថ្ងៃដដែល ឬថ្ងៃបន្ទាប់",
  earliest_date: "2026-12-13",
  latest_date: "2026-12-14",
  formatted: "Same day or next day (Sun, 13 Dec – Mon, 14 Dec)",
};

describe("deliveryEstimateText", () => {
  it("keeps the API's English sentence in English", () => {
    expect(deliveryEstimateText(range, "en")).toBe("Same day or next day (Sun, 13 Dec – Mon, 14 Dec)");
  });

  it("builds the sentence in Khmer from the Khmer time and the dates", () => {
    const text = deliveryEstimateText(range, "km");
    expect(text.startsWith("ថ្ងៃដដែល ឬថ្ងៃបន្ទាប់ (")).toBe(true);
    expect(text).not.toMatch(/Same day|Sun|Mon|Dec/);
    expect(text).toMatch(/13.*–.*14/);
  });

  it("shows one date when the earliest and latest day are the same", () => {
    const text = deliveryEstimateText({ ...range, days_max: 0, latest_date: "2026-12-13" }, "km");
    expect(text).not.toContain("–");
    expect(text).toMatch(/13/);
  });

  it("falls back to the English sentence when the Khmer time is missing, and to nothing without an estimate", () => {
    expect(deliveryEstimateText({ ...range, delivery_time_km: undefined }, "km")).toBe(range.formatted);
    expect(deliveryEstimateText(null, "km")).toBe("");
  });

  it("formats Simplified Chinese delivery estimates with delivery_time_zh and localized dates", () => {
    const withZh = { ...range, delivery_time_zh: "当日或次日送达" };
    const text = deliveryEstimateText(withZh, "zh-CN");
    expect(text).toContain("当日或次日送达（");
    expect(text).not.toMatch(/Same day|Sun|Mon|Dec/);
    expect(deliveryEstimateText({ delivery_time_zh: "2 至 3 个工作日", formatted: "2 to 3 working days" }, "zh-CN")).toBe("2 至 3 个工作日");
  });
});
