# Le Musée ×4 (N — « quatre chemins, salles communes ») — fiche de décision

Chantier demandé 2026-12-01 : une **variante walkable 4-voix dérivée de J** — plusieurs
chemins, un par récit, avec des salles qui réunissent les récits autour des évènements majeurs.
Le concept n'est pas nouveau : c'est le blueprint `interne/plan-musee-x4.html` (J dupliqué 4 fois,
fusionné aux salles communes), resté au stade plan — **jamais walkable**. On le construit.

## Ce qui existe déjà (à ne pas dupliquer)
- `perspective-J-musee.html` : musée walkable **rénové au corpus 4-voix** (une affiche par fait,
  sur la paroi de son brin ; rideaux aux 7 places). Base de départ de la géométrie/caméra/harnais.
- `perspective-K-allees.html` : **4 allées continues** + niches aux places — déjà « un chemin par
  brin ». Différence visée ici : K = des COULOIRS continus avec des niches ; N = des **salles-d'ère
  en enfilade par brin** (dérivées de J) qui s'OUVRENT l'une dans l'autre en une vraie **salle
  commune** transversale aux 7 moments. C'est le « rooms that reunite » demandé, pas des niches.
- `perspective-L-chapelet.html`, `M-ligne.html` : autres structures, hors périmètre.

## Modèle de géométrie (N) — verrouillé
- **4 nefs parallèles**, ordre spatial terd→gauche : `ter · pal · isr · occ` (le sol à l'extérieur,
  la main à l'extérieur — doctrine K). Chaque nef = une copie de l'enfilade de 7 salles-d'ère de J
  (porte centrale entre salles), qui n'accroche que les faits de SON brin.
- **Temps partagé** : z comme dans J (7 salles de 12,5 m, cloisons 0,3 m, STEP 12,8) ; les 4 nefs sont
  alignées sur le même axe du temps, décalées en x (largeur 14 m + cloison 0,3 m).
- **Un fait = une affiche**, sur la paroi latérale de sa ntitulaire (fats hors place), positionnée par
  année — deux faces (gauche/droite) de la nef pour la capacité (comme K).
- **Salle commune** aux 7 places (fenêtres K) : sur la fenêtre du temps [y0,y1], les cloisons
  longitudinales entre les 4 nefs **s'ouvrent** → une seule salle large qui traverse toute la largeur
  du bâtiment. Les faits de la fenêtre y vivent en **niches transversales** (face du fond de la salle) ;
  un brin absent de la fenêtre y pend **son rideau** ; une **vitrine dorée** au centre (fait disputé).
- **Vitrines** = les 12 faits disputés `[?]/[!]` (code doré, dérivé du corpus), placées dans la nef de
  leur brin (hors place) ou dans la salle commune (dans une fenêtre).
- **Rideaux** = 21 (7 places × 3 brins muets), en salle commune uniquement. Silence relocalisé comme J.
- **Changement de chemin** : on ne passe d'un récit à l'autre QUE par les salles communes (clairières),
  comme K. La rareté des rencontres est la thèse, elle se marche.

## Contrat de comptage (identique à J — dérivé du corpus, jamais codé)
- Affiches : **91** (1 par fait, 16/28/30/17 par brin). Vitrines : **12**. Rideaux : **21**.
- Re-vérifié par le sim hors-ligne et la battery browser avant de déclarer done.

## Ce qui est réutilisé tel quel (éprouvé par J)
Doctrine caméra (stations + E, téléport, `?ev`, reduced-motion, repli WebGL → liste, mobile), panneau
DOM = source d'accessibilité, extraction `__LAYOUT__`/`__LAYOUT_END__` + sim offline, API harnais
`__musee` (réutilisée), battery `verif_*.mjs`. Le corpus 4-voix ne porte pas d'indices chapitre →
pas de lien « séquence du kit », `?ev=N` conservé (décision J4).

## Fichiers
- `frise/perspective-N-musee4.html` (la variante walkable, dérivée de J).
- `scripts/sim_musee_<N>.mjs` (preuve offline par brin + places).
- `scripts/verif_musee4.mjs` + ajout au runner `tars_run_verifs.ps1`.
- Entrée dans `frise/index-comparatif.html` et `interne/` décisions.
