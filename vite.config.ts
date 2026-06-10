import { sveltekit } from "@sveltejs/kit/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const lucidaRoot = fileURLToPath(new URL("../lucida", import.meta.url));

export default defineConfig({
  plugins: [sveltekit()],
  resolve: {
    alias: {
      "lucida-src": fileURLToPath(
        new URL("../lucida/src/index.ts", import.meta.url),
      ),
      "lucida-streamers": fileURLToPath(
        new URL("../lucida/src/streamers", import.meta.url),
      ),
    },
  },
  server: {
    fs: {
      allow: [lucidaRoot],
    },
  },
  ssr: {
    noExternal: ["lucida-src", "lucida-streamers"],
    external: [
      "undici",
      "blowfish-cbc",
      "image-size",
      "xmldom-qsa",
      "librespot",
    ],
  },
});
