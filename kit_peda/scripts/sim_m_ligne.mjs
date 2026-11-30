#!/usr/bin/env node
/* sim_m_ligne.mjs — preuve HORS-LIGNE de « La Ligne du temps » (aucun navigateur, aucun TARS).
   Extrait le bloc `var GEO = {` → `/*__LAYOUT_END__*​/` de perspective-M-ligne.html et le joue
   dans un vm avec le module de données réel (perspective-I2-data → EV, ERAS ; K-data n'est PAS
   chargée : la ligne ne connaît que les quatre fils du document). Disciplines héritées de
   sim_l_layout :
   - Les attentes viennent des DONNÉES (EV, ERAS) et des constantes GEO, jamais du placement lu.
   - La marche est éprouvée par la loi walkable de la page elle-même, balayée point par point.
   - Zéro inventaire figé : tout est recompté depuis EV ici, et comparé à la page. */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "frise", "perspective-M-ligne.html");

const page = fs.readFileSync(PAGE, "utf8");
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "frise", "perspective-I2-data.js"), "utf8"), ctx);

const a = page.indexOf("var GEO = {");
const b = page.indexOf("/*__LAYOUT_END__*/");
if (a < 0 || b < 0) { console.error("M0 FATAL — bornes du bloc layout introuvables"); process.exit(1); }
const block = page.slice(a, b);
const codeOnly = block.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
if (/\bconst\s|\blet\s/.test(codeOnly)) { console.error("M0 FATAL — const/let dans le bloc layout (interdits : lecture vm partagée)"); process.exit(1); }
if (/\bTHREE\b/.test(codeOnly)) { console.error("M0 FATAL — THREE dans le bloc layout (le layout doit se jouer sans scène 3D)"); process.exit(1); }
vm.runInContext(block, ctx);
/* la loi de marche vit après le layout (comme L : walkable pur, sans DOM) */
const wl0 = page.indexOf("function inRect");
const wl1 = page.indexOf("var glide = null;");
if (wl0 < 0 || wl1 < 0) { console.error("M0 FATAL — loi de marche introuvable dans la page"); process.exit(1); }
vm.runInContext(page.slice(wl0, wl1), ctx);

const L = vm.runInContext("({ GEO, BRINS, rooms, posters, rects, necks, bands, erasRuns, allStations, ZMIN, ZW_EXIT, brOf, eraOf })", ctx);
const walkable = vm.runInContext("walkable", ctx);
const EV = vm.runInContext("EV", ctx);
const ERAS = vm.runInContext("ERAS", ctx);
const lvOf = vm.runInContext("lvOf", ctx);

let fails = 0, passes = 0;
function ok(cond, label, detail) {
  if (cond) { passes++; console.log("PASS " + label); }
  else { fails++; console.log("FAIL " + label + (detail ? " — " + detail : "")); }
}
const E = 1e-6;

/* ---------- attendus DÉRIVÉS des données ---------- */
/* M0 : le bloc est jouable hors page — pureté déjà prouvée avant l'exécution */
ok(true, "M0 tranche de layout pure et bornée (ni const/let, ni THREE, marqueurs trouvés)");

/* M1 : bijection — un fait = une salle = une affiche, rien de double, rien d'oublié */
ok(L.rooms.length === EV.length && L.posters.length === EV.length && EV.length === 91,
   "M1a inventaires alignés sur le corpus (salles = affiches = faits = 91)",
   "salles=" + L.rooms.length + " affiches=" + L.posters.length + " corpus=" + EV.length);
const roomByEv = {};
L.rooms.forEach((r) => { roomByEv[r.i] = (roomByEv[r.i] || 0) + 1; });
const missing = EV.map((_, i) => i).filter((i) => !roomByEv[i]);
const doubled = EV.map((_, i) => i).filter((i) => roomByEv[i] > 1);
ok(missing.length === 0 && doubled.length === 0, "M1b chaque fait occupe exactement une salle",
   "manquants=" + missing.slice(0, 6).join(",") + " doublés=" + doubled.slice(0, 6).join(","));
