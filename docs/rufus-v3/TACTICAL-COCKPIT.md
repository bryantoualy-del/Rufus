# Rufus V3.1 — Tactical Combat Cockpit

## Audit de départ

Rufus était à `305a510`, fusion de la PR #38. Le cockpit V3.0 disposait déjà du sélecteur d’arme persistant, des charges et munitions natives, de la Sournoise préparée, des transactions d’attaque et des cartes de résultat. L’Arsenal horizontal et les boutons de suivi étaient les deux points d’entrée à réorganiser. La barre du tour ouvrait des menus de capacités avant d’atteindre la correction.

Références lues au départ. RPG Connect `598fcce` avec MRC V1.1 intégré et SR V1.2 issu de la PR #14. Encounter `ad95c9d` pour l’autorité du MJ sur les corrections, sauvegardes, réactions et effets de Rufus. Kobe `0491d06`, Samoth `d9b6e93` et Brackmard `7e7f70f` comme références de présentation et d’intégration.

## Parcours et inventaire

| Accès | Comportement |
| --- | --- |
| Arsenal | Cinq armes, assets existants, état d’équipement, sélection persistante et bonus avec Tireur d’élite si applicable. |
| Arme active | Dés, propriétés, charges d’Hexen, pouvoirs d’arme, dé psionique, stocks, profils et sélection indépendante des projectiles. |
| Attaque | Le bouton lit l’arme, le suivi natif et la disponibilité du bonus. La carte Touché/Raté reste distincte. Kori et Seconde lame reprennent le coût et les dés natifs. |
| Sournoise | Armement, conditions, correction par tour, critique, réaction hors tour et Lame du Feu Caché. Les modes et le d20 manuel restent à côté du bouton d’attaque. |
| Barre du tour | Action, Bonus et Réaction basculent en un clic. Le mode Guidé passe par la demande de correction existante si Encounter a autorité. Tour, repos, dégâts, mouvement et concentration gardent leurs accès. |
| Tactique | Actions pour Murmures psychiques, Blessure, Invisibilité. Bonus pour Ruse, Téléportation et Reconstitution. Réactions pour Esquive, opportunité et Sournoise hors tour. Autres capacités pour Chanceux, Truc de psi, Linceul et Agonie. |
| Vision | Le même formulaire et le même moteur sont utilisables depuis Combat ou Sorts & pouvoirs. La révélation, l’avantage, le critique, la concentration et le contrecoup suivent les règles actuelles. La durée de 60 s s’applique via le circuit Encounter existant. En autonome, la fiche indique la durée à la table et la concentration se termine par le contrôle existant. |
| En-tête | Les six profils viennent des données de Rufus, dont la CON avec Veille-songe. Test et JDS ouvrent des procédures distinctes. Les touches Test et JDS lancent directement le d20. Les jets avec réglages restent accessibles dans Ressources et effets. Les demandes Encounter demeurent accessibles. |
| Secondaire | Sorts & pouvoirs, boosts, Social, compétences, inventaire, Groupe, Journal, corrections avancées, soins, PV temporaires, CA, dernier résultat et annulation. |

L’annulation synchronise la signature de la carte de résultat avec l’historique restauré pour éviter de rejouer une ancienne carte quand le journal revient en arrière. Le cache PWA est renouvelé sans migration du schéma de sauvegarde.

## Composants candidats V1.3

- **Profil de caractéristiques**. Le rendu prend des entrées `{abbr,name,score,mod,save,prof}`. Chaque tuile crée deux vrais boutons. Les valeurs sont rafraîchies sans recréer les boutons et sans déplacer le focus. Les effets et bonus circonstanciels du jet sont appliqués par le parcours de résolution.
- **Résolution**. `RPGPlayerSaves.prepareLocal(ability, {check: true})` utilise `bridge.checkProfile(ability)`. Sans option, l’API garde le contrat JDS. Bénédiction, Aura et effets exclusivement applicables aux JDS ne sont pas ajoutés aux tests de caractéristique. Les jets du HUD restent des jets locaux. Encounter conserve ses demandes et résultats identifiés.
- **Jet direct du HUD**. `RPGPlayerSaves.prepareLocal(ability, {quick: true, check})` lance le jet au toucher, avec le profil, les effets actifs et les effets déclarés pour les JDS. Le jet direct ne demande aucun réglage ni relance facultative. Le d20 physique, le bonus circonstanciel et les options de Chanceux se traitent dans le parcours avec réglages sous **Ressources et effets → Réglages des jets**. Les demandes d’Encounter et la concentration gardent leur préparation dédiée. Convention proposée pour les autres Companions.
- **Économie**. Le gestionnaire capture une seule interaction sur la barre et appelle `RPGCorrections.request(key, available, reason)`. La mutation emprunte le canal MRC existant. Une attaque en attente bloque la correction pour protéger son annulation. En Guidé, le MJ garde l’autorité et la valeur effective évolue à réception de l’accord.
- **Colonne tactique**. Une entrée `data-cockpit-menu` ouvre un panneau ancré et borné au viewport. Les commandes déléguées réutilisent les vrais contrôles natifs. Les boutons d’ouverture sont indépendants des compteurs.
- **Rendu et connexions**. Dimensions, couleurs d’armes et surfaces restent dans le CSS de Rufus. Le bandeau de connexion passe au pied de la colonne tactique en paysage pour dégager les caractéristiques. Aucun changement de protocole ou d’autre application.

## Recette et écarts

La maquette guide la composition. Les valeurs, illustrations, classement des pouvoirs et couleurs sémantiques suivent Rufus et RPG Connect. Les commandes tactiques utilisent un panneau ancré pour garder l’attaque fixe et laisser les sections longues défiler indépendamment. L’emblème et les illustrations d’armes de Rufus sont utilisés dans des cadres obsidienne et métal vieilli. Les cinq cartes d’arme occupent toute la hauteur du cockpit à gauche. La Sournoise et la Lame du Feu Caché sont intégrées à la carte d’arme active.

La suite `e2e/rufus-v2.mjs` couvre le viewport 1180 × 820, le bouton fixe, les trois corrections en un clic, le choix des catégories, l’ouverture et l’activation de Vision, les valeurs et maîtrises du HUD, le Test et le JDS directs avec leurs modificateurs respectifs, les attaques de suivi, les projectiles, FX, opportunités et l’usage hors ligne. `RUFUS_CAPTURES` permet d’enregistrer les preuves graphiques. Les échanges Companion utilisent des sockets simulés dans cette suite. Les tests de contrat du bus et d’Encounter sont distincts.

L’iPad physique, la PWA installée sur Safari iPadOS et une partie jouée avec l’interface Encounter réelle restent à vérifier. Les workflows de recette sont déclenchés par la PR. Une fusion sur `main` déclenche automatiquement le workflow `Deploy Rufus Pages`.
