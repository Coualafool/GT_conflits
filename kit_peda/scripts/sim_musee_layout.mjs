// sim_musee_layout.mjs — PREUVE du modèle de placement du Musée 4-voix (node, sans navigateur).
// Extrait le bloc /*__LAYOUT_START__*/../*__LAYOUT_END__*/ de frise/perspective-J-musee.html
// et l'exécute sur le CORPUS ACTUEL (perspective-I2-data.js + perspective-K-data.js), puis vérifie :
//   - chaque fait pend UNE fois, sur la paroi de SON brin (aucun doublon, aucun oubli) ;
//   - les rideaux n'existent qu'aux 7 places, un par (place × brin silencieux) ;
//   - les vitrines == faits disputés ([?]/[!]) ;
//   - géométrie : parois, portée des murs, ordre-année par rangée, garde des cloisons, portes ménagées.
// La page et cette preuve partagent le MEME code.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "frise/perspective-J-musee.html"), "utf8");

const i2src = fs.readFileSync(path.join(root, "frise/perspective-I2-data.js"), "utf8");
const M = new Function(i2src + ";" +
  "return {EV,ERAS,TRACK_KEYS,PERS_KEYS,PERS,lvOf,titleOf,divergent,ERAS_DOC,MONTHS};")();
const K = new Function("var window={};\n" + i2src + "\n" +
  fs.readFileSync(path.join(root, "frise/perspective-K-data.js"), "utf8") +
  ";return window.__K_ALLIES;")();

const mm = html.match(/\/\*__LAYOUT_START__\*\/([\s\S]*?)\/\*__LAYOUT_END__\*\//);
if (!mm) { console.error("FAIL: marqueurs de mise en ray introuvables dans la page"); process.exit(1); }
const block = mm[1];
const geoTxt = html.match(/var GEO = \{[^}]+\};/)[0];
const prelude = `
var GEO = ${geoTxt.match(/\{[\s\S]*\}/)[0]};
var STEP = GEO.DEPTH + GEO.PART;
function roomRange(k){ var z0 = -k*STEP; return { z0:z0, z1:z0 - GEO.DEPTH }; }
var NROOM = ERAS.length;
function mClamp(v,a,b){ return v<a?a:(v>b?b:v); }
function yrOf(y){ return Math.floor(y); }
var window = { __K_ALLIES: ${JSON.stringify(K)} };
`;
let built;
try {
  built = new Function("EV","ERAS","TRACK_KEYS","PERS_KEYS","PERS","lvOf","titleOf","divergent","ERAS_DOC","MONTHS",
    prelude + block + ";return {posters,curtains,cases,PLAZAS,GEO,roomRange,PW,CH,YA,YB,backFace};")
    (M.EV, M.ERAS, M.TRACK_KEYS, M.PERS_KEYS, M.PERS, M.lvOf, M.titleOf, M.divergent, M.ERAS_DOC, M.MONTHS);
} catch (e) { console.error("FAIL: le layout ne compile pas —", (e && e.message) || e); process.exit(1); }
const { posters, curtains, cases, PLAZAS, GEO, roomRange, PW, CH } = built;
const { EV, ERAS, TRACK_KEYS, divergent } = M;

let fails = 0;
const fail = (msg) => { console.log("FAIL:", msg); fails++; };

const brOf = (i) => TRACK_KEYS[EV[i][1]];

// 1) un fait = une affiche, sur la paroi de son brin ; aucun doublon, aucun oubli (91/91)
const perEvent = {};
posters.forEach((p) => { perEvent[p.i] = (perEvent[p.i] || 0) + 1;
  if (brOf(p.i) !== p.lane) fail(`fait ${p.i} accroché au mauvais brin ${p.lane} (devrait ${brOf(p.i)})`);
  if (p.room !== undefined && (EV[p.i][0] < ERAS[p.room].a || EV[p.i][0] >= ERAS[p.room].b))
    fail(`fait ${p.i} hors de sa salle ${p.room} (${EV[p.i][0]})`);
});
for (const i of Object.keys(perEvent)) if (perEvent[i] > 1) fail(`fait ${i} accroché ${perEvent[i]} fois`);
const unposted = EV.map((_, i) => i).filter((i) => !(i in perEvent));
if (unposted.length) fail(`faits sans affiche : ${unposted.slice(0, 5).join(",")}`);

// 2) compte par brin == livre du corpus (16/28/30/17)
for (const k of TRACK_KEYS) {
  const n = posters.filter((p) => p.lane === k).length;
  const book = EV.filter((e) => brOf(EV.indexOf(e)) === k).length;
  if (n !== book) fail(`affiches ${k}=${n} != livre ${book}`);
}

