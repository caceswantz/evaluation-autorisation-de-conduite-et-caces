// =====================================================================
//  ÉVALUATIONS WANTZ — code commun (page formateurs + page admin)
//  Version 1.0
// =====================================================================
const EV = {};
EV.VERSION = 'v1.10.0';

// Session admin rangée sous une clé à part : aucune interférence avec l'appli Planning
EV.db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storageKey: 'ev-wantz-auth', persistSession: true, autoRefreshToken: true }
});

EV.FAMILLES = ['R482', 'R484', 'R485', 'R486', 'R489', 'R490', 'Autre'];
EV.TYPES = { autorisation: 'Autorisation de conduite', caces: 'CACES®' };

// ---------- Petits outils ----------
EV.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
EV.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
EV.$ = (sel, root = document) => root.querySelector(sel);
EV.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
EV.num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
EV.fmt = n => { const r = Math.round(n * 100) / 100; return String(r).replace('.', ','); };
EV.clone = o => JSON.parse(JSON.stringify(o));
EV.aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
EV.dateFr = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
EV.duree = ms => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ' h ' : '') + String(m).padStart(2, '0') + ' min ' + String(sec).padStart(2, '0') + ' s'; };
EV.libelleTest = t => { const autre = !t.famille || t.famille === 'Autre';
  return [EV.TYPES[t.type] || t.type, EV.estTheo(t.contenu) ? 'Théorie' : '', autre ? '' : t.famille, t.categorie ? (autre ? 'groupe ' : 'cat. ') + t.categorie : ''].filter(Boolean).join(' · '); };

EV.toast = (msg, type = 'ok') => {
  let z = EV.$('#toast');
  if (!z) { z = document.createElement('div'); z.id = 'toast'; z.style.pointerEvents = 'none'; document.body.appendChild(z); }
  z.textContent = msg; z.className = 'toast ' + type + ' visible';
  clearTimeout(EV._t); EV._t = setTimeout(() => z.classList.remove('visible'), type === 'err' ? 5000 : 2600);
};
EV.erreur = e => { console.error(e); EV.toast((e && (e.message || e.error_description)) || String(e), 'err'); };

// Appel d'une fonction Supabase (RPC) avec message d'erreur clair
EV.rpc = async (nom, params) => {
  const { data, error } = await EV.db.rpc(nom, params);
  if (error) throw new Error(error.message);
  return data;
};

// ---------- Rangement des tests par recommandation (bandeaux repliables) ----------
EV.ORDRE_CAT = ['1','1A','1B','2','2A','2B','3','4','5','6','7','A','B','B1','B2','B3','C','C1','C2','C3','D','E','F','G'];
EV.rangCat = c => { c = String(c || '').trim().toUpperCase(); if (c.startsWith('OPTION')) return 500;
  const i = EV.ORDRE_CAT.indexOf(c); return i < 0 ? 400 : i; };
EV.trierTests = arr => arr.slice().sort((a, b) => (EV.rangCat(a.categorie) - EV.rangCat(b.categorie))
  || String(a.categorie || '').localeCompare(String(b.categorie || ''), 'fr') || String(a.nom).localeCompare(String(b.nom), 'fr'));
// tests : liste ; ligne(t) : HTML d'un test ; opts.ouvrir : famille à déplier d'office
// ---------- Deux grands boutons Pratique / Théorie (le dernier choix est retenu sur l'appareil) ----------
EV.natureDe = t => EV.estTheo(t.contenu) ? 'theorie' : 'pratique';
EV.natureChoisie = cle => { try { return localStorage.getItem('ev_nature_' + cle) === 'theorie' ? 'theorie' : 'pratique'; } catch (e) { return 'pratique'; } };
EV.filtrerNature = (tests, cle) => tests.filter(t => EV.natureDe(t) === EV.natureChoisie(cle));
EV.boutonsNature = (tests, cle) => {
  const n = EV.natureChoisie(cle), nb = x => tests.filter(t => EV.natureDe(t) === x).length;
  return `<div class="nature">
    <button class="${n === 'pratique' ? 'actif' : ''}" data-nature="pratique" data-nature-cle="${cle}">🚜 PRATIQUE <span class="nb-nature">${nb('pratique')}</span><small>grilles de conduite</small></button>
    <button class="${n === 'theorie' ? 'actif' : ''}" data-nature="theorie" data-nature-cle="${cle}">📝 THÉORIE <span class="nb-nature">${nb('theorie')}</span><small>questionnaires candidat</small></button></div>`;
};
EV.reafficherNature = null;   // chaque écran indique ici comment se réafficher
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nature]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  try { localStorage.setItem('ev_nature_' + b.dataset.natureCle, b.dataset.nature); } catch (er) { }
  if (EV.reafficherNature) EV.reafficherNature();
}, true);
// ---------- Deuxième choix : CACES® / Autorisation de conduite (CACES® en premier, par défaut) ----------
EV.typeChoisi = cle => { try { return localStorage.getItem('ev_type_' + cle) === 'autorisation' ? 'autorisation' : 'caces'; } catch (e) { return 'caces'; } };
EV.filtrerChoix = (tests, cle) => EV.filtrerNature(tests, cle).filter(t => t.type === EV.typeChoisi(cle));
EV.boutonsChoix = (tests, cle) => {
  const n = EV.natureChoisie(cle), ty = EV.typeChoisi(cle);
  const nb = (t2, n2) => tests.filter(t => t.type === t2 && EV.natureDe(t) === n2).length;
  const tuile = (t2, n2) => `<button class="${t2 === ty && n2 === n ? 'actif' : ''}" data-tuile="${t2}|${n2}" data-tuile-cle="${cle}">
      <span class="ic">${n2 === 'theorie' ? '📝' : '🚜'}</span>
      <span><b>${t2 === 'caces' ? 'CACES®' : 'Autorisation'} – ${n2 === 'theorie' ? 'Théorie' : 'Pratique'}</b><small>${n2 === 'theorie' ? 'questionnaires candidat' : 'grilles de conduite'}</small></span>
      <span class="nb">${nb(t2, n2)}</span></button>`;
  return `<div class="tuiles-titre">Choisir le type de test</div><div class="tuiles4">${tuile('caces', 'pratique')}${tuile('caces', 'theorie')}${tuile('autorisation', 'pratique')}${tuile('autorisation', 'theorie')}</div>`;
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tuile]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const [t2, n2] = b.dataset.tuile.split('|'), cle = b.dataset.tuileCle;
  try { localStorage.setItem('ev_type_' + cle, t2); localStorage.setItem('ev_nature_' + cle, n2); } catch (er) { }
  if (EV.reafficherNature) EV.reafficherNature();
}, true);
EV.videChoix = cle => `<div class="carte vide">Aucun test ${EV.natureChoisie(cle) === 'theorie' ? 'théorique' : 'pratique'} ${EV.typeChoisi(cle) === 'caces' ? 'CACES®' : 'd\'autorisation de conduite'} pour l'instant.</div>`;
// Au retour d'une modification, la liste se place sur la sorte du test modifié
EV.memoriserChoix = (cle, test) => { try { localStorage.setItem('ev_nature_' + cle, EV.estTheo(test.contenu) ? 'theorie' : 'pratique');
  localStorage.setItem('ev_type_' + cle, test.type === 'autorisation' ? 'autorisation' : 'caces'); } catch (e) { } };
EV.videNature = cle => `<div class="carte vide">Aucun test ${EV.natureChoisie(cle) === 'theorie' ? 'théorique' : 'pratique'} pour l'instant.</div>`;

