import path from "path";

import react from "@vitejs/plugin-react";
import legacy from "@vitejs/plugin-legacy";
import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    // Serve an ES5 fallback bundle (SystemJS) for browsers without modern
    // module support (e.g. frozen Yandex Browser engines on Android) and
    // polyfill missing APIs, so the panel opens in every browser.
    legacy({ modernPolyfills: true }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Expose both VITE_* (Vite default) and EXPO_PUBLIC_* (Rork's cross-platform
  // public-env convention, written by tools like getOrCreateAuthConfig).
  envPrefix: ["VITE_", "EXPO_PUBLIC_"],
  build: {
    // Downlevel syntax so the panel opens in older mobile browsers
    // (e.g. outdated Yandex Browser builds) that fail on modern JS.
    target: "es2017",
  },
}));
