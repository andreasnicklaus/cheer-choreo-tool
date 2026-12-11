import { defineConfig } from "vitest/config";
import { readFileSync, existsSync, writeFileSync } from "fs";
import { fileURLToPath, URL } from "node:url";
import type { Plugin } from "vite";
import vue from "@vitejs/plugin-vue";
import VueI18nPlugin from "@intlify/unplugin-vue-i18n/vite";
import Icons from "unplugin-icons/vite";
import Components from "unplugin-vue-components/vite";
import IconsResolve from "unplugin-icons/resolver";
import { VitePWA } from "vite-plugin-pwa";

const { version } = JSON.parse(readFileSync("./package.json", "utf-8"));
const betterStackConfig = JSON.parse(
  readFileSync("./better-stack.config.json", "utf-8")
);
const featureFlagConfig = JSON.parse(
  readFileSync("./feature-flags.config.json", "utf-8")
);

function emitBuildVersionMarker(): Plugin {
  return {
    name: "emit-build-version-marker",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version, builtAt: new Date().toISOString() }),
      });
    },
  };
}

function preserveManifestTrailingNewline() {
  const ensureTrailingNewline = (filePath: string) => {
    if (existsSync(filePath)) {
      const content = readFileSync(filePath, "utf-8");
      if (!content.endsWith("\n")) {
        writeFileSync(filePath, content + "\n");
      }
    }
  };
  return {
    name: "preserve-manifest-trailing-newline",
    configureServer(server: {
      watcher: {
        on: (event: string, callback: (file: string) => void) => void;
      };
    }) {
      ensureTrailingNewline("public/manifest.json");
      server.watcher.on("change", (file: string) => {
        if (file.includes("manifest.json")) {
          ensureTrailingNewline(file);
        }
      });
    },
    closeBundle() {
      ensureTrailingNewline("public/manifest.json");
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: 8080,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
    tsconfigPaths: true,
  },
  optimizeDeps: {
    include: ["vue3-html2pdf", "jspdf", "html2pdf.js"],
    exclude: ["vue-i18n"],
  },
  plugins: [
    vue(),
    VueI18nPlugin({}),
    preserveManifestTrailingNewline(),
    emitBuildVersionMarker(),
    Components({
      resolvers: [IconsResolve()],
      dts: true,
    }),
    Icons({
      compiler: "vue3",
      autoInstall: false,
    }),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      filename: "service-worker.js",
      devOptions: {
        enabled: true,
      },
      workbox: {
        importScripts: ["/legacy-sw-cleanup.js"],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest,txt,md}"],
        globIgnores: ["**/Willkommen.png", "legacy-sw-cleanup.js"],
        navigateFallbackDenylist: [
          /^\/llms\.txt$/,
          /^\/robots\.txt$/,
          /^\/[\w-]+\.md$/,
          /^\/sitemap\.xml$/,
          /^\/sitemap[-\w]*\.xml$/,
          /^\/manifest\.json$/,
          /^\/\.well-known\//,
          /^\/docs\//,
        ],
      },
      includeAssets: [
        "favicon.ico",
        "favicon-dark.ico",
        "apple-touch-icon.png",
        "mask-icon.svg",
      ],
      manifest: {
        name: "Choreo Planer",
        short_name: "Choreo Planer",
        description:
          "Plan your choreographies quickly and easily with the choreo planner! Perfect for cheerleading, dance and floor gymnastics. 100% free. Try now!",
        theme_color: "#007bff",
        icons: [
          {
            src: "./img/icons/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "./img/icons/android-chrome-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "./img/icons/android-chrome-maskable-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "./img/icons/android-chrome-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "./img/icons/apple-touch-icon-60x60.png",
            sizes: "60x60",
            type: "image/png",
          },
          {
            src: "./img/icons/apple-touch-icon-76x76.png",
            sizes: "76x76",
            type: "image/png",
          },
          {
            src: "./img/icons/apple-touch-icon-120x120.png",
            sizes: "120x120",
            type: "image/png",
          },
          {
            src: "./img/icons/apple-touch-icon-152x152.png",
            sizes: "152x152",
            type: "image/png",
          },
          {
            src: "./img/icons/apple-touch-icon-180x180.png",
            sizes: "180x180",
            type: "image/png",
          },
          {
            src: "./img/icons/apple-touch-icon.png",
            sizes: "180x180",
            type: "image/png",
          },
          {
            src: "./img/icons/favicon-16x16.png",
            sizes: "16x16",
            type: "image/png",
          },
          {
            src: "./img/icons/favicon-32x32.png",
            sizes: "32x32",
            type: "image/png",
          },
          {
            src: "./img/icons/msapplication-icon-144x144.png",
            sizes: "144x144",
            type: "image/png",
          },
          {
            src: "./img/icons/mstile-150x150.png",
            sizes: "150x150",
            type: "image/png",
          },
        ],
      },
    }),
  ],
  define: {
    global: {},

    ...Object.fromEntries(
      Object.entries({
        VERSION: version,
        BETTERSTACK_INGESTING_HOST: betterStackConfig.INGESTING_HOST,
        BETTERSTACK_SOURCE_TOKEN: betterStackConfig.SOURCE_TOKEN,
        FEATURE_FLAG_API_KEY: featureFlagConfig.FEATURE_FLAG_API_KEY,
      }).map(([key, value]) => [
        `import.meta.env.VITE_${key.toUpperCase()}`,
        JSON.stringify(value),
      ])
    ),
  },
  build: {
    target: "esnext",
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/bootstrap")) return "vendor-bootstrap";
          if (id.includes("node_modules/gsap")) return "vendor-gsap";
          if (id.includes("node_modules/@ffmpeg")) return "vendor-ffmpeg";
          if (
            id.includes("node_modules/jspdf") ||
            id.includes("node_modules/html2pdf")
          )
            return "vendor-pdf";
          if (id.includes("node_modules/axios")) return "vendor-http";
          if (/node_modules[/\\]@unhead/.test(id)) return "vendor-unhead";
          if (
            /node_modules[/\\]vue3-markdown-it/.test(id) ||
            /node_modules[/\\]markdown-it/.test(id)
          )
            return "vendor-markdown";
          if (/node_modules[/\\]bootstrap-icons/.test(id))
            return "vendor-bootstrap-icons";
          if (/node_modules[/\\]javascript-time-ago/.test(id))
            return "vendor-time";
          if (/node_modules[/\\]unleash-proxy-client/.test(id))
            return "vendor-feature-flags";
          if (id.includes("node_modules/vue")) return "vendor-vue";
          if (id.includes("node_modules")) return "vendor-other";
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./tests/setup.ts",
    include: ["./tests/unit/**/*.test.js", "./tests/unit/**/*.test.ts"],
    coverage: {
      enabled: true,
      provider: "v8",
      include: ["src/**/*.{ts,js}"],
      exclude: [
        "src/docsDef.{ts,js}",
        "src/main.{ts,js}",
        "src/plugins/bootstrap-vue.{ts,js}",
        "src/plugins/vue-meta.{ts,js}",
        "src/i18n/**",
        "src/composables/**",
        "src/router/index.{ts,js}",
        "src/utils/staleUiGuard.ts",
      ],
      reporter: ["text", "html", "clover", "json", "json-summary"],
      thresholds: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90,
      },
    },
  },
});