EV.ranger = (tests, ligne, opts = {}) => {
  if (!tests.length) return '<div class="carte vide">Aucun test.</div>';
  const unique = new Set(tests.map(EV.natureDe)).size === 1 && opts.sansNature;
  const fam = t => (t.famille && t.famille !== 'Autre') ? t.famille : 'Autre';
  if (opts.simple) {   // déjà filtré sur une seule sorte : simple liste dans chaque dossier
    const fam2 = t => (t.famille && t.famille !== 'Autre') ? t.famille : 'Autre';
    return EV.FAMILLES.map(f => {
      const liste = tests.filter(t => fam2(t) === f); if (!liste.length) return '';
      const ouvert = opts.ouvrir && opts.ouvrir === f ? ' open' : '';
      let corps;
      if (f === 'Autre') {
        const grp = {}; liste.forEach(t => { const g = String(t.categorie || '').trim() || 'Sans groupe'; (grp[g] = grp[g] || []).push(t); });
        corps = Object.keys(grp).sort((a, b) => a.localeCompare(b, 'fr')).map(g => `<details class="famille sous-groupe"${ouvert}><summary><span class="fleche"></span>${EV.esc(g)} <span class="compte">${grp[g].length}</span></summary><div class="liste">${EV.trierTests(grp[g]).map(ligne).join('')}</div></details>`).join('');
      } else corps = `<div class="liste">${EV.trierTests(liste).map(ligne).join('')}</div>`;
      return `<details class="famille" data-famille="${EV.esc(f)}"${ouvert}><summary><span class="fleche"></span>${f === 'Autre' ? 'Autres formations' : EV.esc(f)} <span class="compte">${liste.length}</span></summary><div class="famille-corps">${corps}</div></details>`;
    }).join('');
  }
  const parType = liste => [['autorisation', 'pratique'], ['autorisation', 'theorie'], ['caces', 'pratique'], ['caces', 'theorie']].map(([ty, na]) => {
    const l = EV.trierTests(liste.filter(t => t.type === ty && (EV.estTheo(t.contenu) ? 'theorie' : 'pratique') === na)); if (!l.length) return '';
    return `<div class="sous-type"><div class="sous-type-titre">${ty === 'caces' ? '<span class="etiq caces">CACES®</span>' : 'Autorisations de conduite'}${unique ? '' : ' – ' + (na === 'theorie' ? '📝 Théorie' : '🚜 Pratique')} <span class="discret">(${l.length})</span></div>
      <div class="liste">${l.map(ligne).join('')}</div></div>`; }).join('');
  return EV.FAMILLES.map(f => {
    const liste = tests.filter(t => fam(t) === f); if (!liste.length) return '';
    const ouvert = opts.ouvrir && opts.ouvrir === f ? ' open' : '';
    let corps;
    if (f === 'Autre') {
      const grp = {}; liste.forEach(t => { const g = String(t.categorie || '').trim() || 'Sans groupe'; (grp[g] = grp[g] || []).push(t); });
      corps = Object.keys(grp).sort((a, b) => a.localeCompare(b, 'fr')).map(g => `<details class="famille sous-groupe"${ouvert}><summary><span class="fleche"></span>${EV.esc(g)} <span class="compte">${grp[g].length}</span></summary>${parType(grp[g])}</details>`).join('');
    } else corps = parType(liste);
    return `<details class="famille" data-famille="${EV.esc(f)}"${ouvert}><summary><span class="fleche"></span>${f === 'Autre' ? 'Autres formations' : EV.esc(f)} <span class="compte">${liste.length}</span></summary><div class="famille-corps">${corps}</div></details>`;
  }).join('');
};

// ---------- Historique rangé par mois (bandeaux repliables) ----------
EV.MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
// liste : évaluations (déjà triées, plus récentes d'abord) ; ligne(e, i) : HTML d'une évaluation (i = index dans liste)
EV.parMois = (liste, ligne) => {
  const grp = {}, ordre = [];
  liste.forEach((e, i) => { const k = String(e.date_test || e.cree_le || '').slice(0, 7) || 'inconnu';
    if (!grp[k]) { grp[k] = []; ordre.push(k); } grp[k].push(ligne(e, i)); });
  ordre.sort().reverse();
  const courant = EV.aujourdhui().slice(0, 7);
  return ordre.map(k => { const [y, m] = k.split('-'); const titre = m ? `${EV.MOIS[+m - 1]} ${y}` : 'Date inconnue';
    return `<details class="famille mois"${k === courant ? ' open' : ''}><summary><span class="fleche"></span>${titre} <span class="compte">${grp[k].length}</span></summary>
      <div class="famille-corps liste">${grp[k].join('')}</div></details>`; }).join('');
};
// Filtre de recherche : masque les évaluations et les mois sans résultat, ouvre les mois qui en ont
EV.filtrerMois = (zone, test) => {
  const actif = test !== null;
  EV.$$('details.mois', zone).forEach(d => {
    let n = 0; EV.$$('.item', d).forEach(x => { const ok = !actif || test(x); x.classList.toggle('cache', !ok); if (ok) n++; });
    d.classList.toggle('cache', actif && n === 0);
    if (actif) d.open = n > 0;
  });
  EV.$$('details.dossier', zone).forEach(d => {   // dossiers de séance : cachés s'ils n'ont aucun résultat, ouverts sinon
    const n = EV.$$('.item:not(.cache)', d).length;
    d.classList.toggle('cache', actif && n === 0); d.open = actif && n > 0;
  });
};

// ---------- Dossiers de séance dans l'historique ----------
// Les évaluations d'une même séance (téléphone ou écrans) sont rangées dans un dossier.
// Anciennes séances (avant le 17/12/2026, sans numéro de séance) : regroupées « au mieux »
// (même formateur, même test, même jour, à moins de 30 min d'écart).
EV.dossiersDe = (liste, exclus) => {
  const grp = {}, cle = new Array(liste.length).fill(null);
  liste.forEach((e, i) => { if (exclus && exclus.has(i)) return; const s = e.etat && e.etat.seance;
    if (s && s.id) { const k = 'S' + s.id; (grp[k] = grp[k] || { le: s.le, ids: [] }).ids.push(i); cle[i] = k; } });
  const vieux = liste.map((e, i) => i).filter(i => !(exclus && exclus.has(i)) && !cle[i] && liste[i].nature === 'theorie' && String(liste[i].date_test || '') <= '2026-12-16')
    .sort((a, b) => { const x = liste[a], y = liste[b];
      return (x.formateur_id + x.test_nom + x.date_test).localeCompare(y.formateur_id + y.test_nom + y.date_test) || String(x.cree_le).localeCompare(String(y.cree_le)); });
  let cur = null, prec = null;
  vieux.forEach(i => { const e = liste[i], t = Date.parse(e.cree_le) || 0;
    if (!prec || prec.formateur_id !== e.formateur_id || prec.test_nom !== e.test_nom || prec.date_test !== e.date_test || t - (Date.parse(prec.cree_le) || 0) > 30 * 60000) {
      cur = 'H' + i; grp[cur] = { le: e.cree_le, ids: [] }; }
    grp[cur].ids.push(i); cle[i] = cur; prec = e; });
  Object.keys(grp).forEach(k => { if (grp[k].ids.length < 2) { grp[k].ids.forEach(i => cle[i] = null); delete grp[k]; } });
  return { grp, cle };
};
// ---------- Dossiers de SESSION (v1.7) ----------
// Session = stagiaires du Planning d'une même famille ayant la même date de début. Un dossier de session réunit
// tous leurs bilans (théorie + pratique, tous testeurs) ; une séance de théorie reste toujours entière.
EV.catNorm = c => (String(c || '').toUpperCase().replace(/CAT(É|E)GORIE|CAT\.?/g, ' ').replace(/[^A-Z0-9]/g, ' ').trim().split(/\s+/)[0] || '');
EV.catDeEval = (e, sr) => { if (e.nature === 'theorie') return 'Théorie';
  let c = EV.catNorm(sr && sr.categorie); if (!c || c.startsWith('TH')) { const m = /cat(?:é|e)?(?:gorie)?\.?\s*([A-Z0-9]{1,3})\b/i.exec(e.test_nom || ''); c = m ? m[1].toUpperCase() : ''; }
  return c || '?'; };
