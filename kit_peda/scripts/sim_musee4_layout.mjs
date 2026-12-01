// sim_musee4_layout.mjs — PREUVE offline du placement du « Musée ×4 » (4 néfs + salles communes).
// Extrait le bloc /*__LAYOUT_START__*/../*__LAYOUT_END__*/ de frise/perspective-N-musee4.html et
// l'exécute sur le corpus 4-voix (I2-data + K-data), puis vérifie : 1 fait = 1 affiche sur la néf
// de son brin (0 doublon / 0 oubli) ; rideaux == Σ(7 places × brins muets) = 21 ; vitrines == 12
// divergents ; salles communes présentes aux fenêtres des places ; géométrie bornée aux 4 néfs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "frise/perspective-N-musee4.html"), "utf8");
const i2 = fs.readFileSync(path.join(root, "frise/perspective-I2-data.js"), "utf8");
const M = new Function(i2 + ";return {EV,ERAS,TRACK_KEYS,PERS_KEYS,PERS,lvOf,titleOf,divergent,ERAS_DOC,MONTHS};")();
const K = new Function("var window={};\n" + i2 + "\n" + fs.readFileSync(path.join(root, "frise/perspective-K-data.js"), "utf8") +
  ";return window.__K_ALLIES;")();
const m = html.match(/\/\*__LAYOUT_START__\*\/([\s\S]*?)\/\*__LAYOUT_END__\*\//);
if (!m) { console.error("FAIL: marqueurs de mise en ray introuvables"); process.exit(1); }
const block = m[1];
const prelude = `
var GEO = { W:14, HALF:7, DEPTH:12.5, PART:0.3, WALLH:3.1, DOOR:2.6, U:5.5, EYE:1.62, X0:-21.45, CXW:14.3 };
var STEP = GEO.DEPTH + GEO.PART;
function roomRange(k){ var z0 = -k*STEP; return { z0:z0, z1:z0 - GEO.DEPTH }; }
var NROOM = ERAS.length;
function mClamp(v,a,b){ return v<a?a:(v>b?b:v); }
function yrOf(y){ return Math.floor(y); }
var window = { __K_ALLIES: ${JSON.stringify(K)} };
`;
let built;
try {
  built = new Function("EV","ERAS","TRACK_KEYS","PERS","lvOf","titleOf","divergent","MONTHS",
    prelude + block + ";return {posters,curtains,cases,PLAZAS,NEVS};")
    (M.EV, M.ERAS, M.TRACK_KEYS, M.PERS, M.lvOf, M.titleOf, M.divergent, M.MONTHS);
} catch (e) { console.error("FAIL: layout N ne compile pas —", (e && e.message) || e); process.exit(1); }
const { posters, curtains, cases, PLAZAS, NEVS } = built;
const { EV, TRACK_KEYS, divergent } = M;
let fails = 0; const fail = (s) => { console.log("FAIL:", s); fails++; };
const brOf = (i) => TRACK_KEYS[EV[i][1]];

// 1) un fait = une affiche, sur la néf de son brin
const per = {}; posters.forEach(p => { per[p.i] = (per[p.i] || 0) + 1; if (brOf(p.i) !== p.lane) fail(`fait ${p.i} accroché sur néf ${p.lane} (devrait ${brOf(p.i)})`); });
for (const i of Object.keys(per)) if (per[i] > 1) fail(`fait ${i} dupliqué`);
const misses = EV.map((_, i) => i).filter(i => !(i in per));
if (misses.length) fail(`faits sans affiche : ${misses.slice(0, 5).join(",")}`);
if (posters.length !== EV.length) fail(`affiches ${posters.length} != corpus ${EV.length}`);

// 2) par brin : total (néf + places) == livre
for (const k of TRACK_KEYS) {
  const n = posters.filter(p => p.lane === k).length;
  const book = EV.filter(e => e[1] === TRACK_KEYS.indexOf(k)).length;
  if (n !== book) fail(`brin ${k} : affiches ${n} != livre ${book}`);
}

// 3) rideaux : 21, un par (place × brin silencieux), jamais posés sur un brin qui parle
const expCur = PLAZAS.reduce((s, p) => s + (TRACK_KEYS.length - new Set(p.ids.map(brOf)).size), 0);
if (curtains.length !== expCur) fail(`rideaux ${curtains.length} != ${expCur}`);
const seenC = new Set(); curtains.forEach(c => {
  const key = c.plaza + "-" + c.lane;
  if (seenC.has(key)) fail(`rideau dupliqué ${key}`); seenC.add(key);
  const p = PLAZAS[c.plaza];
  if (p.ids.some(i => brOf(i) === c.lane)) fail(`rideau sur brin qui parle place ${c.plaza}`);
});

// 4) vitrines == 12 divergents, chacun exactement une fois (certains en place, d'autres en néf)
const divs = EV.map((_, i) => i).filter(divergent);
const caseIds = new Set(cases.map(c => c.i));
if (cases.length !== divs.length) fail(`vitrines ${cases.length} != divergents ${divs.length}`);
if (divs.some(i => !caseIds.has(i))) fail("un divergent sans vitrine");

// 5) géométrie : affiches des néfs dans la largeur du bâtiment (± GXHalf) ; salles communes transversales
const XH = (NEVS.length * 14 + (NEVS.length - 1) * 0.3) / 2;
for (const p of posters) if (Math.abs(p.x) > XH + 1) fail(`affiche hors bâtiment x=${p.x.toFixed(1)}`);
for (const c of curtains) if (Math.abs(c.x) > XH + 1) fail(`rideau hors bâtiment x=${c.x.toFixed(1)}`);
const nPlace = posters.filter(p => p.plaza >= 0).length;
for (let j = 0; j < PLAZAS.length; j++) {
  const atPlaza = posters.filter(p => p.plaza === j).length;
  if (atPlaza !== PLAZAS[j].ids.length) fail(`place ${j} : ${atPlaza} affiches != ${PLAZAS[j].ids.length}`);
}

console.log(fails ? `SIM N FAILS=${fails}` :
  `SIM N OK — ${posters.length} affiches (1/fait) dont ${posters.filter(p=>p.plaza<0).length} sur néfs + ${nPlace} en salles communes ; ` +
  `${curtains.length} rideaux, ${cases.length} vitrines ; livrets par brin (néfs+places) = ` +
  TRACK_KEYS.map(k => posters.filter(p => p.lane === k).length).join("/") + ` ; géométrie 4 néfs OK`);
process.exit(fails ? 1 : 0);
