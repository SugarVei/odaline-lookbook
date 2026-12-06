import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name)+1] : fallback;
const host = option("--host", "127.0.0.1");
const port = Number(option("--port", "4276"));
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"};

createServer(async (req, res) => {
  if (!["GET","HEAD"].includes(req.method)) { res.writeHead(405).end(); return; }
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    const file = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    const type = types[extname(file)];
    if (!file.startsWith(root + sep) || !type) { res.writeHead(404).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, {"Content-Type":type,"Content-Length":body.length,"Cache-Control":"no-cache"});
    res.end(req.method === "HEAD" ? undefined : body);
  } catch { res.writeHead(404).end(); }
}).listen(port, host, () => console.log("Odaline is running at http://" + host + ":" + port));