EV.sessionsGroupes = (liste, S) => {
  if (!S || !S.sessions) return null;
  const mien = new Set(liste.map(e => e.id));
  const L = liste.concat((S.bilans || []).filter(b => !mien.has(b.id)).map(b => Object.assign({ autre: true }, b)));
  const sess = {}; (S.sessions || []).forEach(r => sess[r.eval_id] = r);
  const par = L.map((e, i) => i), racine = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, unir = (a, b) => { a = racine(a); b = racine(b); if (a !== b) par[b] = a; };
  const prem = {};
  L.forEach((e, i) => { const k1 = e.etat && e.etat.seance && e.etat.seance.id ? 'S' + e.etat.seance.id : null, k2 = sess[e.id] ? 'P' + sess[e.id].cle : null;
    [k1, k2].forEach(k => { if (!k) return; if (prem[k] === undefined) prem[k] = i; else unir(prem[k], i); }); });
  const comp = {}; L.forEach((e, i) => { (comp[racine(i)] = comp[racine(i)] || []).push(i); });
  const groupes = [], deIndice = {};
  Object.values(comp).forEach(ids => { const cles = [...new Set(ids.filter(i => sess[L[i].id]).map(i => sess[L[i].id].cle))].sort();
    if (!cles.length || ids.length < 2) return;
    const g = { n: groupes.length, ids, cles, cle: cles.join('+') }; groupes.push(g);
    ids.forEach(i => { if (i < liste.length) deIndice[i] = g.n; }); });
  return { L, sess, groupes, deIndice, S };
};
EV.dossierSessionHTML = (g, SG, ligne, opts = {}) => {
  const { L, sess, S } = SG, membres = g.ids.map(i => L[i]);
  const rows = membres.map(e => sess[e.id]).filter(Boolean);
  const familles = [...new Set(rows.map(r => r.famille))], debut = rows.map(r => r.debut).sort()[0], fin = rows.map(r => r.fin || r.debut).sort().pop();
  const types = [...new Set(membres.map(e => e.test_type))];
  const testeurs = [...new Set(membres.map(e => e.formateur_nom).filter(Boolean))];
  const nomDe = e => `${String(e.stagiaire_nom || '').toUpperCase()} ${e.stagiaire_prenom || ''}`.trim();
  const cands = {}, ordre = [];
  g.ids.forEach(i => { const e = L[i], r = sess[e.id], k = r ? r.stagiaire_id : nomDe(e);
    if (!cands[k]) { cands[k] = { nom: nomDe(e), fin: null, evs: [], sid: r ? r.stagiaire_id : null }; ordre.push(k); }
    cands[k].evs.push(i); const f = e.fin_formation || (r && r.fin); if (e.fin_formation || !cands[k].fin) cands[k].fin = f || cands[k].fin; });
  const auj = EV.aujourdhui(), manque = [];
  // v1.7.2 : théorie (ou pratique) signalée seulement si au moins un bilan de ce type de la session est fait dans l'appli
  const pratiqueFaite = membres.some(e => e.nature !== 'theorie'), theorieFaite = membres.some(e => e.nature === 'theorie'), futur = [];
  const vus = {};   // une seule fois par candidat et par épreuve : on garde la date prévue la plus tardive
  (S.prevus || []).filter(p => g.cles.includes(p.cle) && (p.theorie ? theorieFaite : pratiqueFaite)).forEach(p => {
    const k = p.stagiaire_id + '|' + (p.theorie ? 'T' : EV.catNorm(p.categorie)); if (!vus[k] || p.jour > vus[k].jour) vus[k] = p; });
  Object.values(vus).forEach(p => {
    const c = cands[p.stagiaire_id]; const fait = c && c.evs.some(i => { const e = L[i];
      return p.theorie ? e.nature === 'theorie' : e.nature !== 'theorie' && EV.catNorm(EV.catDeEval(e, sess[e.id])) === EV.catNorm(p.categorie); });
    if (fait) return;
    const lib = p.theorie ? 'Théorie' : 'Cat. ' + EV.catNorm(p.categorie);
    if (!c) { cands[p.stagiaire_id] = { nom: `${String(p.nom || '').toUpperCase()} ${p.prenom || ''}`.trim(), fin: null, evs: [], sid: p.stagiaire_id, prevus: [] }; ordre.push(p.stagiaire_id); }
    const cc = cands[p.stagiaire_id]; (cc.prevus = cc.prevus || []).push({ lib, jour: p.jour, testeur: p.testeur });
    (p.jour <= auj ? manque : futur).push(`${cc.nom} – ${lib}${p.testeur ? ' (' + p.testeur + ')' : ''}`); });
  g.manque = manque; g.futur = futur;   // pour la confirmation à l'envoi
  const prenom = n => String(n || '').split(' ')[0];
  const epr = i => { const e = L[i], c = EV.catDeEval(e, sess[e.id]);
    return { cle: e.nature === 'theorie' ? '0' : '1' + c.padStart(4), txt: e.nature === 'theorie' ? `Théorie ${e.reussi ? '✔' : '✘'} ${EV.fmt(+e.total)}/${EV.fmt(+e.total_max)}` : `Cat. ${c} ${e.reussi ? '✔' : '✘'} (${prenom(e.formateur_nom)})` }; };
  const tri = ordre.slice().sort((a, b) => cands[a].nom.localeCompare(cands[b].nom, 'fr'));
  const envois = (S.envois || []).filter(v => v.cle === g.cle).sort((a, b) => String(a.paquet).localeCompare(String(b.paquet)));
  const quand = d => { const x = new Date(d); return isNaN(x) ? '' : `le ${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')} à ${x.getHours()} h ${String(x.getMinutes()).padStart(2, '0')}`; };
  const ligneAutre = e => `<div class="item"><div class="infos"><div class="nom">${EV.esc(nomDe(e))} <span class="etiq ${e.reussi ? 'ok' : 'ko'}">${e.reussi ? 'Réussi' : 'Non réussi'}</span></div>
    <div class="discret">${EV.dateFr(e.date_test)} · ${EV.esc(e.test_nom)} · ${EV.fmt(+e.total)} / ${EV.fmt(+e.total_max)} · par ${EV.esc(e.formateur_nom || '')}</div></div></div>`;
  return `<details class="dossier session"><summary><span class="fleche"></span>📁 <b>Session ${EV.esc(familles.join(', '))}</b> · ${types.map(t => t === 'caces' ? 'CACES' : 'Autorisation').join(' / ')} · ${debut ? EV.dateFr(debut).slice(0, 5) + ' → ' + EV.dateFr(fin) : ''}
      · ${tri.length} candidats${testeurs.length ? ' · ' + EV.esc(testeurs.join(', ')) : ''}${envois.length ? ' · ✔ envoyé' : ''}</summary>
    <div class="dossier-corps">
      ${manque.length ? `<p class="etiq att sess-manque">⚠ Il manque ${manque.length} bilan${manque.length > 1 ? 's' : ''} prévu${manque.length > 1 ? 's' : ''} dans le Planning : ${EV.esc(manque.join(' · '))}</p>` : ''}
      ${tri.map(k => { const c = cands[k], ep = c.evs.map(epr).sort((a, b) => a.cle.localeCompare(b.cle)).map(x => x.txt)
          .concat((c.prevus || []).map(p => `${p.lib} … ${p.jour > auj ? 'prévu le ' + EV.dateFr(p.jour).slice(0, 5) : 'à faire'}`));
        return `<div class="item sess-cand" data-txt="${EV.esc(c.evs.map(i => (L[i].stagiaire_nom + ' ' + L[i].stagiaire_prenom + ' ' + L[i].stagiaire_entreprise + ' ' + L[i].test_nom).toLowerCase()).join(' ') || c.nom.toLowerCase())}">
          <div class="infos"><div><b>${EV.esc(c.nom)}</b>${c.fin ? ` <span class="discret">· fin ${EV.esc(EV.jourCourt ? EV.jourCourt(c.fin) : EV.dateFr(c.fin))}</span>` : ''}</div>
          <div class="discret">${EV.esc(ep.join('  ·  '))}</div></div>${c.evs.length ? `<button class="btn petit" data-cand="${g.n}-${k}" title="Voir les bilans">▾</button>` : ''}</div>
          <div class="sess-evals cache" data-evs="${g.n}-${k}">${c.evs.map(i => L[i].autre ? ligneAutre(L[i]) : ligne(L[i], i)).join('')}</div>`; }).join('')}
      <div class="dossier-pied sess-pied">${envois.map(v => `<span class="etiq ok">✔ Envoyé${v.paquet ? ' (' + (v.paquet === 'inconnue' ? 'date de fin inconnue' : 'fin ' + EV.esc(EV.jourCourt ? EV.jourCourt(v.paquet) : v.paquet)) + ')' : ''} par ${EV.esc(v.envoye_par)} ${quand(v.envoye_le)}</span>`).join('')}
        <button class="${envois.length ? 'btn' : 'principal'}" data-session="${g.n}">${envois.length ? '↻ Renvoyer' : '📤 Envoyer le dossier'}</button></div></div></details>`;
};
EV.parMoisDossiers = (liste, ligne, opts = {}) => {
  const SG = opts.sessions || null, exclus = new Set(SG ? Object.keys(SG.deIndice).map(Number) : []), vuS = {};
  const { grp, cle } = EV.dossiersDe(liste, exclus), mois = {}, ordre = [], vu = {};
  const moisDe = e => String(e.date_test || e.cree_le || '').slice(0, 7) || 'inconnu';
  liste.forEach((e, i) => { const k = moisDe(e); if (!mois[k]) { mois[k] = { html: [], n: 0 }; ordre.push(k); } mois[k].n++;
    if (SG && SG.deIndice[i] !== undefined) { const gi = SG.deIndice[i]; if (!vuS[gi]) { vuS[gi] = true; mois[k].html.push(EV.dossierSessionHTML(SG.groupes[gi], SG, ligne, opts)); } return; }
    const d = cle[i]; if (!d) { mois[k].html.push(ligne(e, i)); return; }
    if (vu[d]) return; vu[d] = true;
    const g = grp[d], membres = g.ids.slice().sort((a, b) => a - b).map(j => liste[j]), e0 = membres[0];
    const sup = [...new Set(membres.map(x => x.support === 'telephone' ? '📱' : '🖥'))].join('');
    const dt = new Date(g.le || e0.cree_le), heure = isNaN(dt) ? '' : String(dt.getHours()).padStart(2, '0') + 'h' + String(dt.getMinutes()).padStart(2, '0');
    mois[k].html.push(`<details class="dossier"><summary><span class="fleche"></span>📁 <b>${EV.esc(e0.test_nom)}</b> · ${e0.test_type === 'caces' ? 'CACES' : 'Autorisation'} · ${EV.dateFr(e0.date_test)}${heure ? ' · ' + heure : ''}
        · ${membres.length} candidats · ${sup}${opts.admin && e0.formateur_nom ? ' · ' + EV.esc(e0.formateur_nom) : ''}</summary>
      <div class="dossier-corps">${g.ids.slice().sort((a, b) => a - b).map(j => ligne(liste[j], j)).join('')}
        <div class="dossier-pied"><button class="btn" data-dossier="${g.ids.slice().sort((a, b) => a - b).join(',')}">📤 Envoyer le dossier</button></div></div></details>`); });
  ordre.sort().reverse();
  const courant = EV.aujourdhui().slice(0, 7);
  return ordre.map(k => { const [y, m] = k.split('-'); const titre = m ? `${EV.MOIS[+m - 1]} ${y}` : 'Date inconnue';
    return `<details class="famille mois"${k === courant ? ' open' : ''}><summary><span class="fleche"></span>${titre} <span class="compte">${mois[k].n}</span></summary>
      <div class="famille-corps liste">${mois[k].html.join('')}</div></details>`; }).join('');
};

