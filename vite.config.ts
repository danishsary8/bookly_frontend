/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
import path from "node:path";
import https from "node:https";
import tls from "node:tls";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { seo } from "./scripts/seo";
import { firstVisit } from "./scripts/first-visit";

// Merge OS-trusted CAs (e.g. antivirus/corporate TLS inspection roots) with Node's defaults.
function loadSystemCaCerts(): string[] | undefined {
  if (typeof tls.getCACertificates !== "function") return undefined;
  try {
    const system = tls.getCACertificates("system");
    if (system.length === 0) return undefined;
    const certs = [...tls.getCACertificates("default"), ...system];
    if (typeof tls.setDefaultCACertificates === "function") tls.setDefaultCACertificates(certs);
    return certs;
  } catch {
    return undefined;
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = { ...loadEnv(mode, process.cwd()), ...process.env };
  const ca = loadSystemCaCerts();
  const proxyAgent =
    ca && env.VITE_DEV_API_TARGET?.startsWith("https://")
      ? new https.Agent({ ca })
      : undefined;
  // Error reports name the deployed commit; with SENTRY_AUTH_TOKEN the build also uploads source maps
  // (then deletes them from dist), so stack traces point at real files and lines.
  const release = env.VERCEL_GIT_COMMIT_SHA ?? "";
  const uploadSourceMaps = Boolean(env.SENTRY_AUTH_TOKEN && env.SENTRY_ORG && env.SENTRY_PROJECT);
  return {
    define: {
      "import.meta.env.VITE_RELEASE": JSON.stringify(release),
      // Vercel sets VERCEL=1 while it builds; visitor statistics only load on those builds (VisitorAnalytics).
      // Search by photo needs the cover file that `prebuild` makes. Without it (API down) the lens is not shown.
      "import.meta.env.VITE_SNAP": JSON.stringify(env.VITE_SNAP ?? (command === "serve" || existsSync("public/snap-covers.bin") ? "on" : "off")),
      "import.meta.env.VITE_ON_VERCEL": JSON.stringify(Boolean(env.VERCEL)),
    },
    plugins: [
      react(),
      firstVisit(env.VITE_API_BASE_URL),
      seo({ siteUrl: env.VITE_SITE_URL, apiUrl: env.VITE_API_BASE_URL }),
      uploadSourceMaps &&
        sentryVitePlugin({
          authToken: env.SENTRY_AUTH_TOKEN,
          org: env.SENTRY_ORG,
          project: env.SENTRY_PROJECT,
          release: release ? { name: release } : undefined,
          sourcemaps: { filesToDeleteAfterUpload: ["./dist/**/*.map"] },
          telemetry: false,
        }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      // Forward local API requests server-side when the live API does not allow localhost via CORS.
      proxy: env.VITE_DEV_API_TARGET ? {
        "/api": {
          target: env.VITE_DEV_API_TARGET,
          changeOrigin: true,
          ...(proxyAgent ? { agent: proxyAgent } : {}),
        },
      } : undefined,
    },
    // The photo search worker loads the vision code only when it needs it, which needs real modules.
    worker: { format: "es" },
    build: {
      sourcemap: uploadSourceMaps ? "hidden" : false,
      // Never inline font files into the CSS: every page would download all of them, even subsets it never shows.
      assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
      rollupOptions: {
        output: {
          // Merge chunks under ~2 kB (single icons, small helpers) into the chunks that load with them, so a page
          // needs a few requests instead of dozens of tiny ones.
          experimentalMinChunkSize: 2_000,
          // Libraries every page needs, in their own long-cached files; app code changes don't invalidate them.
          // Motion stays out: its animation features load lazily (LazyMotion in App.tsx).
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (
              /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(
                id,
              )
            )
              return "react";
            if (
              id.includes("node_modules/@tanstack/") ||
              id.includes("node_modules/axios/")
            )
              return "data";
            // Shell dialogs, drawers, popovers and toasts stay in a long-cached vendor chunk; matching @radix-ui/*
            // (and not the radix-ui barrel) lets Rollup tree-shake route-only widgets (select, accordion, switch, etc.).
            if (
              id.includes("node_modules/@radix-ui/") &&
              !/react-(select|accordion|switch|checkbox|radio-group|slider|scroll-area|dropdown-menu|alert-dialog|navigation-menu|menubar|context-menu|hover-card|tooltip|toolbar|toggle|progress|avatar)\//.test(id)
            )
              return "ui";
          },
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
      css: false,
      exclude: ["e2e/**", "node_modules/**"],
    },
  };
});
