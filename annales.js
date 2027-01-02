// Annales par année : les QCM viennent de Firestore (contenu/annales), lisibles seulement avec un compte.
import {a as connecte} from './noyau-acces4.js';
import {o as presence, r as litFiche, s as poseFiche, u as signale, y as litDoc} from './noyau-base2.js';
import {PORTRAITS, STYLE, AFFIRMATIONS} from './profs.js?v=2';
import {SEANCES, empreinte} from './pieges.js?v=1';
import {COURS, SUITE, coursDe} from './cours.js?v=1';

const $ = i => document.getElementById(i), z = $('z');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const fr = t => esc(t).replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const NO = 'Année inconnue', TYPE = {E: 'Examen', B: 'Examen blanc', C: 'Contrôle continu', T: 'Entraînement', F: 'Examen FMPC Casablanca'};
let Q = [], R = {}, K = {}, uid = '', sale = false, minuteur = 0, envoi = false, lu = false; // lu : réponses du compte bien reçues
let serie = null, cour = null; // série affichée, question en cours

// ---------- réponses : R[id] = [lettres choisies, date] ; '' = question remise à zéro
const cle = () => 'sinusal-annales:' + uid;
const garde = () => { try { localStorage.setItem(cle(), JSON.stringify({R, K, sale})); } catch {} };
const fusion = (a, b) => { const o = {...a}; for (const i in b) if (!o[i] || b[i][1] > o[i][1]) o[i] = b[i]; return o; };
const fait = q => !!R[q.i]?.[0];
// Barème : 1 = tout juste, 0,5 = incomplet sans erreur, 0 = au moins une fausse
function note(q) {
  const c = R[q.i]?.[0] || ''; let bon = 0, tot = 0;
  for (let k = 0; k < q.o.length; k++) { const j = q.o[k][1], x = c.includes(k); if (x && !j) return 0; tot += j; bon += j && x ? 1 : 0; }
  return !bon ? 0 : bon === tot ? 1 : .5;
}
function bilan() {
  const c = {}; let f = 0, j = 0;
  for (const q of Q) { const n = q.m + (q.c ? ', ' + q.c : ''), x = c[n] ||= [0, 0, 0]; x[2]++; if (fait(q)) { f++; x[1]++; if (note(q) === 1) { j++; x[0]++; } } }
  for (const n in c) if (!c[n][1]) delete c[n];
  return {t: Q.length, f, j, c, n: [], cours: '', k: echeances()};
}
async function enregistre() {
  clearTimeout(minuteur); minuteur = 0;
  if (!sale || envoi || !Q.length) return;
  envoi = true;
  // Ne jamais écraser le compte sans avoir lu ce qu'il contient
  if (!lu) try { reçoit(await litFiche('annales')); } catch { envoi = false; minuteur = setTimeout(enregistre, 3e4); return; }
  sale = false;
  try { await poseFiche('annales', JSON.stringify({R, K}), bilan()); } catch { sale = true; }
  envoi = false; garde();
  if (sale) minuteur = setTimeout(enregistre, 6e4);
}
function reçoit(f) { let s = {}; try { s = JSON.parse(f.d) || {}; } catch {} R = fusion(s.R || {}, R); K = fusion(s.K || {}, K); lu = true; }
const change = () => { sale = true; garde(); minuteur ||= setTimeout(enregistre, 6e3); };
addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && enregistre());
addEventListener('pagehide', enregistre);

