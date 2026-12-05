// Moteur commun — fichier : moteur/lib/epure.mjs   (version 1.4.0)
//
// RIEN DE NOTRE CUISINE NE PART EN LIGNE.
// Les scripts et les feuilles de style sont écrits avec de longs commentaires
// (dates, décisions, noms de projets). Servis tels quels, n'importe qui pouvait
// les lire. À la fin de la construction, ce module retire commentaires et
// blancs de TOUT ce qui est servi :
//   · chaque fichier `.js` et `.css` du dossier construit (y compris les
//     anciens fichiers gardés pour les pages en cache) ;
//   · chaque `<script>` écrit dans les pages HTML (sauf les données JSON :
//     `application/ld+json`, `application/json`, `speculationrules`).
// ⭐ Seulement les blancs et les commentaires (`minifyWhitespace`) : aucun nom
//    renommé, aucune règle CSS fusionnée. La cascade et le comportement restent
//    ceux de la source, à l'identique.
// ⭐ Un texte qu'esbuild ne sait pas lire reste tel quel, et le journal le dit :
//    la construction ne tombe jamais pour ça. Le banc `epure` dira ensuite si
//    un mot interne est resté en ligne.
// Utilisation (astro.config du site) : `integrations: [..., epuration()]`.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { createHash } from 'node:crypto';

const REGLAGE = { minifyWhitespace: true, legalComments: 'none', charset: 'utf8' };

/** Un script sans commentaires ni blancs (ou tel quel si illisible). */
export function epurerJs(code, nom = 'script') {
  try { return transformSync(code, { ...REGLAGE, loader: 'js' }).code.trimEnd(); }
  catch (e) { console.warn(`[epure] ${nom} : illisible, laissé tel quel (${String(e.message).split('\n')[0]})`); return code; }
}

/** Une feuille de style sans commentaires ni blancs (ou telle quelle si illisible). */
export function epurerCss(code, nom = 'feuille') {
  try { return transformSync(code, { ...REGLAGE, loader: 'css' }).code.trimEnd(); }
  catch (e) { console.warn(`[epure] ${nom} : illisible, laissée telle quelle (${String(e.message).split('\n')[0]})`); return code; }
}

const TYPES_DONNEES = /type\s*=\s*["']?(application\/(ld\+)?json|speculationrules|importmap)/i;

/** Les `<script>` en ligne d'une page HTML, épurés. */
export function epurerHtml(html, nom = 'page') {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tout, attrs, corps) => {
    if (!corps.trim() || /\bsrc\s*=/.test(attrs) || TYPES_DONNEES.test(attrs)) return tout;
    return `<script${attrs}>${epurerJs(corps, nom)}</script>`;
  });
}

/** Épure tout le dossier construit. Rend un petit bilan. */
export function epurerDossier(dossier) {
  const bilan = { js: 0, css: 0, html: 0, avant: 0, apres: 0 };
  const passer = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { passer(p); continue; }
      const ext = e.name.slice(e.name.lastIndexOf('.') + 1).toLowerCase();
      if (!['js', 'css', 'html'].includes(ext)) continue;
      const avant = readFileSync(p, 'utf8');
      // Les fichiers du moteur nommés d'après leur contenu (`theme-<empreinte>.css`,
      // `socle-<empreinte>.js`) sont déjà épurés à la fabrication : on n'y touche
      // pas, sinon le nom ne dirait plus le contenu. Les anciens (gardés pour les
      // pages en cache, écrits avant 1.4.0) ont encore leurs commentaires : ils
      // sont épurés (leur nom ne change pas ; seuls blancs et commentaires partent).
      const nomHache = e.name.match(/^(?:theme|socle)-([0-9a-f]{12})\.(?:css|js)$/);
      const dejaPropre = !/\/\*|(^|\n)\s*\/\//.test(avant);
      if (nomHache && dejaPropre && createHash('sha256').update(avant).digest('hex').slice(0, 12) === nomHache[1]) {
        bilan[ext] += 1; bilan.avant += Buffer.byteLength(avant); bilan.apres += Buffer.byteLength(avant); continue;
      }
      const apres = ext === 'js' ? epurerJs(avant, e.name) : ext === 'css' ? epurerCss(avant, e.name) : epurerHtml(avant, e.name);
      if (apres !== avant) writeFileSync(p, apres);
      bilan[ext] += 1; bilan.avant += Buffer.byteLength(avant); bilan.apres += Buffer.byteLength(apres);
    }
  };
  passer(dossier);
  return bilan;
}

/** L'intégration Astro : épure à la fin de la construction. */
export function epuration() {
  return {
    name: 'moteur-epuration',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const b = epurerDossier(fileURLToPath(dir));
        const ko = (n) => `${Math.round(n / 1024)} Ko`;
        console.log(`[epure] ${b.js} script(s), ${b.css} feuille(s), ${b.html} page(s) épurés : ${ko(b.avant)} → ${ko(b.apres)}`);
      },
    },
  };
}
