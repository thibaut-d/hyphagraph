/// <reference types="vitest" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { studyCataloguePlugin } from "./studyCataloguePlugin";

const additionalAllowedHosts = (
  process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? ""
)
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

// Only the remote-dev stack sets this. Through dev.algiagraph.com the edge Caddy routes
// /api to the API before Vite sees it; through `make dev-tunnel` (SSH tunnel straight to
// Vite, no Caddy) Vite has to forward /api itself.
const apiProxyTarget = process.env.__VITE_API_PROXY_TARGET?.trim();

// The tab shows the instance name from the first paint, before the app script runs
// (src/config/site.ts applies the same VITE_SITE_NAME and default at runtime).
function siteTitlePlugin(): Plugin {
  let siteName = "HyphaGraph";
  return {
    name: "site-title",
    configResolved(config) {
      const configured = config.env.VITE_SITE_NAME?.trim();
      if (configured) siteName = configured;
    },
    transformIndexHtml(html) {
      const escaped = siteName.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      return html.replace(/<title>[^<]*<\/title>/, `<title>${escaped}</title>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), studyCataloguePlugin(), siteTitlePlugin()],
  server: {
    port: 3000,
    allowedHosts:
      additionalAllowedHosts.length > 0 ? additionalAllowedHosts : undefined,
    proxy: apiProxyTarget
      ? { "/api": { target: apiProxyTarget, changeOrigin: true } }
      : undefined,
  },
  esbuild: {
    logOverride: {
      "unsupported-directive": "silent",
    },
  },
  build: {
    rollupOptions: {
      output: {
        // One chunk for all dependencies. Splitting them (react / mui / router / rest)
        // created circular imports between chunks, which crash the production bundle
        // at startup ("Cannot access 'X' before initialization") with a blank page.
        manualChunks(id) {
          if (id.includes("node_modules")) {
            return "vendor";
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      "react-router-dom": "react-router",
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.spec.{ts,tsx}",
        "src/main.tsx",
      ],
    },
  },
});
