/* Configuration du Screener Mondial : marchés, tranches, critères, préréglages. */
'use strict';

const MARKETS = {
  'Amérique du Nord': [
    ['america', 'États-Unis', '🇺🇸'], ['canada', 'Canada', '🇨🇦'], ['mexico', 'Mexique', '🇲🇽'],
  ],
  'Europe': [
    ['france', 'France', '🇫🇷'], ['germany', 'Allemagne', '🇩🇪'], ['uk', 'Royaume-Uni', '🇬🇧'],
    ['switzerland', 'Suisse', '🇨🇭'], ['netherlands', 'Pays-Bas', '🇳🇱'], ['belgium', 'Belgique', '🇧🇪'],
    ['luxembourg', 'Luxembourg', '🇱🇺'], ['italy', 'Italie', '🇮🇹'], ['spain', 'Espagne', '🇪🇸'],
    ['portugal', 'Portugal', '🇵🇹'], ['austria', 'Autriche', '🇦🇹'], ['sweden', 'Suède', '🇸🇪'],
    ['norway', 'Norvège', '🇳🇴'], ['denmark', 'Danemark', '🇩🇰'], ['finland', 'Finlande', '🇫🇮'],
    ['iceland', 'Islande', '🇮🇸'], ['poland', 'Pologne', '🇵🇱'], ['czech', 'Tchéquie', '🇨🇿'],
    ['hungary', 'Hongrie', '🇭🇺'], ['greece', 'Grèce', '🇬🇷'], ['romania', 'Roumanie', '🇷🇴'],
    ['slovakia', 'Slovaquie', '🇸🇰'], ['serbia', 'Serbie', '🇷🇸'], ['estonia', 'Estonie', '🇪🇪'],
    ['latvia', 'Lettonie', '🇱🇻'], ['lithuania', 'Lituanie', '🇱🇹'], ['cyprus', 'Chypre', '🇨🇾'],
    ['turkey', 'Turquie', '🇹🇷'], ['russia', 'Russie', '🇷🇺'],
  ],
  'Asie-Pacifique': [
    ['japan', 'Japon', '🇯🇵'], ['china', 'Chine', '🇨🇳'], ['hongkong', 'Hong Kong', '🇭🇰'],
    ['taiwan', 'Taïwan', '🇹🇼'], ['korea', 'Corée du Sud', '🇰🇷'], ['india', 'Inde', '🇮🇳'],
    ['australia', 'Australie', '🇦🇺'], ['newzealand', 'Nouvelle-Zélande', '🇳🇿'],
    ['singapore', 'Singapour', '🇸🇬'], ['malaysia', 'Malaisie', '🇲🇾'], ['indonesia', 'Indonésie', '🇮🇩'],
    ['thailand', 'Thaïlande', '🇹🇭'], ['philippines', 'Philippines', '🇵🇭'], ['vietnam', 'Vietnam', '🇻🇳'],
    ['pakistan', 'Pakistan', '🇵🇰'], ['bangladesh', 'Bangladesh', '🇧🇩'], ['srilanka', 'Sri Lanka', '🇱🇰'],
  ],
  'Moyen-Orient & Afrique': [
    ['israel', 'Israël', '🇮🇱'], ['ksa', 'Arabie saoudite', '🇸🇦'], ['uae', 'Émirats arabes unis', '🇦🇪'],
    ['qatar', 'Qatar', '🇶🇦'], ['kuwait', 'Koweït', '🇰🇼'], ['bahrain', 'Bahreïn', '🇧🇭'],
    ['egypt', 'Égypte', '🇪🇬'], ['rsa', 'Afrique du Sud', '🇿🇦'], ['morocco', 'Maroc', '🇲🇦'],
    ['tunisia', 'Tunisie', '🇹🇳'], ['nigeria', 'Nigeria', '🇳🇬'], ['kenya', 'Kenya', '🇰🇪'],
  ],
  'Amérique latine': [
    ['brazil', 'Brésil', '🇧🇷'], ['argentina', 'Argentine', '🇦🇷'], ['chile', 'Chili', '🇨🇱'],
    ['colombia', 'Colombie', '🇨🇴'], ['peru', 'Pérou', '🇵🇪'], ['venezuela', 'Venezuela', '🇻🇪'],
  ],
};

