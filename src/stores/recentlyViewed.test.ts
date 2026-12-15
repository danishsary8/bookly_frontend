import { beforeEach, describe, expect, it, vi } from "vitest";
import { RECENT_LIMIT, addRecentlyViewed, clearRecentlyViewed, getRecentlyViewed, getRecentlyViewedIds } from "./recentlyViewed";

beforeEach(() => clearRecentlyViewed());

describe("recently viewed", () => {
  it("keeps the newest first without duplicates and stores array of ids in localStorage", () => {
    addRecentlyViewed({ id: 1, title: "Dune" });
    addRecentlyViewed({ id: 2, title: "Emma" });
    addRecentlyViewed({ id: 1, title: "Dune" });
    expect(getRecentlyViewed().map((b) => b.id)).toEqual([1, 2]);
    expect(JSON.parse(localStorage.getItem("bookly.recentlyViewed")!)).toEqual([1, 2]);
  });

  it("stores only card fields and caps the list", () => {
    for (let id = 1; id <= RECENT_LIMIT + 3; id++) addRecentlyViewed({ id, title: `Book ${id}`, description: "long text" } as never);
    const books = getRecentlyViewed();
    expect(books).toHaveLength(RECENT_LIMIT);
    expect(books[0].id).toBe(RECENT_LIMIT + 3);
    expect(books[0]).not.toHaveProperty("description");
  });

  it("ignores corrupt storage", () => {
    localStorage.setItem("bookly.recentlyViewed", "{not json");
    expect(getRecentlyViewed()).toEqual([]);
  });

  it("returns a stable empty snapshot reference when localStorage throws", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    try {
      const first = getRecentlyViewedIds();
      const second = getRecentlyViewedIds();
      expect(first).toEqual([]);
      expect(Object.is(first, second)).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});