const keySeen = {};
let dupKey = null;
L.posters.forEach((p) => { if (p.key !== "m" + p.i || keySeen[p.key]) dupKey = p.key; keySeen[p.key] = 1; });
ok(!dupKey, "M1c clés d'affiche « m+indice » uniques", dupKey);

/* M2 : chronologie stricte — une salle plus profonde = date plus tardive, égalité = ordre du document */
let chronoBad = "";
for (let q = 1; q < L.rooms.length; q++) {
  const ya = EV[L.rooms[q - 1].i][0], yb = EV[L.rooms[q].i][0];
  if (yb < ya || (yb === ya && !(L.rooms[q].i > L.rooms[q - 1].i))) chronoBad = "q=" + q;
}
ok(!chronoBad, "M2 chronologie stricte le long de la ligne (tie : ordre du document)", chronoBad);

/* M3 : géométrie chaînée — salle(5,6) + boyau(1,8), portes pile à l'empreinte, affiche au mur du fond */
let geoBad = "";
for (let q = 0; q < L.rooms.length; q++) {
  const r = L.rooms[q];
  if (Math.abs(r.zb - (r.zt - L.GEO.RD)) > E) geoBad = "q" + q + " zb≠zt−RD";
  if (q < L.rooms.length - 1 && Math.abs(L.rooms[q + 1].zt - (r.zb - L.GEO.NK)) > E) geoBad = "q" + q + "→q" + (q + 1) + " chaînon";
  if (r.x !== 0) geoBad = "q" + q + " x≠0 (la ligne ne dévie pas)";
  if (!geoBad) {
    const rr = L.rects.filter((t) => t.kind === "room" && t.q === q)[0];
    if (!rr || Math.abs(rr.x0 + (L.GEO.HALFW - 0.3)) > E || Math.abs(rr.x1 - (L.GEO.HALFW - 0.3)) > E ||
        Math.abs(rr.z0 - (r.zb + 0.15)) > E || Math.abs(rr.z1 - (r.zt - 0.15)) > E) geoBad = "q" + q + " emprise salle";
  }
  const pp = L.posters[q];
  if (!pp || pp.q !== q) geoBad = "q" + q + " affiche absente de son rang";
  else if (Math.abs(pp.z - (r.zb + 0.17)) > E || Math.abs(pp.y - 1.7) > E) geoBad = "q" + q + " affiche pas au mur du fond";
  if (geoBad) break;
}
ok(!geoBad, "M3 géométrie chaînée : salle→boyau→salle, portes pile, affiche à 0,17 du mur du fond", geoBad);

/* M4 : loi de l'affiche — jamais sur la porte, jamais sur la montante, format = niveau du fait,
   côté alterné (la porte au centre, l'œuvre sur le PLEIN) */
let loiBad = "";
L.posters.forEach((p) => {
  const lv = lvOf(p.i, L.brOf(p.i));
  const w = lv === 2 ? L.GEO.RPW.w2 : L.GEO.RPW.w1, h = lv === 2 ? L.GEO.RPW.h2 : L.GEO.RPW.h1;
  if (!(Math.abs(p.x) - p.w / 2 >= L.GEO.DOORW + 0.2 - 1e-9)) loiBad = p.key + " mord la porte";
  else if (!(Math.abs(p.x) + p.w / 2 <= L.GEO.HALFW - 0.05 + 1e-9)) loiBad = p.key + " mord la montante";
  else if (p.side !== (p.q % 2 ? 1 : -1)) loiBad = p.key + " côté non alterné";
  else if (p.lv !== lv || Math.abs(p.w - w) > E || Math.abs(p.h - h) > E) loiBad = p.key + " format ≠ niveau " + lv;
});
ok(!loiBad, "M4 loi de l'affiche : hors porte (≥0,2), hors montante, côté alterné, format = niveau", loiBad);

/* M5 : marche sur l'axe — du hall d'entrée à la muraille, zéro trou sous les pieds ;
   puis les seuils : à ±0,9 m de l'axe (l'ouverture fait 1,00 m), la porte sert de pont partout */