/* Tranches de capitalisation (en dollars US). */
const CAP_BUCKETS = [
  { id: 'mega',  label: 'Méga',  desc: '> 200 Md$',        min: 200e9, max: null },
  { id: 'large', label: 'Grande', desc: '10 – 200 Md$',    min: 10e9,  max: 200e9 },
  { id: 'mid',   label: 'Moyenne', desc: '2 – 10 Md$',     min: 2e9,   max: 10e9 },
  { id: 'small', label: 'Petite', desc: '300 M$ – 2 Md$',  min: 300e6, max: 2e9 },
  { id: 'micro', label: 'Micro', desc: '50 – 300 M$',      min: 50e6,  max: 300e6 },
  { id: 'nano',  label: 'Nano',  desc: '< 50 M$',          min: 0,     max: 50e6 },
];

/* Secteurs (nomenclature FactSet utilisée par la source) → libellé français. */
const SECTORS = [
  ['Commercial Services', 'Services aux entreprises'],
  ['Communications', 'Télécommunications'],
  ['Consumer Durables', 'Biens de consommation durables'],
  ['Consumer Non-Durables', 'Biens de consommation courante'],
  ['Consumer Services', 'Services aux consommateurs'],
  ['Distribution Services', 'Distribution'],
  ['Electronic Technology', 'Technologie électronique / semi-conducteurs'],
  ['Energy Minerals', 'Énergie (pétrole, gaz, charbon)'],
  ['Finance', 'Finance (banques, assurances, immobilier)'],
  ['Health Services', 'Services de santé'],
  ['Health Technology', 'Technologie de la santé / pharma'],
  ['Industrial Services', 'Services industriels'],
  ['Miscellaneous', 'Divers'],
  ['Non-Energy Minerals', 'Mines et métaux'],
  ['Process Industries', 'Chimie et matériaux'],
  ['Producer Manufacturing', 'Biens d\'équipement'],
  ['Retail Trade', 'Commerce de détail'],
  ['Technology Services', 'Logiciels et services informatiques'],
  ['Transportation', 'Transport'],
  ['Utilities', 'Services aux collectivités'],
];
const SECTOR_FR = Object.fromEntries(SECTORS);

/*
 * Critères filtrables.
 *  field : nom du champ dans la base
 *  unit  : '%' (valeur déjà en %), 'x' (ratio), '$' (montant), '' (sans unité)
 *  better: 'high' ou 'low' — sens « meilleur » (utile au score)
 */
