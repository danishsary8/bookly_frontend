import { existsSync } from "node:fs";
import type { HtmlTagDescriptor, Plugin } from "vite";

export function firstVisitTags(api: string | undefined, modules: string[], snapshot: boolean) {
  const tags: HtmlTagDescriptor[] = [];
  if (api && URL.canParse(api)) {
    const url = new URL(api);
    if (url.protocol === "https:" && !url.username && !url.password) {
      tags.push({
        tag: "link", injectTo: "head-prepend",
        attrs: { rel: "preconnect", href: url.origin, crossorigin: "" },
      });
    }
  }
  if (modules.length || snapshot) {
    tags.push({
      tag: "script", injectTo: "head-prepend",
      attrs: {
        src: "/first-visit.js", async: true,
        "data-modules": modules.map(file => "/" + file).join(" "),
        ...(snapshot ? { "data-snapshot": "/home-books.json" } : {}),
      },
    });
  }
  return tags;
}

export function firstVisit(api?: string): Plugin {
  return {
    name: "bookly-first-visit",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_, { bundle = {} }) {
        // Reuse Vite's final filenames. Skip shared chunks already in the entry graph.
        const chunks = Object.values(bundle).filter(item => item.type === "chunk");
        const home = chunks.find(chunk => chunk.facadeModuleId?.endsWith("/pages/HomePage.tsx"));
        const visited = new Set<string>();
        function collect(file: string, output?: string[]) {
          if (visited.has(file)) return;
          visited.add(file);
          const chunk = bundle[file];
          if (chunk?.type !== "chunk") return;
          output?.push(file);
          for (const dependency of chunk.imports) collect(dependency, output);
        }
        for (const chunk of chunks) if (chunk.isEntry) collect(chunk.fileName);
        const modules: string[] = [];
        if (home) collect(home.fileName, modules);
        return firstVisitTags(api, modules, existsSync("public/home-books.json"));
      },
    },
  };
}
