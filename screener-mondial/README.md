# 🌍 Screener Mondial — actions de qualité sur toutes les bourses

Un screener qui interroge **67 bourses de la planète** (seules ou toutes en même temps).
Il a un réglage « Qualité » prêt à l'emploi, et vous pouvez tout modifier.

## En ligne (téléphone et ordinateur)

👉 **https://screener-mondial.vercel.app**

- **iPhone** : ouvrir dans Safari → bouton Partager → « Sur l'écran d'accueil ».
- **Android** : ouvrir dans Chrome → menu ⋮ → « Installer l'application ».
- **Ordinateur** : ouvrir l'adresse dans n'importe quel navigateur (Chrome/Edge proposent aussi « Installer »).

🔒 **Application privée** : un code d'accès est demandé à la première ouverture sur chaque appareil, puis mémorisé.
Le code est vérifié par le serveur : sans lui, aucune donnée ni actualité n'est envoyée.
Il est stocké dans Vercel (Projet → Settings → Environment Variables → `ACCESS_CODE`), jamais dans ce dépôt.
Pour le changer, modifiez cette variable puis republiez. En local, sans `ACCESS_CODE`, aucun code n'est demandé.

### 📱 Application mobile (iPhone / Android) — `/m/`

Sur un téléphone, l'adresse principale ouvre automatiquement **l'application mobile**, conçue spécialement pour le petit écran :
- 🧭 **Stratégies** : choisissez où chercher (Monde, États-Unis, Europe, France…), la taille, puis une stratégie en un geste (Qualité, Champions, Prix raisonnable, Dividendes, Croissance, Pépites, Valeur, Accumulation).
- 📋 **Résultats** : liste claire avec score, cours, variation et les 3 indicateurs clés de la stratégie ; tri en un geste (score, potentiel, force relative, dividende, taille) ; **⚙️ Ajuster** les seuils avec des boutons − / +.
- **Fiche** : pourquoi l'action est sélectionnée (✓ / ✗ critère par critère), analystes, actualités, tous les chiffres par thème ; ☆ pour l'ajouter aux favoris.
- ⭐ **Favoris** et 🔍 **Recherche** par nom ou ticker dans toutes les bourses.

Lien « 🖥 Version complète » en bas de l'accueil (mémorisé) ; depuis la version complète, ☰ Plus → « Revenir à l'application mobile ».

### Version complète sur téléphone

L'interface s'adapte automatiquement :
- **Cartes** au lieu du tableau : nom, pays, score en grand, cours, variation, capitalisation, et les **6 indicateurs** de votre choix (les 6 premiers de la fenêtre « Colonnes »).
- **Barre d'onglets** en bas : ⚙️ **Filtres** (avec le nombre de critères actifs), ↕️ **Trier**, ⭐ **Préréglages**, ☰ **Plus** (mise à jour en direct, actualiser, indicateurs des cartes, export CSV, code d'accès).
- **Critères rangés par thème** (repliables) et **résumé des critères actifs** en haut, retirables d'un ✕.
- Résultats affichés par paquets de 60 (« Afficher plus ») pour rester fluide.

## Version locale sur son ordinateur (facultatif)

1. Installez **Node.js** (gratuit) : https://nodejs.org (version « LTS »). C'est la seule chose à installer.
2. Lancez le screener :
   - **Windows** : double-cliquez sur `start-windows.bat`
   - **Mac / Linux** : double-cliquez sur `start-mac-linux.command` (ou tapez `node server.js` dans ce dossier)
3. Le navigateur s'ouvre sur **http://localhost:8787**. Laissez la fenêtre noire ouverte pendant l'utilisation.

## Données

Les données viennent de la base mondiale du screener **TradingView** : des dizaines de milliers d'actions.
Les fondamentaux sont fournis par FactSet, sur 12 mois glissants, et les cours sont différés.
C'est la base gratuite la plus complète pour couvrir toutes les bourses à la fois.
Le petit serveur local relaie les requêtes et garde les résultats en cache 5 minutes.

## Le réglage par défaut « ⭐ Qualité »

Il s'inspire du *quality investing* (Buffett, Terry Smith, Greenblatt) :