const CRITERIA = [
  // Rentabilité
  { id: 'roic', group: 'Rentabilité', field: 'return_on_invested_capital', label: 'ROIC', tip: 'Rentabilité du capital investi — l\'indicateur roi de la qualité (avantage concurrentiel durable).', unit: '%', better: 'high' },
  { id: 'roe', group: 'Rentabilité', field: 'return_on_equity', label: 'ROE', tip: 'Rentabilité des capitaux propres.', unit: '%', better: 'high' },
  { id: 'roa', group: 'Rentabilité', field: 'return_on_assets', label: 'ROA', tip: 'Rentabilité des actifs.', unit: '%', better: 'high' },
  // Marges
  { id: 'gm', group: 'Marges', field: 'gross_margin', label: 'Marge brute', tip: 'Pouvoir de fixation des prix.', unit: '%', better: 'high' },
  { id: 'om', group: 'Marges', field: 'operating_margin', label: 'Marge opérationnelle', tip: 'Efficacité opérationnelle.', unit: '%', better: 'high' },
  { id: 'nm', group: 'Marges', field: 'net_margin', label: 'Marge nette', unit: '%', better: 'high' },
  { id: 'fcfm', group: 'Marges', field: 'free_cash_flow_margin_ttm', label: 'Marge de FCF', tip: 'Flux de trésorerie disponible / chiffre d\'affaires : des bénéfices réellement encaissés.', unit: '%', better: 'high' },
  // Solidité
  { id: 'de', group: 'Solidité financière', field: 'debt_to_equity', label: 'Dette / Capitaux propres', tip: 'Endettement. Plus c\'est bas, plus le bilan est solide.', unit: 'x', better: 'low' },
  { id: 'cr', group: 'Solidité financière', field: 'current_ratio', label: 'Ratio de liquidité', tip: 'Actifs courants / passifs courants (> 1 = confortable). Non disponible pour les banques.', unit: 'x', better: 'high' },
  { id: 'pio', group: 'Solidité financière', field: 'piotroski_f_score_ttm', label: 'Score Piotroski', tip: 'Note de santé financière de 0 à 9 (≥ 7 = excellent).', unit: '', better: 'high', step: 1 },
  { id: 'altz', group: 'Solidité financière', field: 'altman_z_score_ttm', label: 'Altman Z-Score', tip: 'Risque de faillite (> 3 = zone sûre).', unit: '', better: 'high' },
  // Croissance
  { id: 'revg', group: 'Croissance', field: 'total_revenue_yoy_growth_ttm', label: 'Croissance du CA (1 an)', unit: '%', better: 'high' },
  { id: 'epsg', group: 'Croissance', field: 'earnings_per_share_diluted_yoy_growth_ttm', label: 'Croissance du BPA (1 an)', unit: '%', better: 'high' },
  // Valorisation
  { id: 'pe', group: 'Valorisation', field: 'price_earnings_ttm', label: 'PER (cours / bénéfice)', unit: 'x', better: 'low' },
  { id: 'peg', group: 'Valorisation', field: 'price_earnings_growth_ttm', label: 'PEG', tip: 'PER / croissance (< 1,5 = croissance à prix raisonnable).', unit: 'x', better: 'low' },
  { id: 'pb', group: 'Valorisation', field: 'price_book_fq', label: 'Cours / Valeur comptable', unit: 'x', better: 'low' },
  { id: 'ps', group: 'Valorisation', field: 'price_sales_current', label: 'Cours / Chiffre d\'affaires', unit: 'x', better: 'low' },
  { id: 'pfcf', group: 'Valorisation', field: 'price_free_cash_flow_ttm', label: 'Cours / FCF', unit: 'x', better: 'low' },
  { id: 'evebitda', group: 'Valorisation', field: 'enterprise_value_ebitda_ttm', label: 'VE / EBITDA', unit: 'x', better: 'low' },
  // Dividende
  { id: 'dy', group: 'Dividende', field: 'dividends_yield_current', label: 'Rendement du dividende', unit: '%', better: 'high' },
  { id: 'payout', group: 'Dividende', field: 'dividend_payout_ratio_ttm', label: 'Taux de distribution', tip: 'Part du bénéfice versée en dividende (< 70 % = soutenable).', unit: '%', better: 'low' },
  // Volume & liquidité
  { id: 'vol', group: 'Volume & liquidité', field: 'volume', label: 'Volume du jour (1 j)', tip: 'Nombre d\'actions échangées aujourd\'hui.', unit: 'n', better: 'high' },
  { id: 'avgvol10', group: 'Volume & liquidité', field: 'average_volume_10d_calc', label: 'Volume moyen 10 j', unit: 'n', better: 'high' },
  { id: 'avgvol', group: 'Volume & liquidité', field: 'average_volume_30d_calc', label: 'Volume moyen 30 j', unit: 'n', better: 'high' },
  { id: 'avgvol90', group: 'Volume & liquidité', field: 'average_volume_90d_calc', label: 'Volume moyen 90 j', unit: 'n', better: 'high' },
  { id: 'relvol', group: 'Volume & liquidité', field: 'relative_volume_10d_calc', label: 'Volume relatif (1 j ÷ 10 j)', tip: 'Volume du jour ÷ moyenne sur 10 jours. Au-dessus de 1,5 = activité inhabituelle AUJOURD\'HUI (souvent une nouvelle).', unit: 'x', better: 'high' },
  { id: 'volsust10', group: 'Volume & liquidité', computed: true, label: 'Volume soutenu (10 j ÷ 90 j)', tip: 'Volume moyen des 10 derniers jours ÷ volume moyen sur 90 jours. Au-dessus de 1,3 = le volume est élevé et TIENT depuis environ 2 semaines (possible accumulation).', unit: 'x', better: 'high' },
  { id: 'volsust30', group: 'Volume & liquidité', computed: true, label: 'Volume soutenu (30 j ÷ 90 j)', tip: 'Volume moyen du dernier mois ÷ volume moyen sur 90 jours. Au-dessus de 1,2 = intérêt qui grandit depuis un mois.', unit: 'x', better: 'high' },
  { id: 'liq', group: 'Volume & liquidité', field: 'Value.Traded', label: 'Liquidité (montant échangé/jour)', tip: 'Montant échangé par jour. Évite les titres trop peu liquides.', unit: '$', better: 'high' },
  // Force relative & tendance
  { id: 'rs', group: 'Force relative & tendance', computed: true, label: 'Force relative (RS)', tip: 'Note de 1 à 99 façon IBD : performance pondérée 3 mois (40 %), 6 mois (30 %) et 1 an (30 %), comparée aux autres actions trouvées. 80 = mieux que 80 % d\'entre elles.', unit: '', better: 'high', step: 1 },
  { id: 'rsi', group: 'Force relative & tendance', field: 'RSI', label: 'RSI (14 jours)', tip: 'Indice de force relative : < 30 survendu, > 70 suracheté.', unit: '', better: 'high' },
  { id: 'hi52', group: 'Force relative & tendance', computed: true, label: 'Écart au plus haut 52 sem.', tip: '0 % = au plus haut de l\'année ; -20 % = 20 % sous le plus haut.', unit: '%', better: 'high' },
  { id: 'sma200', group: 'Force relative & tendance', computed: true, label: 'Écart à la moyenne 200 j', tip: 'Positif = au-dessus de la moyenne mobile 200 jours (tendance haussière).', unit: '%', better: 'high' },
  { id: 'perfW', group: 'Force relative & tendance', field: 'Perf.W', label: 'Performance 1 semaine', unit: '%', better: 'high' },
  { id: 'perf1M', group: 'Force relative & tendance', field: 'Perf.1M', label: 'Performance 1 mois', unit: '%', better: 'high' },
  { id: 'perf3M', group: 'Force relative & tendance', field: 'Perf.3M', label: 'Performance 3 mois', unit: '%', better: 'high' },
  { id: 'perf6M', group: 'Force relative & tendance', field: 'Perf.6M', label: 'Performance 6 mois', unit: '%', better: 'high' },
  { id: 'perfYTD', group: 'Force relative & tendance', field: 'Perf.YTD', label: 'Performance depuis le 1er janvier', unit: '%', better: 'high' },
  { id: 'perfY', group: 'Force relative & tendance', field: 'Perf.Y', label: 'Performance 1 an', unit: '%', better: 'high' },
  { id: 'perf5Y', group: 'Force relative & tendance', field: 'Perf.5Y', label: 'Performance 5 ans', unit: '%', better: 'high' },
  // Analystes
  { id: 'anr', group: 'Analystes', field: 'recommendation_mark', label: 'Note des analystes', tip: 'Consensus des analystes : 1 = achat fort, 1,5 = achat, 2 = neutre, 2,5 = vente, 3 = vente forte. Plus c\'est bas, mieux c\'est.', unit: 'an', better: 'low', step: 0.1 },
  { id: 'anbuy', group: 'Analystes', computed: true, label: '% d\'analystes à l\'achat', tip: 'Part des analystes qui recommandent « achat » ou « achat fort ».', unit: '%', better: 'high' },
  { id: 'ann', group: 'Analystes', field: 'recommendation_total', label: 'Nombre d\'analystes', tip: 'Plus il y en a, plus le consensus est fiable.', unit: '', better: 'high', step: 1 },
  { id: 'upside', group: 'Analystes', computed: true, label: 'Potentiel (objectif moyen)', tip: 'Écart entre l\'objectif de cours moyen des analystes et le cours actuel.', unit: '%', better: 'high' },
  { id: 'target', group: 'Analystes', field: 'price_target_average', label: 'Objectif de cours moyen', unit: 'px', better: 'high' },
  // Risque & technique
  { id: 'beta', group: 'Risque & technique', field: 'beta_1_year', label: 'Bêta (1 an)', tip: 'Volatilité relative au marché (1 = comme le marché).', unit: 'x', better: 'low' },
  { id: 'rating', group: 'Risque & technique', field: 'Recommend.All', label: 'Note technique', tip: 'Synthèse des indicateurs techniques : de -1 (vente forte) à +1 (achat forte).', unit: '', better: 'high', step: 0.1 },
];
/* Champs supplémentaires chargés pour les calculs et la fiche détaillée. */
const EXTRA_FIELDS = ['currency', 'Perf.3M', 'Perf.6M', 'Perf.Y', 'price_52_week_high', 'price_52_week_low', 'SMA50', 'SMA200',
  'recommendation_buy', 'recommendation_over', 'recommendation_hold', 'recommendation_under', 'recommendation_sell',
  'price_target_high', 'price_target_low'];

