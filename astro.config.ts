import { createReadStream, existsSync } from "node:fs";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://najdresearch.com",
  redirects: { "/font": "/hami/" },
  integrations: [
    sitemap({
      filter: url =>
        !/^\/(?:404(?:\.html)?|font|hami\/(?:docs|use-cases|chrome))\/?$/.test(
          new URL(url).pathname
        ),
    }),
  ],
  vite: {
    plugins: [
      tailwindcss(),
      {
        name: "hami-local-model",
        // Serve the private model only to a local dev browser. Keep it out of public/.
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const match = req.url?.match(
              /^\/hami\/local-qwen3\/((?:runtime|wasm)\.js|model\.gguf)$/
            );
            if (!match) return next();
            const peer = req.socket.remoteAddress;
            const file = new URL(
              match[1] === "model.gguf"
                ? "./launch-output/qwen3-06.gguf"
                : `./launch-output/hami/local-qwen3/${match[1]}`,
              import.meta.url
            );
            if (
              !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer ?? "") ||
              req.method !== "GET" ||
              !existsSync(file)
            ) {
              res.statusCode = 404;
              return res.end();
            }
            res.setHeader(
              "Content-Type",
              match[1] === "model.gguf"
                ? "application/octet-stream"
                : "text/javascript"
            );
            res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
            createReadStream(file)
              .on("error", () => res.destroy())
              .pipe(res);
          });
        },
      },
    ],
  },
});