const dead = [];
const sweep = [];
for (let z = -0.5; z >= L.ZMIN + 0.5; z -= 0.05) sweep.push(z);
sweep.forEach((z) => { if (!walkable(0, z)) dead.push(z); });
/* regrouper les z morts en bandes contiguës (un trou = première et dernière cote du trou) */
const bandsZ = [];
dead.forEach((z) => {
  const last = bandsZ[bandsZ.length - 1];
  if (last && Math.abs(z - (last.fin - 0.05)) < 1e-9) last.fin = z;
  else bandsZ.push({ debut: z, fin: z });
});
const bandesTxt = bandsZ.map((bb) => "[" + bb.fin.toFixed(2) + " ; " + bb.debut.toFixed(2) + "]").join(" ");
ok(dead.length === 0, "M5a balayage de l'axe (pas de 0,05 m) : aucun cul-de-sac sur " + sweep.length + " points",
   dead.length + " points morts, bandes " + bandesTxt);
const seuilZ = [-L.GEO.HE, L.ZW_EXIT];
L.rooms.forEach((r) => { seuilZ.push(r.zt, r.zb); });
let pontBad = "";
seuilZ.forEach((z) => [-0.9, 0.9].forEach((x) => { if (!walkable(x, z) && !pontBad) pontBad = "x=" + x + " z=" + z.toFixed(2); }));
ok(!pontBad, "M5b ponts de porte : à ±0,9 m de l'axe, tout seuil (murs de salle, halls) se franchit", pontBad);

/* M6 : les deux murs scellés + les extrémités hors bâtiment — la ligne a un début et une fin */
ok(!walkable(0, -0.05), "M6a mur d'entrée scellé (on ne ressort pas par où on est entré)");
ok(!walkable(0, L.ZMIN + 0.05), "M6b muraille du temps scellée (la ligne ne se traverse pas)");
ok(!walkable(0, 0.5), "M6c derrière le visiteur, avant le mur d'entrée : rien à marcher");
ok(!walkable(0, L.ZMIN - 0.5), "M6d au-delà de la muraille : rien à marcher");

/* M7 : les sept ères du document — bandeau couronnant la première porte de chaque run,
   runs contigus, sans trou ni chevauchement, et toute la table des ères représentée */
ok(L.bands.length === L.erasRuns.length, "M7a un bandeau doré par run d'ère", L.bands.length + " vs " + L.erasRuns.length);
let runBad = "";
L.erasRuns.forEach((er, e) => {
  if (er.q1 - er.q0 + 1 < 1) runBad = "run" + e + " vide";
  const q0 = e === 0 ? 0 : L.erasRuns[e - 1].q1 + 1;
  if (!runBad && er.q0 !== q0) runBad = "run" + e + " trou ou chevauchement au rang " + q0 + "≠" + er.q0;
  if (!runBad) {
    for (let q = er.q0; q <= er.q1 && !runBad; q++) {
      const yr = EV[L.rooms[q].i][0];
      const ref = L.eraOf(yr);
      if (ref.a !== er.a || ref.b !== er.b || ref.label !== er.label) runBad = "rang " + q + " era≠eraOf";
    }
  }
  if (!runBad) {
    const zt0 = L.rooms[er.q0].zt, bd = L.bands[e];
    if (!bd || bd.q !== er.q0 || Math.abs(bd.z - (zt0 + 0.13)) > E || Math.abs(er.zBand - (zt0 + 0.13)) > E) runBad = "run" + e + " bandeau pas à zt+0,13";
  }
});
const couverture = L.erasRuns.length ? (L.erasRuns[0].q0 === 0 && L.erasRuns[L.erasRuns.length - 1].q1 === EV.length - 1) : false;
ok(!runBad && couverture, "M7b runs contigus couvrant les 91 faits, bandeau à zt+0,13 de la salle d'ouverture",
   runBad || (couverture ? "" : "couverture incomplète"));
