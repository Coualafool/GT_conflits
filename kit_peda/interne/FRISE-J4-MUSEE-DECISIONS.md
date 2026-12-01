# Le musée sur le corpus 4-voix — fiche de décision (J4)

Chantier demandé 2026-12-01 : **rebâtir le musée 3D marchable sur le corpus actuel**
(`perspective-I2-data.js`) — fin de l'obsolescence, la page `perspective-J-musee.html`
est la seule variante encore sur les anciennes données 3-voix (`poc-data.js` /
`poc-perspectives.js`, 93 faits, LV-matrix). Le reste du kit (I²/I³, K, L, M) est déjà
passé au corpus 4-voix.

## Ce que le corpus actuel impose (vérifié sur la donnée, 2026-12-01)
- `perspective-I2-data.js` : **91 faits**, 4 brins `occ` 16 · `pal` 28 · `isr` 30 · `ter` 17 ;
  7 ères neutres `ERAS` ; `EV = [année+mois/12, indice brin 0..3, titre, description]`.
  **Chaque fait appartient à UN brin** (identité = `EV[i][1]`) — ce n'est PLUS le modèle
  LV-matrix de J où chaque fait était raconté par plusieurs récits. `lvOf(i,k)` devient
  une taille-display (selon la longueur de la description), pas une présence narrative.
- `perspective-K-data.js` : les 7 « places » (fenêtres de convergence), qui déclarent
  **qui parle et qui se tait** à ce moment : promesses impériales (occ seul) · révolte
  partition Livre blanc (pal) · 1947-49 partage/Nakba (pal) · 1967 (isr) · 1987 (isr) ·
  1993 Oslo (isr) · 2023 rupture (ter). **Les silences éditoriaux vivent uniquement là** :
  un brin sans fait dans la fenêtre = rideau (niche voilée), comme dans K/L.
- `divergent(i)` (les marques `[?]/[!]` du document) : **12 faits** au total (occ 1,
  pal 5, isr 3, ter 3) — c'est le code doré « fait disputé », hérité tel quel.
- **Le corpus 4-voix ne porte plus les indices chapitre/section.** `EV[i][4]/[5]`, qui
  alimentaient les liens profonds `?ev=N` / `#s<chapitre>.<section>` de J, ont disparu.
  Toutes les pages 4-voix (M comprise, la plus récente) ont déjà abandonné ce lien.
  → Le musée J4 garde `?ev=N` (l'événement, toujours valide) et **abandonne le lien
  « ouvrir la séquence du kit »** ; la fiche reste lisible (titre, description, média).

## Décision de ré-architecture (les 4 voies, à une voix par fait)
1. **Quatre parois, une par brin** — fin du modèle « 3 récits sur 3 murs qui se
   disputent chaque fait ». Dans un musée à un fait-par-brin, chaque paroi porte
   **uniquement les faits de SON brin**. À l'époque où 3 brins se taisaient sur la
   majorité des faits (l'occupation 1967-93 est presque toute isr), le plafond à 3 voix
   mentait en accrochant chaque fait sur tous les murs. On accroche donc :
   - chaque fait sur la paroi de son brin uniquement (taille = lvOf),
   - **les rideaux n'existent que dans les 7 places** (un brin absent de la fenêtre y
     pend son rideau), seul cri éditorial de silence restant du corpus,
   - **les 12 faits `[?]/[!]`** restent au **code doré des vitrines** (fait disputé),
   - entrée/sortie : même enfilade de 7 salles d'ère, porte centrale, doctrine caméra J
     (stations + E, téléport/minimap, `?ev`, reduced-motion, repli sans WebGL intacte).
2. **Mapping des parois (grammaire fixe, apprise une fois)** : gauche = `pal`,
   droite = `isr`, fond = `occ`, **entrée/paroi derrière le visiteur = `ter`** — lecture
   intuitive à la marche : on traverse le territoire pour rejoindre les murs. (Ordre
   spatial repris de la doctrine K : le sol à l'extérieur, la main à l'extérieur.)
3. **La vitrine = le fait disputé** `[?]/[!]`, pas « 3 voix ». Le panneau d'une vitrine
   expose la thèse de chacun des 4 brins (4 intrigue, comme K). Le rideau reste une
   question posée (« que perd un récit à se taire ici ? ») — hérité de J, relocalisé
   aux seules places comme le veut K.
4. **Donnée partagée, zéro duplication** : le musée charge `perspective-I2-data.js` +
   `perspective-K-data.js` (via `perspective-K-data.js` qui exporte le même corpus) ;
   la page ne possède que la caméra. Même contrat que K/L/M.

## Ce qui est réutilisé tel quel (éprouvé par J)
Doctrine caméra J (stations + E, téléport navigateur/minimap, `?ev`, reduced-motion,
repli WebGL → liste), panneau DOM = source d'accessibilité, code doré = divergence,
props vitrines (jamais hitables), extraction `__LAYOUT_*` + sim hors-ligne AVANT passe
browser, battery `verif_musee.mjs` étendue au 4-voix.

## Gates / vérifications (avant + après le build)
- offline (`sim_musee_layout.mjs` regénéré) : exhaustive par paroi/place
  (affiches + rideaux == faits attendus de la fenêtre en place ; sur les murs,
  un fait = sa paroi d'appartenance, aucun doublon), zéro chevauchement,
  ordre-année par rangée, portée des murs, garde des portes centrales,
  vitrines == divergents.
- browser (`verif_musee.mjs` étendu) : API `__musee` sur la scène 3D réelle (4 parois,
  places, vitrines, caméra, panneau, repli, mobile, zéro erreur JS) ; captures pour
  revue d'œil.