// 3) rideaux : uniquement aux 7 places, un par (place × brin silencieux)
if (PLAZAS.length !== 7) fail("nombre de places != 7");
const curtainSet = new Set();
curtains.forEach((c) => {
  const key = String(c.plaza) + "-" + c.lane;
  if (curtainSet.has(key)) fail(`rideau dupliqué ${key}`);
  curtainSet.add(key);
  if (c.plaza < 0 || c.plaza >= PLAZAS.length) fail(`rideau hors place ${c.plaza}`);
  const p = PLAZAS[c.plaza];
  const speaks = p.ids.some((i) => brOf(i) === c.lane);
  if (speaks) fail(`rideau posé sur un brin qui parle à la place ${c.plaza} (${c.lane})`);
});
const expectedCurtains = PLAZAS.reduce((s, p) => s + (TRACK_KEYS.length - new Set(p.ids.map(brOf)).size), 0);
if (curtains.length !== expectedCurtains) fail(`rideaux ${curtains.length} != attendus ${expectedCurtains}`);

// 4) vitrines == faits disputés
const divCount = EV.reduce((s, _, i) => s + (divergent(i) ? 1 : 0), 0);
if (cases.length !== divCount) fail(`vitrines ${cases.length} != divergents ${divCount}`);
for (const v of cases) if (!divergent(v.i)) fail(`vitrine sur un fait non disputé ${v.i}`);

// 5) géométrie : parois latérales le long de z, fond/entrée le long de x, portée, ordre, gardes, portes
const XP = GEO.HALF - 0.12;
for (const p of posters) {
  const r = roomRange(p.room);
  if (p.lane === "pal" && Math.abs(p.x + XP) > 0.03) fail(`pal x=${p.x.toFixed(2)} (attendu -${XP})`);
  if (p.lane === "isr" && Math.abs(p.x - XP) > 0.03) fail(`isr x=${p.x.toFixed(2)} (attendu +${XP})`);
  if (p.lane === "ter" && (p.z > r.z0 + 0.15 || p.z < r.z0 - 0.15)) fail(`ter z hors paroi d'entrée r${p.room}`);
  if ((p.lane === "pal" || p.lane === "isr") && (p.z > r.z0 - 0.02 || p.z < r.z1 + 0.02))
    fail(`paroi latérale ${p.lane} z hors salle r${p.room}`);
  if (p.lane === "occ" && Math.abs(p.x) > GEO.OCCU - 0.2) fail(`occ portée x=${p.x.toFixed(2)}`);
  if (p.lane === "ter" && Math.abs(p.x) > GEO.OCCU - 0.2) fail(`ter portée x=${p.x.toFixed(2)}`);
}
for (const k of ["pal", "isr"]) for (let room = 0; room < ERAS.length; room++) for (const row of [1, 2]) {
  const P = posters.filter((p) => p.lane === k && p.room === room && (p.row || 0) === row).sort((a, b) => b.z - a.z);
  for (let q = 1; q < P.length; q++) if (P[q].year < P[q - 1].year - 1e-9) fail(`ordre-année ${k} salle ${room} rangée ${row}`);
}
for (const k of ["occ", "ter"]) for (let room = 0; room < ERAS.length; room++) for (const row of [1, 2]) {
  const P = posters.filter((p) => p.lane === k && p.room === room && (p.row || 0) === row).sort((a, b) => a.x - b.x);
  for (let q = 1; q < P.length; q++) if (P[q].year < P[q - 1].year - 1e-9) fail(`ordre-année ${k} salle ${room} rangée ${row}`);
}
for (const room of [0, 1, 2, 3, 4, 5]) {   // portes centrales du fond : aucune affiche occ ne les empiète
  posters.filter((p) => p.lane === "occ" && p.room === room).forEach((p) => {
    if (Math.abs(p.x) < GEO.DOOR / 2) fail(`affiche occ dans la porte salle ${room} x=${p.x.toFixed(2)}`);
  });
}
for (const c of cases) { const r = roomRange(c.room); if (c.z > r.z0 - 1.8 + 0.05 || c.z < r.z1 + 1.8 - 0.05) fail(`vitrine hors garde salle ${c.room}`); }
for (const c of curtains) { const r = roomRange(c.room); if (c.z > r.z0 + 0.6 || c.z < r.z1 - 0.6) fail(`rideau hors salle ${c.room} z=${c.z.toFixed(2)}`); }

// 6) totaux cohérents : tout événement est soit accroché, soit disputé (les deux peuvent coïncider)
if (posters.length !== EV.length) fail(`affiches ${posters.length} != corpus ${EV.length}`);
const side = { pal: 0, isr: 1, occ: 2, ter: 3 };
const orderOK = posters.every((p) => side[p.lane] !== undefined);
if (!orderOK) fail("paroi inconnue");

console.log(fails ? `SIM FAILS=${fails}` :
  `SIM OK — ${posters.length} affiches (1/fait, ${posters.filter(p=>p.lane==="occ").length}/${posters.filter(p=>p.lane==="pal").length}/${posters.filter(p=>p.lane==="isr").length}/${posters.filter(p=>p.lane==="ter").length} par brin), ` +
  `${curtains.length} rideaux (7 places × brin silencieux), ${cases.length} vitrines (disputés) ; ` +
  `éventail 1/fait, parois, ordre-année, gardes, portes, multiplicité rides tous verts`);
process.exit(fails ? 1 : 0);
