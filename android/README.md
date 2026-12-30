# École Directe Pro — Application Android

Projet **Android Studio** natif (Kotlin + Jetpack Compose) qui reprend l'application web
École Directe Pro : mêmes écrans, mêmes données de démo, même API ÉcoleDirecte v3 et
même gestion des erreurs de connexion.

> Projet indépendant, non affilié à ÉcoleDirecte ni à ses éditeurs.

## Ouvrir et lancer

1. Ouvre le dossier `android/` dans **Android Studio** (Hedgehog ou plus récent).
2. Laisse Gradle synchroniser le projet (JDK 17, Android SDK 34).
3. Lance l'application sur un émulateur ou un téléphone (Android 8.0 / API 26 minimum).

En ligne de commande :

```bash
./gradlew assembleDebug        # APK de debug dans app/build/outputs/apk/debug/
./gradlew installDebug         # installe sur l'appareil connecté
```

Aucune clé ni variable d'environnement n'est nécessaire.

## Fonctionnalités (identiques à la version web)

- **Connexion ÉcoleDirecte** : identifiant / mot de passe, récupération du cookie GTK
  (`/v3/login.awp?gtk=1`), identifiants encodés comme le site officiel, questions de
  sécurité `cn` / `cv` en cas de nouvel appareil (QCM), mémorisation optionnelle de
  l'identifiant, option « Rester connecté ».
- **Gestion des erreurs de connexion** : messages clairs pour les codes 202, 225, 240,
  505, 517, 520, 522, 525, 535, 550, 74000 ; erreurs réseau (serveur injoignable,
  délai dépassé, réponse vide ou illisible) ; expiration de session renvoyant vers la
  connexion avec un message ; vérification des champs vides.
- **Mode démo complet** : mêmes notes, emploi du temps, devoirs, messages et vie
  scolaire fictifs que la web app, générés autour de la date du jour. Les devoirs cochés
  et les messages lus sont conservés localement.
- **Tableau de bord** : prochain cours / cours en cours, agenda du jour, moyenne
  générale, devoirs à cocher, dernières notes, derniers messages, alerte vie scolaire.
- **Notes & bulletins** : périodes, moyenne générale et mention, évolution graphique,
  comparaison avec la classe, matières dépliables avec notes et appréciations,
  simulateur de moyenne, aperçu du bulletin (partage / impression via Android).
- **Cahier de textes** : filtres À faire / Terminés / Tous, regroupement par jour,
  cases à cocher synchronisées avec l'API, contenu de séance repliable, pièces jointes.
- **Emploi du temps** : vues semaine et jour, navigation, cours annulés / modifiés,
  devoir à faire lié, détail d'une séance avec contenu et travail à faire.
- **Messagerie** : dossiers (réception, envoyés, archivés, brouillons, dossiers
  personnalisés), recherche, lecture plein écran, marquage « non lu », pièces jointes.
- **Vie scolaire** : absences, retards, sanctions et encouragements avec état de
  justification.

## Différences techniques par rapport au web

- L'application appelle **directement** `https://api.ecoledirecte.com` (pas de CORS sur
  Android) : le proxy Netlify n'est pas nécessaire.
- La session et les jetons de confiance QCM sont chiffrés avec **Jetpack Security**
  (`EncryptedSharedPreferences`, AES-256). Le mot de passe n'est jamais stocké.
- Les téléchargements sont enregistrés dans le dossier **Téléchargements** de l'appareil
  (MediaStore sur Android 10+).
- Le bulletin s'ouvre dans un aperçu et peut être partagé / imprimé via la feuille de
  partage d'Android (au lieu de l'impression du navigateur).

## Architecture

```text
android/
├── app/src/main/java/com/ecoledirectepro/app/
│   ├── MainActivity.kt          # Coque Compose, barre du haut, navigation basse, menu « Plus »
│   ├── AppViewModel.kt          # Session, connexion + QCM, chargement des données, erreurs
│   ├── data/
│   │   ├── Models.kt            # Modèles normalisés + interface SchoolClient
│   │   ├── Errors.kt            # ApiError et messages lisibles
│   │   ├── DateUtils.kt         # Dates locales, semaines, libellés français
│   │   ├── Utils.kt             # Nombres, Base64, HTML assaini, couleurs matières
│   │   ├── GradesCalc.kt        # Moyennes, coefficients, simulateur
│   │   ├── Storage.kt           # Coffre chiffré, session, identifiant, cn/cv
│   │   ├── api/
│   │   │   ├── EdApi.kt         # Client HTTP API v3 (GTK, X-Token, 2FA-Token, QCM)
│   │   │   ├── Normalize.kt     # Normalisation des réponses ÉcoleDirecte
│   │   │   └── LiveSchoolClient.kt
│   │   └── demo/
│   │       ├── DemoData.kt      # Données fictives
│   │       └── DemoClient.kt    # Client hors-ligne avec persistance locale
│   └── ui/
│       ├── theme/Theme.kt       # Couleurs et typographie (blanc, bleu #1B64F2)
│       ├── Components.kt        # Cartes, boutons, badges, dialogues, HTML
│       ├── LoginScreen.kt
│       ├── DashboardScreen.kt
│       ├── GradesScreen.kt
│       ├── HomeworkScreen.kt
│       ├── TimetableScreen.kt
│       ├── MessagesScreen.kt
│       └── SchoolLifeScreen.kt
├── app/build.gradle.kts
├── build.gradle.kts
└── settings.gradle.kts
```

## Vérifications

- `./gradlew assembleDebug` : compilation Kotlin + ressources + APK de debug.
- Non testé ici : connexion avec un vrai compte ÉcoleDirecte, QCM réel, exécution sur
  appareil ou émulateur.
