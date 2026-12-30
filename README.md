# École Directe Pro

Alternative web moderne, rapide et lisible à **ÉcoleDirecte**, inspirée du client open-source [École Directe Plus](https://github.com/Magic-Fish-Labs/Ecole-Directe-Plus) et de l'API v3 d'ÉcoleDirecte.

> Projet indépendant, non affilié à ÉcoleDirecte ni à ses éditeurs. Utilise l'API officielle avec ton propre compte élève ou famille.

---

## ✨ Fonctionnalités

- **Connexion sécurisée** : identifiant / mot de passe, gestion du cookie `GTK` (`X-Gtk`), questions de sécurité `cn` / `cv` en cas de nouvelle adresse IP, mémorisation optionnelle de l'identifiant, session chiffrée (AES-GCM 256) et choix « Rester connecté ».
- **Mode démo complet** : toutes les pages sont explorables sans compte, avec des données fictives générées autour de la date du jour et persistées localement.
- **Tableau de bord** : prochain cours en direct, agenda du jour, moyenne générale, devoirs à cocher, dernières notes, derniers messages et alertes de vie scolaire.
- **Notes & bulletins** : moyennes par période et par matière, coefficients, graphique d'évolution, comparaison avec la classe, **simulateur de moyenne** (notes fictives) et **bulletin imprimable** (impression / PDF via le navigateur).
- **Cahier de textes** : devoirs groupés par jour (à faire / terminés / tous), cases à cocher synchronisées avec l'API, contenu de la séance repliable et pièces jointes téléchargeables.
- **Emploi du temps** : vues **semaine** et **jour**, codes couleurs par matière, cours annulés / modifiés mis en évidence, ligne d'heure actuelle et détail d'une séance avec le travail à faire associé.
- **Messagerie** : dossiers (réception, envoyés, archivés, brouillons, dossiers personnalisés), recherche locale, lecture plein écran sur mobile, marquage « non lu », pièces jointes.
- **Vie scolaire** : absences, retards, sanctions et encouragements avec état de justification.
- **Design sur mesure** : blanc pur, bleu vif, typographies Bricolage Grotesque + Plus Jakarta Sans, cartes arrondies, ombres douces et touches 3D. Barre latérale fine sur ordinateur, barre de navigation en bas sur mobile.

---

## 📱 Application Android (Android Studio)

Le dossier [`android/`](android/README.md) contient le **projet Android Studio natif** (Kotlin + Jetpack Compose) qui reprend la même application : mêmes écrans, même mode démo, même API ÉcoleDirecte v3 (appelée directement, sans proxy), même flux de connexion (GTK, QCM `cn`/`cv`, erreurs 202/505/520/550…), session chiffrée et téléchargement des pièces jointes.

Pour l'ouvrir : Android Studio → **Open** → dossier `android/`, puis lancer sur un émulateur ou un téléphone (Android 8.0 minimum). Détails dans [`android/README.md`](android/README.md).

---

## 🗂 Architecture du projet

```text
ecole-directe-pro/
├── index.html                    # Point d'entrée HTML (Vite)
├── netlify.toml                  # Build, rewrite proxy /api/ed/*, fallback SPA, en-têtes
├── netlify/
│   └── functions/
│       └── proxy.js              # Netlify Function (v2) : proxy CORS + capture du GTK et des cookies associés
├── public/
│   ├── favicon.svg
│   └── images/medal-3d.png       # Visuel 3D de la carte moyenne
├── src/
│   ├── main.tsx                  # Montage React + polices + styles
│   ├── App.tsx                   # Routes, providers, shell protégé
│   ├── index.css                 # Tailwind, design system, impression du bulletin
│   ├── types/
│   │   └── school.ts             # Types normalisés + interface SchoolClient
│   ├── lib/
│   │   ├── api/
│   │   │   ├── edApi.ts          # Client HTTP API v3 (GTK, X-Token, 2FA-Token, QCM cn/cv)
│   │   │   ├── liveClient.ts     # SchoolClient réel (endpoints par compte élève / famille)
│   │   │   └── normalize.ts      # Normalisation des réponses ÉcoleDirecte
│   │   ├── demo/
│   │   │   ├── demoData.ts       # Jeu de données fictif (notes, EDT, devoirs, messages…)
│   │   │   └── demoClient.ts     # SchoolClient hors-ligne avec persistance locale
│   │   ├── date.ts               # Dates locales, semaines, libellés français
│   │   ├── errors.ts             # Erreurs API et messages lisibles
│   │   ├── grades.ts             # Moyennes, coefficients, simulateur
│   │   ├── hooks.ts              # useMediaQuery
│   │   ├── storage.ts            # Coffre chiffré (AES-GCM + IndexedDB), session, cn/cv
│   │   └── utils.ts              # HTML ÉcoleDirecte (DOMPurify), couleurs matières, formats
│   ├── context/
│   │   ├── AuthContext.tsx       # Connexion, QCM, démo, restauration de session, multi-comptes
│   │   └── DataContext.tsx       # Cache et chargement des données du compte actif
│   ├── components/
│   │   ├── brand/                # Logo, visuel d'accueil (HeroVisual)
│   │   ├── charts/               # NoteEvolutionChart, ClassComparisonChart
│   │   ├── layout/               # AppShell (sidebar + nav mobile), BootScreen
│   │   └── ui/                   # Button, Card, Badge, Modal, Toast, Tabs, Skeleton…
│   └── pages/
│       ├── LoginPage.tsx
│       ├── DashboardPage.tsx
│       ├── GradesPage.tsx
│       ├── HomeworkPage.tsx
│       ├── TimetablePage.tsx
│       ├── MessagesPage.tsx
│       ├── SchoolLifePage.tsx
│       └── NotFoundPage.tsx
├── package.json
├── tsconfig.json
├── vite.config.ts                # Plugin dev : exécute la même Function sur /api/ed/*
├── tailwind.config.js
└── postcss.config.js
```

---

## 🔌 API v3 et contournement CORS

L'API `https://api.ecoledirecte.com` n'autorise pas les appels directs depuis un navigateur. Toutes les requêtes passent donc par **`/api/ed/*`**, relayées par la Netlify Function `netlify/functions/proxy.js` :

```text
Navigateur → /api/ed/v3/... → Netlify Function proxy → https://api.ecoledirecte.com/v3/...
```

- **`netlify.toml`** redirige `/api/ed/*` vers `/.netlify/functions/proxy/:splat` (status 200, `force = true`).
- En développement, `vite.config.ts` exécute **le même handler** sur `/api/ed/*` : le comportement local est identique à la production.
- Le client envoie l'en-tête `X-ED-Path: /v3/...` pour que le proxy retrouve le chemin quel que soit le rewrite.
- Le proxy n'accepte que les méthodes `GET`, `POST`, `OPTIONS` et les chemins `/v3/...` (allowlist stricte, pas de `..`, corps limité à 2 Mo, timeout 25 s, `set-cookie` retiré).

### Flux d'authentification

1. `GET /v3/login.awp?gtk=1&v=4.75.0` → l'API renvoie le cookie `GTK` et son cookie compagnon ; le proxy les expose dans `x-ed-gtk` et `x-ed-gtk-cookie`, puis transmet le cookie au login (`Cookie`).
2. `POST /v3/login.awp` avec `X-Gtk`, le cookie GTK et le corps `data={"identifiant":…,"motdepasse":…}`. Comme le site officiel, `identifiant` et `motdepasse` sont encodés avec `encodeURIComponent` : sans cela, les mots de passe forts sont refusés (`code 505`).
3. Si l'API demande une vérification (`code 250`), le client appelle `POST /v3/connexion/doubleauth.awp?verbe=get` avec les jetons `X-Token` / `2FA-Token` renvoyés par le login, affiche la question décodée, puis `POST /v3/connexion/doubleauth.awp?verbe=post` avec la proposition **Base64 brute** choisie → récupère `cn` et `cv`, puis relance le login avec `cn` / `cv` (à la racine et dans `fa`).
4. Les jetons `X-Token` et `2FA-Token` sont gérés automatiquement par `EdApi`, y compris leur rotation pendant le QCM.

### Principaux endpoints utilisés

| Usage | Endpoint |
|---|---|
| Connexion / GTK / QCM | `/v3/login.awp`, `/v3/connexion/doubleauth.awp` |
| Notes | `POST /v3/eleves/{id}/notes.awp?verbe=get` |
| Cahier de textes | `POST /v3/Eleves/{id}/cahierdetexte.awp?verbe=get` / `verbe=put` |
| Détail d'une journée | `POST /v3/Eleves/{id}/cahierdetexte/{date}.awp?verbe=get` |
| Emploi du temps | `POST /v3/E/{id}/emploidutemps.awp?verbe=get` |
| Messagerie | `POST /v3/eleves/{id}/messages.awp` (ou `/v3/familles/{id}/messages.awp`) |
| Vie scolaire | `POST /v3/eleves/{id}/viescolaire.awp?verbe=get` |
| Téléchargement | `POST /v3/telechargement.awp?verbe=get` |

### XSS et contenu HTML

Les contenus HTML venant d'ÉcoleDirecte (devoirs, séances, messages) sont décodés puis assainis avec **DOMPurify** avant affichage : scripts, styles, images, formulaires et attributs dangereux sont retirés.

---

## 🔐 Sécurité et session

- Le mot de passe n'est **jamais stocké**, même temporairement sur le disque.
- La session (jetons `X-Token` / `2FA-Token`) est chiffrée en **AES-GCM 256** avec une clé non extractible conservée dans **IndexedDB** (`edp-vault`).
- « Rester connecté » → session chiffrée dans `localStorage` ; sinon → session chiffrée dans `sessionStorage` (limitée à l'onglet).
- Si le chiffrement n'est pas disponible (contexte non sécurisé, navigateur ancien), la session n'est jamais écrite dans `localStorage` : elle reste en clair dans `sessionStorage` pour l'onglet courant uniquement, et la mémorisation durable est désactivée.
- Les jetons de confiance QCM `cn` / `cv` sont chiffrés séparément et enregistrés uniquement si la case « Rester connecté » est cochée.
- La déconnexion (ou l'expiration de session) efface la session, l'identifiant mémorisé et les jetons de confiance QCM enregistrés sur l'appareil.
- En cas d'erreur d'authentification (code `520`, `525`…), la session est expirée et l'utilisateur est renvoyé vers la connexion avec un message clair.

---

## 🚀 Démarrage local

Prérequis : **Node.js 20 ou plus récent** (22 recommandé, version utilisée sur Netlify) et npm.

```bash
npm install
npm run dev       # http://localhost:3000 (proxy /api/ed actif)
npm run build     # vérification TypeScript + build de production dans dist/
npm run preview   # prévisualisation du build avec le proxy local
```

### Variables d'environnement (optionnelles)

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `VITE_ED_API_VERSION` | `4.75.0` | Version de l'API envoyée dans `v=` |
| `VITE_ED_PROXY_BASE` | `/api/ed` | Base des appels proxy côté navigateur |

Aucune clé secrète n'est nécessaire. Sur Netlify, ces variables (facultatives) se définissent dans **Site configuration → Environment variables**.

---

## 🌐 Déployer sur Netlify (GitHub → Netlify)

### 1. Récupérer ou mettre à jour le code

Le code est déjà poussé sur la branche `main` du dépôt GitHub [TheAmazingArtixx/Ecole-Directe-Pro](https://github.com/TheAmazingArtixx/Ecole-Directe-Pro).

```bash
git clone https://github.com/TheAmazingArtixx/Ecole-Directe-Pro.git
cd Ecole-Directe-Pro
```

Pour une modification ultérieure, pousse-la sur `main` :

```bash
git add .
git commit -m "Ma modification"
git push origin main
```

### 2. Importer le dépôt sur Netlify

1. Va sur [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project**.
2. Choisis **GitHub**, autorise Netlify puis sélectionne le dépôt `Ecole-Directe-Pro` et la branche `main`.
3. Netlify lit automatiquement `netlify.toml` ; vérifie simplement :
   - **Build command** : `npm run build`
   - **Publish directory** : `dist`
   - **Functions directory** : `netlify/functions`
   - **Node version** : `22` (déjà défini dans `netlify.toml`)
4. Clique sur **Deploy site**. Le site est en ligne à l'issue du build.

Chaque `git push` sur `main` redéploie automatiquement le site. Les pull requests bénéficient de **deploy previews** Netlify.

### Ce que `netlify.toml` configure pour toi

- le build Vite et le bundling esbuild des Functions ;
- le rewrite `/api/ed/*` → `/.netlify/functions/proxy/:splat` ;
- le fallback SPA `/*` → `/index.html` (React Router) ;
- les en-têtes de sécurité (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) et le cache long des assets.

> ⚠️ Ne déploie jamais de secret dans le dépôt : le proxy n'en contient aucun et le token reste dans le navigateur de l'utilisateur.

---

## 🧪 Vérifications effectuées

- `npm run build` : TypeScript strict + build Vite OK.
- Proxy local testé : `GET /api/ed/v3/login.awp?gtk=1&v=4.75.0` renvoie `x-ed-gtk` et le cookie GTK associé (`x-ed-gtk-cookie`, 2 cookies) ; un login avec des identifiants invalides renvoie `code: 505` puis le message d'erreur attendu côté interface.
- Flux de connexion et QCM testé de bout en bout avec des réponses API simulées (client + interface) : identifiants encodés (`encodeURIComponent`), code `250`, question et propositions décodées à l'affichage, envoi de la proposition **Base64 brute** dans `choix`, rotation des jetons `X-Token` / `2FA-Token`, renvoi de `cn` / `cv` (racine + `fa`) et message d'erreur `550` en cas de mauvaise réponse.
- Parcours démo testé sur ordinateur et mobile : connexion, tableau de bord, notes (simulateur + bulletin), devoirs (case à cocher + contenu de séance), emploi du temps (semaine, jour, modal de cours), messagerie (lecture, non lu, tiroir mobile), vie scolaire, page 404, actualisation et déconnexion.
- **Non testé** : la connexion avec un vrai compte ÉcoleDirecte (mot de passe valide et vrai QCM), les comptes famille réels et le déploiement Netlify effectif.

---

## 📚 Inspirations et crédits

- [Magic-Fish-Labs/Ecole-Directe-Plus](https://github.com/Magic-Fish-Labs/Ecole-Directe-Plus) — architecture des requêtes, flux GTK et QCM, endpoints.
- [EduWireApps/ecoledirecte-api-docs](https://github.com/EduWireApps/ecoledirecte-api-docs) — documentation de l'API v3.
- Direction artistique : inspiration **Wilgo** (clarté éducative) et **Basti UI — 3D branding** (typo expressive, grands espaces, boutons tactiles, relief léger).
- Polices : Bricolage Grotesque & Plus Jakarta Sans (Google Fonts, via `@fontsource-variable`).
- Icônes : [Lucide](https://lucide.dev).
