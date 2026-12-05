// Moteur commun — fichier : moteur/bancs/epure.mjs   (version 1.4.0)
//
// RIEN DE NOTRE CUISINE N'EST EN LIGNE. Banc « après construction », sur dist/.
//  1. Scripts et feuilles servis (`.js`, `.css`, `<script>` et `<style>` des
//     pages) : aucun commentaire, aucun mot interne.
//  2. Pages HTML : aucun commentaire `<!-- -->` ; un mot interne dans le TEXTE
//     d'une page (contenu éditorial) est signalé, sans échec.
// Mots internes :
//   · toujours : le nom du propriétaire, le compte GitHub, les mots de notre
//     organisation (relecteur, LaPoste, REPRISE.md, RESEAU.md, CONTRAT.md) ;
//   · dans le code servi seulement : les noms et domaines des AUTRES sites de
//     sites/reseau.txt (le contenu éditorial d'une page peut, lui, citer un
//     site voisin : c'est une décision éditoriale, pas une fuite de code).
// Usage : SITE=<site> node moteur/bancs/epure.mjs

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = process.env.PROJECT_ROOT || process.cwd();
const DIST = join(RACINE, 'dist');
const SITE = process.env.SITE || '';

let ko = 0;
const dit = (ok, titre, detail = '') => {
  console.log(`  ${ok ? '✅' : '❌'} ${titre}${detail ? `   — ${detail}` : ''}`);
  if (!ok) ko++;
};

if (!existsSync(DIST)) { console.log('dist/ absent : construire d\'abord.'); process.exit(1); }

// Les mots de l'équipe : jamais en ligne.
const INTERNES = ['Preda', 'VeVePreda', 'Leonessa', 'Leonessa2', 'relecteur', 'LaPoste', 'REPRISE.md', 'RESEAU.md', 'CONTRAT.md'];

// Le site lui-même (son nom et son domaine sont permis dans son code).
let propres = new Set();
try {
  const yaml = (await import('js-yaml')).default;
  const m = yaml.load(readFileSync(join(RACINE, 'sites', SITE, 'manifest.yml'), 'utf8')) || {};
  const dom = String(m.site?.domain || '').toLowerCase();
  propres = new Set([dom, dom.split('.').slice(-2, -1)[0], String(m.site?.brand || '').toLowerCase(), SITE.toLowerCase()].filter(Boolean));
} catch { /* sans manifeste : rien de propre */ }

// Les autres sites du réseau : jamais dans le code servi.
const VOISINS = [];
const fReseau = join(RACINE, 'sites', 'reseau.txt');
if (existsSync(fReseau)) {
  for (const brute of readFileSync(fReseau, 'utf8').split('\n')) {
    const l = brute.replace(/#.*/, '').trim();
    if (!l) continue;
    const bas = l.toLowerCase();
    if (propres.has(bas) || [...propres].some((p) => bas.endsWith(`.${p}`) || bas === `id.${p}`)) continue;
    VOISINS.push(l);
  }
}
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const motif = (mots) => (mots.length ? new RegExp(`(?<![\\p{L}\\p{N}_-])(${mots.map(echapper).join('|')})(?![\\p{L}\\p{N}_])`, 'iu') : null);
const RE_INTERNES = motif(INTERNES);
const RE_CODE = motif([...INTERNES, ...VOISINS]);

const fichiers = { js: [], css: [], html: [] };
const passer = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) passer(p);
    else {
      const ext = e.name.slice(e.name.lastIndexOf('.') + 1).toLowerCase();
      if (fichiers[ext]) fichiers[ext].push(p);
    }
  }
};
passer(DIST);
const court = (p) => p.slice(DIST.length);

console.log('\nrien de notre cuisine n\'est-il en ligne ?');
console.log('\n0. le banc regarde-t-il vraiment quelque chose ?');
dit(fichiers.html.length > 0, `${fichiers.html.length} page(s), ${fichiers.js.length} script(s), ${fichiers.css.length} feuille(s) dans dist/`);
dit(INTERNES.length > 0, `${INTERNES.length} mot(s) interne(s), ${VOISINS.length} nom(s) de site voisin (sites/reseau.txt)`);

