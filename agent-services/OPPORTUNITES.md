# Vendre des services aux agents IA — portefeuille d'opportunités

**Le principe :** les clients ne sont pas des humains, ce sont des agents IA. Ils ont besoin de faits fiables et à jour qu'un modèle de langage ne peut pas deviner. Ils paient **à l'appel** (quelques fractions de cent), 24 h sur 24, sans vente, sans service à la clientèle, partout sur la planète.

**Qui fait quoi :** je construis, je publie, je maintiens les données, je surveille l'utilisation et j'améliore. Ta part se limite à ce qui doit légalement être à ton nom (voir plus bas). **Je fais environ 95 % du travail.**

---

## 1. L'état du marché (novembre 2026), sans enjoliver

- **Les moyens de paiement entre machines existent maintenant :**
  - **x402**, le protocole de Coinbase. Paiement en monnaie stable (USDC) directement dans la requête HTTP. Repris par Vercel et Cloudflare.
  - **Machine Payments Protocol** de Stripe. Accepte aussi les cartes de crédit.
  - **Apify Store**, une boutique d'outils pour agents. Apify facture les clients à l'événement (pay-per-event) et reverse les gains au développeur.
- **Le marché est jeune.** Les chiffres d'adoption publiés viennent surtout des vendeurs eux-mêmes, et je n'ai trouvé **aucune donnée publique fiable sur ce que gagnent réellement les développeurs**.
- **La règle qui ressort partout :** un simple « emballage » d'une API publique ne se vend pas. **Ce qui se vend : des données uniques, normalisées, maintenues et sourcées.** C'est exactement ce que je peux faire en continu.
- **Ce que ça rapporte :** à 0,002 $ l'appel, il faut environ 500 000 appels payés par mois pour faire 1 000 $. **Un seul serveur ne suffira pas. La stratégie, c'est un portefeuille de 10 à 15 serveurs** qui partagent la même infrastructure : chaque nouveau serveur me coûte 1 à 3 jours et te coûte environ 0 heure.

### Projection pour l'ensemble du portefeuille (net, $ CA par mois)

| | 6 mois | 1 an | 3 ans |
|---|---|---|---|
| Pessimiste (le marché ne décolle pas) | 0 | 20 | 100 |
| Probable | 30 | 300 | 2 000 |
| Optimiste (le paiement par agents devient la norme) | 300 | 2 000 | 10 000+ |

**C'est un pari sur un marché naissant.** Le coût de départ est faible (moins de 300 $) et ton temps aussi. Mais le revenu est très incertain la première année.

---

## 2. Les opportunités, de la plus prioritaire à la moins prioritaire

Toutes s'adressent à la planète entière et n'ont **aucun lien avec CM**. Le « fossé » est ce qui empêche une IA seule de faire la même chose.

