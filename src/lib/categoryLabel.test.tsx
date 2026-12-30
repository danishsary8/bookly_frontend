import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { collectionText, type SeasonalCollection } from "@/api/endpoints/collections";
import { promotionText } from "@/api/endpoints/promotions";
import { FreeGiftLine } from "@/features/offers/FreeGiftLine";
import { ensureLanguageLoaded, setLanguage } from "@/i18n";
import { categoryLabel } from "@/lib/categoryLabel";
import { renderWithProviders } from "@/test/render";

describe("Simplified Chinese dynamic store content helpers", () => {
  afterEach(() => act(() => setLanguage("en")));

  it("picks Chinese and Khmer category names with English fallback", () => {
    const full = { name: "Fiction", name_km: "ប្រលោមលោក", name_zh: "小说与文学" };
    expect(categoryLabel(full, "en")).toBe("Fiction");
    expect(categoryLabel(full, "km")).toBe("ប្រលោមលោក");
    expect(categoryLabel(full, "zh-CN")).toBe("小说与文学");

    const englishOnly = { name: "Custom Shelf", name_km: null, name_zh: null };
    expect(categoryLabel(englishOnly, "km")).toBe("Custom Shelf");
    expect(categoryLabel(englishOnly, "zh-CN")).toBe("Custom Shelf");
    expect(categoryLabel(null, "zh-CN")).toBe("");
  });

  it("picks Chinese collection title and description with English fallback", () => {
    const collection: SeasonalCollection = {
      id: 1,
      slug: "rainy-season-reads",
      title_en: "Rainy Season Reads",
      title_km: "សៀវភៅរដូវវស្សា",
      title_zh: "雨季精选书单",
      description_en: "Cozy books for rainy days.",
      description_km: "សៀវភៅល្អៗ។",
      description_zh: "适合雨天午后静读的精选好书。",
      ends_at: null,
      books_count: 3,
      books: [],
    };
    expect(collectionText(collection, "zh-CN")).toEqual({
      title: "雨季精选书单",
      description: "适合雨天午后静读的精选好书。",
    });
    expect(collectionText({ ...collection, title_zh: null, description_zh: "" }, "zh-CN")).toEqual({
      title: "Rainy Season Reads",
      description: "Cozy books for rainy days.",
    });
  });

  it("picks Chinese promotion title, body, and CTA with English fallback", () => {
    const promo = {
      title_en: "Mid-Year Book Fair",
      title_km: "ពិព័រណ៍សៀវភៅ",
      title_zh: "年中图书特惠",
      body_en: "Save on top titles.",
      body_km: "បញ្ចុះតម្លៃពិសេស។",
      body_zh: "精选好书限时特惠。",
      cta_label_en: "Shop deals",
      cta_label_km: "ទិញឥឡូវនេះ",
      cta_label_zh: "立即选购",
    };
    expect(promotionText(promo, "zh-CN")).toEqual({
      title: "年中图书特惠",
      body: "精选好书限时特惠。",
      cta: "立即选购",
    });
    expect(promotionText({ ...promo, title_zh: null, body_zh: null, cta_label_zh: null }, "zh-CN")).toEqual({
      title: "Mid-Year Book Fair",
      body: "Save on top titles.",
      cta: "Shop deals",
    });
  });

  it("renders Chinese free gift name in zh-CN and falls back to English when name_zh is missing", async () => {
    await ensureLanguageLoaded("zh-CN");
    act(() => setLanguage("zh-CN"));

    const { unmount } = renderWithProviders(
      <FreeGiftLine gift={{ name_en: "Canvas Tote", name_km: "កាបូបក្រណាត់", name_zh: "精装帆布袋", quantity: 1, limited: true }} />,
    );
    expect(screen.getByText("赠品：精装帆布袋 ×1")).toBeInTheDocument();
    expect(screen.getByText("限量")).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <FreeGiftLine gift={{ name_en: "Canvas Tote", name_km: "កាបូបក្រណាត់", name_zh: null, quantity: 2, limited: false }} />,
    );
    expect(screen.getByText("赠品：Canvas Tote ×2")).toBeInTheDocument();
  });
});
