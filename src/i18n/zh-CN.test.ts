import { describe, expect, it } from "vitest";
import { en } from "./en";
import { zhCN } from "./zh-CN";

describe("Simplified Chinese storefront copy", () => {
  it("keeps search terms, publisher names, and quantities in catalogue copy", () => {
    expect(zhCN.pages.resultsFor("The Mekong Letters")).toBe("“The Mekong Letters”的搜索结果");
    expect(zhCN.pages.publisherLead(3, "Bookly Press")).toBe("共有 3 本由 Bookly Press 出版的图书。");
    expect(zhCN.browse.showN(3, zhCN.nouns.book(3))).toBe("查看 3 本图书");
  });

  it("preserves dates, order references, and return rules", () => {
    expect(zhCN.returns.rowLine("BK-42", "1月2日", 2)).toBe("订单 BK-42 · 1月2日 申请 · 2 本图书");
    expect(zhCN.returns.windowUntil("1月5日")).toBe("请在 1月5日 前提交申请。仅符合条件的纸质图书可以退货。");
    expect(zhCN.preorder.shipsFrom("1月8日")).toBe("预计 1月8日 起发货");
  });

  it("keeps English available for surfaces outside this storefront pass", () => {
    expect(zhCN.dashboardAudit).toBe(en.dashboardAudit);
  });
});