| Critère | Seuil | Pourquoi |
|---|---|---|
| Capitalisation | Méga + Grande + Moyenne (> 2 Md$) | Entreprises établies, données fiables |
| ROIC | ≥ 12 % | Avantage concurrentiel durable |
| ROE | ≥ 15 % | Rentabilité pour l'actionnaire |
| Marge opérationnelle | ≥ 15 % | Pouvoir de fixation des prix |
| Marge de FCF | ≥ 8 % | Bénéfices réellement encaissés |
| Dette / Capitaux propres | ≤ 0,8 | Bilan solide |
| Score Piotroski | ≥ 6 / 9 | Santé financière qui s'améliore |
| Croissance CA et BPA (1 an) | ≥ 0 % | L'entreprise progresse |
| PER | 0 – 45 | Bénéficiaire et pas hors de prix |
| Liquidité | ≥ 1 M$ échangés / jour | Titre réellement négociable |

Les résultats sont classés par **Score** (0–100) :

- **Score Qualité** : rang centile pondéré sur ROIC 20 %, marge opérationnelle 15 %, marge de FCF 15 %, ROE 10 %, Piotroski 10 %, faible endettement 10 %, croissance du CA 10 %, croissance du BPA 5 %, marge brute 5 %.
- **Score Valorisation** : PER 30 %, Cours/FCF 30 %, VE/EBITDA 25 %, PEG 15 %. Plus c'est bas, mieux c'est. Une entreprise en perte reçoit 0.
- **Score global** = 75 % qualité + 25 % valorisation. Le curseur dans « Score & options » règle ce partage.

Les scores sont **relatifs** : ils classent les titres entre eux, au sein des résultats de votre recherche.

Autres préréglages : Champions composés, GARP, Dividendes de qualité, Croissance rentable, Pépites small caps, Valeur profonde, Aucun filtre.

## Tout est modifiable

- **Marchés** : un pays, une région entière, ou « Monde entier ». Un champ de recherche aide à trouver un pays.
- **Capitalisation** : 6 tranches combinables (Méga, Grande, Moyenne, Petite, Micro, Nano), ou un minimum et un maximum personnalisés.
- **Secteurs** : 20 secteurs, avec un bouton « Sans finance ». Les ratios de qualité des banques ne se comparent pas à ceux des autres secteurs.
- **43 critères** : rentabilité, marges, solidité, croissance, valorisation, dividende, **volume**, **force relative & tendance**, **analystes**, risque. Chacun a un minimum et un maximum.
- **Mise à jour en direct** : la liste se recalcule dès qu'un réglage change. L'interrupteur « En direct » permet de revenir au bouton « Lancer la recherche ».
- **Volume** : volume du jour et moyennes 10, 30 et 90 jours, montant échangé, et trois ratios (en orange quand ils sont élevés) :
  - **Volume relatif (1 j ÷ 10 j)** : activité inhabituelle *aujourd'hui* ;
  - **Volume soutenu (10 j ÷ 90 j)** : volume élevé qui *tient* depuis environ 2 semaines (≥ 1,3) ;
  - **Volume soutenu (30 j ÷ 90 j)** : intérêt qui grandit depuis un mois (≥ 1,2).
- **Préréglage « 📦 Accumulation discrète »** : volume soutenu ≥ 1,3 alors que le prix a peu bougé sur un mois (-5 % à +8 %), avec un minimum de qualité (ROIC ≥ 10 %, dette/capitaux propres ≤ 1).
- **Force relative (RS 1–99)** façon IBD : performance pondérée 3 mois (40 %), 6 mois (30 %) et 1 an (30 %), comparée aux autres actions trouvées. S'y ajoutent le RSI 14 jours, l'écart au plus haut 52 semaines et l'écart à la moyenne 200 jours.
- **Analystes** : note de consensus (Achat fort → Vente forte), nombre d'analystes, % à l'achat, objectif de cours moyen et potentiel de hausse.
- **News** : bouton 📰 sur chaque ligne. Un clic sur une ligne ouvre une fiche complète : analystes, objectifs bas/moyen/haut, force relative, qualité, valorisation et dernières actualités (Reuters, AFP, communiqués… en français quand c'est possible).
- **Tri** : cliquez sur un en-tête de colonne. Un clic trie dans un sens (▼ ou ▲), un second clic inverse l'ordre.
  Si la liste a été tronquée, le tri redemande à la source les meilleurs titres sur ce critère.
- **Colonnes** affichées au choix, **filtre texte**, **export CSV** (s'ouvre directement dans Excel).
- **Préréglages personnels** : « 💾 Enregistrer ». Vos derniers réglages sont aussi mémorisés automatiquement.
- **Devise d'affichage** : USD, EUR, CAD, CHF, GBP ou JPY.
- Un clic sur une ligne ouvre le graphique de l'action.

Ce screener est un outil d'aide à la recherche, pas un conseil en investissement.
Vérifiez toujours les comptes de l'entreprise avant d'investir.
