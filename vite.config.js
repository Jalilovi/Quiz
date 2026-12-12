import { defineConfig } from "vite";
// Only inject public browser credentials. Do not copy a .env file to the site.
const url = process.env.QUIZOO_URL || process.env.VITE_SUPABASE_URL;
const key =
  process.env.QUIZOO_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (url !== undefined || key !== undefined) {
  if (!url || !/^sb_publishable_[\w-]+$/.test(key || ""))
    throw Error("Expected QUIZOO_URL and a publishable key");
  const api = new URL(url);
  if (
    (api.protocol !== "https:" &&
      !(api.protocol === "http:" && api.hostname === "127.0.0.1")) ||
    api.origin !== url
  )
    throw Error(
      "Use an HTTPS origin without path, credentials or trailing slash",
    );
}
export default defineConfig({
  define: {
    __QUIZOO_API__: JSON.stringify(url ?? "http://127.0.0.1:54321"),
    __QUIZOO_PUBLIC_KEY__: JSON.stringify(
      key ?? "sb_publishable_quizoo_local_preview",
    ),
  },
  root: "src",
  publicDir: "../public",
  base: "./",
  build: {
    cssMinify: false,
    outDir: "../dist",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 750,
  },
  server: { host: "127.0.0.1" },
  preview: { host: "127.0.0.1" },
});
