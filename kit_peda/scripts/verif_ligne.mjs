// verif_ligne.mjs — vérification de la variante M « La Ligne du temps » (une allée chronologique, 91 salles, un fait par salle, 7 seuils dorés).
// Usage : serveur du repo sur un port, puis depuis la racine du repo :
//   node scripts/verif_ligne.mjs        (POC_BASE=http://localhost:8911/kit_peda/frise si autre port)
// S'appuie sur window.__ligne (API de harnais de la page). Exits 0 si tout passe.
import { createRequire } from "module";
import { mkdirSync } from "fs";
import { fileURLToPath } from "url";
let chromium;
try { chromium = createRequire(import.meta.url)("playwright").chromium; }
catch { console.error("playwright absent du node_modules du repo — lancer scripts/tars_setup_runtime.ps1 d'abord"); process.exit(2); }

const ART = fileURLToPath(new URL("../artifacts/", import.meta.url));
mkdirSync(ART, { recursive: true });
const BASE = process.env.POC_BASE || "http://localhost:8911/kit_peda/frise";
const PAGE = BASE + "/perspective-M-ligne.html";
const results = [];
function log(id, pass, evidence) { results.push((pass ? "PASS" : "FAIL") + "  " + id + " — " + evidence); }

const browser = await chromium.launch({ channel: "msedge", headless: true, args: (process.env.K_GL === "sw" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []) });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
const dismiss = () => page.evaluate(() => document.getElementById("welcome").classList.add("gone"));
const shot = async (name) => {
  await dismiss();
  await page.waitForTimeout(650); await page.screenshot({ path: ART + name + ".png", timeout: 90000 });
};

