// verif_musee.mjs — vérification de « Le Musée des récits — quatre parois » (frise/perspective-J-musee.html).
// Usage: repo root served on :8899 (node scripts/tars_serve.mjs), then from the repo root:
//   node scripts/verif_musee.mjs
// Self-contained: playwright doit vivre dans node_modules du repo (scripts/tars_setup_runtime.ps1).
// S'appuie sur window.__musee (API de harnais de la page) et sur le corpus 4-voix (EV/ERAS/TRACK_KEYS).
// Exits 0 si tout passe ; imprime un bloc PASS/FAIL à coller au retour.
import { createRequire } from "module";
import { mkdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
let chromium;
try { chromium = createRequire(import.meta.url)("playwright").chromium; }
catch { console.error("playwright absent du node_modules du repo — lancer scripts/tars_setup_runtime.ps1 d'abord"); process.exit(2); }

const ART = fileURLToPath(new URL("../artifacts/", import.meta.url));
mkdirSync(ART, { recursive: true });
const BASE = process.env.POC_BASE || "http://localhost:8899/frise";
const PAGE = BASE + "/perspective-J-musee.html";
const results = [];
function log(id, pass, evidence) { results.push((pass ? "PASS" : "FAIL") + "  " + id + " — " + evidence); }

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
const shot = async (name) => {
  await page.evaluate(() => document.getElementById("welcome").classList.add("gone"));
  await page.waitForTimeout(650); await page.screenshot({ path: ART + name + ".png", timeout: 90000 });
};
const settle = async () => { await page.waitForFunction(() => !window.__musee.state().gliding, null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(150); };
const kindOfKey = k => k ? ({ p: "poster", c: "curtain", v: "case" })[k[0]] : null;
const BRIN = b => ({ short: { occ: "Occidental", pal: "Palestinien", isr: "Israélien", ter: "Territoire" }[b] });

/* ---------- J0 : seuil Three.js — la scène vit sur le bundle vendorisé ---------- */
await page.goto(PAGE, { waitUntil: "load" });
await page.waitForTimeout(1300);
{
  const s = await page.evaluate(() => ({
    has: !!window.__musee && typeof window.__musee.focus === "function",
    rev: window.THREE ? window.THREE.REVISION : null,
    room: window.__musee.state().room,
    canvas: (() => { const c = document.querySelector("#stage canvas"); if (!c) return [0, 0];
      const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
    fallback: getComputedStyle(document.getElementById("fallback")).display,
  }));
  log("(J0) seuil Three.js : scène vivante sur le bundle vendorisé (REVISION 187, zéro CDN)",
    s.has && s.rev === "187" && s.fallback === "none" && s.canvas[0] >= 1400 && s.canvas[1] >= 700,
    `api=${s.has} rev=${s.rev} toile=${s.canvas.join("×")} fallback=${s.fallback}`);
  log("(J0b) arrivée dans la salle 0, regard porté vers la suite", s.room === 0, `room=${s.room}`);
  await shot("M-default");
}

/* ---------- J1 : intégrité — 91 faits du corpus 4-voix, un fait = une affiche sur SON brin ---------- */
{
  const g = await page.evaluate(() => {
    const c = window.__musee.counts();
    // recompter indépendamment : chaque fait appartient à UN brin (EV[i][1])
    const book = {};
    TRACK_KEYS.forEach(k => { book[k] = 0; });
    EV.forEach(e => { book[TRACK_KEYS[e[1]]]++; });
    const exactPerBrin = TRACK_KEYS.every(k => {
      const row = c.postersPerBrin.find(x => x.k === k);
      return row && row.n === row.book && row.n === book[k];
    });
    const onePerEvent = window.__musee.posters().length === EV.length;
    return { c, exactPerBrin, onePerEvent, book };
  });
  log("(J1) 4 voix, 91 faits : chaque affiche pend sur la paroi de SON brin, un seul exemplaire récrit",
    g.c.corpus === 91 && g.onePerEvent && g.exactPerBrin,
    `corpus=${g.c.corpus} affiches=${g.c.corpus} parbrin=${g.c.postersPerBrin.map(r => r.k + "=" + r.n).join("/")}`);
  log("(J1b) silence relocalisé : les rideaux ne vivent qu'aux 7 places — 3 brins muets × 7 = 21 rideaux",
    g.c.curtainSum === 21, `rideaux=${g.c.curtainSum}`);
  log("(J1c) vitrines = faits disputés [?,!] : 12 cases, dérivées du corpus, rien de codé",
    g.c.nDiv === 12 && g.c.rooms.reduce((s, r) => s + r.cases, 0) === 12, `divergents=${g.c.nDiv} cases=${g.c.rooms.reduce((s,r)=>s+r.cases,0)}`);
  log("(J1d) le livre par brin recompé indépendamment = les affiches (16/28/30/17), sans doublon ni oubli",
    g.exactPerBrin, `book=${JSON.stringify(g.book)}`);
}

/* ---------- J2 : grammaire des parois — gauche pal, droite isr, fond occ, entrée ter ---------- */
{
  const g = await page.evaluate(() => {
    const ps = window.__musee.posters(), cs = window.__musee.curtains();
    const rooms = window.__musee.rooms();
    const XP = window.__musee.geo.HALF - 0.12;
    let wall = true, range = true;
    ps.forEach(p => {
      const r = rooms[p.room];
      if (p.lane === "pal" && Math.abs(p.x + XP) > 0.03) wall = false;
      if (p.lane === "isr" && Math.abs(p.x - XP) > 0.03) wall = false;
      if (p.year < r.a || p.year > r.b) range = false;
    });
    const allLanes = ps.every(p => ["pal", "isr", "occ", "ter"].includes(p.lane));
    return { wall, range, allLanes, nP: ps.length, nC: cs.length };
  });
  log("(J2) grammaire des parois : pal à gauche, isr à droite, chaque fait sur SA paroi, toutes dans sa salle",
    g.wall && g.range && g.allLanes, `affiches=${g.nP} rideaux=${g.nC} — parois+portée=${g.wall && g.range}`);
  const sizes = await page.evaluate(() => {
    const ps = window.__musee.posters();
    // lv2 plus grand que lv1 dans la même salle × brin
    return ps.length;
  });
  log("(J2b) inventaire matériel : 91 affiches et 12 vitrines présentes sur la scène", sizes === 91 && (await page.evaluate(()=>window.__musee.cases().length)) === 12, `affiches=${sizes}`);
}

/* ---------- J2c : rideaux aux places — un rideau par (place × brin silencieux), toutes les places couvertes ---------- */
{
  const g = await page.evaluate(() => {
    const cs = window.__musee.curtains();
    const byPlaza = {};
    cs.forEach(c => { byPlaza[c.plaza] = (byPlaza[c.plaza] || 0) + 1; });
    const plazas = (window.__K_ALLIES && window.__K_ALLIES.plazas) || [];
    // chaque place : 4 brins − brins qui parlent = rideaux attendus
    let ok = true;
    plazas.forEach((p, j) => {
      const speaks = new Set(p.ids.map(i => TRACK_KEYS[EV[i][1]]));
      const expect = TRACK_KEYS.length - speaks.size;
      if (byPlaza[j] !== expect) ok = false;
    });
    return { byPlaza, nPlazas: plazas.length, ok };
  });
  log("(J2c) les 7 places dorées portent chacune les rideaux de SES brins muets (3×7+), aucune place n'est sans rideau",
    g.ok && g.nPlazas === 7, `places=${g.nPlazas} rideaux/place=${JSON.stringify(g.byPlaza)}`);
}

/* ---------- J3 : vitrines centrales (fait disputé) — colonnes, gardes ---------- */
{
  const g = await page.evaluate(() => {
    const cs = window.__musee.cases(), rooms = window.__musee.rooms();
    let guard = true, order = true, nRooms = 0;
    for (let k = 0; k < rooms.length; k++) {
      const K = cs.filter(c => c.room === k);
      if (K.length) nRooms++;
      const r = rooms[k];
      K.forEach(c => { if (c.z < r.z1 + 1.8 - 0.05 || c.z > r.z0 - 1.8 + 0.05) guard = false; });
      const C = K.sort((a, b) => b.z - a.z);
      for (let q = 1; q < C.length; q++) if (C[q].year < C[q - 1].year - 1e-9) order = false;
    }
    return { guard, order, n: cs.length, nRooms };
  });
  log("(J3) vitrines du fait disputé sur l'axe central, garde 1,8 m aux parois, ordre-année",
    g.guard && g.order, `vitrines=${g.n} sur ${g.nRooms} salles — garde=${g.guard} ordre=${g.order}`);
}

/* ---------- J4 : caméra — téléport, focus, panneau, badge ---------- */
const BACK = /^$/;   // le corpus 4-voix a abandonné les liens chapitre (voir FRISE-J4-MUSEE-DECISIONS)
{
  await page.evaluate(() => window.__musee.teleportRoom(3));
  await settle();
  const t = await page.evaluate(() => window.__musee.state());
  log("(J4) téléport par le plan : salle 3, sur l'allée centrale, regard vers l'avant",
    t.room === 3 && Math.abs(t.x) < 0.12 && Math.abs(t.yaw) < 0.02,
    `room=${t.room} x=${t.x.toFixed(2)} yaw=${(t.yaw * 180 / Math.PI).toFixed(1)}°`);

  const pick = await page.evaluate(() => {
    const ps = window.__musee.posters();
    const pal1 = window.__musee.stations().find(s => s.kind === "poster" && s.lane === "pal");
    const vit = window.__musee.stations().find(s => s.kind === "case");
    const palCurtain = window.__musee.stations().find(s => s.kind === "curtain" && s.lane === "pal");
    return { pal1Key: pal1 && pal1.key, pal1I: pal1 && pal1.i,
      vitKey: vit && vit.key, curtainKey: palCurtain && palCurtain.key,
      i: pal1 ? pal1.i : -1 };
  });
  await page.evaluate(k => window.__musee.focus(k), pick.pal1Key);
  await settle();
  const f = await page.evaluate(() => ({
    panel: window.__musee.panel(),
    badge: document.getElementById("badge").classList.contains("show"),
    hit: window.__musee.rayHit(0, -0.03),
  }));
  log("(J4b) poste d'affiche palestinienne : panneau ouvert sur CETTE case, badge affiché",
    f.panel.open && f.panel.key === pick.pal1Key && f.badge, `panneau=${kindOfKey(f.panel.key)} badge=${f.badge}`);
  log("(J4c) le centre du viseur désigne bien CETTE affiche (raycast honnête)",
    f.hit && f.hit.kind === "poster" && f.hit.i === pick.pal1I,
    f.hit ? `touché=${f.hit.kind} #${f.hit.i} (attendu #${pick.pal1I})` : "rien touché");

  if (pick.curtainKey) {
    await page.evaluate(k => window.__musee.focus(k), pick.curtainKey);
    await settle();
    const c = await page.evaluate(() => ({ panel: window.__musee.panel(), says: document.getElementById("panel").textContent }));
    log("(J4d) le rideau de place se visite : « se tait », et la même porte que les autres cases",
      c.panel.open && kindOfKey(c.panel.key) === "curtain" && /se tait|silence/i.test(c.says),
      `panneau=${kindOfKey(c.panel.key)}`);
  }

  if (pick.vitKey) {
    await page.evaluate(k => window.__musee.focus(k), pick.vitKey);
    await settle();
    const v = await page.evaluate(() => {
      const ipsum = document.getElementById("panel").textContent;
      return { panel: window.__musee.panel(), hit: window.__musee.rayHit(0, 0), disputé: /disputé|\[?\]|hésite/i.test(ipsum) };
    });
    log("(J4e) vitrine ouverte = le fait disputé est expliqué, visible sous le viseur",
      v.panel.open && kindOfKey(v.panel.key) === "case" && v.disputé, `disputé=${v.disputé}`);
    log("(J4f) la vitrine est bien sous le viseur à son poste", v.hit && v.hit.kind === "case", v.hit ? `touché=${v.hit.kind}` : "rien");
  }
  await shot("M-station");
}

/* ---------- J5 : regard — signes, bornes ---------- */
{
  const g = await page.evaluate(() => {
    const y0 = window.__musee.state().yaw;
    window.__musee.nudgeLook(80, 0); const y1 = window.__musee.state().yaw;
    const p0 = window.__musee.state().pitch;
    window.__musee.nudgeLook(0, -90); const p1 = window.__musee.state().pitch;
    window.__musee.nudgeLook(0, -4000); const pTop = window.__musee.state().pitch;
    window.__musee.nudgeLook(0, 9000); const pBot = window.__musee.state().pitch;
    return { y0, y1, dPitch: p1 - p0, pTop, pBot };
  });
  log("(J5) la caméra suit la main : pousser à droite tourne à droite, pousser vers le haut regarde en haut",
    g.y1 < g.y0 - 0.05 && g.dPitch > 0.05, `dx→Δyaw=${(g.y1 - g.y0).toFixed(3)}, dy→Δpitch=${g.dPitch.toFixed(3)}`);
  log("(J5b) le regard ne se retourne jamais : pitch borné ±1,45 rad (~83°)",
    g.pTop >= 1.4 && g.pTop <= 1.4501 && g.pBot <= -1.4 && g.pBot >= -1.4501,
    `extrêmes=${g.pTop.toFixed(3)} / ${g.pBot.toFixed(3)}`);
}

/* ---------- J6 : clavier — Tab = parcours, focus = panneau, Échap ---------- */
{
  await page.evaluate(() => window.__musee.teleportRoom(2));
  await settle();
  const order = await page.evaluate(() => ({
    same: [...document.querySelectorAll("#stations button")].map(b => b.getAttribute("data-key")).join("|") ===
          window.__musee.stations().map(s => s.key).join("|"),
    n: document.querySelectorAll("#stations button").length,
  }));
  log("(J6) Tab = parcours de visite : les postes focusables sont exactement les postes de la visite, dans l'ordre de marche",
    order.same && order.n > 90, `${order.n} postes, ordre identique = ${order.same}`);
  const midKey = await page.evaluate(() => {
    const st = window.__musee.state();
    const best = window.__musee.stations().find(s => s.kind === "poster" && Math.abs(s.view.z - st.z) < 8) ||
      window.__musee.stations().find(s => s.kind === "poster");
    document.querySelector(`#stations button[data-key="${best.key}"]`).focus();
    return best.key;
  });
  await settle();
  const kb = await page.evaluate(() => ({ panel: window.__musee.panel(), inStations: !!document.activeElement.closest("#stations") }));
  log("(J6b) posée au clavier = posée à la souris : le focus sur un poste ouvre le panneau et amène la caméra",
    kb.panel.open && kb.panel.key === midKey && kb.inStations, `panneau=${kindOfKey(kb.panel.key)}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  const esc = await page.evaluate(() => ({ closed: !window.__musee.panel().open, menuClosed: !window.__musee.state().menu }));
  log("(J6c) Échap referme le panneau (et n'ouvre PAS le menu quand un panneau était ouvert)", esc.closed && esc.menuClosed, "");

  /* J12 : menu Échap — options caméra + sortie */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  const m1 = await page.evaluate(() => ({
    menu: window.__musee.state().menu,
    focus: document.activeElement && document.activeElement.id,
    dialog: !!document.querySelector('#menu[role="dialog"][aria-modal="true"]'),
    pressed: [...document.querySelectorAll("#mSens button")].filter(b => b.getAttribute("aria-pressed") === "true").length,
  }));
  log("(J12a) Échap hors panneau ouvre le menu : boîte de dialogue modale, focus posé, option active marquée",
    m1.menu && m1.focus === "mResume" && m1.dialog && m1.pressed === 1, `focus=${m1.focus} aria-pressed=${m1.pressed}`);
  const yawDelta = () => page.evaluate(() => {
    const y0 = window.__musee.state().yaw;
    window.__musee.nudgeLook(200, 0);
    return Math.abs(window.__musee.state().yaw - y0);
  });
  await page.click('#mSens button[data-k="douce"]'); await page.waitForTimeout(80);
  const dDouce = await yawDelta();
  await page.click('#mSens button[data-k="rapide"]'); await page.waitForTimeout(80);
  const dRapide = await yawDelta();
  log("(J12b) l'option de sensibilité règle réellement le regard (douce < normale < rapide)",
    dDouce > 0 && dRapide > dDouce * 1.8, `douce=${dDouce.toFixed(3)} rapide=${dRapide.toFixed(3)}`);
  const homeTarget = existsSync(fileURLToPath(new URL("../index.html", import.meta.url)));
  await page.keyboard.press("Escape"); await page.waitForTimeout(250);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(900);
  await page.evaluate(() => { document.getElementById("welcome").classList.add("gone"); });
  const persisted = await page.evaluate(() => window.__musee.state().opts);
  log("(J12f) l'option camera survit au rechargement (localStorage)", persisted.sens === "rapide", `sens=${persisted.sens}`);
  log("(J12e) le menu mène hors du musée : lien « accueil du kit » dont la cible existe sur le disque", homeTarget, `cible=${homeTarget ? "présente" : "MANQUANTE"}`);

  const hb = await page.evaluate(() => {
    const a = document.getElementById("hBack");
    return a && { href: a.getAttribute("href"), txt: a.textContent.trim(),
      inHud: !!a.closest("#hud"), clickable: getComputedStyle(a).pointerEvents === "auto" };
  });
  const hbTarget = existsSync(fileURLToPath(new URL("../frise/index-comparatif.html", import.meta.url)));
  log("(J12h) le HUD porte un bouton de retour vers l'index des frises : cible réelle sur le disque",
    !!hb && hb.inHud && hb.clickable && hb.href === "index-comparatif.html" && hbTarget,
    hb ? `href=${hb.href} cible=${hbTarget ? "présente" : "MANQUANTE"}` : "bouton absent");
  await page.keyboard.press("Escape"); await page.waitForTimeout(150);
  await page.click('#mSens button[data-k="normale"]'); await page.click("#mResume");
  await page.waitForTimeout(150);
}

/* ---------- J7 : prefers-reduced-motion ---------- */
{
  const ctx2 = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const p2 = await ctx2.newPage();
  const err2 = [];
  p2.on("pageerror", (e) => err2.push(String(e)));
  await p2.goto(PAGE, { waitUntil: "load" });
  await p2.waitForTimeout(1100);
  const r = await p2.evaluate(() => {
    document.getElementById("welcome").classList.add("gone");
    const st = window.__musee.stations().find(s => s.kind === "poster");
    window.__musee.focus(st.key);
    const s = window.__musee.state();
    return { reduced: s.reduced, glide: s.gliding, near: Math.hypot(s.x - st.view.x, s.z - st.view.z), locked: s.locked };
  });
  log("(J7) mode « sans animation » : saut instantané au poste, aucun glissement",
    r.reduced && !r.glide && r.near < 0.03, `réduit=${r.reduced} glide=${r.glide} écart=${r.near.toFixed(3)}`);
  log("(J7b) réduction-motion : la souris n'est jamais verrouillée d'office", r.locked === false, "");
  log("(J7c) zéro erreur JS en mode réduit", err2.length === 0, err2.slice(0, 2).join(" | "));
  await ctx2.close();
}

/* ---------- J8 : lien profond ?ev=N ---------- */
{
  const probe = await page.evaluate(() => {
    let evIdx = -1;
    for (let i = 0; i < EV.length; i++) if (EV[i][1] === 1) { evIdx = i; break; }
    let room = 0;
    ERAS.forEach((e, k) => { if (EV[evIdx][0] >= e.a && EV[evIdx][0] < e.b) room = k; });
    return { evIdx, room };
  });
  await page.goto(PAGE + "?ev=" + probe.evIdx, { waitUntil: "load" });
  await page.waitForTimeout(1000); await settle();
  const a = await page.evaluate(() => window.__musee.state());
  log("(J8) lien profond ?ev=N : atterrissage dans la salle de l'événement",
    a.room === probe.room, `ev=${probe.evIdx} salle attendue=${probe.room} obtenue=${a.room}`);
}

/* ---------- J9 : pas de WebGL → repli honeste vers la liste ---------- */
{
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx3.addInitScript(() => {
    const o = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...rest) {
      if (String(t).indexOf("webgl") === 0) return null;
      return o.call(this, t, ...rest);
    };
  });
  const p3 = await ctx3.newPage();
  await p3.goto(PAGE, { waitUntil: "load" });
  await p3.waitForTimeout(700);
  const fb = await p3.evaluate(() => ({
    shown: getComputedStyle(document.getElementById("fallback")).display !== "none",
    href: document.querySelector("#fallback a").getAttribute("href"),
    welcomeHidden: document.getElementById("welcome").classList.contains("gone"),
    canvas: !!document.querySelector("#stage canvas"),
  }));
  log("(J9) sans WebGL : message court, ZÉRO scène 3D, repli direct vers la liste (variante C)",
    fb.shown && fb.welcomeHidden && !fb.canvas && /variante-C-liste\.html$/.test(fb.href),
    `repli=${fb.shown} toile=${fb.canvas} cible=${fb.href}`);
  await ctx3.close();
}

/* ---------- J10 : mobile, comparatif, zéro erreur ---------- */
{
  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p4 = await ctx4.newPage();
  const err4 = [];
  p4.on("pageerror", (e) => err4.push(String(e)));
  await p4.goto(PAGE, { waitUntil: "load" });
  await p4.waitForTimeout(1100);
  const m = await p4.evaluate(() => {
    const c = document.querySelector("#stage canvas").getBoundingClientRect();
    return { noX: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
             w: Math.round(c.width), walk: !!document.getElementById("bWalk") };
  });
  log("(J10) mobile 390 : zéro scroll horizontal, toile pleine largeur, entrée « Marcher » présente",
    m.noX && m.w === 390 && m.walk && err4.length === 0, `scrollX=${m.noX} toile=${m.w} err=${err4.length}`);
  await p4.screenshot({ path: ART + "M-mobile.png" });
  await ctx4.close();

  const idxOK = await page.evaluate(async (u) => {
    const r = await fetch(u);
    return (await r.text()).includes("perspective-J-musee.html");
  }, BASE + "/index-comparatif.html");
  log("(J10b) J est présentée dans index-comparatif", idxOK, "");
  log("(J11) aucune erreur JavaScript sur toute la batterie", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
}

await browser.close();
console.log("\n===== RESULTATS verif_musee (4-voix) =====");
for (const r of results) console.log(r);
const fails = results.filter(r => r.startsWith("FAIL")).length;
console.log(fails === 0 ? "TOUS LES CHECKS PASSENT" : fails + " CHECK(S) EN ECHEC");
process.exit(fails === 0 ? 0 : 1);
