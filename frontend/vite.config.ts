/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const additionalAllowedHosts = (
  process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? ""
)
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    allowedHosts:
      additionalAllowedHosts.length > 0 ? additionalAllowedHosts : undefined,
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