const CRIT_BY_ID = Object.fromEntries(CRITERIA.map((c) => [c.id, c]));

/* Pondérations du score de qualité et du score de valorisation. */
const QUALITY_WEIGHTS = { roic: 20, roe: 10, om: 15, fcfm: 15, gm: 5, pio: 10, de: 10, revg: 10, epsg: 5 };
const VALUE_WEIGHTS = { pe: 30, evebitda: 25, pfcf: 30, peg: 15 };

/*
 * Préréglages. caps = tranches cochées ; c = critères actifs [min, max] (null = sans limite).
 * Le préréglage « Qualité » par défaut s'inspire des approches quality investing
 * (Buffett / Terry Smith / Greenblatt) : rentabilité élevée du capital, marges solides,
 * vrais flux de trésorerie, bilan peu endetté, croissance positive, prix pas extravagant.
 */
const PRESETS = {
  qualite: {
    name: '⭐ Qualité (réglage recommandé)',
    caps: ['mega', 'large', 'mid'],
    noFinance: false,
    c: {
      roic: [12, null], roe: [15, null], om: [15, null], fcfm: [8, null],
      de: [null, 0.8], pio: [6, null], revg: [0, null], epsg: [0, null],
      pe: [0, 45], liq: [1e6, null],
    },
  },
  compounders: {
    name: '🏆 Champions composés (très exigeant)',
    caps: ['mega', 'large', 'mid'],
    c: {
      roic: [20, null], roe: [20, null], gm: [40, null], om: [20, null], fcfm: [15, null],
      de: [null, 0.5], pio: [7, null], revg: [5, null], epsg: [5, null], liq: [2e6, null],
    },
  },
  garp: {
    name: '💰 Qualité à prix raisonnable (GARP)',
    caps: ['mega', 'large', 'mid', 'small'],
    c: {
      roic: [12, null], roe: [15, null], om: [12, null], fcfm: [5, null], de: [null, 1],
      revg: [5, null], epsg: [5, null], pe: [0, 20], peg: [0, 1.5], evebitda: [0, 14], liq: [5e5, null],
    },
  },
  dividende: {
    name: '🌱 Dividendes de qualité',
    caps: ['mega', 'large', 'mid'],
    c: {
      dy: [2.5, null], payout: [null, 70], roe: [12, null], fcfm: [8, null],
      de: [null, 1], pio: [6, null], epsg: [-5, null], liq: [1e6, null],
    },
  },
  croissance: {
    name: '🚀 Croissance rentable',
    caps: ['mega', 'large', 'mid', 'small'],
    c: {
      revg: [20, null], epsg: [20, null], roic: [12, null], gm: [40, null],
      fcfm: [5, null], de: [null, 1], liq: [1e6, null],
    },
  },
  petites: {
    name: '💎 Pépites small caps de qualité',
    caps: ['small', 'micro'],
    c: {
      roic: [15, null], roe: [15, null], om: [12, null], fcfm: [8, null], de: [null, 0.5],
      pio: [7, null], revg: [5, null], pe: [0, 25], liq: [1e5, null],
    },
  },
  valeur: {
    name: '🧱 Valeur profonde solide',
    caps: ['mega', 'large', 'mid', 'small'],
    c: {
      pe: [0, 12], pb: [0, 1.5], evebitda: [0, 8], de: [null, 0.8], cr: [1.2, null],
      pio: [6, null], altz: [2.5, null], liq: [5e5, null],
    },
  },
  accumulation: {
    name: '📦 Accumulation discrète (volume soutenu, prix stable)',
    caps: ['mega', 'large', 'mid', 'small'],
    c: {
      volsust10: [1.3, null], perf1M: [-5, 8], roic: [10, null], de: [null, 1], liq: [1e6, null],
    },
  },
  vide: {
    name: '⬜ Aucun filtre (tout le marché)',
    caps: ['mega', 'large', 'mid', 'small', 'micro', 'nano'],
    c: {},
  },
};

