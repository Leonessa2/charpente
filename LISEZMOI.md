# Moteur commun des sites statiques

Version : voir `VERSION` (1.2.0). Historique : `CHANGEMENTS.md`.
Dépôt : `Leonessa2/charpente` (public). Il est pris par chaque site à une
version **figée par son commit** (voir « Comment un site prend le moteur »).
Règles : `RESEAU.md`, section « Le moteur commun des sites ».

Le moteur ne connaît **aucun site**. Tout ce qui est propre à un site
(nom, domaine, couleurs, langues, Sheet, libellés) vient de son dossier
`sites/<site>/` et de la variable `SITE`. Le banc `bancs/moteur-neutre.mjs`
fait échouer la construction si un nom, un domaine, un Sheet ou une couleur
de n'importe quel site apparaît ici, ou si le moteur importe un fichier
hors de ce dossier.

## Ce qu'il contient (1.4.0)

| Dossier | Rôle |
|---|---|
| `editorial/` | lire le Google Sheet éditorial d'un site (`lire_sheet.py`, en lecture seule) et son banc hors réseau |
| `donnees/` | télécharger les fichiers du scrapeur ; garder la dernière bonne copie, avec sa vraie date |
| `gabarits/` | `Page.astro` : le gabarit de toutes les pages (en-tête, menu, langues, jour/nuit, pied de page, référencement), avec deux emplacements pour le site ; `pages/` : les pages communes — articles, liste d'articles, étiquettes, pages légales, 404 et 500 |
| `lib/` | épuration de ce qui est servi (`epure.mjs`, 1.4.0), réglages du site, langues et libellés, contenu éditorial, blog, référencement et données structurées, plan du site, flux RSS, robots.txt, textes légaux, aperçus de partage, protection anti-robots, feuille de thème, assemblage du JavaScript commun |
| `i18n/` | les libellés d'interface que le moteur demande et sait écrire (`<langue>.json`, 5 langues), et `a-fournir.txt` : ceux qu'il demande mais que chaque site écrit |
| `socle/` | le JavaScript commun des pages : contact, menu, libellés, choix et suggestion de langue |
| `legal/` | textes légaux en 5 langues, avec les réglages du site à la place des noms |
| `outils/` | marquage des textes traduisibles après la construction |
| `envoi/` | règles de service (en-têtes, cache, 404/500) pour nginx et pour les hébergeurs de fichiers ; action « envoyer au VPS » — voir `envoi/LISEZMOI.md` |
| `bancs/` | contrôles valables pour tout site : neutralité du moteur, libellés, clés affichées, changement de langue, éléments invisibles ou piégés, forme des gabarits, CSS, règles de service et envoi |

## Comment un site prend le moteur

Le moteur n'est **pas recopié** dans le dépôt du site. Le site le reçoit, au
moment de construire, dans un dossier `moteur/` (ignoré par git) :

- `moteur.txt`, à la racine du site, fige la version :
  ```
  depot   = Leonessa2/charpente
  version = 1.4.0
  commit  = <les 40 caractères du commit de cette version>
  ```
- `outils/prendre_moteur.sh` (dans le site) télécharge ce commit précis,
  vérifie que `moteur/VERSION` = `version`, et que la version du manifeste
  (`moteur.version`) est la même. Sinon la construction s'arrête.
- Le site appelle ce script avant tout ce qui lit `moteur/` (construction,
  bancs, envoi, lecture du Sheet).
- Changer de version = changer les trois lignes de `moteur.txt` et
  `moteur.version` du manifeste, **un site à la fois**, vérifié en ligne
  avant le suivant (RESEAU.md).

Le commit, pas l'étiquette `v1.0.0` : une étiquette peut être déplacée, un
commit non. L'étiquette sert à lire l'historique sur GitHub.

Règle : **on ne modifie jamais `moteur/` depuis un site.** Une modification
du moteur se fait dans ce dépôt, avec une nouvelle version et sa ligne dans
`CHANGEMENTS.md` ; les sites la prennent ensuite, l'un après l'autre.

Le banc `bancs/moteur-neutre.mjs` tourne dans la construction de **chaque
site** (il lit les noms de tout le réseau dans `sites/reseau.txt` du site) :
ce dépôt ne contient aucun nom de site, pas même dans une liste.

## Ce qu'un site doit fournir

- `sites/<site>/manifest.yml`, avec le bloc :
  ```yaml
  moteur:
    version: "1.1.0"          # = moteur/VERSION
    dictionnaires: <dossier>  # où sont les libellés du site (<langue>.json)
  ```
