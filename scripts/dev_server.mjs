import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DOCS_DIR = path.resolve(__dirname, "..", "docs");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".md": "text/markdown; charset=utf-8",
};

export function createStaticServer({ rootDir = DEFAULT_DOCS_DIR } = {}) {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      });
      return res.end();
    }

    let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
    if (!relPath || relPath.endsWith("/")) {
      relPath = `${relPath}index.html`;
    }
    const targetPath = path.resolve(rootDir, relPath);
    if (!targetPath.startsWith(path.resolve(rootDir))) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Forbidden");
    }

    if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
      const idxPath = path.join(targetPath, "index.html");
      if (fs.existsSync(idxPath)) {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        });
        return res.end(fs.readFileSync(idxPath));
      }
    }

    if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
      res.writeHead(404, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      return res.end(JSON.stringify({ error: `Not found: ${reqUrl.pathname}` }));
    }

    const ext = path.extname(targetPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Access-Control-Allow-Origin": "*",
    });
    return res.end(fs.readFileSync(targetPath));
  });
}

const argvPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
const modulePath = fileURLToPath(import.meta.url);
const isMain =
  Boolean(argvPath) &&
  (process.platform === "win32" ? argvPath.toLowerCase() === modulePath.toLowerCase() : argvPath === modulePath);

if (isMain) {
  const port = Number(process.env.PORT || 8795);
  const server = createStaticServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`CareMesh Open Agentic Web static server running at http://127.0.0.1:${port}`);
  });
}
