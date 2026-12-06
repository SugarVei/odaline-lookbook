import { readFile, readdir, mkdir, writeFile, rename } from "node:fs/promises";
import { resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = process.argv[2] ? resolve(process.argv[2]) : resolve(root, "../../outputs/odaline-lookbook.html");
const mime = { ".webp": "image/webp", ".woff2": "font/woff2" };
const source = path => readFile(resolve(root, path), "utf8");

async function inlineAssets(text) {
  const paths = new Set([...text.matchAll(/"(assets\/[\w./-]+\.(?:webp|woff2))"/g)].map(match => match[1]));
  const replacements = new Map(await Promise.all([...paths].map(async path => {
    const bytes = await readFile(resolve(root, path));
    return [path, "data:" + mime[extname(path)] + ";base64," + bytes.toString("base64")];
  })));
  return text.replace(/"(assets\/[\w./-]+\.(?:webp|woff2))"/g, (_, path) => JSON.stringify(replacements.get(path)));
}

let html = (await source("index.html")).replace(/^\s*<link rel="preload"[^>]+>\n/m, "\n");
for (const [, tag, filename] of html.matchAll(/(<link rel="stylesheet" href="([^"]+)">)/g)) {
  const css = await inlineAssets(await source(filename));
  html = html.replace(tag, () => "<style>\n" + css + "\n</style>");
}
const scripts = [];
for (const [, tag, filename] of html.matchAll(/(<script defer src="([^"]+)"><\/script>)/g)) {
  scripts.push("<script>\n" + await inlineAssets(await source(filename)) + "\n</script>");
  html = html.replace(tag, "");
}
html = html.replace("</body>", () => scripts.join("\n") + "\n</body>");

const credits = [
  "Odaline runway study. Interaction and art-direction reference: Scrolltide. The model portraits, matching product images and portfolio photography are individually AI-generated.",
  "https://www.scrolltide.co/templates/odaline | https://www.scrolltide.co/terms",
  "Syncopate copyright 2010 Brian J. Bonislawsky DBA Astigmatic (AOETI)."
];
for (const folder of ["assets/fonts", "assets/icons"]) {
  for (const name of await readdir(resolve(root, folder))) {
    if (name.endsWith(".txt")) credits.push(await source(folder + "/" + name));
  }
}
html = html.replace("</html>", () => "<!--\n" + credits.join("\n").replaceAll("--", "—") + "\n-->\n</html>");
await mkdir(dirname(output), { recursive: true });
const temporary = output + "." + process.pid + ".tmp";
await writeFile(temporary, html);
await rename(temporary, output);
console.log(output + " (" + (Buffer.byteLength(html) / 1048576).toFixed(2) + " MiB)");
