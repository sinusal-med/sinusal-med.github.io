// Annales par année : les QCM viennent de Firestore (contenu/annales), lisibles seulement avec un compte.
import {a as connecte} from './noyau-acces3.js';
import {o as presence, r as litFiche, s as poseFiche, u as signale, y as litDoc} from './noyau-base2.js';

const $ = i => document.getElementById(i), z = $('z');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const fr = t => esc(t).replace(/ ([:;?!»])/g, '\u00a0$1');
const maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const NO = 'Année inconnue', TYPE = {E: 'Examen', B: 'Examen blanc', C: 'Contrôle continu', T: 'Entraînement', F: 'Examen, autre fac'};
let Q = [], R = {}, uid = '', sale = false, minuteur = 0, envoi = false, lu = false; // lu : réponses du compte bien reçues
let serie = null, cour = null; // série affichée, question en cours

// ---------- réponses : R[id] = [lettres choisies, date] ; '' = question remise à zéro
const cle = () => 'sinusal-annales:' + uid;
const garde = () => { try { localStorage.setItem(cle(), JSON.stringify({R, sale})); } catch {} };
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
  return {t: Q.length, f, j, c, n: [], cours: ''};
}
async function enregistre() {
  clearTimeout(minuteur); minuteur = 0;
  if (!sale || envoi || !Q.length) return;
  envoi = true;
  // Ne jamais écraser le compte sans avoir lu ce qu'il contient
  if (!lu) try { reçoit(await litFiche('annales')); } catch { envoi = false; minuteur = setTimeout(enregistre, 3e4); return; }
  sale = false;
  try { await poseFiche('annales', JSON.stringify({R}), bilan()); } catch { sale = true; }
  envoi = false; garde();
  if (sale) minuteur = setTimeout(enregistre, 6e4);
}
function reçoit(f) { let s = {}; try { s = JSON.parse(f.d).R || {}; } catch {} R = fusion(s, R); lu = true; }
const change = () => { sale = true; garde(); minuteur ||= setTimeout(enregistre, 6e3); };
addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && enregistre());
addEventListener('pagehide', enregistre);

// ---------- écrans
const rang = y => y === NO ? 0 : +y.slice(-4) + (y.length > 4 ? -.5 : 0);
const barre = l => { const f = l.filter(fait).length; return `<small>${f ? f + ' faits sur ' + l.length : l.length + ' QCM'}</small><i><u style="width:${pct(f, l.length)}%"></u></i>`; };
const groupe = (l, k) => l.reduce((o, q) => ((o[q[k]] ||= []).push(q), o), {});

function matieres() {
  document.title = 'Annales · Sinusal';
  z.innerHTML = `<h1>Annales par année</h1><p>Choisis une matière, puis l'année de l'examen.</p><div class="l">${Object.entries(groupe(Q, 'm')).map(([m, l]) => {
    const an = Object.keys(groupe(l, 'y')).filter(y => y !== NO).sort((a, b) => rang(a) - rang(b)), f = l.filter(fait).length;
    return `<a href="#${encodeURIComponent(m)}"><span>${esc(m)}<small>${l.length} QCM, ${an[0]}${an.length > 1 ? ' à ' + an.at(-1) : ''}${f ? ` · ${f} faits` : ''}</small></span><b aria-hidden="true">›</b></a>`;
  }).join('')}</div>`;
}
function annees(m) {
  const g = groupe(Q.filter(q => q.m === m), 'y');
  z.innerHTML = `<a class="rt" href="#">‹ Matières</a><h1>${esc(m)}</h1><div class="ans">${Object.keys(g).sort((a, b) => rang(b) - rang(a)).map(y => `<a${y === NO ? ' class="no2"' : ''} href="#${encodeURIComponent(m)}/${encodeURIComponent(y)}"><strong>${esc(y)}</strong>${barre(g[y])}</a>`).join('')}</div>${g[NO] ? '<p class="mu">« Année inconnue » : la date de l\'examen n\'est pas notée dans la source.</p>' : ''}`;
}
function ouvre(m, y) {
  serie = {m, y, tout: Q.filter(q => q.m === m && q.y === y), s: '', c: '', e: '', liste: [], n: 0};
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
  z.innerHTML = `<a class="rt" href="#${encodeURIComponent(s.m)}">‹ ${esc(s.m)}</a><h1>${esc(s.y)}</h1><div class="fl">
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
  $('q').innerHTML = `<div class="tg"><span class="${q.t === 'E' ? 'qe' : ''}">${TYPE[q.t]}</span><span>${esc(q.s)}</span>${q.c ? `<span>${esc(q.c)}</span>` : ''}</div><h2 class="en" tabindex="-1" id="en">${fr(q.q)}</h2>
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
  let [m, y] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch { return ''; } });
  cour = null;
  if (!Q.some(q => q.m === m)) matieres(); else if (!y || !Q.some(q => q.m === m && q.y === y)) annees(m); else ouvre(m, y);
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
  document.documentElement.classList.remove('attente'); $('app').hidden = false; z.innerHTML = '<h1>Annales par année</h1><p>Chargement…</p>';
  try {
    let loc = {}; try { loc = JSON.parse(localStorage.getItem(cle())) || {}; } catch {}
    const [d, f] = await Promise.all([banque(), litFiche('annales').then(x => [x], () => null)]);
    if (!d) { z.innerHTML = '<h1>Annales par année</h1><p>Les annales arrivent bientôt.</p><a class="b" style="display:inline-block" href="./#fiches">Voir les fiches</a>'; return; }
    R = loc.R || {}; if (f) reçoit(f[0]); sale = !!loc.sale; Q = await deplie(d); garde();
    if (sale) minuteur = setTimeout(enregistre, 3e3);
    presence('Annales par année'); addEventListener('hashchange', route); route();
  } catch { z.innerHTML = '<h1>Annales par année</h1><p>Le chargement a échoué. Vérifie ta connexion.</p><button class="b" id="re">Réessayer</button>'; $('re').onclick = () => location.reload(); }
})();
