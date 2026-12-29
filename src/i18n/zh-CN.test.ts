import { afterEach, describe, expect, it } from "vitest";
import { CAMBODIA_PROVINCES, findProvince, provinceLabel } from "@/lib/provinces";
import { apiLanguage, chinesePreviewEnabled, ensureLanguageLoaded, getLanguage, LOCALES, setLanguage, translate } from "./index";
import { en } from "./en";
import { zhCN } from "./zh-CN";

afterEach(() => {
  setLanguage("en");
});

describe("Simplified Chinese storefront copy", () => {
  it("keeps search terms, publisher names, and quantities in catalogue copy", () => {
    expect(zhCN.pages.resultsFor("The Mekong Letters")).toBe("“The Mekong Letters”的搜索结果");
    expect(zhCN.pages.publisherLead(3, "Bookly Press")).toBe("共有 3 本由 Bookly Press 出版的图书。");
    expect(zhCN.browse.showN(3, zhCN.nouns.book(3))).toBe("查看 3 本图书");
  });

  it("preserves dates, long order numbers, currency amounts, and payment deadlines", () => {
    expect(zhCN.returns.rowLine("BK-20261228-0009482", "1月2日", 2)).toBe("订单 BK-20261228-0009482 · 1月2日 申请 · 2 本图书");
    expect(zhCN.returns.windowUntil("1月5日")).toBe("请在 1月5日 前提交申请。仅符合条件的纸质图书可以退货。");
    expect(zhCN.preorder.shipsFrom("1月8日")).toBe("预计 1月8日 起发货");
    expect(zhCN.checkoutPage.khqrReady(15)).toContain("15 分钟内");
    expect(zhCN.pay.qrAlt("$42.50", "BK-20261228-0009482")).toBe("支付订单 BK-20261228-0009482 的 KHQR 码，金额 $42.50");
    expect(zhCN.pay.paidLead("174,250 ៛")).toContain("174,250 ៛");
    expect(zhCN.pay.mobileTip).toContain("下载二维码");
  });

  it("reflects at-or-above free shipping threshold and standardized storefront terms", () => {
    expect(zhCN.shell.announcementShort).toBe("满 50 美元免运费");
    expect(zhCN.freeShipping.addMore("$12.50", "$50.00")).toBe("再选购 $12.50 即可免运费（满 $50.00 起享）。");
    expect(zhCN.nav.cart).toBe("购物车");
    expect(zhCN.bookDetail.addToCart).toBe("加入购物车");
    expect(zhCN.cart.checkout).toBe("去结算");
    expect(zhCN.checkout.deliveryAddress).toBe("收货地址");
    expect(zhCN.checkout.cashOnDelivery).toBe("货到付款");
    expect(zhCN.cartPage.couponCode).toBe("优惠码");
    expect(zhCN.rewards.copy).toBe("复制优惠码");
    expect(zhCN.orders.view).toBe("查看订单");
    expect(zhCN.storefrontNotifications.trackOrder).toBe("查看配送进度");
    expect(zhCN.orderParts.stepPlaced).toBe("已下单");
    expect(zhCN.orderParts.stepPaid).toBe("已付款");
    expect(zhCN.orderParts.stepShipped).toBe("已发货");
    expect(zhCN.orderParts.stepDelivered).toBe("已送达");
  });

  it("preserves interpolated placeholders, markdown emphasis, and exact confirmation tokens", () => {
    expect(zhCN.signin.agree).toContain("{terms}");
    expect(zhCN.signin.agree).toContain("{privacy}");
    expect(zhCN.ratings.ratedLabel).toContain("{n}");
    expect(zhCN.closeAccount.typeDelete).toContain("DELETE");
    expect(zhCN.checkoutPage.placedLead("BK-20261228-0009482")).toContain("**BK-20261228-0009482**");
    expect(zhCN.signin.sentCodeTo("reader@example.com")).toContain("**reader@example.com**");
  });

  it("persists zh-CN, loads its dictionary on demand, and sends zh-CN to trilingual API endpoints", async () => {
    expect(chinesePreviewEnabled).toBe(true);
    setLanguage("zh-CN");
    const loaded = await ensureLanguageLoaded("zh-CN");
    expect(loaded.cart.checkout).toBe("去结算");
    expect(getLanguage()).toBe("zh-CN");
    expect(localStorage.getItem("bookly-language")).toBe("zh-CN");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(apiLanguage("zh-CN")).toBe("zh-CN");
    expect(apiLanguage("km")).toBe("km");
    expect(LOCALES["zh-CN"]).toEqual(["zh-CN", "en-GB"]);
    expect(translate("cart.checkout", "zh-CN")).toBe("去结算");
    const fontLink = document.getElementById("bookly-zh-fonts") as HTMLLinkElement | null;
    expect(fontLink).not.toBeNull();
    expect(fontLink?.href).toContain("Noto+Sans+SC");
    expect(fontLink?.href).toContain("Noto+Serif+SC");
  });

  it("provides Simplified Chinese names and lookup for all 25 Cambodian provinces", () => {
    expect(CAMBODIA_PROVINCES).toHaveLength(25);
    for (const p of CAMBODIA_PROVINCES) {
      expect(p.nameZh.length).toBeGreaterThan(0);
    }
    expect(provinceLabel("phnom_penh", "Phnom Penh", "zh-CN")).toBe("金边");
    expect(provinceLabel("siem_reap", "Siem Reap", "zh-CN")).toBe("暹粒省");
    expect(provinceLabel("mondulkiri", "Mondulkiri", "zh-CN")).toBe("蒙多基里省");
    expect(findProvince("金边")?.code).toBe("phnom_penh");
    expect(findProvince("暹粒省")?.code).toBe("siem_reap");
  });

  it("keeps English fallback for staff and admin portals", () => {
    expect(zhCN.dashboardAudit).toBe(en.dashboardAudit);
    expect(zhCN.adminHome).toBe(en.adminHome);
    expect(zhCN.staffHome).toBe(en.staffHome);
  });
});