- dans son dossier de libellés, pour chaque langue d'interface : **les
  libellés de `i18n/a-fournir.txt`** (leur texte parle du site : accroche,
  avertissements, date des données, pages d'erreur…). Les autres libellés
  demandés par le moteur sont dans `i18n/` : le site n'a pas à les écrire,
  mais il peut les reformuler (sa version l'emporte). Le banc
  `bancs/libelles.mjs` vérifie qu'il ne manque rien.
- dans son menu (`nav:` du manifeste), l'entrée des articles porte la clé
  `nav.blog` : le moteur la masque dans les langues sans article.
- `sites/<site>/donnees.txt` : la liste des fichiers du scrapeur qu'il lit
  (si le site lit des données).
- `sites/reseau.txt` : les noms et domaines de tout le réseau (pour
  `moteur-neutre` et `epure`) ; un site seul n'y met que lui-même (1.4.0).
- (1.4.0) dans `astro.config`, l'intégration `epuration()` de
  `moteur/lib/epure.mjs`, et le banc `bancs/epure.mjs` après la construction.
- (1.4.0, facultatif) `legal_info.non_affilie` (texte, ou texte par langue,
  ponctuation d'attache comprise) et `identity.monogramme`.

## Ce que le site prête au moteur (points d'entrée)

Le moteur ne touche au code du site que par trois noms, déclarés dans le
`package.json` du site (champ `imports`) ; le banc `moteur-neutre` refuse tout
autre chemin.

| Point d'entrée | Ce que le moteur y cherche | Si c'est absent |
|---|---|---|
| `#site/extensions` | `figureParId(id, langue, légende)` : tracer une figure de données dans un article | les `![…](figure:id)` restent du texte |
| | `rechercheActive()` : la recherche du site est-elle réelle ? | pas de recherche déclarée à Google |
| | `publiePrix()` : le site publie-t-il des prix ? | « non » |
| | `fichesCitees(identifiants)` : les fiches citées par un article (`items`), `[{ path, name, series }]` | aucun panneau « objets cités » |
| | `nomEtiquette(thème, langue)` : le nom affiché d'un thème du blog (l'adresse ne change pas) | le mot-clé brut |
| | `entreesMenu(langue)` (1.3.0, peut être asynchrone) : entrées de menu propres au site, `[{ path, title }]`, ajoutées après les sections éditoriales et avant les articles | le menu ne contient que le commun |
| | `illustrationEtat(usage)` : l'image des pages 404 et 500, `{ src, width, height, cle }` | pages d'erreur sans image |
| | `dateDesDonnees()` : date du jeu de données, repli des dates du plan du site | date de la construction |
| | `adressesDuPlan(langues, langue)` : les adresses propres au site, `[{ p, langs }]`, ajoutées au plan du site après les sections | le plan ne contient que le commun |
| | `fichierDatesDuPlan()` : chemin du journal des dates du plan (format dans `lib/plan_du_site.mjs`) | toutes les adresses à la date des données, avec un avertissement |
| `#site/socle` | `socleJs()` : le JavaScript commun des pages, assemblé par `assemblerSocle()` (`lib/socle_js.mjs`) avec les morceaux du site | **obligatoire** |

| `#site/gabarit` | le gabarit du site (qui enveloppe `gabarits/Page.astro`) : les pages communes s'affichent dedans | **obligatoire** |

Gabarit : le site enveloppe `gabarits/Page.astro` dans son propre gabarit,
lui passe toutes ses propriétés, et peut remplir deux emplacements :
`tete` (dans le `<head>`) et `debut-corps` (avant l'en-tête).

## Les routes que le site garde

Astro ne lit les adresses que dans `src/pages/` du site. Chaque page commune y
a donc une route de quelques lignes, qui choisit ses langues et appelle le
moteur : `404.astro`, `500.astro`, `blog/…`, `legal/[doc].astro`,
`rss.xml.js`, `sitemap.xml.js`, `robots.txt.js` (et leurs versions
`[locale]/`). Exemple : `export const GET = () => planDuSite();`.

## Pas encore dans le moteur

Les bancs qui contrôlent du code propre à un site (données, fiches, figures,
prix…) : ils entreront avec ce code, au deuxième site qui en aura besoin
(liste dans `CHANGEMENTS.md`, 0.8.0). Le vérificateur d'images naîtra directement ici.