/* ---------- M0 : seuil Three.js — la scène vit sur le bundle vendorisé ---------- */
await page.goto(PAGE + "?nocache=" + Date.now(), { waitUntil: "load" });
await page.waitForTimeout(1500);
{
  const s = await page.evaluate(() => ({
    has: !!window.__ligne && typeof window.__ligne.focus === "function",
    rev: window.THREE ? window.THREE.REVISION : null,
    canvas: (() => { const c = document.querySelector("#stage canvas"); if (!c) return [0, 0];
      const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
    fallback: (() => { const f = document.getElementById("fallback"); return f ? getComputedStyle(f).display : "ABSENT"; })(),
  }));
  log("(M0) seuil Three.js : scène vivante sur le bundle vendorisé (REVISION 187, zéro CDN)",
    s.has && s.rev === "187" && s.fallback === "none" && s.canvas[0] >= 1400 && s.canvas[1] >= 700,
    `api=${s.has} rev=${s.rev} toile=${s.canvas.join("×")} fallback=${s.fallback}`);
  if (!s.has) {
    await browser.close();
    console.log("\n===== RÉSULTATS verif_ligne ====="); results.forEach((r) => console.log(r));
    console.log("--- ARRÊT : window.__ligne absente (exception dans le module page)"); process.exit(1);
  }
  await shot("M-default");
}

/* ---------- M1 : inventaires — 91 faits, 91 salles, une affiche par salle, rien en double ---------- */
{
  const inv = await page.evaluate(() => {
    const C = window.__ligne, c = C.counts();
    const vals = Object.values(c.perBrin);
    const sommeN = vals.reduce((s, v) => s + v.n, 0);
    const sommeP = vals.reduce((s, v) => s + v.posters, 0);
    const yrs = C.rooms().map((r) => C.fait(r.i).year);
    let decro = 0;
    for (let q = 1; q < yrs.length; q++) if (yrs[q] < yrs[q - 1]) decro++;
    const posts = C.posters();
    const clefs = new Set(); let clefMauvaise = 0;
    posts.forEach((p) => { if (p.key !== "m" + p.i) clefMauvaise++; clefs.add(p.key); });
    return { corpus: c.corpus, rooms: c.rooms, posters: posts.length, sommeN, sommeP,
      bands: c.bands, eras: c.eras, decro, clefMauvaise, uniques: clefs.size };
  });
  const ok1 = inv.corpus === 91 && inv.rooms === 91 && inv.posters === 91 &&
    inv.sommeN === 91 && inv.sommeP === 91 && inv.bands === inv.eras && inv.bands >= 1 &&
    inv.decro === 0 && inv.clefMauvaise === 0 && inv.uniques === 91;
  log("(M1) inventaires : 91 faits = 91 salles = 91 affiches, ères ordonnées, clés m+i uniques",
    ok1,
    `corpus=${inv.corpus} salles=${inv.rooms} affiches=${inv.posters} perBrin(n)=${inv.sommeN} perBrin(affiches)=${inv.sommeP} bandes=${inv.bands} eras=${inv.eras} decro=${inv.decro} mauvaises-clefs=${inv.clefMauvaise} clefs-uniques=${inv.uniques}`);
}

/* ---------- M2 : marche continue — l'axe central est vivant de bout en bout, portes comprises ---------- */
{
  const w = await page.evaluate(() => {
    const C = window.__ligne, G = C.geo;
    let ruptures = 0; const premiers = [];
    for (let z = -0.5; z >= C.ZMIN + 0.5; z -= 0.05) {
      if (!C.walkable(0, z)) { ruptures++; if (premiers.length < 6) premiers.push(z.toFixed(2)); }
    }
    const rm = C.rooms(), pas = Math.max(1, Math.floor(rm.length / 20));
    const zs = [];
    for (let q = 0; q < rm.length; q += pas) zs.push(rm[q].zt, rm[q].zb);
    zs.push(-G.HE, C.ZW_EXIT);
    const portesMortes = [];
    zs.forEach((z) => [0.9, -0.9].forEach((x) => {
      if (!C.walkable(x, z) && portesMortes.length < 8) portesMortes.push(x + "@" + z.toFixed(1));
    }));
    return { ruptures, premiers, portesMortes, testes: zs.length * 2 };
  });
  log("(M2) marche continue : l'axe x=0 descend de l'entrée à la muraille sans bande morte, portes franchissables à x=±0,9",
    w.ruptures === 0 && w.portesMortes.length === 0,
    `ruptures=${w.ruptures}${w.premiers.length ? " [" + w.premiers.join(",") + "]" : ""} portes-mortes=${w.portesMortes.length}/${w.testes}${w.portesMortes.length ? " [" + w.portesMortes.join(",") + "]" : ""}`);
}

/* ---------- M3 : chaque poste est cadré depuis son viewpoint — le rayon central touche l'affiche visée ---------- */
{
  const res = await page.evaluate(async () => {
    const C = window.__ligne, out = { ratés: [], essayés: 0 };
    const st = C.stations();
    const pas = Math.max(1, Math.floor(st.length / 15));
    for (let q = 0; q < st.length; q += pas) {
      const s = st[q]; out.essayés++;
      C.focus(s.key, true);
      let hit = null;
      for (let t = 0; t < 6 && !(hit && hit.key === s.key); t++) { hit = C.forwardHit(); if (!(hit && hit.key === s.key)) await new Promise((r) => setTimeout(r, 150)); }
      if (!(hit && hit.key === s.key)) out.ratés.push(s.key + "→" + (hit && hit.key ? hit.key : "miss"));
      if (C.panel().open) { const x = document.querySelector("#panel .x"); if (x) x.click(); }
    }
    return out;
  });
  log("(M3) cadrage : le rayon central touche l'affiche visée depuis son viewpoint (15 postes échelonnés)",
    res.ratés.length === 0, `échelonnés=${res.essayés} ratés=${res.ratés.length}${res.ratés.length ? " [" + res.ratés.slice(0, 6).join(", ") + "]" : ""}`);
}

/* ---------- M4 : panneau — la fiche du fait, la salle numérotée, le regard croisé, la divergence ---------- */
{
  const p = await page.evaluate(async () => {
    const C = window.__ligne;
    const st = C.stations().find((s) => s.q === 45);
    C.focus(st.key, true);
    await new Promise((r) => setTimeout(r, 250));
    const a = C.panel();
    const texte = document.querySelector("#panel").textContent;
    const ouvert = a.open, cleOk = a.key === st.key, retour = a.backHref;
    const voix = texte.includes("Autour du fait"), salle = texte.includes("salle 46");
    const x1 = document.querySelector("#panel .x"); if (x1) x1.click();
    const ferme = !C.panel().open;
    let divI = -1;
    for (let i = 0; i < 91; i++) { if (C.fait(i).div) { divI = i; break; } }
    let divOk = false;
    if (divI >= 0) {
      C.focus("m" + divI, true);
      await new Promise((r) => setTimeout(r, 250));
      divOk = document.querySelector("#panel").textContent.includes("lecture incertaine");
      const x2 = document.querySelector("#panel .x"); if (x2) x2.click();
    }
    return { ouvert, cleOk, retour, voix, salle, ferme, divI, divOk, wanted: st.key };
  });
  log("(M4) panneau : ouvre la bonne fiche (salle 46), regard croisé, retour à l'index, ferme ; divergence marquée « lecture incertaine »",
    p.ouvert && p.cleOk && p.retour === "index-comparatif.html" && p.voix && p.salle && p.ferme && p.divI >= 0 && p.divOk,
    `cle=${p.wanted} ouvert=${p.ouvert} retour=${p.retour} croise=${p.voix} salle46=${p.salle} ferme=${p.ferme} div=fait#${p.divI} incertaine=${p.divOk}`);
}

/* ---------- M5 : entrées profondes ?ere= et ?ev= ---------- */
{
  await page.goto(PAGE + "?ere=3&nocache=" + Date.now(), { waitUntil: "load" });
  await page.waitForTimeout(1400);
  const h3 = await page.evaluate(() => {
    const s = window.__ligne.state();
    const cur = Array.prototype.map.call(document.querySelectorAll("#nav button"), (b) => b.getAttribute("aria-current") === "true" ? b.getAttribute("data-target") : null).filter(Boolean);
    return { pos: s.pos, cur };
  });
  const ereOk = !!h3.pos && h3.pos.kind === "salle" && h3.pos.era === 3;
  const navOk = h3.cur.length === 1 && h3.cur[0] === "e3";
  const cible = await page.evaluate(() => { const r = window.__ligne.rooms().find((x) => x.q === 45); return { i: r.i }; });
  await page.goto(PAGE + "?ev=" + cible.i + "&nocache=" + Date.now(), { waitUntil: "load" });
  await page.waitForTimeout(1400);
  const d1 = await page.evaluate(() => window.__ligne.panel());
  await shot("M-deep-room");
  log("(M5) entrées profondes : ?ere=3 pose la caméra en salle d'ère 3 (nav aria-current), ?ev= ouvre la fiche à la bonne clé",
    ereOk && navOk && d1.open && d1.key === "m" + cible.i,
    `ere3=${h3.pos && h3.pos.kind}:${h3.pos && h3.pos.era} nav=[${h3.cur.join(",")}] ev=${cible.i}→${d1.key}/${"m" + cible.i} ouvert=${d1.open}`);
}

/* ---------- M6 : pas latéraux ZQSD — D à droite, Q à gauche, Z vers l'avant, mesurés en marche réelle ----------
   Loi identique à la gate L8 de verif_chapelet : on mesure le déplacement sous verrou souris contre le
   yaw mesuré (pas d'axe codé en dur) — la gate REJETTE le vecteur inversé. */
{
  await dismiss();
  await page.mouse.click(720, 450);   // geste utilisateur vérifié -> verrou souris sur la toile
  let lk = false;
  for (let i = 0; i < 25 && !lk; i++) { await page.waitForTimeout(100); lk = await page.evaluate(() => !!window.__ligne.state().locked); }
  let wmsg = "verrou souris indisponible sur ce poste — direction du pas NON mesurée";
  if (lk) {
    wmsg = await page.evaluate(async () => {
      const C = window.__ligne;
      C.closePanel();   // la batterie laisse des fiches ouvertes (deep links) : step() exige panneau fermé
      await new Promise((r) => setTimeout(r, 150));
      // LE SPOT ET LE YAW SONT CHERCHÉS, PAS SUPPOSÉS — walkable() est pur, on scanne avant de bouger
      // la caméra (leçon TARS 2026-11-27 : le spot « évident » plaçait parfois le cap dans un mur).
      const rooms = C.rooms();
      const spots = [{ x: 0, z: -3.5 }];   // hall d'entrée
      [10, 45, 80].forEach((q) => { const r = rooms.find((x) => x.q === q); if (r) spots.push({ x: r.x, z: (r.zt + r.zb) / 2 }); });
      spots.push({ x: 0, z: (C.ZMIN + C.ZW_EXIT) / 2 });   // hall de sortie « aujourd'hui »
      let YAW = null, SP = null;
      const ouvert = (sp, y) => {
        const F = [-Math.sin(y), -Math.cos(y)], R = [Math.cos(y), -Math.sin(y)];
        return C.walkable(sp.x + R[0] * 0.5, sp.z + R[1] * 0.5) && C.walkable(sp.x - R[0] * 0.5, sp.z - R[1] * 0.5) &&
               C.walkable(sp.x + F[0] * 0.5, sp.z + F[1] * 0.5);
      };
      scan: for (let pass = 0; pass < 2 && YAW === null; pass++)
        for (const sp of spots) for (let i = pass === 0 ? 1 : 0; i < 16; i++) {
          const y = i * Math.PI / 8;
          if (ouvert(sp, y)) { YAW = y; SP = sp; break scan; }
        }
      if (YAW === null) { document.exitPointerLock(); return "ok=false AUCUN SPOT OUVERT (droite+gauche+avant) trouvé"; }
      // sonde de vie de la boucle rAF : un snapTo glissé doit se terminer de lui-même.
      C.snapTo({ x: SP.x, z: SP.z, yaw: YAW, pitch: 0 }, false);
      await new Promise((r) => setTimeout(r, 800));
      const rafAlive = !C.state().gliding;
      // PASSER LES TOUCHES piloté par les IMAGES : on maintient la touche jusqu'à ce que la position
      // ait bougé (le rendu SwiftShader tourne parfois à ~1 image/s — une fenêtre de temps fixe
      // ne prenait 0 image et mesurait 0,00 m, ce n'était PAS le bug de direction).
      const go = async (k) => {
        C.snapTo({ x: SP.x, z: SP.z, yaw: YAW, pitch: 0 }, true);
        await new Promise((r) => setTimeout(r, 120));
        const a = C.state();
        document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
        await new Promise((r) => setTimeout(r, 250));
        const m0 = C.state();
        const dbg = "kd=" + !!(C.keys && C.keys[k]) + " panel=" + m0.panel + " lock=" + m0.locked + " glide=" + m0.gliding +
          " walkR=" + C.walkable(a.x + Math.cos(a.yaw) * 0.5, a.z - Math.sin(a.yaw) * 0.5);
        let dx = 0, dz = 0, tries = 0;
        while (tries < 120) {
          tries++;
          await new Promise((r) => setTimeout(r, 100));
          const b = C.state();
          dx = b.x - a.x; dz = b.z - a.z;
          if (Math.hypot(dx, dz) >= 0.35) break;
        }
        document.dispatchEvent(new KeyboardEvent("keyup", { key: k }));
        await new Promise((r) => setTimeout(r, 120));
        const b = C.state();
        const fdx = b.x - a.x, fdz = b.z - a.z, y = b.yaw;
        return { dist: Math.hypot(fdx, fdz), right: fdx * Math.cos(y) - fdz * Math.sin(y), fwd: -fdx * Math.sin(y) - fdz * Math.cos(y), dbg };
      };
      const d = await go("d"), q = await go("q"), z = await go("z");
      document.exitPointerLock();
      const ok = rafAlive && d.dist > 0.3 && q.dist > 0.3 && z.dist > 0.3 && d.right > 0.2 && q.right < -0.2 && z.fwd > 0.2;
      return `ok=${ok} raf=${rafAlive ? "vivant" : "MORTE"} D[${d.dbg}] Q[${q.dbg}] Z[${z.dbg}] ` +
        `D->droite=${d.right.toFixed(2)}m Q->gauche=${q.right.toFixed(2)}m Z->avant=${z.fwd.toFixed(2)}m pas=${d.dist.toFixed(1)}/${q.dist.toFixed(1)}/${z.dist.toFixed(1)}m`;
    });
  }
  await page.waitForTimeout(300);
  log("(M6) pas latéraux ZQSD mesurés en marche réelle : D va à droite, Q à gauche, Z vers l'avant (yaw oblique)",
    wmsg.startsWith("ok=true"), wmsg);
}

/* ---------- M7 : balayage fin de chaîne au pas de 5 cm — aucune bande morte sur la ligne des portes ----------
   Leçon 2026-11-27 (L9) : une continuité vérifiée au pas de 0,5 m ne prouve rien au pas de 5 cm.
   Ici l'allée est unique : toute bande morte de plus de 0,4 m hors les deux murs de bout est un trou. */
{
  const sweep = await page.evaluate(() => {
    const C = window.__ligne, bad = [];
    [0, 0.9, -0.9].forEach((x) => {
      let dead = null;
      for (let z = -0.2; z >= C.ZMIN; z -= 0.05) {
        const w = C.walkable(x, z);
        if (!w && dead === null) dead = z;
        if ((w || z <= C.ZMIN) && dead !== null) {
          const a = dead, b = z; dead = null;
          const width = a - b;
          if (a > -0.3 || b < C.ZMIN + 0.5) continue;   // murs d'entrée et de bout du temps
          if (width > 0.4) bad.push("x=" + x + " " + a.toFixed(2) + "→" + b.toFixed(2) + " (" + width.toFixed(2) + " m)");
        }
      }
    });
    return bad;
  });
  log("(M7) chaîne marchable au pas de 5 cm : aucune bande morte de plus de 0,4 m sur les lignes de portes (x=0, ±0,9)",
    sweep.length === 0, sweep.length ? sweep.slice(0, 6).join(" ; ") : "bandes=0 sur les 3 lignes");
}

/* ---------- M8 : captures humaines + console propre ---------- */
{
  let captures = 0;
  await page.goto(PAGE + "?nocache=" + Date.now(), { waitUntil: "load" });
  await page.waitForTimeout(1400);
  await shot("M-entree"); captures++;                                   // le hall d'entrée, l'allée qui descend
  await page.evaluate(() => window.__ligne.teleportEra(3));
  await page.waitForTimeout(700);
  const cadr = await page.evaluate(async () => {
    // Loi MESURÉE ici : cam.rotation.x = −pitch → ray.y = −sin(pitch) → pitch POSITIF = regard vers le SOL.
    // Leçon vision QC 2026-11-30 (×2) : recadrer dans le boyau, face à la porte, pitch NÉGATIF = regard en haut.
    // Leçon cadrage : cam.rotation n'est synchronisé QUE par frame() (rAF) — un forwardHit
    // dans le même tick lit la caméra périmée. Attendre deux rAF avant la mesure.
    const C = window.__ligne, er = C.eras()[3];
    const zt = C.rooms().find((r) => r.q === er.q0).zt;
    C.snapTo({ x: 0, z: zt + 1.35, yaw: 0, pitch: -0.45 }, true);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const hit = C.forwardHit();
    // branche hit : kind=ce qui est en face au lieu de l'axe haut — preuve directe si l'axe n'est pas libre.
    return { z: +(zt + 1.35).toFixed(2),
      dy: hit && hit.d ? +hit.d[1].toFixed(3) : null,
      face: hit && hit.kind ? hit.kind + (hit.key ? ":" + hit.key : "") + "@" + (+hit.dist).toFixed(2) : "ciel" };
  });
  log("(M8) cadrage M-ere : caméra dans le boyau, axe haut dégagé jusqu'au bandeau (loi mesurée pitch −0,45)",
    cadr.dy === null || cadr.dy > 0.25, `z=${cadr.z} ray.y=${cadr.dy} face=${cadr.face}`);
  await shot("M-ere"); captures++;                                      // dans le boyau, le bandeau doré de l'ère en face
  await page.evaluate(() => {
    const C = window.__ligne;
    const p = C.posters()[8];
    C.snapTo({ x: p.x, z: p.z + 2.2, yaw: 0, pitch: -0.05 }, true);     // dans la salle, face à l'affiche sur le plein
  });
  await shot("M-room"); captures++;
  await page.evaluate(() => {
    const C = window.__ligne;
    C.snapTo({ x: 0, z: C.ZMIN + 2.5, yaw: 0, pitch: 0 }, true);        // face à la muraille « aujourd'hui »
  });
  await shot("M-muraille"); captures++;
  const alive = await page.evaluate(() => !!window.__ligne && !!window.__ligne.state().pos);
  log("(M8) captures humaines (entrée, ère, salle, muraille) et zéro exception de page sur toute la batterie",
    captures === 4 && pageErrors.length === 0 && alive,
    `captures=${captures}/4 pageerror=${pageErrors.length} ${pageErrors.slice(0, 2).join(" | ").slice(0, 200)}`);
}

await browser.close();
console.log("\n===== RÉSULTATS verif_ligne =====");
results.forEach((r) => console.log(r));
const fails = results.filter((r) => r.startsWith("FAIL")).length;
console.log("--- " + (results.length - fails) + " PASS / " + fails + " FAIL");
process.exit(fails ? 1 : 0);