// ---------- Modèle d'un test ----------
// contenu = { version, mode:'simple'|'complet', seuil, seuil_theme, exercice_sup_zero, themes:[
//   { id, nom, seuil (null = valeur du test), exercices:[ { id, numero, nom, lignes:[
//       { id, texte, points, fautes:[ { id, texte, points, repetable, eliminatoire } ] } ] } ] } ] }
EV.modePourType = type => type === 'caces' ? 'complet' : 'simple';

EV.nouveauContenu = type => ({
  version: 1, mode: EV.modePourType(type), seuil: 70, seuil_theme: 50, exercice_sup_zero: true,
  themes: [{ id: EV.uid(), nom: 'Prise de poste', seuil: null, exercices: [
    { id: EV.uid(), numero: '1', nom: '', lignes: [{ id: EV.uid(), texte: '', points: 1, fautes: [] }] }] }]
});

// Complète un contenu (import, anciennes données) avec les valeurs par défaut et des identifiants
EV.normaliserPrat = (c, type) => {
  c = EV.clone(c || {});
  c.version = 1;
  c.mode = type ? EV.modePourType(type) : (c.mode === 'complet' ? 'complet' : 'simple');
  c.seuil = c.seuil == null ? 70 : EV.num(c.seuil);
  c.seuil_theme = c.seuil_theme == null ? 50 : EV.num(c.seuil_theme);
  c.exercice_sup_zero = c.exercice_sup_zero !== false;
  c.themes = (c.themes || []).map(th => ({
    id: th.id || EV.uid(), nom: th.nom || '', seuil: (th.seuil === '' || th.seuil == null) ? null : EV.num(th.seuil),
    engin: th.engin ? String(th.engin) : null,
    exercices: (th.exercices || []).map(ex => ({
      id: ex.id || EV.uid(), numero: ex.numero == null ? '' : String(ex.numero), nom: ex.nom || '',
      lignes: (ex.lignes || []).map(l => ({
        id: l.id || EV.uid(), texte: l.texte || '', points: EV.num(l.points),
        fautes: (l.fautes || []).map(f => ({ id: f.id || EV.uid(), texte: f.texte || '', points: EV.num(f.points),
          repetable: !!f.repetable, eliminatoire: !!f.eliminatoire }))
      }))
    }))
  }));
  // Choix d'engin (R486) : engins = { libelle, choix:[{code, nom}], ordre:{ code:[id de thème…] } }
  if (c.engins && Array.isArray(c.engins.choix) && c.engins.choix.length >= 2) {
    const ids = new Set(c.themes.map(t => t.id));
    c.engins = { libelle: c.engins.libelle || 'Prise de poste et fin de poste sur', choix: c.engins.choix.map(x => ({ code: String(x.code), nom: x.nom || String(x.code) })),
      ordre: Object.fromEntries(Object.entries(c.engins.ordre || {}).map(([k, v]) => [k, (v || []).filter(id => ids.has(id))])) };
  } else { delete c.engins; c.themes.forEach(t => t.engin = null); }
  return c;
};
// Thèmes dans l'ordre de passage pour l'engin choisi (thèmes non classés : à la fin, dans l'ordre du test)
EV.themesOrdonnes = (c, etat) => {
  const o = c.engins && etat && etat.engin && c.engins.ordre && c.engins.ordre[etat.engin];
  if (!o || !o.length) return c.themes;
  const rang = id => { const i = o.indexOf(id); return i < 0 ? 1e6 : i; };
  return c.themes.map((t, i) => [t, i]).sort((a, b) => (rang(a[0].id) - rang(b[0].id)) || (a[1] - b[1])).map(x => x[0]);
};
EV.nomEngin = (c, code) => { const x = c.engins && c.engins.choix.find(e => e.code === code); return x ? x.nom : (code || ''); };

// Conversion autorisation <-> CACES (duplication)
EV.convertirPrat = (contenu, versType) => {
  const c = EV.normaliser(contenu, versType);
  const nouv = {};
  c.themes.forEach(th => { const n = EV.uid(); nouv[th.id] = n; th.id = n; th.exercices.forEach(ex => { ex.id = EV.uid(); ex.lignes.forEach(l => {
    l.id = EV.uid(); if (versType === 'autorisation') l.fautes = []; else l.fautes.forEach(f => f.id = EV.uid()); }); }); });
  if (c.engins) Object.keys(c.engins.ordre).forEach(k => c.engins.ordre[k] = c.engins.ordre[k].map(id => nouv[id]).filter(Boolean));
  return c;
};

EV.nomCopie = (nom, vers) => {
  let n = String(nom || '').replace(/\s*\((CACES|autorisation)\)\s*$/i, '');
  if (vers === 'caces') n = /^autorisation de conduite/i.test(n) ? n.replace(/^autorisation de conduite/i, 'CACES®') : n + ' (CACES)';
  else n = /^CACES®?/i.test(n) ? n.replace(/^CACES®?/i, 'Autorisation de conduite') : n + ' (autorisation)';
  return n;
};

