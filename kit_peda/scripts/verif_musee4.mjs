// verif_musee4.mjs — vérification du « Musée ×4 » (quatre néfs + sept salles communes).
// Usage: repo root servi sur :8899 (node scripts/tars_serve.mjs), puis depuis la racine :
//   node scripts/verif_musee4.mjs
// S'appuie sur window.__musee (API harnais de la page) et le corpus 4-voix.
// Exits 0 si tout passe ; imprime un bloc PASS/FAIL.
import { createRequire } from "module";
import { mkdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
let chromium;
try { chromium = createRequire(import.meta.url)("playwright").chromium; }
catch { console.error("playwright absent du node_modules du repo"); process.exit(2); }
const ART = fileURLToPath(new URL("../artifacts/", import.meta.url));
mkdirSync(ART, { recursive: true });
const BASE = process.env.POC_BASE || "http://localhost:8899/frise";
const PAGE = BASE + "/perspective-N-musee4.html";
const results = [];
const log = (id, pass, ev) => results.push((pass ? "PASS" : "FAIL") + "  " + id + " — " + ev);
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
const settle = async () => { await page.waitForFunction(() => !window.__musee.state().gliding, null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(150); };

/* N0 : seuil Three.js + scène vivante */
await page.goto(PAGE, { waitUntil: "load" });
await page.waitForTimeout(1500);
{
  const s = await page.evaluate(() => ({
    has: !!window.__musee, rev: window.THREE && window.THREE.REVISION,
    fallback: getComputedStyle(document.getElementById("fallback")).display,
    room: window.__musee.state().room,
    canvas: (() => { const c = document.querySelector("#stage canvas"); if (!c) return [0,0]; const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
  }));
  log("(N0) seuil : scène 3D vivante, zéro repli, salon d'entrée présent",
    s.has && s.rev === "187" && s.fallback === "none" && s.room === 0 && s.canvas[0] >= 1400,
    `rev=${s.rev} fallback=${s.fallback} room=${s.room} toile=${s.canvas.join("×")}`);
  do { var w__ = true; } while (false);
}

/* N1 : intégrité — 91 affiches, 1/fait sur la néf de son brin ; 21 rideaux ; 12 vitrines */
{
  const g = await page.evaluate(() => {
    const c = window.__musee.counts();
    const posters = window.__musee.posters(), curtains = window.__musee.curtains(), cases = window.__musee.cases();
    const perEvent = {};
    posters.forEach(p => { perEvent[p.i] = (perEvent[p.i] || 0) + 1; });
    const dup = Object.values(perEvent).filter(n => n > 1).length;
    const misses = EV.map((_, i) => i).filter(i => !(i in perEvent)).length;
    const byLane = {};
    TRACK_KEYS.forEach(k => byLane[k] = posters.filter(p => p.lane === k).length);
    const book = {}; TRACK_KEYS.forEach(k => book[k] = EV.filter(e => TRACK_KEYS[e[1]] === k).length);
    const laneOK = TRACK_KEYS.every(k => byLane[k] === book[k]);
    return { c, dup, misses, byLane, book, laneOK, nPosters: posters.length, nCurtains: curtains.length, nCases: cases.length };
  });
  log("(N1) intégrité : 91 faits, un fait = une affiche sur la néf de son brin (0 doublon, 0 oubli)",
    g.c.corpus === 91 && g.nPosters === 91 && g.dup === 0 && g.misses === 0 && g.laneOK && g.byLane.ter + g.byLane.pal + g.byLane.isr + g.byLane.occ === 91,
    `corpus=${g.c.corpus} affiches=${g.nPosters} doublons=${g.dup} manquants=${g.misses} parbrin=${JSON.stringify(g.byLane)}`);
  log("(N1b) rideaux = 21 (7 places × 3 brins muets), silence relocalisé aux salles communes",
    g.c.curtainSum === 21 && g.nCurtains === 21, `rideaux=${g.nCurtains}`);
  log("(N1c) vitrines = 12 faits disputés [?,!], dérivées du corpus",
    g.c.nDiv === 12 && g.nCases === 12 && g.c.rooms.reduce((s, r) => s + r.cases, 0) === 12, `divergents=${g.c.nDiv} cases=${g.nCases}`);
  log("(N1d) le livre par brin recompé = les affiches (16/28/30/17), sans doublon",
    g.laneOK, `book=${JSON.stringify(g.book)}`);
}

/* N2 : salles communes — les 7 places, brins muets en rideaux, faits en niches */
{
  const g = await page.evaluate(() => {
    const posters = window.__musee.posters(), curtains = window.__musee.curtains();
    const byPlaza = {}; posters.forEach(p => { if (p.plaza >= 0) byPlaza[p.plaza] = (byPlaza[p.plaza] || 0) + 1; });
    const curtainByPlaza = {}; curtains.forEach(c => { curtainByPlaza[c.plaza] = (curtainByPlaza[c.plaza] || 0) + 1; });
    const plazas = window.__K_ALLIES ? window.__K_ALLIES.plazas : [];
    let ok = true;
    plazas.forEach((p, j) => {
      const talks = new Set(p.ids.map(i => TRACK_KEYS[EV[i][1]]));
      const expCurtains = TRACK_KEYS.length - talks.size;
      if (curtainByPlaza[j] !== expCurtains) ok = false;
    });
    return { byPlaza, curtainByPlaza, nPlazas: plazas.length, ok };
  });
  log("(N2) les 7 salles communes portent chacune les faits de la place et les rideaux de SES brins muets",
    g.ok && g.nPlazas === 7, `places=${g.nPlazas} affiches/place=${JSON.stringify(g.byPlaza)} rideaux/place=${JSON.stringify(g.curtainByPlaza)}`);
}

/* N3 : caméra et postes (téléport, panneau, raycast) */
{
  await page.evaluate(() => window.__musee.teleportRoom(3));
  await settle();
  const t = await page.evaluate(() => window.__musee.state());
  log("(N3) téléport par le plan : salle 3, couloir central, regard en avant",
    t.room === 3 && Math.abs(t.x) < 1 && Math.abs(t.yaw) < 0.02, `room=${t.room} x=${t.x.toFixed(2)} yaw=${(t.yaw*180/Math.PI).toFixed(1)}°`);
  const pick = await page.evaluate(() => {
    const pal = window.__musee.stations().find(s => s.kind === "poster" && s.lane === "pal");
    /* vitrine SOLO : un fait disputé hors salle commune (pose en néf, aucun rideau devant) */
    const vit = (() => {
      const cs = window.__musee.cases().filter(c => c.plaza < 0);
      const c0 = cs.find(c => window.__musee.stations().some(s => s.kind === "case" && s.i === c.i));
      return c0 && window.__musee.stations().find(s => s.kind === "case" && s.i === c0.i);
    })();
    return { k: pal && pal.key, i: pal && pal.i, vk: vit && vit.key };
  });
  await page.evaluate(k => window.__musee.focus(k), pick.k);
  await settle();
  const f = await page.evaluate(() => ({ panel: window.__musee.panel(),
    badge: document.getElementById("badge").classList.contains("show"),
    hit: window.__musee.rayHit(0, -0.03) }));
  log("(N3b) poste d'affiche palestinienne : panneau ouvert sur CETTE case, badge affiché",
    f.panel.open && f.panel.key === pick.k && f.badge, `panneau=${f.panel.key} badge=${f.badge}`);
  log("(N3c) le centre du viseur désigne bien CETTE affiche (raycast honnête)",
    f.hit && f.hit.kind === "poster" && f.hit.i === pick.i,
    f.hit ? `touché=${f.hit.kind} #${f.hit.i} (attendu #${pick.i})` : "rien");
  if (pick.vk) {
    await page.evaluate(k => window.__musee.focus(k), pick.vk); await settle();
    const v = await page.evaluate(() => ({ panel: window.__musee.panel(), hit: window.__musee.rayHit(0, 0),
      dis: /disputé/.test(document.getElementById("panel").textContent) }));
    log("(N3d) vitrine ouverte : le fait disputé est expliqué et vu sous le viseur",
      v.panel.open && v.hit && v.hit.kind === "case" && v.dis, `disputé=${v.dis} hit=${v.hit ? v.hit.kind : "none"}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  }
}

/* N4 : regard, clavier, menu, reduced-motion, eau */
{
  const g = await page.evaluate(() => {
    const y0 = window.__musee.state().yaw; window.__musee.nudgeLook(80, 0); const y1 = window.__musee.state().yaw;
    const p0 = window.__musee.state().pitch; window.__musee.nudgeLook(0, -90); const p1 = window.__musee.state().pitch;
    return { dy: y1 - y0, dp: p1 - p0 };
  });
  log("(N4) caméra suit la main (dx→yaw-, dy→pitch+)", g.dy < 0 && g.dp > 0, `Δyaw=${g.dy.toFixed(3)} Δpitch=${g.dp.toFixed(3)}`);
  await page.keyboard.press("Escape"); await page.waitForTimeout(250);
  /* fermer d'abord welcome + panneau éventuels (Escape successifs), puis menu */
  for (let tries = 0; tries < 4; tries++) {
    await page.keyboard.press("Escape"); await page.waitForTimeout(180);
    if (await page.evaluate(() => window.__musee.state().menu)) break;
  }
  const m = await page.evaluate(() => window.__musee.state().menu);
  log("(N4b) Échap ouvre le menu Échap", m === true, `menu=${m}`);
  await page.keyboard.press("Escape"); await page.waitForTimeout(250);
  const c2 = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const p2 = await c2.newPage(); const err2 = []; p2.on("pageerror", e => err2.push(String(e)));
  await p2.goto(PAGE, { waitUntil: "load" }); await p2.waitForTimeout(1100);
  const r = await p2.evaluate(() => {
    document.getElementById("welcome").classList.add("gone");
    const st = window.__musee.stations().find(s => s.kind === "poster");
    window.__musee.focus(st.key); const s = window.__musee.state();
    return { reduced: s.reduced, glide: s.gliding, near: Math.hypot(s.x - st.view.x, s.z - st.view.z) };
  });
  log("(N5) reduced-motion : saut instantané, aucun glissement, zéro erreur JS",
    r.reduced && !r.glide && r.near < 0.03 && err2.length === 0, `réduit=${r.reduced} glide=${r.glide} écart=${r.near.toFixed(3)} err=${err2.length}`);
  await c2.close();
}

/* N6 : lien profond ?ev= + mobile + zéro erreur */
{
  const probe = await page.evaluate(() => { let ei = -1; for (let i = 0; i < EV.length; i++) if (EV[i][1] === 1) { ei = i; break; }
    let room = 0; ERAS.forEach((e, k) => { if (EV[ei][0] >= e.a && EV[ei][0] < e.b) room = k; }); return { ei, room }; });
  await page.goto(PAGE + "?ev=" + probe.ei, { waitUntil: "load" }); await page.waitForTimeout(1100); await settle();
  const a = await page.evaluate(() => window.__musee.state());
  log("(N6) lien profond ?ev=N : atterrissage dans la salle de l'événement", a.room === probe.room,
    `ev=${probe.ei} salle attendue=${probe.room} obtenue=${a.room}`);

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p3 = await ctx.newPage(); const err3 = []; p3.on("pageerror", e => err3.push(String(e)));
  await p3.goto(PAGE, { waitUntil: "load" }); await p3.waitForTimeout(1100);
  const mob = await p3.evaluate(() => ({ noX: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    w: Math.round(document.querySelector("#stage canvas").getBoundingClientRect().width), wlk: !!document.getElementById("bWalk") }));
  log("(N6b) mobile 390 : zéro scroll horizontal, toile pleine largeur, entrée « Marcher » présente",
    mob.noX && mob.w === 390 && mob.wlk && err3.length === 0, `scrollX=${mob.noX} toile=${mob.w} err=${err3.length}`);
  await ctx.close();
}
const idxOK = await page.evaluate(async (u) => (await (await fetch(u)).text()).includes("perspective-N-musee4.html"), BASE + "/index-comparatif.html");
log("(N6c) N présentée dans index-comparatif", idxOK, "");
log("(N7) aucune erreur JavaScript sur toute la batterie", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

await browser.close();
console.log("\n===== RESULTATS verif_musee4 (×4) =====");
for (const r of results) console.log(r);
const fails = results.filter(r => r.startsWith("FAIL")).length;
console.log(fails === 0 ? "TOUS LES CHECKS PASSENT" : fails + " CHECK(S) EN ECHEC");
process.exit(fails === 0 ? 0 : 1);