const eraRepr = new Set(L.erasRuns.map((er) => er.label));
const manqEra = ERAS.map((e2) => e2.label).filter((lb) => !eraRepr.has(lb));
const lastEra = ERAS[ERAS.length - 1];
const horsEre = EV.map((_, i) => i).filter((i) => {
  const y = EV[i][0];
  return !ERAS.some((e2) => y >= e2.a && y < e2.b) && !(y >= lastEra.a && y < lastEra.b);
});
ok(eraRepr.size === ERAS.length && manqEra.length === 0 && horsEre.length === 0,
   "M7c les " + ERAS.length + " ères du document sont toutes foulées, aucun fait hors ère",
   "manquantes=" + manqEra.join(",") + " faits hors ère=" + horsEre.slice(0, 6).join(","));

/* M8 : stations Tab — l'ordre du temps EST l'ordre des postes, la vue recule de 1,7 m devant l'œuvre */
let stBad = "";
if (L.allStations.length !== EV.length) stBad = "postes=" + L.allStations.length;
L.allStations.forEach((s, si) => {
  const p = L.posters[si];
  if (!stBad && (s.order !== si || s.view.x !== p.x || Math.abs(s.view.z - (p.z + 1.7)) > E || s.key !== p.key)) stBad = "poste " + si + " (" + s.key + ")";
});
ok(!stBad, "M8 postes Tab : 91 postes dans l'ordre du temps, vus à 1,7 m devant l'affiche", stBad);

/* M9 : aucune cote folle — tout ce qui pose un mur, une porte, un bandeau doit être un nombre fini */
const numFields = {
  rooms: ["i", "q", "x", "zt", "zb"], posters: ["i", "q", "x", "z", "y", "lv", "w", "h", "rotY", "side"],
  rects: ["x0", "x1", "z0", "z1"], necks: ["z0", "z1", "q"], bands: ["q"], erasRuns: ["a", "b", "q0", "q1", "zBand"]
};
let nanBad = "";
outer: for (const arrName of Object.keys(numFields)) {
  const arr = L[arrName];
  for (let n = 0; n < arr.length; n++) for (const f of numFields[arrName]) {
    if (!isFinite(arr[n][f])) { nanBad = arrName + "[" + n + "]." + f + "=" + arr[n][f]; break outer; }
  }
  if (!nanBad && arrName === "posters" && arr.some((p) => !isFinite(p.view ? p.view.z : NaN))) nanBad = "posters.view.z";
}
if (!nanBad && (!isFinite(L.ZMIN) || !isFinite(L.ZW_EXIT))) nanBad = "ZMIN/ZW_EXIT";
ok(!nanBad, "M9 aucun NaN/Infinity dans les cotes (murs, portes, bandeaux, vues, ZMIN/ZW_EXIT)", nanBad);

/* M10 : rectangles sains — toute surface de marche est positive et bornée ; inventaire par nature */
let rectBad = "";
const parKind = {};
L.rects.forEach((r, n) => {
  parKind[r.kind] = (parKind[r.kind] || 0) + 1;
  if (rectBad) return;
  if (!(r.x0 < r.x1 && r.z0 < r.z1) || !isFinite(r.x0) || !isFinite(r.x1) || !isFinite(r.z0) || !isFinite(r.z1)) rectBad = "rect[" + n + "] " + r.kind;
});
const evid = Object.keys(parKind).sort().map((k) => k + "=" + parKind[k]).join(" ");
ok(!rectBad, "M10 tous les rectangles de marche sains (x0<x1, z0<z1, finis) — " + evid, rectBad);
ok(parKind.room === EV.length, "M10b une emprise « room » par fait (" + EV.length + ")", "trouvé " + parKind.room);
ok(parKind.hall === 2, "M10c deux halls (entrée + aujourd'hui)", "trouvé " + parKind.hall);

/* ---------- bilan ---------- */
console.log("--- SIM M : " + passes + " PASS / " + fails + " FAIL");
process.exit(fails ? 1 : 0);
