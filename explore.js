// Explorateur : l'organe en 3D, les matières, puis leurs parties. Sert à l'accueil et à la page d'entrée.
import {BIB, IC} from './bib.js';
import * as scene from './scene.js';
export {scene};
const CSS = `.xp{position:relative;isolation:isolate;overflow:hidden;color:#fbf5ea;background:color-mix(in srgb,var(--c,#043a2e) 72%,#02120d);transition:background-color 1.1s;font:16px/1.4 system-ui,sans-serif;text-align:start}
.x-s{height:min(44dvh,390px);display:grid;place-items:center}.x-s .org{display:block;width:100%;height:100%;grid-area:1/1;touch-action:pan-y;cursor:grab}.x-s .org:active{cursor:grabbing}.x-s svg{grid-area:1/1;width:190px;height:190px;fill:none;stroke:#f0d9a8;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.x-s:has(.org) svg{display:none}
.x-b{position:relative;max-width:960px;margin:auto;padding:0 16px 22px}.x-t{margin:0 0 14px;min-height:72px}.x-t strong{display:block;font-size:38px;line-height:1.05;letter-spacing:-.025em}.x-t span{display:block;margin-top:5px;opacity:.86}.x-t.n{animation:x-n .7s both}@keyframes x-n{from{opacity:0;filter:blur(7px);letter-spacing:.05em}}
.xp button,.xp a{font:600 15px/1.15 system-ui,sans-serif;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;margin:0}
.x-m{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.xp .x-m button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;width:auto;min-width:0;min-height:70px;padding:7px 3px;border:0;border-radius:14px;background:#ffffff14;font-size:14px;text-align:center;transition:background-color .25s,color .25s,transform .15s}.xp button:active{transform:scale(.96)}.x-m svg{width:28px;height:28px;fill:none;stroke:#f0d9a8;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.xp .x-m button[aria-pressed=true]{background:#f5ecdc;color:#04281f}.x-m button[aria-pressed=true] svg{stroke:#04281f}.x-m button[aria-pressed=true] path{stroke-dasharray:1;animation:x-d .9s both}@keyframes x-d{from{stroke-dashoffset:1}}
.x-p{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:12px -16px;padding:3px 16px}.xp .x-p button{flex:none;width:auto;min-height:44px;padding:0 15px;border:1.5px solid #ffffff52;border-radius:22px;background:none}.xp .x-p button[aria-pressed=true]{border-color:#f0d9a8;background:#f0d9a8;color:#04281f}
.xp .x-go{display:flex;align-items:center;justify-content:center;width:100%;max-width:none;min-height:54px;padding:0 20px;border:0;border-radius:14px;background:#f5ecdc;color:#04281f;font-size:17px;text-decoration:none}.xp :focus-visible{outline:3px solid #7fd6b4;outline-offset:2px}
@media(min-width:760px){.xp:not(.x-v){display:grid;align-items:center}.xp:not(.x-v)>*{grid-area:1/1}.xp:not(.x-v) .x-s{height:100%;min-height:560px;margin-left:36%}.xp:not(.x-v) .x-b{width:100%;padding-block:40px;pointer-events:none}.xp:not(.x-v) .x-b>*{width:min(46%,430px);pointer-events:auto}.xp:not(.x-v) .x-b .x-t{pointer-events:none}.x-t strong{font-size:50px}.xp:not(.x-v) .x-p{flex-wrap:wrap;margin-inline:0;padding-inline:0;min-height:154px;align-content:flex-start}}
@media(prefers-reduced-motion:reduce){.xp,.xp *{transition:none!important;animation:none!important}}`;
const calme = scene.immobile, E = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ico = k => `<svg viewBox="0 0 64 64" aria-hidden="true"><path pathLength="1" d="${IC[k]}"/></svg>`;
const compte = m => l => { const n = l.filter(x => !x[1].startsWith('http')).length; return n ? `${n} fiche${n > 1 ? 's' : ''}` : 'Cours, QCM et annales'; };
// href(matière, partie) donne le lien ; invite() remplace le lien par une création de compte
export function explorer(z, {href, invite}) {
  let mi = 0, pi = -1, tour = 0, actif = false, touche = false, vus = 0;
  z.innerHTML = `<style>${CSS}</style><div class="xp${invite ? ' x-v' : ''}"><div class="x-s"></div><div class="x-b"><p class="x-t"></p><div class="x-m" role="group" aria-label="Choisir une matière">${BIB.map((m, i) => `<button type="button" data-m="${i}">${ico(m[1])}<span>${E(m[0].replace(' clinique', ''))}</span></button>`).join('')}</div><div class="x-p" role="group" aria-label="Choisir une partie"></div>${invite ? '<button type="button" class="x-go"></button>' : '<a class="x-go"></a>'}</div></div>`;
  const $ = s => z.querySelector(s), xp = $('.xp'), sc = $('.x-s');
  const organe = () => { const m = BIB[mi], p = m[3][pi]; return (p && scene.ORGANE[p[1]]) || scene.ORGANE[m[1]] || 'ecg'; };
  function peint(neuf) {
    const m = BIB[mi], p = m[3][pi], nom = p && m[3].length > 1 ? p[0] : m[0], l = p ? p[3] : m[3].flatMap(x => x[3]);
    xp.style.setProperty('--c', p?.[2] || m[2]);
    const t = $('.x-t'); t.innerHTML = `<strong>${E(nom)}</strong><span>${compte(m)(l)}${!p && m[3].length > 1 ? `, ${m[3].length} parties` : ''}</span>`; t.classList.remove('n'); if (neuf) { void t.offsetWidth; t.classList.add('n'); }
    z.querySelectorAll('[data-m]').forEach((b, i) => b.setAttribute('aria-pressed', i === mi));
    $('.x-go').textContent = invite ? 'Créer mon compte gratuit' : `Ouvrir ${nom}`; if (!invite) $('.x-go').href = href(m[1], p && m[3].length > 1 ? p[1] : '');
    const old = sc.querySelector('svg'); old?.remove(); sc.insertAdjacentHTML('beforeend', ico(IC[p?.[1]] ? p[1] : m[1]));
    if (actif) scene.va(organe());
  }
  function parties() { const m = BIB[mi], r = $('.x-p'); r.innerHTML = m[3].map((p, i) => `<button type="button" data-p="${i}" aria-pressed="${i === pi}">${E(p[0])}</button>`).join(''); r.scrollLeft = 0; }
  const stop = () => { touche = true; clearInterval(tour); tour = 0; };
  z.addEventListener('pointerdown', stop); z.addEventListener('keydown', stop); z.addEventListener('focusin', stop);
  z.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; stop();
    if (b.dataset.m) { mi = +b.dataset.m; pi = -1; parties(); peint(1); } else if (b.dataset.p) { const i = +b.dataset.p; pi = i === pi ? -1 : i; z.querySelectorAll('[data-p]').forEach((x, k) => x.setAttribute('aria-pressed', k === pi)); b.scrollIntoView({block: 'nearest', inline: 'center', behavior: calme ? 'auto' : 'smooth'}); peint(1); } else if (b.matches('.x-go')) invite?.(); });
  parties(); peint(0);
  // Visite automatique des six matières, une seule fois, arrêtée au premier geste
  const visite = () => { if (touche || tour || calme || vus >= BIB.length) return; tour = setInterval(() => { if (!actif || document.hidden || scrollY > 300 || !z.isConnected) return; mi = (mi + 1) % BIB.length; pi = -1; parties(); peint(1); if (++vus >= BIB.length) { clearInterval(tour); tour = 0; } }, 5200); };
  return {
    montre() { if (actif && sc.querySelector('.org')) return; const premier = !actif && !vus && !window.vuEcg; actif = true; const attend = premier && document.getElementById('ouv') && !window.ouvert;
      window.vuEcg = 1; if (!scene.monte(sc, premier && !calme ? 'ecg' : organe())) return;
      if (premier && !calme) { const f = () => setTimeout(() => { if (actif) scene.va(organe()); }, 350); attend ? addEventListener('ouvert', f, {once: true}) : f(); } visite(); },
    cache() { actif = false; clearInterval(tour); tour = 0; }
  };
}