// Avec un choix d'engin (R486), les blocs de l'autre engin ne comptent pas : total calculé pour le premier engin
EV.totalPointsPrat = c => c.themes.filter(th => !(c.engins && th.engin && th.engin !== c.engins.choix[0].code))
  .reduce((a, th) => a + th.exercices.reduce((b, ex) => b + ex.lignes.reduce((s, l) => s + EV.num(l.points), 0), 0), 0);

// Contrôle avant enregistrement : renvoie la liste des problèmes (vide = OK)
EV.verifierPrat = (c, nom) => {
  const pb = [];
  if (nom !== undefined && !String(nom).trim()) pb.push('Le nom du test est vide.');
  if (!c.themes.length) pb.push('Il faut au moins un thème.');
  if (!(c.seuil > 0 && c.seuil <= 100)) pb.push('Le seuil de réussite doit être entre 1 et 100 %.');
  c.themes.forEach((th, i) => {
    const nt = th.nom || ('Thème ' + (i + 1));
    if (!th.nom.trim()) pb.push(`Thème ${i + 1} : nom manquant.`);
    if (!th.exercices.length) pb.push(`${nt} : aucun exercice.`);
    th.exercices.forEach((ex, j) => {
      const ne = `${nt} › exercice ${ex.numero || j + 1}`;
      if (!ex.nom.trim()) pb.push(`${ne} : nom manquant.`);
      if (!ex.lignes.length) pb.push(`${ne} : aucune ligne.`);
      ex.lignes.forEach((l, k) => {
        if (!l.texte.trim()) pb.push(`${ne} › ligne ${k + 1} : texte manquant.`);
        if (!(l.points > 0)) pb.push(`${ne} › ligne ${k + 1} : les points doivent être supérieurs à 0.`);
        (l.fautes || []).forEach((f, m) => {
          if (!f.texte.trim()) pb.push(`${ne} › ligne ${k + 1} › faute ${m + 1} : texte manquant.`);
          if (!f.eliminatoire && !(f.points > 0)) pb.push(`${ne} › ligne ${k + 1} › faute ${m + 1} : points à retirer manquants.`);
        });
      });
    });
  });
  return pb;
};

// ---------- Calcul du résultat ----------
// etat = { neutralises:{exId:true}, motif, retraits:{ligneId:n}, fautes:{fauteId:n}, elimination:{active,motif}, chrono:{cumul,debut} }
EV.etatVide = () => ({ neutralises: {}, motif: '', retraits: {}, fautes: {}, elimination: { active: false, motif: '' }, chrono: { cumul: 0, debut: null } });

EV.calculerPrat = (c, etat, type) => {
  etat = etat || EV.etatVide();
  const neutralisables = type === 'autorisation';
  const r = { themes: [], total: 0, max: 0, raisons: [], elimine: false, reussi: false, pourcent: 0 };
  EV.themesOrdonnes(c, etat).forEach(th => {
    const horsEngin = !!(c.engins && th.engin && th.engin !== etat.engin);
    const rt = { id: th.id, nom: th.nom, obtenu: 0, max: 0, exercices: [], neutralise: true, hors_engin: horsEngin,
      engin_fait: horsEngin ? EV.nomEngin(c, etat.engin) : null };
    th.exercices.forEach(ex => {
      const neutre = horsEngin || (neutralisables && !!etat.neutralises[ex.id]);
      const re = { id: ex.id, numero: ex.numero, nom: ex.nom, obtenu: 0, max: 0, neutralise: neutre, lignes: [] };
      ex.lignes.forEach(l => {
        const pts = EV.num(l.points);
        let retrait = 0; const fautesVues = [];
        if (c.mode === 'complet') {
          (l.fautes || []).forEach(f => {
            const n = etat.fautes[f.id] || 0;
            if (n > 0) {
              fautesVues.push({ texte: f.texte, nb: n, points: f.points, eliminatoire: f.eliminatoire });
              retrait += EV.num(f.points) * n;
              if (f.eliminatoire && !neutre) { r.elimine = true; r.raisons.push(`Faute éliminatoire : ${f.texte} (${ex.nom})`); }
            }
          });
        } else retrait = EV.num(etat.retraits[l.id] || 0);
        const obtenu = Math.max(0, pts - retrait);
        re.lignes.push({ id: l.id, texte: l.texte, points: pts, obtenu, fautes: fautesVues });
        re.max += pts; re.obtenu += obtenu;
      });
      if (!neutre) { rt.max += re.max; rt.obtenu += re.obtenu; rt.neutralise = false;
        if (c.exercice_sup_zero && re.max > 0 && re.obtenu <= 0) r.raisons.push(`Exercice ${re.numero} « ${re.nom} » à 0 point.`); }
      rt.exercices.push(re);
    });
    const seuilTh = th.seuil == null ? EV.num(c.seuil_theme) : EV.num(th.seuil);
    rt.seuil = seuilTh; rt.minimum = Math.round(rt.max * seuilTh) / 100;
    rt.ok = rt.neutralise || seuilTh <= 0 || rt.obtenu * 100 >= rt.max * seuilTh;
    if (!rt.ok) r.raisons.push(`Thème « ${th.nom} » : ${EV.fmt(rt.obtenu)} / ${EV.fmt(rt.max)} (minimum ${EV.fmt(rt.minimum)}).`);
    r.total += rt.obtenu; r.max += rt.max; r.themes.push(rt);
  });
  if (etat.elimination && etat.elimination.active) { r.elimine = true; r.raisons.unshift('Candidat éliminé par le testeur' + (etat.elimination.motif ? ' : ' + etat.elimination.motif : '.')); }
  r.minimum = Math.round(r.max * EV.num(c.seuil)) / 100;
  r.pourcent = r.max ? Math.round(r.total / r.max * 1000) / 10 : 0;
  const totalOk = r.max > 0 && r.total * 100 >= r.max * EV.num(c.seuil);
  if (!totalOk) r.raisons.push(`Total ${EV.fmt(r.total)} / ${EV.fmt(r.max)} : minimum ${EV.fmt(r.minimum)} (${EV.fmt(c.seuil)} %).`);
  r.reussi = totalOk && !r.elimine && r.raisons.length === 0;
  return r;
};