/* Colonnes du tableau. key = id de critère, ou colonne spéciale. */
const BASE_COLUMNS = [
  { key: 'score', label: 'Score', title: 'Score global (qualité + valorisation), 0–100', client: true },
  { key: 'qscore', label: 'Qualité', title: 'Score de qualité, 0–100', client: true },
  { key: 'vscore', label: 'Valo.', title: 'Score de valorisation (100 = la moins chère), 0–100', client: true },
  { key: 'name', label: 'Société', field: 'name' },
  { key: 'country', label: 'Pays', field: 'country' },
  { key: 'sector', label: 'Secteur', field: 'sector' },
  { key: 'industry', label: 'Industrie', field: 'industry' },
  { key: 'mcap', label: 'Capitalisation', field: 'market_cap_basic', unit: '$' },
  { key: 'close', label: 'Cours', field: 'close', unit: 'px' },
  { key: 'change', label: 'Var. jour', field: 'change', unit: '%' },
  { key: 'news', label: 'News', title: 'Dernières actualités (cliquer pour les lire)', special: true },
];
const DEFAULT_VISIBLE = [
  'score', 'name', 'news', 'country', 'sector', 'mcap', 'close', 'change',
  'roic', 'roe', 'om', 'fcfm', 'de', 'pio', 'revg', 'pe', 'dy',
  'rs', 'perfY', 'relvol', 'volsust10', 'anr', 'upside',
];
/* Colonnes ajoutées dans la version 2 (proposées aux utilisateurs qui avaient déjà des réglages). */
const NEW_IN_V2 = ['news', 'rs', 'relvol', 'anr', 'upside'];
const NEW_IN_V3 = ['volsust10'];
const COLS_VERSION = 3;

