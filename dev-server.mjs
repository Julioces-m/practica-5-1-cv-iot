import http from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("./dist", import.meta.url)));
const port = Number(process.env.LAB_CV_PORT ?? 5500);
const { headers } = JSON.parse(await readFile(new URL("./vercel.json", import.meta.url), "utf8"));
const securityHeaders = Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value]));
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm"
};

function fail(res, code, message) {
  res.writeHead(code, { ...securityHeaders, "Content-Type": "text/plain; charset=utf-8" });
  res.end(message);
}

const server = http.createServer(async (req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.setHeader("Allow", "GET, HEAD");
    return fail(res, 405, "Método no permitido");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return fail(res, 400, "Ruta inválida");
  }
  if (/[\\:\x00]/.test(pathname)) return fail(res, 400, "Ruta inválida");

  const file = path.resolve(root, pathname === "/" ? "index.html" : "." + pathname);
  if (!file.startsWith(root + path.sep)) return fail(res, 403, "Fuera de la salida estática");

  try {
    const info = await stat(file);
    if (!info.isFile()) return fail(res, 404, "Recurso no encontrado");
    res.writeHead(200, {
      ...securityHeaders,
      "Content-Type": mimeTypes[path.extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Length": info.size
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(file).on("error", error => res.destroy(error)).pipe(res);
  } catch {
    return fail(res, 404, "Recurso no encontrado");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("Laboratorio CV · salida estática dist");
  console.log("http://localhost:" + server.address().port);
});