// =====================================================================
//  ÉDITEUR DE TEST (utilisé par l'admin et par les créateurs)
// =====================================================================
// opts : { test:{nom,type,famille,categorie,contenu}, typeModifiable, peutCaces, lectureSeule }
EV.EditeurPrat = function (zone, opts) {
  const t = EV.clone(opts.test);
  t.type = t.type || 'autorisation';
  t.contenu = EV.normaliser(t.contenu || EV.nouveauContenu(t.type), t.type);
  const ro = !!opts.lectureSeule;
  const dis = ro ? 'disabled' : '';

  const btn = (act, txt, titre, cls = 'mini') => ro ? '' : `<button type="button" class="${cls}" data-act="${act}" title="${titre}">${txt}</button>`;

  function rendre() {
    const c = t.contenu;
    const complet = c.mode === 'complet';
    let h = `<div class="ed-entete carte">
      <label class="champ large">Nom du test<input data-f="nom" value="${EV.esc(t.nom || '')}" ${dis} placeholder="ex. Autorisation de conduite – R489 cat. 3"></label>
      <div class="ligne-champs">
        <label class="champ">Type
          <select data-f="type" ${opts.typeModifiable && !ro ? '' : 'disabled'}>
            <option value="autorisation" ${t.type === 'autorisation' ? 'selected' : ''}>Autorisation de conduite (mode simple)</option>
            ${opts.peutCaces || t.type === 'caces' ? `<option value="caces" ${t.type === 'caces' ? 'selected' : ''}>CACES® (mode complet)</option>` : ''}
          </select></label>
        <label class="champ">Famille<select data-f="famille" ${dis}>
          <option value="">—</option>${EV.FAMILLES.map(f => `<option ${t.famille === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="champ petit">Catégorie / groupe<input data-f="categorie" value="${EV.esc(t.categorie || '')}" ${dis} placeholder="ex. 3 ou Palan"><small>Famille « Autre » : nom du groupe</small></label>
      </div>
      <div class="ligne-champs regles">
        <label class="champ petit">Seuil de réussite (%)<input type="number" min="1" max="100" step="0.5" data-c="seuil" value="${c.seuil}" ${dis}></label>
        <label class="champ petit">Minimum par thème (%)<input type="number" min="0" max="100" step="0.5" data-c="seuil_theme" value="${c.seuil_theme}" ${dis}><small>0 = pas de minimum</small></label>
        <label class="case"><input type="checkbox" data-c="exercice_sup_zero" ${c.exercice_sup_zero ? 'checked' : ''} ${dis}> Chaque exercice doit avoir plus de 0 point</label>
      </div>
      <div class="ed-total">Total du test : <b data-total>${EV.fmt(EV.totalPoints(c))}</b> points${c.engins ? ' <span class="discret">(engin choisi au départ, l\'autre est neutralisé)</span>' : ''}
        ${complet ? '<span class="etiq">Mode complet : fautes détaillées</span>' : '<span class="etiq">Mode simple : retrait de points par ligne</span>'}</div>
    </div>`;

    c.themes.forEach((th, ti) => {
      const sTh = th.exercices.reduce((a, ex) => a + ex.lignes.reduce((s, l) => s + l.points, 0), 0);
      h += `<div class="carte ed-theme" data-ti="${ti}">
        <div class="ed-titre-theme">
          <span class="puce">Thème ${ti + 1}</span>
          <input class="gros" data-th="nom" value="${EV.esc(th.nom)}" ${dis} placeholder="Nom du thème">
          <label class="champ mini-champ">Min. %<input type="number" min="0" max="100" step="0.5" data-th="seuil" value="${th.seuil == null ? '' : th.seuil}" placeholder="${c.seuil_theme}" ${dis}></label>
          <span class="sous-total" data-st-th="${ti}">${EV.fmt(sTh)} pts</span>
          ${btn('th-haut', '↑', 'Monter')}${btn('th-bas', '↓', 'Descendre')}${btn('th-suppr', '🗑', 'Supprimer le thème', 'mini danger')}
        </div>`;
      th.exercices.forEach((ex, ei) => {
        const sEx = ex.lignes.reduce((s, l) => s + l.points, 0);
        h += `<div class="ed-exo" data-ei="${ei}">
          <div class="ed-titre-exo">
            <label class="champ mini-champ">N°<input data-ex="numero" value="${EV.esc(ex.numero)}" ${dis}></label>
            <input class="moyen" data-ex="nom" value="${EV.esc(ex.nom)}" ${dis} placeholder="Nom de l'exercice">
            <span class="sous-total" data-st-ex="${ti}-${ei}">${EV.fmt(sEx)} pts</span>
            ${btn('ex-haut', '↑', 'Monter')}${btn('ex-bas', '↓', 'Descendre')}${btn('ex-suppr', '🗑', "Supprimer l'exercice", 'mini danger')}
          </div>`;
        ex.lignes.forEach((l, li) => {
          h += `<div class="ed-ligne" data-li="${li}">
            <textarea rows="2" data-l="texte" ${dis} placeholder="Critère évalué">${EV.esc(l.texte)}</textarea>
            <label class="champ mini-champ">Points<input type="number" min="0" step="0.5" data-l="points" value="${l.points}" ${dis}></label>
            <div class="ed-btns">${btn('l-haut', '↑', 'Monter')}${btn('l-bas', '↓', 'Descendre')}${btn('l-suppr', '🗑', 'Supprimer la ligne', 'mini danger')}</div>`;
          if (complet) {
            h += `<div class="ed-fautes">`;
            (l.fautes || []).forEach((f, fi) => {
              h += `<div class="ed-faute" data-fi="${fi}">
                <input data-fa="texte" value="${EV.esc(f.texte)}" ${dis} placeholder="Faute constatée">
                <label class="champ mini-champ">−pts<input type="number" min="0" step="0.5" data-fa="points" value="${f.points}" ${dis}></label>
                <label class="case"><input type="checkbox" data-fa="repetable" ${f.repetable ? 'checked' : ''} ${dis}> Répétable</label>
                <label class="case"><input type="checkbox" data-fa="eliminatoire" ${f.eliminatoire ? 'checked' : ''} ${dis}> Éliminatoire</label>
                ${btn('f-suppr', '🗑', 'Supprimer la faute', 'mini danger')}</div>`;
            });
            h += `${btn('f-ajout', '+ Ajouter une faute', '', 'lien')}</div>`;
          }
          h += `</div>`;
        });
        h += `${btn('l-ajout', '+ Ajouter une ligne', '', 'lien')}</div>`;
      });
      h += `${btn('ex-ajout', '+ Ajouter un exercice', '', 'secondaire')}</div>`;
    });
    h += btn('th-ajout', '+ Ajouter un thème', '', 'secondaire large');
    zone.innerHTML = h;
  }

  function majTotaux() {
    const c = t.contenu;
    EV.$('[data-total]', zone).textContent = EV.fmt(EV.totalPoints(c));
    c.themes.forEach((th, ti) => {
      const e = EV.$(`[data-st-th="${ti}"]`, zone);
      if (e) e.textContent = EV.fmt(th.exercices.reduce((a, ex) => a + ex.lignes.reduce((s, l) => s + l.points, 0), 0)) + ' pts';
      th.exercices.forEach((ex, ei) => { const e2 = EV.$(`[data-st-ex="${ti}-${ei}"]`, zone);
        if (e2) e2.textContent = EV.fmt(ex.lignes.reduce((s, l) => s + l.points, 0)) + ' pts'; });
    });
  }

  function position(el) {
    const g = s => { const x = el.closest('[' + s + ']'); return x ? +x.getAttribute(s) : null; };
    return { ti: g('data-ti'), ei: g('data-ei'), li: g('data-li'), fi: g('data-fi') };
  }
  const bouger = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };

  zone.addEventListener('input', e => {
    const el = e.target, p = position(el), c = t.contenu;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.f) {
      if (el.dataset.f === 'type') { t.type = val; t.contenu = EV.convertir(c, val); rendre(); return; }
      t[el.dataset.f] = val; return;
    }
    if (el.dataset.c) { c[el.dataset.c] = el.type === 'checkbox' ? val : EV.num(val); return; }
    const th = c.themes[p.ti];
    if (el.dataset.th) { th[el.dataset.th] = el.dataset.th === 'seuil' ? (val === '' ? null : EV.num(val)) : val; return; }
    const ex = th.exercices[p.ei];
    if (el.dataset.ex) { ex[el.dataset.ex] = val; return; }
    const l = ex.lignes[p.li];
    if (el.dataset.l) { l[el.dataset.l] = el.dataset.l === 'points' ? EV.num(val) : val; majTotaux(); return; }
    const f = l.fautes[p.fi];
    if (el.dataset.fa) f[el.dataset.fa] = el.dataset.fa === 'points' ? EV.num(val) : val;
  });

  zone.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || ro) return;
    const p = position(b), c = t.contenu, a = b.dataset.act;
    const th = p.ti != null ? c.themes[p.ti] : null, ex = th && p.ei != null ? th.exercices[p.ei] : null, l = ex && p.li != null ? ex.lignes[p.li] : null;
    const nouvelleLigne = () => ({ id: EV.uid(), texte: '', points: 1, fautes: [] });
    switch (a) {
      case 'th-ajout': c.themes.push({ id: EV.uid(), nom: '', seuil: null, exercices: [{ id: EV.uid(), numero: '', nom: '', lignes: [nouvelleLigne()] }] }); break;
      case 'th-haut': bouger(c.themes, p.ti, -1); break;
      case 'th-bas': bouger(c.themes, p.ti, 1); break;
      case 'th-suppr': if (!confirm(`Supprimer le thème « ${th.nom || 'sans nom'} » et tous ses exercices ?`)) return; c.themes.splice(p.ti, 1); break;
      case 'ex-ajout': { const nb = c.themes.reduce((s, x) => s + x.exercices.length, 0); th.exercices.push({ id: EV.uid(), numero: String(nb + 1), nom: '', lignes: [nouvelleLigne()] }); break; }
      case 'ex-haut': bouger(th.exercices, p.ei, -1); break;
      case 'ex-bas': bouger(th.exercices, p.ei, 1); break;
      case 'ex-suppr': if (!confirm(`Supprimer l'exercice « ${ex.nom || 'sans nom'} » ?`)) return; th.exercices.splice(p.ei, 1); break;
      case 'l-ajout': ex.lignes.push(nouvelleLigne()); break;
      case 'l-haut': bouger(ex.lignes, p.li, -1); break;
      case 'l-bas': bouger(ex.lignes, p.li, 1); break;
      case 'l-suppr': if (ex.lignes.length > 1 && !confirm('Supprimer cette ligne ?')) return; ex.lignes.splice(p.li, 1); break;
      case 'f-ajout': l.fautes.push({ id: EV.uid(), texte: '', points: 1, repetable: false, eliminatoire: false }); break;
      case 'f-suppr': l.fautes.splice(p.fi, 1); break;
      default: return;
    }
    rendre();
  });

  rendre();
  return {
    lire: () => { const r = EV.clone(t); r.nom = String(r.nom || '').trim(); r.contenu = EV.normaliser(r.contenu, r.type); return r; },
    problemes: () => EV.verifierContenu(EV.normaliser(t.contenu, t.type), t.nom)
  };
};

