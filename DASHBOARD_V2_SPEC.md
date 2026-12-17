# TV OS — Spécification Dashboard & Lanceur V2

## Architecture
- **Frontend (`tv-os/client`)** : React + Vite + Tailwind CSS, affiché en plein écran sur la TV (écran 2 du PC).
- **Mini-serveur local (`tv-os/server`)** : Node.js tournant sur le PC fixe (allumé plus souvent) :
  - Lancement d'applications Windows locales (`Stremio`, YouTube PWA, etc.).
  - Télémétrie PC fixe en temps réel (CPU, GPU, RAM, températures).
  - Proxy calendrier `.ics` (Google Calendar) + intégration future Zimbra / Moodle Master SIAD.
  - Passerelle contrôle ampoule (`lumina-bulb`) + future télécommande mobile Wi-Fi.

## Grille & Personnalisation
- **Éditeur de grille libre** :
  - Déplacer et redimensionner chaque widget librement (ex. un widget grand quart d'écran entouré de plus petits widgets).
  - Activer / masquer individuellement les widgets non utilisés.
  - Fond d'écran personnalisable (image ou thème visuel).
- **Widgets adaptatifs selon leur taille/ratio** :
  - Exemple widget *En écoute* :
    - **Horizontal** : pochette à gauche + titre/temps à droite.
    - **Vertical** : pochette en haut + titre/temps en bas.
    - **Carré compact** : pochette fondue en arrière-plan + titre et temps superposés devant.
- **Micro-interactions & Ouverture plein écran façon Netflix** :
  - Effet réactif au survol sur chaque widget.
  - Au clic (ex. sur le widget *Stremio* ou *Deadlines Master*), animation de zoom fluide où le widget s'agrandit jusqu'à occuper tout l'écran avant d'ouvrir la vue détaillée ou de lancer l'application cible.

## Widgets V2 Validés
1. **Horloge & Date** (format TV haute lisibilité).
2. **Météo 5 jours** (prévisions multi-jours + conditions).
3. **Astronomie & Qualité du ciel** :
   - Phase de lune actuelle + illumination.
   - Qualité du ciel / couverture nuageuse pour observer.
   - Passages ISS & événements astronomiques à venir (éclipses, pluies d'étoiles filantes).
4. **Deadlines & Évals Master SIAD + Calendrier** :
   - Affiche les 3 prochains événements / évaluations / rendus sur le widget.
   - Clic -> ouverture plein écran listant tous les prochains événements et deadlines.
5. **Contrôle Ampoule (`lumina-bulb`)** : allumer/éteindre, intensité, couleur rapide.
6. **Marchés & Portefeuille** :
   - Mini courbe des 5–7 derniers jours.
   - Variation `+ / - %` et `+ / - €`.
   - Montant total du portefeuille.
7. **Télémétrie PC Fixe** : températures CPU/GPU, charge CPU/GPU, utilisation RAM.
8. **Compte à rebours perso** : 3 dates nommées affichant le nombre de jours restants.
9. **Pense-bête rapide** : bloc-notes court synchronisable.
10. **Mini-widget Musique** : connecté au lecteur multi-thèmes, layout adaptatif selon ratio.
11. **Lanceur Stremio / Apps** : cartes de lancement avec animation zoom plein écran.
12. **Image / Ambiance libre** *(priorité secondaire / plus tard)* : photo auto perso ou ambiance saisonnière (ex. Noël).