// ---------- flashcards : K[id] = [boîte, date de la dernière révision, jour de la prochaine]
const DELAI = [1, 3, 7, 15, 30];
const jour = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// Un QCM raté devient une carte à revoir tout de suite, sauf si la carte a été revue depuis
const prochaine = q => K[q.i] ? (fait(q) && note(q) < 1 && R[q.i][1] > K[q.i][1] ? jour() : K[q.i][2]) : fait(q) && note(q) < 1 ? jour() : null;
function echeances() { const o = {}; for (const q of Q) { const p = prochaine(q); if (p) { const j = p < jour() ? jour() : p; o[j] = (o[j] || 0) + 1; } } return o; }
let pile = null;
function cartes() {
  document.title = 'Flashcards · Sinusal'; pile = null;
  const du = Q.filter(q => { const p = prochaine(q); return p && p <= jour(); }), mem = Q.filter(q => K[q.i]).length, m = Object.keys(groupe(Q, 'm'));
  z.innerHTML = `<h1>Flashcards</h1><p>Réponds de tête, puis retourne la carte. Une carte sue revient après 1, 3, 7, 15 puis 30 jours.</p>
  <div class="k kk"><p><b>${du.length}</b> à revoir aujourd'hui</p><p><b>${mem}</b> déjà travaillée${mem > 1 ? 's' : ''}</p></div>
  ${du.length ? `<button class="b go2" id="fd">Revoir ${du.length > 20 ? '20 cartes' : du.length > 1 ? `les ${du.length} cartes` : 'la carte'}</button>` : '<p class="mu">Rien à revoir. Chaque QCM raté arrive ici automatiquement.</p>'}
  <h2>Apprendre de nouvelles cartes</h2><div class="fl">${choix('fm', 'Matière', m[0], m.map(x => [x, x]))}<label>Chapitre<select id="fh"></select></label></div><button class="b" id="fn">Commencer 10 cartes</button><p id="fv" class="mu" role="status"></p>`;
  const ch = () => { $('fh').innerHTML = '<option value="">Tous</option>' + Object.keys(groupe(Q.filter(q => q.m === $('fm').value && q.c), 'c')).sort().map(c => `<option>${esc(c)}</option>`).join(''); };
  ch(); $('fm').onchange = ch;
  if ($('fd')) $('fd').onclick = () => joue(du.sort((a, b) => (K[a.i]?.[0] || 0) - (K[b.i]?.[0] || 0)).slice(0, 20));
  $('fn').onclick = () => { const l = Q.filter(q => q.m === $('fm').value && (!$('fh').value || q.c === $('fh').value) && !K[q.i] && !fait(q)); if (!l.length) { $('fv').textContent = 'Tu as déjà vu toutes les questions de ce chapitre.'; return; } const p = []; while (p.length < 10 && l.length) p.push(l.splice(Math.random() * l.length | 0, 1)[0]); joue(p); };
}
function joue(l) { pile = {l: [...l], tot: l.length, su: 0, vu: false, deja: new Set()}; carte(); }
function carte() {
  const p = pile, q = p.l[0]; scrollTo(0, 0);
  if (!q) { z.innerHTML = `<h1>Séance terminée</h1><p>${p.su} carte${p.su > 1 ? 's' : ''} sue${p.su > 1 ? 's' : ''} du premier coup sur ${p.tot}. Les autres reviennent demain.</p><button class="b go2" id="ff">Retour aux flashcards</button>`; $('ff').onclick = cartes; return; }
  z.innerHTML = `<button class="txt" id="fq">‹ Quitter la séance</button><div class="ba"><b>${p.l.length} carte${p.l.length > 1 ? 's' : ''} restante${p.l.length > 1 ? 's' : ''}</b><i><u style="width:${pct(p.tot - p.l.length, p.tot)}%"></u></i></div><article style="margin-top:18px"><div class="tg"><span>${esc(q.m)}</span>${q.c ? `<span>${esc(q.c)}</span>` : ''}<span>${esc(q.s)}</span></div><h2 class="en" id="en" tabindex="-1">${fr(q.q)}</h2><div class="op">${q.o.map(([t, j, e], k) => `<div class="${p.vu && j ? 'ju' : ''}"><b>${'ABCDEFGH'[k]}</b><span>${esc(t)}${p.vu ? `<em>${j ? 'À cocher' : 'À ne pas cocher'}</em>${e ? `<small>${esc(maj1(e))}</small>` : ''}` : ''}</span></div>`).join('')}</div>
  ${p.vu ? `${q.n ? `<div class="nt"><p>${esc(maj1(q.n))}</p></div>` : ''}<p class="mu">${q.k === 'o' ? 'Corrigé officiel' : 'Corrigé proposé, non officiel'}${q.d ? '. Réponse à vérifier avec ton cours' : ''}</p><div class="bas"><button class="b" id="fr">À revoir</button><button class="b go2" id="fs">Je savais</button></div>` : '<div class="bas"><button class="b go2" id="ft">Retourner la carte</button></div>'}</article>`;
  $('fq').onclick = cartes; $('en').focus({preventScroll: true});
  if ($('ft')) $('ft').onclick = () => { p.vu = true; carte(); };
  // Dans une séance, seule la première réponse compte pour la boîte ; une carte ratée repasse à la fin
  const rep = su => { if (!p.deja.has(q.i)) { p.deja.add(q.i); const b = su ? (K[q.i] ? Math.min(4, K[q.i][0] + 1) : 0) : 0; K[q.i] = [b, Date.now(), jour(su ? DELAI[b] : 1)]; if (su) p.su++; change(); } p.l.shift(); if (!su) p.l.push(q); p.vu = false; carte(); };
  if ($('fr')) { $('fr').onclick = () => rep(false); $('fs').onclick = () => rep(true); }
}

// ---------- écrans
const rang = y => y === NO ? 0 : +y.slice(-4) + (y.length > 4 ? -.5 : 0);
const barre = l => { const f = l.filter(fait).length; return `<small>${f ? f + ' faits sur ' + l.length : l.length + ' QCM'}</small><i><u style="width:${pct(f, l.length)}%"></u></i>`; };
const groupe = (l, k) => l.reduce((o, q) => ((o[q[k]] ||= []).push(q), o), {});