// =====================================================================
//  SIGNATURE AU DOIGT
// =====================================================================
EV.Signature = function (canvas) {
  const ctx = canvas.getContext('2d');
  let trace = false, vide = true, dernier = null;
  function ajuster() {
    const r = canvas.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, r.width * k); canvas.height = Math.max(1, r.height * k);
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height); vide = true;
  }
  const pt = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); trace = true; dernier = pt(e);
    ctx.beginPath(); ctx.arc(dernier.x, dernier.y, 1.1, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); vide = false; });
  canvas.addEventListener('pointermove', e => { if (!trace) return; e.preventDefault(); const p = pt(e);
    ctx.beginPath(); ctx.moveTo(dernier.x, dernier.y); ctx.lineTo(p.x, p.y); ctx.stroke(); dernier = p; vide = false; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => canvas.addEventListener(n, () => trace = false));
  canvas.style.touchAction = 'none';
  setTimeout(ajuster, 0);
  return { effacer: ajuster, estVide: () => vide, image: () => vide ? null : canvas.toDataURL('image/png') };
};

// =====================================================================
//  PDF DU BILAN (noir et blanc, logo Wantz en filigrane)
// =====================================================================
EV._logo = undefined;
EV.chargerLogo = async () => {
  if (EV._logo !== undefined) return EV._logo;
  try { const r = await fetch('logo-wantz.png', { cache: 'no-cache' }); EV._logo = r.ok ? new Uint8Array(await r.arrayBuffer()) : null; }
  catch (e) { EV._logo = null; }
  return EV._logo;
};

