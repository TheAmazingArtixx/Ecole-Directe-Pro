import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import proxyHandler from "./netlify/functions/proxy.js";

/**
 * En développement (et en `vite preview`), Vite exécute directement la même
 * Netlify Function que la production. Le comportement est donc identique :
 * /api/ed/* → proxy → https://api.ecoledirecte.com.
 */
function attachEdProxy(server: ViteDevServer) {
  server.middlewares.use(async (req, res, next) => {
    const requestUrl = req.url ?? "";
    if (!requestUrl.startsWith("/api/ed")) {
      next();
      return;
    }

    try {
      const chunks: Buffer[] = [];
      if (req.method !== "GET" && req.method !== "HEAD") {
        for await (const chunk of req) {
          chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
        }
      }

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      }

      const host = req.headers.host ?? "localhost:3000";
      const request = new Request(`http://${host}${requestUrl}`, {
        method: req.method ?? "GET",
        headers,
        body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
      });

      const response: Response = await proxyHandler(request);
      res.statusCode = response.status;

      const headersToSkip = new Set(["content-encoding", "content-length", "transfer-encoding"]);
      response.headers.forEach((value, key) => {
        if (!headersToSkip.has(key.toLowerCase())) res.setHeader(key, value);
      });

      const buffer = Buffer.from(await response.arrayBuffer());
      res.setHeader("content-length", buffer.length);
      res.end(buffer);
    } catch (error) {
      console.error("[proxy-dev]", error);
      res.statusCode = 502;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          code: 502,
          token: "",
          message: "Le proxy local n'a pas pu joindre ÉcoleDirecte.",
        }),
      );
    }
  });
}

function edProxyDevPlugin(): Plugin {
  return {
    name: "ecole-directe-proxy-dev",
    configureServer(server) {
      attachEdProxy(server);
    },
    configurePreviewServer(server) {
      attachEdProxy(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), edProxyDevPlugin()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
  build: {
    target: "es2020",
    sourcemap: false,
  },
});
