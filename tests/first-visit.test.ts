import { describe, expect, it } from "vitest";
import { firstVisitTags } from "../scripts/first-visit";

describe("production resource hints", () => {
  it("connects to the public API origin without exposing a path or query", () => {
    expect(firstVisitTags("https://shop.test/api/v1?x=1", [], false)).toEqual([
      { tag: "link", injectTo: "head-prepend", attrs: { rel: "preconnect", href: "https://shop.test", crossorigin: "" } },
    ]);
  });

  it("skips relative, invalid and credentialed origins and missing build assets", () => {
    for (const url of [undefined, "/api", "invalid", "https://user@host.test", "http://host.test"]) {
      expect(firstVisitTags(url, [], false)).toEqual([]);
    }
  });

  it("only advertises a snapshot when the build produced one", () => {
    const files = ["assets/HomePage-123.js"];
    expect(firstVisitTags(undefined, files, false)[0].attrs).not.toHaveProperty("data-snapshot");
    expect(firstVisitTags(undefined, files, true)[0].attrs).toMatchObject({
      "data-modules": "/assets/HomePage-123.js", "data-snapshot": "/home-books.json", async: true,
    });
  });
});
