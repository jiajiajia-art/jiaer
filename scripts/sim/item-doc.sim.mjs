/** 物件文书 HTML 抽取。运行：node scripts/sim/item-doc.sim.mjs */
import assert from "node:assert/strict";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const server = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: "silent",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const L = (p) => server.ssrLoadModule(p);

try {
  const { extractItemHtml } = await L("/Romance/src/lib/itemDoc.ts");
  assert.ok(extractItemHtml("<!DOCTYPE html><html><body>折子</body></html>")?.includes("折子"));
  assert.ok(extractItemHtml("```html\n<html><body>ok</body></html>\n```")?.includes("ok"));
  assert.equal(extractItemHtml("纯文本没有标签"), null);
  assert.ok(!extractItemHtml("<html><body><script>alert(1)</script>纸</body></html>")?.includes("<script"));
  console.log("PASS  item-doc.sim.mjs");
} finally {
  await server.close();
}