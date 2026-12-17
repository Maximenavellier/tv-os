# Installer TV OS sur le PC Fixe (Mode Kiosque Écran 2 + Télécommande Smartphone)

## 1. Transférer via Git vers le PC Fixe
1. Installe **Git** et **Node.js LTS** sur ton PC fixe si besoin.
2. Sur ton PC fixe, clone ton dépôt (ou exécute `git pull` après modification) :
   ```powershell
   git clone <URL_DE_TON_REPO_GIT> tv-os
   ```
3. Double-clique directement sur `start-tv-os.bat` : la première fois, il installe automatiquement `server/node_modules`, compile `client/dist`, puis démarre `:4321` et ouvre TV OS.
   *(Optionnel en PowerShell manuel : `cd tv-os\server; npm.cmd install` puis `cd ..\client; npm.cmd install; npm.cmd run build`)*

## 2. Masquer la barre des tâches Windows sur la télé (20 secondes)
1. Sur Windows 11 : **Paramètres > Personnalisation > Barre des tâches > Comportements de la barre des tâches**.
2. Décoche **"Afficher ma barre des tâches sur toutes les écrans"**.
   - Résultat : ton écran PC principal garde sa barre Windows, ta télé devient 100 % propre comme un vrai OS de Smart TV.

## 3. Lancement automatique sur la télé (sans fenêtre console)
1. Double-clique `start-tv-os.bat` pour tester : le serveur `:4321` démarre et TV OS s'ouvre en plein écran sur ta télé.
2. Vérifie dans **QR Télécommande** (icône smartphone en haut à droite) que **Écran TV cible** pointe bien sur `DISPLAY2` (ta télé).
3. Pour lancer au démarrage de Windows : `Win + R` -> `shell:startup` -> crée un raccourci vers `start-tv-os-silent.vbs`.

## 4. Autoriser la télécommande smartphone sur le Wi-Fi (port 4321)
Si le QR code ne charge pas sur ton téléphone depuis le même Wi-Fi, ouvre PowerShell en Administrateur sur le PC fixe une seule fois :
```powershell
New-NetFirewallRule -DisplayName "TV OS Remote 4321" -Direction Inbound -Protocol TCP -LocalPort 4321 -Action Allow -Profile Private
```

## 5. Synchro Like & Titres YouTube Music
1. Dans Brave sur le PC fixe, ouvre `brave://extensions` -> active **Mode développeur** -> **Charger l'extension non empaquetée** -> choisis `tv-os\ytm-bridge-extension`.
