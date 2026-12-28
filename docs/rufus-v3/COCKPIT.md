# Rufus V3.0 — Dynamic Combat Cockpit

## Combat

- Choisir une arme dans l’Arsenal. L’arc et l’arbalète restent liés à l’équipement dans l’Inventaire. Le choix de l’arme est sauvegardé avec la fiche. Une arme indisponible est signalée dans l’Arsenal.
- Avec une arme à distance, choisir le projectile dans le panneau actif. Le choix est indépendant pour l’arc et l’arbalète. Un stock épuisé bloque le tir en Table Libre. **Stocks** ouvre les corrections, profils et imports/exports de munitions V2.
- Préparer la Sournoise et, si souhaité, la Lame du Feu Caché. Le verdict d’un raté ou d’une touche non éligible conserve les deux préparations. Une touche éligible déclenche la Sournoise déclarée pour ce jet. Le feu est décompté si la Sournoise le déclenche.
- Le bouton fixe lance uniquement l’attaque principale. Kori et la seconde lame restent des attaques bonus contextuelles. La carte de jet présente Touché/Raté en local et attend le verdict d’Encounter en mode Guidé. Le résultat typé est présenté après le FX.
- Dans la barre du tour, **Action**, **Bonus** et **Réaction** ouvrent des menus. La correction d’économie reste accessible dans les menus et le panneau RPG. **JDS** ouvre les six jets et les contrôles du socle. Le menu Réaction permet de préparer une Sournoise pour une attaque d’opportunité, même après l’avoir utilisée pendant le tour de Rufus.
- **Ressources et effets** donne accès aux contrôles de Chanceux, du dé psionique, du Linceul et aux corrections avancées du socle. Les vues **Sorts & pouvoirs**, **Social**, **Journal** et **Groupe** restent les points d’accès aux fiches et aux fonctions étendues.

## État, résolution et compatibilité

- État version 3 existant, deux champs additifs `ui.activeWeapon` et `sneakArmed`. Une sauvegarde ancienne ouvre Veille-songe par défaut. Les stocks, profils de projectiles, compteurs, inventaire et IDs d’événements continuent d’utiliser leurs structures existantes. Un jet en attente issu d’une ancienne sauvegarde conserve ses dés, son coût et son verdict en attente. L’armement explicite n’est disponible que pour les nouvelles attaques.
- L’attaque enregistre l’armement, l’éligibilité, le compartiment de Sournoise et le tour du lancement. Un verdict tardif affecte la transaction qui l’a produit et ne marque pas la Sournoise du nouveau tour comme consommée. L’annulation locale utilise la capture du jet, y compris les stocks et les deux préparations.
- Le moteur distingue le débit du projectile à l’émission du jet et le débit conditionnel de la Sournoise et du feu à la touche. Les dégâts spéciaux des projectiles restent une note de table et leurs dés supplémentaires sont lancés une seule fois, même sur critique. Le tir Guidé conserve le comportement natif sans débit par le gestionnaire de projectiles V2.
- Les corrections d’économie, de PV et les demandes guidées de ressources conservent le circuit du socle. Les projectiles et l’arme active restent des préférences locales. Le bus et Encounter n’ont pas besoin d’une nouvelle version pour ces parcours.
- Le Motif hypnotique peut être lancé localement et présente SAG DD 15 et les issues sans imposer de sélection Encounter. En Guidé, le chemin natif de demande de sauvegarde est conservé. Le schéma d’intention V1.2 actuel pour les JDS encode des montants et un type de dégâts, sans transporter les états ou la durée du Motif. Sa transmission automatique en Table Libre est un chantier de contrat distinct. Les autres sorts conservent leurs effets natifs et leurs chemins propres.
- Les cinq WebP (768 × 768) du commit [f6b8ab8](https://github.com/bryantoualy-del/Rufus/commit/f6b8ab8bcb30749245137f149d3ab35811a7664f) alimentent le sélecteur. Les PNG sources (1200 × 1200) fournissent les illustrations détaillées. Le service worker précharge les deux formats. Le cache est versionné pour le nouveau cockpit. Le JDS reste jouable lorsque l’animation 3D est indisponible. Le résultat chiffré se présente alors dans le dialogue natif.
- Les FX réutilisent le moteur Rufus, avec déclinaisons d’arme, couleur du projectile et une seule fenêtre visuelle. Les cibles sont 530 ms pour une touche simple, 930 ms avec Sournoise et 1 260 ms pour critique ou feu avant apparition du résultat. Les mouvements réduits conservent l’ordre verdict → résultat.

## Recette et publication

```sh
node --test tests/*.test.cjs
node e2e/level11-smoke.mjs
node e2e/rufus-v2.mjs
node e2e/storage-reliability.mjs
```

Les workflows de Rufus exécutent les suites navigateur en Chromium et WebKit. Le scénario cockpit couvre la sélection, la disponibilité selon équipement, les munitions et l’annulation, la Sournoise critique et hors tour, le Feu Caché, les menus, les deux modes de connexion avec un transport WebSocket simulé et la reprise hors ligne. Cette recette vérifie le Companion avec le contrat existant. Une session réelle Encounter et iPad Safari installé demeure une vérification matérielle et d’intégration.

Les captures à 1180 × 820 sont prises en Chromium avec toucher émulé. Le cockpit et ses cinq états d’arme tiennent sans scroll. En connecté sur tablette, le bandeau de session tient sur une ligne et la navigation accueille le sélecteur de cible. Le test ouvre le panneau natif depuis ce raccourci et mesure l’attaque en Libre et en Guidé. Les panneaux secondaires peuvent défiler pour les listes longues. Les couleurs de disponibilité de la barre restent celles du socle, dont le magenta pour Réaction.

Une future fusion sur `main` exécute automatiquement `Deploy Rufus Pages`. Pour revenir à la version précédente, exporter la sauvegarde complète, puis revoir le déploiement via un revert de la PR. Les champs additionnels sont ignorables par les versions précédentes.