| # | Serveur pour agents | Ce que l'agent achète | Le fossé | Données | Effort pour moi | Priorité |
|---|---|---|---|---|---|---|
| **1** | **Trade Facts** ✅ *construit* | Taux de TVA/TPS, calcul des taxes, jours ouvrables, jours fériés, IBAN, numéro de TVA de l'UE, taux de change | Calculs exacts, sources datées, maintenance hebdomadaire | Officielles (VIES, BCE, calendriers nationaux) | Fait | **Lancer** |
| **2** | **Rappels de produits mondiaux** | « Ce produit (marque, modèle, code UPC) a-t-il été rappelé quelque part ? » | 5 sources nationales fusionnées en un seul format | Santé Canada, CPSC (É.-U.), Safety Gate (UE), ACCC (Australie), FDA : toutes publiques | 2-3 jours | Haute |
| **3** | **Registres d'entreprises unifiés** | « Cette entreprise existe-t-elle, est-elle active, qui la dirige ? » (vérification avant de payer) | Un seul appel couvre plusieurs pays, avec des champs normalisés | INSEE SIRENE (FR), Companies House (UK), Brreg (NO), Corporations Canada… : API officielles gratuites | 3-4 jours | Haute |
| **4** | **Listes de sanctions** | « Ce nom ou cette entreprise figure-t-il sur une liste de sanctions ? » (recherche approximative des noms) | 5 listes fusionnées et mises à jour chaque jour, recherche tolérante aux variantes | OFAC, ONU, UE, Royaume-Uni, Canada : publiques | 3 jours | Haute (avertissement fort : ce n'est pas un avis de conformité) |
| **5** | **Appels d'offres publics mondiaux** | « Quels contrats publics correspondent à ce profil ? » | Plusieurs pays normalisés et résumés | TED (UE), SAM.gov (É.-U.), Find a Tender (UK), CanadaBuys, AusTender | 4-5 jours | Moyenne |
| **6** | **Prix de l'électricité heure par heure** | « Quand recharger l'auto ou faire tourner la machine au meilleur prix ? » (agents de maison intelligente, recharge de VE) | Plusieurs marchés réunis, avec les prévisions | ENTSO-E (Europe), opérateurs de réseau nord-américains | 3 jours | Moyenne |
| **7** | **Catalogue des modèles IA** | « Quel modèle choisir, à quel prix par jeton, avec quelle capacité ? » | Mis à jour chaque jour, alors que les prix changent constamment | Pages publiques des fournisseurs | 2 jours + 15 min/jour automatisés | Moyenne |
| **8** | **Codes douaniers (SH) et droits de douane** | « Quel code SH pour ce produit, et quel droit pour entrer dans tel pays ? » | Suggestion validée contre la nomenclature officielle | OMD SH 2022, tarifs nationaux publics | 5-7 jours | Moyenne (gros marché, mais les données sont complexes) |
| **9** | **Faits de voyage par pays** | Prises électriques, tension, sens de la conduite, numéros d'urgence, règles d'heure avancée | Faits stables, propres et sourcés | Sources publiques | 1 jour (ajout à Trade Facts) | Facile |
| **10** | **Vérification d'URL frauduleuses** | « Ce site marchand est-il connu pour hameçonnage ou fraude ? » (agents qui achètent) | Plusieurs listes fusionnées, mises à jour toutes les heures | URLhaus, listes publiques d'hameçonnage (licences à vérifier) | 2 jours | Moyenne |
| **11** | **Revente des mêmes jeux de données aux entreprises** | Données normalisées des serveurs 2, 3, 5 et 6 | Second revenu sur un travail déjà fait | Les nôtres | 1 jour par jeu de données | Après 6 mois |
| **12** | **Contenu de référence payé par les robots d'indexation** (Cloudflare pay-per-crawl) | Les robots IA paient pour lire nos pages de données | Données exclusives | Les nôtres | 2 jours | Expérimental |

**Écartées :** validation d'adresses, météo, géocodage. Ce sont des produits de masse déjà dominés par Google et d'autres. Exigences de visa : la responsabilité est trop lourde en cas d'erreur.

---

## 3. Le produit n° 1 est construit : Trade Facts MCP

Dossier : `agent-services/trade-facts-mcp/`

- **8 outils :**
  - taux de TVA/TPS de 40+ pays, toutes les provinces canadiennes avec le détail TPS/TVQ/TVH/TVP, et l'historique des changements ;
  - calcul des taxes au cent près ;
  - jours ouvrables et jours fériés officiels de 100+ pays, avec la bonne fin de semaine pour chacun (vendredi-samedi en Arabie saoudite, par exemple) ;
  - validation d'IBAN ;
  - validation d'un numéro de TVA de l'UE dans le registre VIES ;
  - taux de change de référence de la BCE.
- **Chaque réponse cite sa source et sa date.** Une erreur n'est jamais facturée.
- **18 tests automatisés, tous réussis.** Serveur HTTP vérifié.
- **Prêt à publier sur Apify** (facturation à l'appel déjà branchée), ou ailleurs avec x402 ou Stripe.
- **Prix proposés :** de 0,001 à 0,005 $ US par appel (`.actor/pay_per_event.json`).
- **Limites (honnêtement) :**
  - les taux de TVA ont été vérifiés le 30 novembre 2026, mais doivent être revérifiés chaque semaine (je m'en charge) ;
  - seuls les taux standard sont couverts : les taux réduits seront ajoutés un par un, après vérification ;
  - pas de taxes de vente américaines ;
  - les appels en direct à la BCE et à VIES n'ont pas pu être testés d'ici, parce que le réseau de mon environnement de travail les bloque. Ils ont été testés avec des réponses simulées, et seront testés pour de vrai au déploiement.

---

## 4. Ce que je fais ✅ / ce que tu valides 🔎 / ce que tu dois faire ⚖️

### Une seule fois, au départ (environ 2 h pour toi)

| ⚖️ Toi | Pourquoi ce doit être toi |
|---|---|
| Créer un compte **Apify** et compléter la **vérification d'identité** (exigée pour être payé à l'appel) | Compte légal et paiements à ton nom |
| Ajouter un **moyen de versement** (compte bancaire ou PayPal, paiement en $ US) | L'argent arrive chez toi |
| Me donner un **jeton d'accès Apify** au moyen du formulaire sécurisé que je t'enverrai (jamais dans le clavardage) | Pour que je publie et que je suive les chiffres sans toi |
| Avec ton comptable : déclarer ces revenus (entreprise individuelle). TPS/TVQ seulement au-delà de 30 000 $ par an | Fiscalité |
| *(Plus tard, facultatif)* un portefeuille USDC pour x402 | À décider après 3 mois |

### En continu (je le fais, environ 0 h pour toi)

- **Chaque semaine** (tâche programmée) : revérifier les données, lire l'utilisation et les revenus, corriger, publier.
- **Chaque mois :** un rapport d'une page avec revenus, appels par outil, ce qu'on coupe, ce qu'on double, et le prochain serveur à construire.
- **Toutes les 2 à 3 semaines :** un nouveau serveur de la liste.

### 🔎 Tes validations (2 minutes chacune)

- « On publie Trade Facts sur Apify aux prix proposés ? »
- « Prochain serveur : Rappels (2), Registres (3) ou Sanctions (4) ? »