EV.genererPDFPrat = async (ev) => {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
  const doc = await PDFDocument.create();
  const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
  const noir = rgb(0, 0, 0), gris = rgb(0.45, 0.45, 0.45), fond = rgb(0.9, 0.9, 0.9), fond2 = rgb(0.96, 0.96, 0.96);
  const W = 595.28, H = 841.89, M = 36, LW = W - 2 * M;
  const cacheOk = {};
  const propre = (s, font) => Array.from(String(s ?? '').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[‐-‒−]/g, '-').replace(/→/g, '->').replace(/ | /g, ' ').replace(/[\r\t]/g, ' '))
    .map(ch => { const k = font.name + ch; if (!(k in cacheOk)) { try { font.widthOfTextAtSize(ch, 10); cacheOk[k] = true; } catch (e) { cacheOk[k] = false; } } return cacheOk[k] ? ch : '?'; }).join('');
  const largeur = (s, font, t) => font.widthOfTextAtSize(propre(s, font), t);
  const couper = (s, font, t, maxW) => {
    const lignes = [];
    String(s ?? '').split('\n').forEach(par => {
      let cur = '';
      par.split(/\s+/).filter(Boolean).forEach(mot => {
        const test = cur ? cur + ' ' + mot : mot;
        if (largeur(test, font, t) <= maxW) cur = test;
        else { if (cur) lignes.push(cur); cur = mot; while (largeur(cur, font, t) > maxW && cur.length > 1) { let k = cur.length - 1; while (k > 1 && largeur(cur.slice(0, k), font, t) > maxW) k--; lignes.push(cur.slice(0, k)); cur = cur.slice(k); } }
      });
      lignes.push(cur);
    });
    return lignes;
  };

  const logoBytes = await EV.chargerLogo();
  let logo = null;
  if (logoBytes) { try { logo = await doc.embedPng(logoBytes); } catch (e) { try { logo = await doc.embedJpg(logoBytes); } catch (e2) { logo = null; } } }

  let page, y;
  const pages = [];
  const filigrane = p => {
    if (logo) { const s = Math.min((W * 0.7) / logo.width, (H * 0.45) / logo.height);
      p.drawImage(logo, { x: (W - logo.width * s) / 2, y: (H - logo.height * s) / 2, width: logo.width * s, height: logo.height * s, opacity: 0.08 }); }
    else { const t = 'WANTZ', sz = 120, lw = FB.widthOfTextAtSize(t, sz);
      const a = Math.PI / 6, dx = lw / 2 * Math.cos(a) - 0.35 * sz * Math.sin(a), dy = lw / 2 * Math.sin(a) + 0.35 * sz * Math.cos(a);
      p.drawText(t, { x: W / 2 - dx, y: H / 2 - dy, size: sz, font: FB, color: rgb(0.5, 0.5, 0.5), opacity: 0.07, rotate: degrees(30) }); }
  };
  const nouvellePage = () => { page = doc.addPage([W, H]); filigrane(page); pages.push(page); y = H - M; };
  const texte = (s, x, yy, t = 10, font = F, couleur = noir) => page.drawText(propre(s, font), { x, y: yy, size: t, font, color: couleur });
  const place = h => { if (y - h < M + 24) { nouvellePage(); return true; } return false; };

  const c = ev.contenu, etat = ev.etat, r = EV.calculer(c, etat, ev.test_type);
  const typeLib = EV.TYPES[ev.test_type] || '';

  // --- En-tête
  nouvellePage();
  page.drawRectangle({ x: M, y: y - 58, width: LW, height: 58, borderColor: noir, borderWidth: 1.2 });
  texte('Centre de formation WANTZ', M + 10, y - 18, 11, FB);
  texte(typeLib.toUpperCase() + ' — BILAN D\'ÉVALUATION PRATIQUE', M + 10, y - 33, 10, FB);
  couper(ev.test_nom, F, 10, LW - 20).slice(0, 1).forEach(l => texte(l, M + 10, y - 48, 10));
  y -= 70;

  // --- Informations
  const info = [
    ['Stagiaire', `${(ev.stagiaire_nom || '').toUpperCase()} ${ev.stagiaire_prenom || ''}`.trim()],
    ['Entreprise', ev.stagiaire_entreprise || '—'],
    ['Date du test', EV.dateFr(ev.date_test)],
    ['Testeur', `${ev.testeur?.prenom || ''} ${(ev.testeur?.nom || '').toUpperCase()}`.trim() + (ev.testeur?.entreprise ? ' — ' + ev.testeur.entreprise : '')]
  ];
  if (etat.chrono && (etat.chrono.cumul > 0)) info.push(['Durée chronométrée', EV.duree(etat.chrono.cumul)]);
  info.forEach(([k, v]) => { texte(k + ' :', M, y, 10, FB); texte(v, M + 120, y, 10); y -= 15; });
  y -= 4;

  // --- Résultat
  page.drawRectangle({ x: M, y: y - 44, width: LW, height: 44, borderColor: noir, borderWidth: 2, color: r.reussi ? undefined : fond });
  texte(r.reussi ? 'RÉSULTAT : RÉUSSI' : 'RÉSULTAT : NON RÉUSSI', M + 12, y - 19, 15, FB);
  texte(`Total : ${EV.fmt(r.total)} / ${EV.fmt(r.max)} points (${EV.fmt(r.pourcent)} %) — seuil de réussite : ${EV.fmt(c.seuil)} % (${EV.fmt(r.minimum)} pts)`, M + 12, y - 35, 9.5);
  y -= 56;
  if (r.raisons.length) {
    texte('Motif(s) :', M, y, 9.5, FB); y -= 13;
    r.raisons.forEach(m => couper('• ' + m, F, 9, LW - 10).forEach(l => { place(12); texte(l, M + 8, y, 9); y -= 12; }));
    y -= 4;
  }
  if (c.engins && etat.engin) {
    place(16); texte(`${c.engins.libelle} : ${EV.nomEngin(c, etat.engin)}`, M, y, 10, FB); y -= 16; }
  const neutres = [];
  c.themes.forEach(th => th.exercices.forEach(ex => { if (ev.test_type === 'autorisation' && etat.neutralises[ex.id] && !(c.engins && th.engin && th.engin !== etat.engin)) neutres.push(`${ex.numero}. ${ex.nom}`); }));
  if (neutres.length) {
    couper('Exercice(s) non évalué(s) : ' + neutres.join(' ; ') + (etat.motif ? ' — Motif : ' + etat.motif : ''), F, 9, LW).forEach(l => { place(12); texte(l, M, y, 9); y -= 12; });
    texte('Le total et le seuil ont été recalculés sans ces exercices.', M, y, 8.5, F, gris); y -= 16;
  }

  // --- Détail par thème
  const colP = M + LW - 70;
  r.themes.forEach(rt => {
    place(48);
    page.drawRectangle({ x: M, y: y - 16, width: LW, height: 18, color: fond, borderColor: noir, borderWidth: 0.8 });
    texte(rt.nom, M + 6, y - 11, 10.5, FB);
    const etiquette = rt.hors_engin ? 'NEUTRALISÉ' : rt.neutralise ? 'NON ÉVALUÉ' : `${EV.fmt(rt.obtenu)} / ${EV.fmt(rt.max)}` + (rt.seuil > 0 ? (rt.ok ? '  [OK]' : '  [INSUFFISANT]') : '');
    texte(etiquette, M + LW - 6 - largeur(etiquette, FB, 10), y - 11, 10, FB);
    y -= 30;
    if (rt.hors_engin) { texte(`Neutralisé – réalisé sur la ${rt.engin_fait}.`, M + 6, y, 9, F, gris); y -= 18; return; }
    rt.exercices.forEach(re => {
      const titre = couper(`${re.numero ? re.numero + '. ' : ''}${re.nom}`, FB, 9.5, colP - M - 12);
      place(14 * titre.length + 6);
      titre.forEach((l, i) => { texte(l, M + 6, y, 9.5, FB); if (i === 0) {
        const v = re.neutralise ? 'Non évalué' : `${EV.fmt(re.obtenu)} / ${EV.fmt(re.max)}`;
        texte(v, M + LW - 6 - largeur(v, FB, 9.5), y, 9.5, FB); } y -= 12.5; });
      if (!re.neutralise) re.lignes.forEach(rl => {
        const ls = couper('– ' + rl.texte, F, 8.5, colP - M - 22);
        place(11 * ls.length + 2);
        ls.forEach((l, i) => { texte(l, M + 16, y, 8.5, F, rgb(0.15, 0.15, 0.15)); if (i === 0) { const v = `${EV.fmt(rl.obtenu)} / ${EV.fmt(rl.points)}`; texte(v, M + LW - 6 - largeur(v, F, 8.5), y, 8.5); } y -= 10.5; });
        rl.fautes.forEach(f => { const s = `   ${f.eliminatoire ? '[E] ' : ''}${f.texte}${f.nb > 1 ? ' ×' + f.nb : ''}${f.points ? ' (−' + EV.fmt(f.points * f.nb) + ')' : ''}`;
          couper(s, F, 8, colP - M - 30).forEach(l => { place(10); texte(l, M + 24, y, 8, F, gris); y -= 10; }); });
      });
      page.drawLine({ start: { x: M + 4, y: y + 4 }, end: { x: M + LW - 4, y: y + 4 }, thickness: 0.3, color: rgb(0.7, 0.7, 0.7) });
      y -= 4;
    });
    y -= 4;
  });

  // --- Observations + signature
  if (ev.observations) {
    const ls = couper(ev.observations, F, 9, LW - 12);
    place(22 + ls.length * 12);
    texte('Observations :', M, y, 10, FB); y -= 14;
    ls.forEach(l => { place(12); texte(l, M + 6, y, 9); y -= 12; });
    y -= 6;
  }
  place(110);
  page.drawRectangle({ x: M + LW - 230, y: y - 95, width: 230, height: 95, borderColor: noir, borderWidth: 1 });
  texte('Signature du testeur', M + LW - 222, y - 13, 9, FB);
  if (ev.testeur?.signature) {
    try { const img = await doc.embedPng(ev.testeur.signature);
      const s = Math.min(210 / img.width, 70 / img.height);
      page.drawImage(img, { x: M + LW - 220, y: y - 90, width: img.width * s, height: img.height * s }); } catch (e) { console.warn('signature', e); }
  }
  texte(`Fait le ${EV.dateFr(ev.date_test)}`, M, y - 13, 9);

  pages.forEach((p, i) => p.drawText(propre(`${ev.test_nom} — ${(ev.stagiaire_nom || '').toUpperCase()} ${ev.stagiaire_prenom || ''} — page ${i + 1} / ${pages.length}`, F),
    { x: M, y: 18, size: 7.5, font: F, color: gris }));
  return await doc.save();
};

EV.nomFichier = ev => (`Bilan ${ev.stagiaire_nom || ''} ${ev.stagiaire_prenom || ''} ${ev.date_test || ''}`)
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').replace(/\s+/g, ' ').trim() + '.pdf';

// Ouvre une fenêtre avec les actions PDF : ouvrir / télécharger / partager
EV.actionsPDF = async (ev, opts = {}) => {
  let octets;
  try { octets = await EV.genererPDF(ev, { correction: !!opts.correction }); } catch (e) { EV.erreur(e); return; }
  const nom = opts.correction ? EV.nomFichier(ev).replace(/\.pdf$/i, '_CORRECTION-formateur.pdf') : EV.nomFichier(ev);
  const theo = EV.estTheo && EV.estTheo(ev.contenu);
  const blob = new Blob([octets], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const fichier = new File([blob], nom, { type: 'application/pdf' });
  const partage = navigator.canShare && navigator.canShare({ files: [fichier] });
  const fond = document.createElement('div');
  fond.className = 'modale-fond';
  fond.innerHTML = `<div class="modale"><h3>${opts.correction ? '📄 Correction (réservée au formateur)' : '📄 Bilan PDF prêt'}</h3><p class="discret">${EV.esc(nom)}</p>
    <div class="pile">
      <a class="btn principal" href="${url}" target="_blank" rel="noopener">Ouvrir / Imprimer</a>
      <a class="btn" href="${url}" download="${EV.esc(nom)}">Télécharger</a>
      ${partage ? '<button class="btn" data-partager>Partager (mail, Drive…)</button>' : ''}
      ${theo && !opts.correction ? '<button class="btn" data-reponses>🔍 Voir les réponses (formateur)</button>' : ''}
      ${opts.enchainer ? `<button class="btn principal" data-enchainer>➜ Enchaîner un autre test pour ${EV.esc(opts.nomStagiaire || 'ce stagiaire')}</button>` : ''}
      <button class="btn secondaire" data-fermer>Fermer</button></div></div>`;
  document.body.appendChild(fond);
  fond.addEventListener('click', async e => {
    if (e.target.matches('[data-reponses]')) { fond.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); EV.voirReponses(ev); return; }
    if (e.target.matches('[data-enchainer]')) { fond.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); opts.enchainer(); return; }
    if (e.target.matches('[data-fermer]') || e.target === fond) { fond.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    if (e.target.matches('[data-partager]')) { try { await navigator.share({ files: [fichier], title: nom }); } catch (er) { if (er.name !== 'AbortError') EV.erreur(er); } }
  });
};