// Un commentaire de bloc `/* */` ou de ligne `//` (hors adresses « http:// »).
const commentaireJs = (t) => /\/\*[\s\S]*?\*\//.test(t) || /(^|[\s;{}()])\/\/(?!\/)[^\n]*/m.test(t.replace(/["'`](?:\\.|[^"'`\\])*["'`]/g, '""'));
const commentaireCss = (t) => /\/\*[\s\S]*?\*\//.test(t);

console.log('\n1. Scripts et feuilles servis');
const fautesCode = [];
const fautesCom = [];
for (const f of fichiers.js) {
  const t = readFileSync(f, 'utf8');
  if (commentaireJs(t)) fautesCom.push(court(f));
  const m = RE_CODE && t.match(RE_CODE); if (m) fautesCode.push(`${court(f)} (« ${m[1]} »)`);
}
for (const f of fichiers.css) {
  const t = readFileSync(f, 'utf8');
  if (commentaireCss(t)) fautesCom.push(court(f));
  const m = RE_CODE && t.match(RE_CODE); if (m) fautesCode.push(`${court(f)} (« ${m[1]} »)`);
}
let enLigne = 0;
for (const f of fichiers.html) {
  const h = readFileSync(f, 'utf8');
  for (const [, attrs, corps] of h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!corps.trim() || /application\/(ld\+)?json|speculationrules|importmap/i.test(attrs)) continue;
    enLigne += 1;
    if (commentaireJs(corps)) fautesCom.push(`${court(f)} (script en ligne)`);
    const m = RE_CODE && corps.match(RE_CODE); if (m) fautesCode.push(`${court(f)} (script en ligne, « ${m[1]} »)`);
  }
  for (const [, corps] of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    if (commentaireCss(corps)) fautesCom.push(`${court(f)} (style en ligne)`);
    const m = RE_CODE && corps.match(RE_CODE); if (m) fautesCode.push(`${court(f)} (style en ligne, « ${m[1]} »)`);
  }
}
const uniq = (a) => [...new Set(a)];
dit(fautesCom.length === 0, `aucun commentaire dans les scripts et feuilles servis (${enLigne} script(s) en ligne lus)`, uniq(fautesCom).slice(0, 6).join(', ') + (fautesCom.length > 6 ? '…' : ''));
dit(fautesCode.length === 0, 'aucun mot interne ni nom de site voisin dans le code servi', uniq(fautesCode).slice(0, 6).join(', ') + (fautesCode.length > 6 ? '…' : ''));

console.log('\n2. Pages HTML');
const comHtml = [];
const motsHtml = [];
for (const f of fichiers.html) {
  const h = readFileSync(f, 'utf8');
  if (/<!--(?!\[if)[\s\S]*?-->/.test(h)) comHtml.push(court(f));
  const m = RE_INTERNES && h.match(RE_INTERNES); if (m) motsHtml.push(`${court(f)} (« ${m[1]} »)`);
}
dit(comHtml.length === 0, 'aucun commentaire HTML', comHtml.slice(0, 6).join(', '));
// Le TEXTE d'une page vient du contenu éditorial (Sheet, articles) : un nom
// peut y figurer par choix éditorial (un annuaire de la communauté, par
// exemple). Ce n'est pas une fuite de code : on le SIGNALE sans échouer.
if (motsHtml.length) {
  console.log(`::warning title=Mot interne dans le texte des pages::${motsHtml.length} page(s) : ${motsHtml.slice(0, 6).join(', ')}${motsHtml.length > 6 ? '…' : ''} (contenu éditorial : à vérifier par l'éditeur)`);
  console.log(`  ·  ${motsHtml.length} page(s) dont le texte cite un mot interne (signalé, pas bloquant) : ${motsHtml.slice(0, 4).join(', ')}`);
} else dit(true, 'aucun mot interne de l\'équipe dans le texte des pages');

console.log(`\n${ko === 0 ? '✅ épuration : tout est vert' : `❌ ${ko} contrôle(s) en échec`}\n`);
process.exit(ko === 0 ? 0 : 1);
