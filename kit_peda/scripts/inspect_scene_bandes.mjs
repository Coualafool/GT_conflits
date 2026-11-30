// probe_bandes.mjs — sonde chirurgicale : les bandeaux d'ères existent-ils dans la SCÈNE ?
// Usage (TARS) : POC_BASE=http://localhost:8911/frise node scripts/probe_bandes.mjs
import { createRequire } from "module";
let chromium;
try { chromium = createRequire(import.meta.url)("playwright").chromium; }
catch { console.error("playwright absent"); process.exit(2); }
const BASE = process.env.POC_BASE || "http://localhost:8911/kit_peda/frise";
const browser = await chromium.launch({ channel: "msedge", headless: true, args: [] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.goto(BASE + "/perspective-M-ligne.html?nocache=" + Date.now(), { waitUntil: "load" });
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const C = window.__ligne, scene = C.sceneRef();
  const planes = [];
  scene.traverse(function (o) {
    if (o.isMesh && o.geometry && o.geometry.type === "PlaneGeometry") {
      const p = o.geometry.parameters || {};
      planes.push({ w: +p.width.toFixed(2), h: +p.height.toFixed(2),
        x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2),
        vis: o.visible, map: !!o.material.map, op: o.material.opacity, side: o.material.side });
    }
  });
  const bigPlanes = planes.filter(function (p) { return p.w > 3 && p.h < 1; });
  return {
    bandsLayout: C.bands().map(function (b) { return { q: b.q, era: b.era, z: +b.z.toFixed(2) }; }),
    bandesScene: bigPlanes,
    nbPlanes: planes.length,
    fail: window.__M_FAIL || null,
  };
});
console.log(JSON.stringify(out, null, 1));
console.log("PAGE_ERRORS=" + JSON.stringify(errs.slice(0, 4)));
await browser.close();
process.exit(0);