/* Nom de pays (anglais, tel que renvoyé par la source) → [français, drapeau] */
const COUNTRY_FR = {
  'United States': ['États-Unis', '🇺🇸'], 'Canada': ['Canada', '🇨🇦'], 'Mexico': ['Mexique', '🇲🇽'],
  'France': ['France', '🇫🇷'], 'Germany': ['Allemagne', '🇩🇪'], 'United Kingdom': ['Royaume-Uni', '🇬🇧'],
  'Switzerland': ['Suisse', '🇨🇭'], 'Netherlands': ['Pays-Bas', '🇳🇱'], 'Belgium': ['Belgique', '🇧🇪'],
  'Luxembourg': ['Luxembourg', '🇱🇺'], 'Italy': ['Italie', '🇮🇹'], 'Spain': ['Espagne', '🇪🇸'],
  'Portugal': ['Portugal', '🇵🇹'], 'Austria': ['Autriche', '🇦🇹'], 'Sweden': ['Suède', '🇸🇪'],
  'Norway': ['Norvège', '🇳🇴'], 'Denmark': ['Danemark', '🇩🇰'], 'Finland': ['Finlande', '🇫🇮'],
  'Iceland': ['Islande', '🇮🇸'], 'Poland': ['Pologne', '🇵🇱'], 'Czech Republic': ['Tchéquie', '🇨🇿'],
  'Czechia': ['Tchéquie', '🇨🇿'], 'Hungary': ['Hongrie', '🇭🇺'], 'Greece': ['Grèce', '🇬🇷'],
  'Romania': ['Roumanie', '🇷🇴'], 'Slovakia': ['Slovaquie', '🇸🇰'], 'Serbia': ['Serbie', '🇷🇸'],
  'Estonia': ['Estonie', '🇪🇪'], 'Latvia': ['Lettonie', '🇱🇻'], 'Lithuania': ['Lituanie', '🇱🇹'],
  'Cyprus': ['Chypre', '🇨🇾'], 'Turkey': ['Turquie', '🇹🇷'], 'Türkiye': ['Turquie', '🇹🇷'],
  'Russia': ['Russie', '🇷🇺'], 'Ireland': ['Irlande', '🇮🇪'], 'Jersey': ['Jersey', '🇯🇪'],
  'Japan': ['Japon', '🇯🇵'], 'China': ['Chine', '🇨🇳'], 'Hong Kong': ['Hong Kong', '🇭🇰'],
  'Taiwan': ['Taïwan', '🇹🇼'], 'South Korea': ['Corée du Sud', '🇰🇷'], 'Korea': ['Corée du Sud', '🇰🇷'],
  'India': ['Inde', '🇮🇳'], 'Australia': ['Australie', '🇦🇺'], 'New Zealand': ['Nouvelle-Zélande', '🇳🇿'],
  'Singapore': ['Singapour', '🇸🇬'], 'Malaysia': ['Malaisie', '🇲🇾'], 'Indonesia': ['Indonésie', '🇮🇩'],
  'Thailand': ['Thaïlande', '🇹🇭'], 'Philippines': ['Philippines', '🇵🇭'], 'Vietnam': ['Vietnam', '🇻🇳'],
  'Pakistan': ['Pakistan', '🇵🇰'], 'Bangladesh': ['Bangladesh', '🇧🇩'], 'Sri Lanka': ['Sri Lanka', '🇱🇰'],
  'Israel': ['Israël', '🇮🇱'], 'Saudi Arabia': ['Arabie saoudite', '🇸🇦'],
  'United Arab Emirates': ['Émirats arabes unis', '🇦🇪'], 'Qatar': ['Qatar', '🇶🇦'],
  'Kuwait': ['Koweït', '🇰🇼'], 'Bahrain': ['Bahreïn', '🇧🇭'], 'Egypt': ['Égypte', '🇪🇬'],
  'South Africa': ['Afrique du Sud', '🇿🇦'], 'Morocco': ['Maroc', '🇲🇦'], 'Tunisia': ['Tunisie', '🇹🇳'],
  'Nigeria': ['Nigeria', '🇳🇬'], 'Kenya': ['Kenya', '🇰🇪'], 'Brazil': ['Brésil', '🇧🇷'],
  'Argentina': ['Argentine', '🇦🇷'], 'Chile': ['Chili', '🇨🇱'], 'Colombia': ['Colombie', '🇨🇴'],
  'Peru': ['Pérou', '🇵🇪'], 'Venezuela': ['Venezuela', '🇻🇪'], 'Bermuda': ['Bermudes', '🇧🇲'],
  'Cayman Islands': ['Îles Caïmans', '🇰🇾'], 'British Virgin Islands': ['Îles Vierges brit.', '🇻🇬'],
};