// ---------- filtres : prof du cours cette année, d'après la matière et le chapitre
const PROFS = {
  'Sémiologie': [[/^Respi/, 'Pr Bahlaoui'], [/^Cardio/, 'Pr Benouna'], [/^Endocrino/, 'Pr Laidi'], [/^Digestif/, 'Pr Benelbarhdadi']],
  'Physiologie': [[/^Rein/, 'Pr Khalfaoui'], [/^Énergie/, 'Pr Rafai'], [/^(Neurone|Potentiel|Conduction|Structure|Contraction)/, 'Pr Sabry']],
  'Biochimie clinique': [[/./, 'Pr Kamal'], [/^$/, 'Pr Kamal']],
  'Fonctions vitales': [[/^Cardio/, 'Pr Kantri'], [/^(Rénal|Immun)/, 'Pr Agrad'], [/^Endocrin/, 'Pr El Aidaoui']],
  'Anatomie': [[/Œil|Orbite/, 'Pr Bouazza et Pr Razzak'], [/nasales/, 'Pr Hajjij'], [/Oreille|Larynx|Cou |cou et|thyroïde/, 'Pr Essaadi'], [/face|Face|bouche|buccale|orale|Articulation|peauciers|salivaires/, 'Pr Slimani'], [/Thalamus|thalamus/, 'Pr Louraoui et Pr Rghioui'], [/Moelle|Voies|Tronc|Cervelet|Hémisph|Ventric|Vascularisation de l'enc|embryo|Neuro|nerveux/, 'Pr Louraoui']]
};
const prof = q => q.p || (PROFS[q.m] || []).find(([r]) => r.test(q.c || ''))?.[1] || '';
const GENRE = {E: 'Examens et partiels', B: 'Examens blancs', C: 'Contrôles continus', F: 'FMPC Casablanca', T: 'Entraînement'}, QEN = {q: 'QE', h: 'Hors-QE'};
// f = {m, p, c, t, a, e} : matière, prof, chapitre, genre, année, QE ; qui passe tous les filtres sauf celui nommé
const passe = (q, f, sauf) => [['m', q.m], ['p', prof(q)], ['c', q.c], ['t', q.t], ['a', q.y], ['e', q.e || '']].every(([k, x]) => k === sauf || !f[k] || f[k] === x);
function tri(f) {
  document.title = 'Chercher des QCM · Sinusal';
  const vals = (k, g) => [...new Set(Q.filter(q => passe(q, f, k)).map(g))].filter(Boolean);
  const sel = (k, nom, tous, l, nomme = x => x) => l.length || f[k] ? choix('x' + k, nom, f[k] || '', [['', tous], ...l.map(x => [x, nomme(x)])]) : '';
  const l = Q.filter(q => passe(q, f)), fr_ = l.filter(fait).length;
  z.innerHTML = `<a class="rt" href="#">‹ Matières</a><h1>Chercher des QCM</h1><p>Combine les filtres, puis lance ta série.</p><div class="fl">
    ${sel('m', 'Matière', 'Toutes', vals('m', q => q.m))}${sel('p', 'Prof du cours', 'Tous', vals('p', prof).sort())}${sel('c', 'Chapitre', 'Tous', vals('c', q => q.c).sort((a, b) => a.localeCompare(b)))}${sel('t', 'Type', 'Tous', Object.keys(GENRE).filter(k => vals('t', q => q.t).includes(k)), k => GENRE[k])}${sel('a', 'Année', 'Toutes', vals('a', q => q.y).sort((a, b) => rang(b) - rang(a)))}${sel('e', 'QE', 'Tous', vals('e', q => q.e), k => QEN[k])}</div>
    <p role="status"><b>${l.length} QCM</b>${fr_ ? `, dont ${fr_} déjà faits` : ''}</p>${l.length ? '<button class="b go2" id="xo">Commencer</button>' : ''}<button class="txt" id="xz">Effacer les filtres</button>${f.p ? '<p class="mu">Le prof est celui du cours cette année, pas forcément l\'auteur de la question.</p>' : ''}`;
  for (const k of 'mpctae') if ($('x' + k)) $('x' + k).onchange = e => { const g = {...f, [k]: e.target.value}; if (k === 'm') { g.p = g.c = ''; } history.replaceState(null, '', '#tri/' + code(g)); tri(g); $('x' + k)?.focus(); };
  if ($('xo')) $('xo').onclick = () => { location.hash = '#tri/' + code(f) + '/go'; };
  $('xz').onclick = () => { history.replaceState(null, '', '#tri'); tri({}); };
}
const code = f => encodeURIComponent(new URLSearchParams(Object.entries(f).filter(([, x]) => x)).toString());

// ---------- manière de questionner de chaque prof
const serieProf = p => '#' + [p.m, '2026-2027', p.t].map(encodeURIComponent).join('/');
function profs() {
  document.title = 'Comment chaque prof interroge · Sinusal';
  z.innerHTML = `<a class="rt" href="#">‹ Matières</a><h1>Comment chaque prof interroge</h1><p>Ses formules, ses pièges, ce qu'il vise, puis des QCM originaux écrits dans son esprit.</p>${Object.entries(groupe(PORTRAITS, 'm')).map(([m, l]) => `<h2>${esc(m)}</h2><div class="l">${l.map(p => { const s = Q.filter(q => q.s === p.t), f = s.filter(fait).length; return `<a href="#profs/${p.k}"><span>${esc(p.n)}<small>${esc(p.s)}</small><small>${fr(p.une)}</small></span><b>${f ? f + '/' : ''}${s.length} QCM</b></a>`; }).join('')}</div>`).join('')}`;
}
const onglets = (p, x) => AFFIRMATIONS[p.k] ? `<div class="ong"><a href="#profs/${p.k}"${x ? '' : ' aria-current="page"'}>Sa manière</a><a href="#profs/${p.k}/savoir"${x === 1 ? ' aria-current="page"' : ''}>Tout savoir : affirmations</a>${SEANCES[p.k] ? `<a href="#profs/${p.k}/pieges"${x === 2 ? ' aria-current="page"' : ''}>Pièges par séance</a>` : ''}</div>` : '';
// Réponses aux affirmations : gardées sur cet appareil, n° de chapitre.n° → 1 (vrai) ou 0 (faux)
let VF = null, chap = 0;
const cleVF = () => 'sinusal-affirmations:' + uid;
function affirmations(p) {
  document.title = 'Affirmations, ' + p.n + ' · Sinusal';
  if (!VF) { try { VF = JSON.parse(localStorage.getItem(cleVF())) || {}; } catch { VF = {}; } }
  const C = AFFIRMATIONS[p.k], ch = C[chap] || C[0], i = C.indexOf(ch), v = VF[p.k] ||= {}, id = (a, b) => a + '.' + b;
  const faits = ch.a.filter((_, n) => id(i, n) in v).length, bons = ch.a.filter((x, n) => v[id(i, n)] === x[1]).length;
  z.innerHTML = `<a class="rt" href="#profs">‹ Tous les profs</a><h1>${esc(p.n)}</h1>${onglets(p, 1)}<p>Lis la phrase, décide, puis lis pourquoi. Une phrase fausse est souvent une phrase vraie, collée au mauvais endroit.</p>
  <div class="fl">${choix('ac', 'Chapitre', String(i), C.map((c, n) => [String(n), c.t + ' (' + c.a.filter((_, k) => id(n, k) in v).length + '/' + c.a.length + ')']))}</div>
  <div class="nt"><p><b>Pour comprendre</b></p><p>${fr(ch.c)}</p></div>
  <p role="status" class="mu">${faits ? `${bons} juste${bons > 1 ? 's' : ''} sur ${faits}` : ch.a.length + ' affirmations'}</p>
  <div class="afs">${ch.a.map(([q, j, pg, e], n) => { const r = v[id(i, n)], vu = r !== undefined; return `<section><p class="en" id="af${n}" tabindex="-1">${fr(q)}</p>${vu ? `<div class="pg1 ${r === j ? 'v' : 'x'}"><b>${r === j ? 'Bien vu' : 'Raté'} : c'est ${j ? 'vrai' : 'faux'}</b>${pg ? `<small>Piège : ${esc(pg.toLowerCase())}</small>` : ''}<p>${fr(e)}</p></div>` : `<div class="bas"><button class="b" data-n="${n}" data-r="1" aria-describedby="af${n}">Vrai</button><button class="b" data-n="${n}" data-r="0" aria-describedby="af${n}">Faux</button></div>`}</section>`; }).join('')}</div>
  <div class="bas">${faits ? '<button class="b" id="ar">Recommencer</button>' : ''}${i < C.length - 1 ? '<button class="b go2" id="as">Chapitre suivant</button>' : ''}</div>
  <p class="mu">Affirmations originales, écrites d'après le cours. Corrigé proposé, non officiel.</p>`;
  const pose = () => { try { localStorage.setItem(cleVF(), JSON.stringify(VF)); } catch {} };
  $('ac').onchange = e => { chap = +e.target.value; affirmations(p); $('ac').focus(); };
  z.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { v[id(i, b.dataset.n)] = +b.dataset.r; pose(); const y = scrollY; affirmations(p); scrollTo(0, y); $('af' + b.dataset.n).focus({preventScroll: true}); });
  if ($('ar')) $('ar').onclick = () => { ch.a.forEach((_, n) => delete v[id(i, n)]); pose(); affirmations(p); scrollTo(0, 0); };
  if ($('as')) $('as').onclick = () => { chap = i + 1; affirmations(p); scrollTo(0, 0); };
}
// Pièges par séance : chaque proposition d'annales se juge seule, « à cocher » ou « à laisser »
let PG = null, PGl = {}, pgN = 10, pgR = null;
const clePG = () => 'sinusal-pieges:' + uid;
function propositions(x) {
  if (PGl[x.k]) return PGl[x.k];
  const voulu = new Set(x.h.split(' ')), o = new Map(), L = Q.filter(q => q.m === 'Physiologie' && !'TF'.includes(q.t) && x.c.test(q.c || ''));
  const prend = tout => { for (const q of L) { const P = q.o.map(a => [empreinte(q.q, a[0]), a]); if (!tout && !P.some(([h, a]) => voulu.has(h))) continue;
    for (const [h, a] of P) if ((voulu.has(h) || !/^(aucune?|toutes?) /i.test(a[0])) && (tout || a[1] || voulu.has(h)) && !o.has(h)) o.set(h, {h, p: voulu.has(h) || !a[1], q: q.q, t: a[0], j: a[1] ? 1 : 0, e: a[2] || q.n, s: q.s, k: q.k}); } };
  prend(false); if ([...o.values()].filter(a => a.p).length < voulu.size / 2) prend(true);
  return PGl[x.k] = [...o.values()].sort((a, b) => a.h.slice(-3) < b.h.slice(-3) ? -1 : 1);
}
function pieges(p, k) {
  document.title = 'Pièges par séance, ' + p.n + ' · Sinusal';
  if (!PG) { try { PG = JSON.parse(localStorage.getItem(clePG())) || {}; } catch { PG = {}; } }
  const pose = () => { try { localStorage.setItem(clePG(), JSON.stringify(PG)); } catch {} };
  const S = SEANCES[p.k], x = S.find(a => a.k === k), s_ = n => n > 1 ? 's' : '';
  if (!x) {
    pgR = null;
    z.innerHTML = `<a class="rt" href="#profs">‹ Tous les profs</a><h1>${esc(p.n)}</h1>${onglets(p, 2)}<p>Les propositions qui ont piégé aux annales, séance par séance. Choisis une séance.</p><div class="l">${S.map(a => { const l = propositions(a), f = l.filter(b => b.h in PG).length, n = l.filter(b => b.p).length; return `<a href="#profs/${p.k}/pieges/${a.k}"><span>${a.n} ${esc(a.t)}<small>${n} piège${s_(n)} et ${l.length - n} proposition${s_(l.length - n)} juste${s_(l.length - n)}, mélangés</small>${f ? `<small>${f} faites sur ${l.length}</small>` : ''}</span><b>${n}</b></a>`; }).join('')}</div>`;
    return;
  }
  const tout = propositions(x), l = pgR ? tout.filter(a => pgR.has(a.h)) : tout, f = l.filter(a => a.h in PG), b = f.filter(a => PG[a.h] === a.j).length, ra = tout.filter(a => a.h in PG && PG[a.h] !== a.j), ent = Q.filter(q => q.m === 'Physiologie' && q.c && x.c.test(q.c) && q.t !== 'T'), ch = ent[0]?.c;
  z.innerHTML = `<a class="rt" href="#profs/${p.k}/pieges">‹ Séances</a><h1>${x.n} ${esc(x.t)}</h1><p>Pour chaque proposition, décide si tu la coches ou si tu la laisses. Lis bien la consigne : elle demande parfois la fausse.</p>
  <div class="ba"><b role="status">${f.length ? `${b} bonne${s_(b)} sur ${f.length}` : l.length + ' propositions'}</b><span>${f.length} / ${l.length}</span><i><u style="width:${pct(f.length, l.length)}%"></u></i></div>
  <div class="afs">${l.slice(0, pgN).map((a, n) => { const r = PG[a.h], vu = r !== undefined; return `<section><p class="mu" style="margin:0">${fr(a.q)}</p><p class="en" id="pg${n}" tabindex="-1">${fr(a.t)}</p>${vu ? `<div class="pg1 ${r === a.j ? 'v' : 'x'}"><b>${r === a.j ? 'Bien vu' : 'Raté'} : ${a.j ? 'à cocher' : 'à laisser'}</b>${a.e ? `<p>${fr(maj1(a.e))}</p>` : ''}<small>${esc(a.s)}. ${a.k === 'o' ? 'Corrigé officiel' : 'Corrigé proposé, non officiel'}</small></div>` : `<div class="bas"><button class="b" data-h="${a.h}" data-n="${n}" data-r="1" aria-describedby="pg${n}">À cocher</button><button class="b" data-h="${a.h}" data-n="${n}" data-r="0" aria-describedby="pg${n}">À laisser</button></div>`}</section>`; }).join('')}</div>
  ${l.length > pgN ? `<button class="b go2" id="pm">${Math.min(10, l.length - pgN)} de plus</button>` : ''}
  <div class="row">${ra.length ? `<button class="b" id="pr">Refaire mes ratés (${ra.length})</button>` : ''}${pgR ? '<button class="b" id="pt">Toute la séance</button>' : ''}${ch ? `<a class="b lien" href="#tri/${code({m: 'Physiologie', c: ch})}/go">Faire les QCM entiers (${ent.filter(q => q.c === ch).length})</a>` : ''}</div>${f.length ? '<button class="txt" id="pz">Recommencer</button>' : ''}`;
  const re = y => { pieges(p, k); scrollTo(0, y); };
  z.querySelectorAll('[data-h]').forEach(c => c.onclick = () => { PG[c.dataset.h] = +c.dataset.r; pose(); re(scrollY); $('pg' + c.dataset.n).focus({preventScroll: true}); });
  if ($('pm')) $('pm').onclick = () => { pgN += 10; re(scrollY); };
  if ($('pr')) $('pr').onclick = () => { pgR = new Set(ra.map(a => a.h)); ra.forEach(a => delete PG[a.h]); pgN = 10; pose(); re(0); };
  if ($('pt')) $('pt').onclick = () => { pgR = null; pgN = 10; re(0); };
  if ($('pz')) $('pz').onclick = e => { if (!e.target.dataset.ok) { e.target.dataset.ok = 1; e.target.textContent = 'Effacer tes réponses ? Touche encore pour confirmer'; return; } l.forEach(a => delete PG[a.h]); pgN = 10; pose(); re(0); };
}
function portrait(p) {
  document.title = p.n + ' · Sinusal';
  const s = Q.filter(q => q.s === p.t), f = s.filter(fait), j = f.filter(q => note(q) === 1).length, tous = Q.filter(q => prof(q) === p.f).length;
  const go = `<a class="b go2 lien" href="${serieProf(p)}">${f.length ? 'Continuer' : 'Faire'} les ${s.length} QCM dans ${p.k === 'oei' ? 'leur' : 'son'} esprit</a>`;
  z.innerHTML = `<a class="rt" href="#profs">‹ Tous les profs</a><h1>${esc(p.n)}</h1><p class="mu">${esc(p.s)}</p>${onglets(p, 0)}<p class="une2">${fr(p.une)}</p>${go}${f.length ? `<p class="mu" style="margin-top:10px">${j} juste${j > 1 ? 's' : ''} sur ${f.length} faits</p>` : ''}
  <h2>Ses formules</h2><ul>${p.q.map(x => `<li>${fr(x)}</li>`).join('')}</ul>
  <h2>Ses pièges</h2><div class="pg">${p.p.map(([n, a, b]) => `<section><h3>${esc(n)}</h3><p class="v"><b>Juste</b>${fr(a)}</p><p class="x"><b>Piège</b>${fr(b)}</p></section>`).join('')}</div>
  <h2>Ce qu'il faut savoir en priorité</h2><ul>${p.v.map(x => `<li>${fr(x)}</li>`).join('')}</ul>
  <h2>Ton réflexe</h2><p>${fr(p.r)}</p>${go}${tous > s.length ? `<p style="margin-top:12px"><a class="rt" href="#tri/${code({m: p.m, p: p.f})}">Voir les ${tous} QCM de ses cours ›</a></p>` : ''}
  <p class="mu">${p.z ? esc(p.z) + ' ' : ''}Portrait écrit à partir de ses cours, de contrôles, d'examens blancs et d'annales. Il aide à s'entraîner, il ne prédit pas le sujet.</p>`;
}

// ---------- après chaque cours : QCM à la manière du prof, et à côté les vraies questions tombées
const MAX = 'Annales maxillo';
// Fichier chiffré : lisible avec la clé que seule la base donne aux inscrits. Une question déjà dans la banque est étiquetée, pas doublée.
async function annalesMaxillo() {
  const k = (await litDoc('cle2'))?.k; if (!k) return;
  const o = new Uint8Array(await (await fetch('a/maxillo.bin?v=1')).arrayBuffer()), c = await crypto.subtle.importKey('raw', Uint8Array.from(atob(k), x => x.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
  const z_ = await crypto.subtle.decrypt({name: 'AES-GCM', iv: o.subarray(0, 12)}, c, o.subarray(12)), L = JSON.parse(await new Response(new Blob([z_]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const mots = q => q.o.map(a => String(a[0]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(l|le|la|les|un|une|d|de|du|des|groupe|muscle|nerf|artere|se|trouve|est)\b/g, '').replace(/ +/g, '')).sort(), B = Q.filter(q => q.m === 'Anatomie' && q.t === 'E' && /^(Examen|Annales) \(/.test(q.s)).map(q => [q, mots(q)]);
  for (const q of L) { const w = mots(q), d = B.find(([b, v]) => v.length === w.length && v.filter(x => w.includes(x)).length >= w.length - 1 && b.s !== MAX && b.o.filter(a => a[1]).length === q.o.filter(a => a[1]).length); if (d) Object.assign(d[0], {s: MAX, co: q.co, c: q.c, p: q.p, q: q.q, o: d[0].o.map(a => a[2] ? a : [a[0], a[1], (q.o.find(z => z[0] === a[0]) || [])[2] || ''])}); else Q.push(q); }
}
const fichesDe = Object.fromEntries(COURS.map(c => [c.k, c])), SOURCES = [['partiel', 'Partiel de l\'année dernière', q => q.t === 'E' && /^Partiel 2025-2026/.test(q.s)], ['maxillo', 'Annales maxillo', q => q.s === MAX], ['blancs', 'Examens blancs', q => q.t === 'B'], ['annales', 'Annales et contrôles', q => 'ECF'.includes(q.t) && q.s !== MAX && !/^Partiel 2025-2026/.test(q.s)]];
const duProf = c => Q.filter(q => q.t === 'T' && !/^Partiel blanc/.test(q.s) && q.m === c.m && coursDe(q) === c.k), vraies = c => Q.filter(q => q.t !== 'T' && q.m === c.m && coursDe(q) === c.k).sort((a, b) => SOURCES.findIndex(s => s[2](a)) - SOURCES.findIndex(s => s[2](b)) || rang(b.y) - rang(a.y));
const avance = l => { const f = l.filter(fait), j = f.filter(q => note(q) === 1).length; return f.length ? `${f.length} faits sur ${l.length}, ${j} juste${j > 1 ? 's' : ''}` : ''; };
function listeCours() {
  document.title = 'QCM par cours · Sinusal';
  z.innerHTML = `<a class="rt" href="#">‹ Matières</a><h1>QCM par cours</h1><p>Après chaque cours : des QCM à la manière du prof, et les questions déjà tombées.</p>${Object.entries(groupe(COURS, 'm')).map(([m, l]) => `<h2>${esc(m)}</h2>${Object.entries(groupe(l, 'g')).map(([g, x]) => `${Object.keys(groupe(l, 'g')).length > 1 && m === 'Anatomie' ? `<h3>${esc(g)}</h3>` : ''}<div class="l">${x.map(c => { const v = vraies(c).length; return `<a href="#cours/${c.k}"><span>${esc(c.n)}<small>${duProf(c).length} QCM style prof${v ? `, ${v} question${v > 1 ? 's' : ''} tombée${v > 1 ? 's' : ''}` : ''}</small></span><b aria-hidden="true">›</b></a>`; }).join('')}${g === 'Maxillo-facial' && Q.some(q => q.s === MAX) ? `<a href="#cours/maxillo"><span>Annales maxillo, toute la série<small>${Q.filter(q => q.s === MAX).length} questions, tous chapitres mélangés</small></span><b aria-hidden="true">›</b></a>` : ''}</div>`).join('')}`).join('')}`;
}
function cours(c, quoi) {
  const P = duProf(c), V = vraies(c), L = SOURCES.map(([k, n, f]) => [k, n, V.filter(f)]), nom = /^Pr .* et /.test(c.p) ? 'des profs' : 'du prof';
  const l = quoi === 'prof' ? P : quoi === 'tout' ? V : L.find(x => x[0] === quoi)?.[2];
  if (l?.length) {
    serie = {m: '', lab: c.n, ret: 'cours/' + c.k, y: quoi === 'prof' ? 'À la manière ' + nom : quoi === 'tout' ? 'Déjà tombées' : L.find(x => x[0] === quoi)[1], tout: l, s: '', c: '', e: '', liste: [], n: 0};
    filtre(); serie.n = Math.max(0, serie.liste.findIndex(q => !fait(q))); document.title = c.n + ' · Sinusal'; affiche(); return;
  }
  document.title = c.n + ' · Sinusal';
  const fin = l => l.every(fait) ? 'Revoir' : l.some(fait) ? 'Continuer' : 'Commencer';
  z.innerHTML = `<a class="rt" href="#cours">‹ Tous les cours</a><h1>${esc(c.n)}</h1><p class="mu">${esc(c.p)}</p><div class="duo">
  <section class="d1"><h2>À la manière ${nom}</h2><p>QCM originaux : ses énoncés courts, ses 4 propositions, son mot changé.</p><strong>${P.length}<span> QCM</span></strong>${avance(P) ? `<p class="av">${avance(P)}</p>` : ''}<a href="#cours/${c.k}/prof">${fin(P)}</a></section>
  <section class="d2"><h2>Déjà tombées</h2>${V.length ? `<p>Les vraies questions : partiel, blancs, annales.</p><strong>${V.length}<span> question${V.length > 1 ? 's' : ''}</span></strong>${avance(V) ? `<p class="av">${avance(V)}</p>` : ''}<a href="#cours/${c.k}/tout">${fin(V)}</a>` : '<p>Aucune question retrouvée sur ce cours dans les sujets du site.</p>'}</section></div>
  ${V.length ? `<h2>Choisir la source</h2><div class="l">${L.filter(x => x[2].length).map(([k, n, x]) => `<a href="#cours/${c.k}/${k}"><span>${n}<small>${[...new Set(x.map(q => q.s))].slice(0, 3).map(esc).join(', ')}${new Set(x.map(q => q.s)).size > 3 ? '…' : ''}</small></span><b>${x.length}</b></a>`).join('')}</div>` : ''}
  ${c.f.length ? `<p style="margin-top:22px"><a class="b lien" href="fiche.html?f=${c.f[0]}">Revoir le cours</a></p>` : ''}<p class="mu">Commence par les QCM style prof, puis garde les vraies questions pour te tester. Le tri par cours est automatique : signale une question mal rangée.</p>`;
}

function matieres() {
  document.title = 'QCM · Sinusal';
  z.innerHTML = `<h1>QCM et annales</h1><p>Choisis une matière, puis l'année de l'examen.</p><div class="l" style="margin-bottom:18px"><a href="#cours"><span>QCM par cours<small>À la manière du prof, avec les questions déjà tombées</small></span><b aria-hidden="true">›</b></a><a href="#profs"><span>Comment chaque prof interroge<small>Ses formules, ses pièges et des QCM dans son esprit</small></span><b aria-hidden="true">›</b></a><a href="#profs/sab/pieges"><span>Physio nerf et muscle, par séance<small>S1 à S5, les pièges de Pr Sabry aux annales</small></span><b aria-hidden="true">›</b></a><a href="#tri"><span>Chercher des QCM<small>Par matière, prof, chapitre, type et année</small></span><b aria-hidden="true">›</b></a></div><div class="l">${Object.entries(groupe(Q, 'm')).map(([m, l]) => {
    const an = Object.keys(groupe(l, 'y')).filter(y => y !== NO).sort((a, b) => rang(a) - rang(b)), f = l.filter(fait).length;
    return `<a href="#${encodeURIComponent(m)}"><span>${esc(m)}<small>${l.length} QCM, ${an[0]}${an.length > 1 ? ' à ' + an.at(-1) : ''}${f ? ` · ${f} faits` : ''}</small></span><b aria-hidden="true">›</b></a>`;
  }).join('')}</div>`;
}
function annees(m) {
  const g = groupe(Q.filter(q => q.m === m), 'y');
  z.innerHTML = `<a class="rt" href="#">‹ Matières</a><h1>${esc(m)}</h1><div class="ans">${Object.keys(g).sort((a, b) => rang(b) - rang(a)).map(y => `<a${y === NO ? ' class="no2"' : ''} href="#${encodeURIComponent(m)}/${encodeURIComponent(y)}"><strong>${esc(y)}</strong>${barre(g[y])}</a>`).join('')}</div>${g[NO] ? '<p class="mu">« Année inconnue » : la date de l\'examen n\'est pas notée dans la source.</p>' : ''}`;
}
function serieTri(f) {
  serie = {m: 'tri/' + new URLSearchParams(Object.entries(f).filter(([, x]) => x)), lab: 'Filtres', y: [f.m, f.p, f.c, GENRE[f.t], f.a, QEN[f.e]].filter(Boolean).join(', ') || 'Tous les QCM', tout: Q.filter(q => passe(q, f)), s: '', c: '', e: '', liste: [], n: 0};
  filtre(); serie.n = Math.max(0, serie.liste.findIndex(q => !fait(q))); affiche();
}
function ouvre(m, y, ses) {
  serie = {m, y, tout: Q.filter(q => q.m === m && q.y === y), s: '', c: '', e: '', liste: [], n: 0};
  if (ses && serie.tout.some(q => q.s === ses)) serie.s = ses;
  filtre(); const p = serie.liste.findIndex(q => !fait(q)); serie.n = Math.max(0, p); affiche();
}
function filtre() {
  const s = serie;
  s.liste = s.tout.filter(q => (!s.s || q.s === s.s) && (!s.c || q.c === s.c) && (!s.e || (s.e === 'n' ? !fait(q) : s.e === 'r' ? fait(q) && note(q) < 1 : q.t === 'E')));
  s.n = 0;
}
const choix = (id, nom, v, l) => `<label>${nom}<select id="${id}">${l.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
function affiche() {
  const s = serie, ses = Object.keys(groupe(s.tout, 's')), ch = Object.keys(groupe(s.tout, 'c')).filter(Boolean).sort(), l = s.liste, f = l.filter(fait), pts = f.reduce((a, q) => a + note(q), 0);
  z.innerHTML = `<a class="rt" href="#${s.ret || (s.lab ? 'tri/' + encodeURIComponent(s.m.slice(4)) : encodeURIComponent(s.m))}">‹ ${esc(s.lab || s.m)}</a><h1>${esc(s.y)}</h1><div class="fl">
    ${ses.length > 1 ? choix('fs', 'Session', s.s, [['', 'Toutes'], ...ses.map(x => [x, x])]) : ''}${ch.length > 1 ? choix('fc', 'Chapitre', s.c, [['', 'Tous'], ...ch.map(x => [x, x])]) : ''}${choix('fe', 'Questions', s.e, [['', 'Toutes'], ['n', 'Pas encore faites'], ['r', 'À refaire'], ['q', 'Examens seulement']])}</div>
    ${l.length ? `<div class="ba"><b id="po">Question ${s.n + 1} sur ${l.length}</b><span id="sc">${f.length ? `${String(pts).replace('.', ',')} / ${f.length} point${f.length > 1 ? 's' : ''}` : ''}</span><i><u style="width:${pct(f.length, l.length)}%"></u></i></div><article id="q" style="margin-top:18px"></article>${f.length ? '<button class="txt" id="rz">Recommencer cette série</button>' : ''}` : `<p>${s.e === 'n' ? 'Tout est fait dans cette série.' : s.e === 'r' ? 'Rien à refaire ici.' : 'Aucune question avec ces filtres.'}</p>`}`;
  for (const [i, k] of [['fs', 's'], ['fc', 'c'], ['fe', 'e']]) if ($(i)) $(i).onchange = e => { s[k] = e.target.value; filtre(); affiche(); $(i)?.focus(); };
  if ($('rz')) $('rz').onclick = e => {
    if (!e.target.dataset.ok) { e.target.dataset.ok = 1; e.target.textContent = `Effacer ${f.length} réponse${f.length > 1 ? 's' : ''} ? Touche encore pour confirmer`; return; }
    f.forEach(q => { R[q.i] = ['', Date.now()]; }); change(); if (s.e) filtre(); s.n = 0; affiche();
  };
  if (l.length) question();
}
function question() {
  const s = serie, q = s.liste[s.n], vu = fait(q), c = vu ? R[q.i][0] : '', nt = vu ? note(q) : 0;
  if (cour?.i !== q.i) cour = {i: q.i, x: new Set()};
  $('q').innerHTML = `<div class="tg"><span class="${q.t === 'E' ? 'qe' : ''}">${TYPE[q.t]}</span><span>${esc(q.s)}</span>${q.c ? `<span>${esc(q.c)}</span>` : ''}${q.e ? `<span>${QEN[q.e]}</span>` : ''}</div><h2 class="en" tabindex="-1" id="en">${fr(q.q)}</h2>
  <div class="op">${q.o.map(([t, j, e], k) => { const L = 'ABCDEFGH'[k], pris = c.includes(k);
    return vu ? `<div class="${j ? 'ju' : pris ? 'fx' : ''}"><b>${L}</b><span>${esc(t)}<em>${j ? 'À cocher' : 'À ne pas cocher'}${pris ? ', tu l\'as cochée' : j ? ', tu l\'as oubliée' : ''}</em>${e ? `<small>${esc(maj1(e))}</small>` : ''}</span></div>` : `<button type="button" data-k="${k}" aria-pressed="${cour.x.has(k)}"><b>${L}</b><span>${esc(t)}</span></button>`; }).join('')}</div>
  ${vu ? `<div class="nt" role="status"><p><b>${nt === 1 ? '1 point : tout est juste' : nt ? '0,5 point : juste mais incomplet' : '0 point : ' + ([...c].some(k => !q.o[k][1]) ? 'une proposition fausse cochée' : 'aucune bonne réponse')}</b></p>${q.n ? `<p>${esc(maj1(q.n))}</p>` : ''}<p class="mu">${q.k === 'o' ? 'Corrigé officiel' : 'Corrigé proposé, non officiel'}${q.d ? '. Réponse à vérifier avec ton cours' : ''}${q.x ? '. ' + esc(q.x) : ''}</p></div>` : ''}
  <div class="bas"><button class="b" id="av"${s.n ? '' : ' disabled'}>Précédente</button>${vu ? `<button class="b go2" id="ap"${s.n < s.liste.length - 1 ? '' : ' disabled'}>Suivante</button>` : '<button class="b go2" id="ok" disabled>Valider</button>'}</div>
  ${vu ? '' : s.n < s.liste.length - 1 ? '<button class="txt" id="ap">Passer cette question</button><br>' : ''}<button class="txt" id="si">Signaler une erreur</button><div id="sf"></div>`;
  const va = d => { s.n += d; affiche(); scrollTo(0, 0); $('en')?.focus({preventScroll: true}); };
  $('av').onclick = () => va(-1); if ($('ap')) $('ap').onclick = () => va(1);
  const ok = $('ok');
  if (ok) {
    ok.disabled = !cour.x.size;
    $('q').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = +b.dataset.k; cour.x.has(k) ? cour.x.delete(k) : cour.x.add(k); b.setAttribute('aria-pressed', cour.x.has(k)); ok.disabled = !cour.x.size; });
    ok.onclick = () => { R[q.i] = [[...cour.x].sort().join(''), Date.now()]; cour = null; change(); const y = scrollY; affiche(); scrollTo(0, y); };
  }
  $('si').onclick = () => {
    if ($('sf').innerHTML) return;
    $('sf').innerHTML = '<label for="st">Qu\'est-ce qui ne va pas ?</label><textarea id="st" rows="3" maxlength="1000"></textarea><p class="er" id="se" role="alert"></p><button class="b" id="sv">Envoyer</button>'; $('st').focus();
    $('sv').onclick = async e => {
      const t = $('st').value.trim(); if (t.length < 3) { $('se').textContent = 'Écris ce qui ne va pas.'; return; }
      e.target.disabled = true;
      try { await signale(`Annales, ${q.m}, ${q.s}`, q.q, t); $('sf').innerHTML = '<p role="status">Merci, c\'est envoyé.</p>'; } catch { $('se').textContent = 'Pas envoyé. Vérifie ta connexion.'; e.target.disabled = false; }
    };
  };
}
function route() {
  let [m, y, ses, sea] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch { return ''; } });
  cour = null; const fc = m === 'cartes';
  $('t-qcm').setAttribute('aria-current', fc ? 'false' : 'page'); $('t-cartes').setAttribute('aria-current', fc ? 'page' : 'false');
  if (fc) { cartes(); return; }
  if (m === 'profs') { const p = PORTRAITS.find(x => x.k === y); p ? ses === 'pieges' && SEANCES[p.k] ? (pgN = 10, pgR = null, pieges(p, sea)) : ses === 'savoir' && AFFIRMATIONS[p.k] ? affirmations(p) : portrait(p) : profs(); scrollTo(0, 0); return; }
  if (m === 'cours' && y === 'maxillo') { const l = Q.filter(q => q.s === MAX); if (l.length) { serie = {m: '', lab: 'Tous les cours', ret: 'cours', y: MAX, tout: l, s: '', c: '', e: '', liste: [], n: 0}; filtre(); serie.n = Math.max(0, serie.liste.findIndex(q => !fait(q))); document.title = 'Annales maxillo · Sinusal'; affiche(); scrollTo(0, 0); return; } }
  if (m === 'cours') { const c = fichesDe[y]; c ? cours(c, ses) : listeCours(); scrollTo(0, 0); return; }
  if (m === 'tri') { const f = Object.fromEntries(new URLSearchParams(y || '')); ses === 'go' ? serieTri(f) : tri(f); scrollTo(0, 0); return; }
  if (!Q.some(q => q.m === m)) matieres(); else if (!y || !Q.some(q => q.m === m && q.y === y)) annees(m); else ouvre(m, y, ses);
  scrollTo(0, 0);
}

// ---------- chargement
async function banque() {
  const boite = await caches.open('sinusal').catch(() => null), k = 'annales-banque', la = await boite?.match(k).then(r => r?.json()).catch(() => null);
  let info; try { info = await litDoc('annales-info'); } catch (e) { if (la) return la; throw e; }
  if (!info) return null;
  let d = la;
  if (d?.v !== info.v) { d = await litDoc('annales'); if (!d) return null; boite?.put(k, new Response(JSON.stringify(d))).catch(() => {}); }
  return d;
}
async function deplie(d) {
  const o = Uint8Array.from(atob(d.z), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
(async () => {
  const moi = await connecte(); uid = moi.uid;
  document.documentElement.classList.remove('attente'); $('app').hidden = false; z.innerHTML = '<h1>QCM et annales</h1><p>Chargement…</p>';
  try {
    let loc = {}; try { loc = JSON.parse(localStorage.getItem(cle())) || {}; } catch {}
    const [d, f] = await Promise.all([banque(), litFiche('annales').then(x => [x], () => null)]);
    if (!d) { z.innerHTML = '<h1>QCM et annales</h1><p>Les annales arrivent bientôt.</p><a class="b" style="display:inline-block" href="./#fiches">Voir les fiches</a>'; return; }
    R = loc.R || {}; K = loc.K || {}; if (f) reçoit(f[0]); sale = !!loc.sale; Q = (await deplie(d)).filter(q => !/^st-/.test(q.i) && !/mellal/i.test(q.s)).concat(STYLE, SUITE); { const de = {}; for (const c of COURS) for (const a of c.a || []) de['st-' + a] = c; for (const q of STYLE) if (de[q.i]) { q.co = de[q.i].k; q.c = de[q.i].n; } for (const q of SUITE) q.co = q.i.match(/^co-([a-z]+)/)[1]; } await annalesMaxillo().catch(() => {}); garde();
    if (sale) minuteur = setTimeout(enregistre, 3e3);
    presence('Annales par année'); addEventListener('hashchange', route); route();
  } catch { z.innerHTML = '<h1>QCM et annales</h1><p>Le chargement a échoué. Vérifie ta connexion.</p><button class="b" id="re">Réessayer</button>'; $('re').onclick = () => location.reload(); }
})();
