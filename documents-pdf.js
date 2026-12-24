// ===== ÉVALUATIONS WANTZ — version papier des tests théoriques en PDF, pour les formateurs =====
// Même présentation que les documents Word de l'administrateur (documents.js), mais non modifiable.
'use strict';
(() => {
const { lesQ, estVF, mini, total, miniTotal, texteReussite } = DOC._;
// P = contenu (photo du test) ; type = questionnaire | reponses | correction ; e = { numero, version, date_version, initiales, titre } ; interne = ligne du bas
DOC.pdf = async (P, type, e, centre, interne) => {
  const { PDFDocument, StandardFonts, rgb } = PDFLib, C = Object.assign({}, DOC.CENTRE, centre || {}), T = DOC.TYPES.find(t => t.k === type);
  const doc = await PDFDocument.create(), F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold), FI = await doc.embedFont(StandardFonts.HelveticaBoldOblique);
  const noir = rgb(0, 0, 0), blanc = rgb(1, 1, 1), gris = rgb(.45, .45, .45), fond = rgb(.894, .894, .894), trait = rgb(.6, .6, .6);
  const W = 595.28, H = 841.89, M = 36, LW = W - 2 * M, HAUT = 116, BAS = H - 60;
  const vus = {}, propre = (s, f) => Array.from(String(s ?? '').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[\u2010-\u2012\u2212]/g, '-').replace(/→/g, '->').replace(/[\u00a0\u202f]/g, ' ').replace(/[\r\t]/g, ' '))
    .map(ch => { const k = f.name + ch; if (!(k in vus)) { try { f.widthOfTextAtSize(ch, 10); vus[k] = true; } catch (er) { vus[k] = false; } } return vus[k] ? ch : '?'; }).join('');
  const lc = {}, larg = (s, f, t) => Array.from(propre(s, f)).reduce((a, ch) => a + (lc[f.name + ch] ??= f.widthOfTextAtSize(ch, 100)), 0) * t / 100;
  const couper = (s, f, t, lm) => { const out = []; String(s ?? '').split('\n').forEach(par => { let cur = ''; par.replace(/(\d) (?=(t|kg|g|m|cm|mm|m\/s|km\/h|daN|kN|V|%)(?![A-Za-zÀ-ÿ]))/g, '$1\u00a0').replace(/ (?=[?!:;»])/g, '\u00a0').split(/[ \t]+/).filter(Boolean).forEach(m => { const x = cur ? cur + ' ' + m : m; if (larg(x, f, t) <= lm) cur = x; else { if (cur) out.push(cur); cur = m; } }); out.push(cur); }); return out; };
  const ajuste = (s, f, t, lm) => { while (t > 5.5 && larg(s, f, t) > lm) t -= .25; return t; };
  let page, y; const pages = [];
  // y compté depuis le haut de la page ; tx(texte, x, y de la ligne de base)
  const tx = (s, x, yy, o = {}) => { const f = o.f || F, t = o.s || 10; let xx = x; if (o.al === 'c') xx = x - larg(s, f, t) / 2; if (o.al === 'd') xx = x - larg(s, f, t); page.drawText(propre(s, f), { x: xx, y: H - yy, size: t, font: f, color: o.c || noir }); };
  const rect = (x, yy, l, h, o = {}) => page.drawRectangle(Object.assign({ x, y: H - yy - h, width: l, height: h }, o.fond ? { color: o.fond } : {}, o.sans ? {} : { borderColor: o.col || noir, borderWidth: o.ep || .75 }));
  const ligne = (x1, y1, x2, y2, col, ep) => page.drawLine({ start: { x: x1, y: H - y1 }, end: { x: x2, y: H - y2 }, thickness: ep || .5, color: col || trait });
  const caseV = (cx, cy, on) => { const c = 8.4; rect(cx - c / 2, cy - c / 2, c, c, { fond: blanc, ep: .9 }); if (on) { const d = 2.6; ligne(cx - d, cy - d, cx + d, cy + d, noir, 1.4); ligne(cx - d, cy + d, cx + d, cy - d, noir, 1.4); } };
  const riche = (morceaux, x, yy, s) => { let xx = x; morceaux.forEach(m => { const f = m[1] ? FB : F; tx(m[0], xx, yy, { f, s }); xx += larg(m[0], f, s); }); };
  // image → pdf-lib (repasse par le navigateur si le format est refusé)
  const cache = {}, image = async o => { if (cache[o.cle]) return cache[o.cle]; let im;
    try { im = o.ext === 'png' ? await doc.embedPng(o.u8) : await doc.embedJpg(o.u8); }
    catch (er) { const b = await createImageBitmap(new Blob([o.u8])), cv = document.createElement('canvas'); cv.width = b.width; cv.height = b.height; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, b.width, b.height); g.drawImage(b, 0, 0); im = await doc.embedJpg(cv.toDataURL('image/jpeg', .9)); }
    return (cache[o.cle] = im); };
  let logo = null; try { const o = await DOC.lireImage(C.logo || DOC.LOGO); logo = await image(o); } catch (er) { }
  const sous = T.titre + (P.grille ? ' – ' + P.grille : '');
  const nouvelle = () => { page = doc.addPage([W, H]); pages.push(page); y = HAUT;
    const x2 = M + 359.75, xa = M + 97.6, xb = xa + 347.9, y0 = 14, y1 = y0 + 49.5, h2 = 40;
    rect(M, y0, 359.75, 49.5); rect(x2, y0, LW - 359.75, 49.5); if (logo) { const k = Math.min(348.3 / logo.width, 43.6 / logo.height), l = logo.width * k, h = logo.height * k; page.drawImage(logo, { x: M + (359.75 - l) / 2, y: H - y0 - (49.5 + h) / 2, width: l, height: h }); }
    const cn = couper(C.nom, FI, 13.5, LW - 359.75 - 8); cn.forEach((l, i) => tx(l, x2 + (LW - 359.75) / 2, y0 + 24.7 + 4.5 + (i - (cn.length - 1) / 2) * 16, { f: FI, s: 13.5, al: 'c' }));
    rect(M, y1, 97.6, h2); rect(xa, y1, 347.9, h2); rect(xb, y1, W - M - xb, h2);
    const nv = `${e.numero} / Version ${e.version}`; tx(nv, M + 4, y1 + 17, { s: ajuste(nv, F, 9, 90) }); tx(EV.dateFr(e.date_version), M + 4, y1 + 30, { s: 9 });
    tx(e.titre, xa + 174, y1 + 18, { f: FI, s: ajuste(e.titre, FI, 16.5, 338), al: 'c' }); tx(sous, xa + 174, y1 + 33, { f: FI, s: ajuste(sous, FI, 11.5, 338), al: 'c' });
    tx(e.initiales || '', W - M - 4, y1 + 30, { s: 9, al: 'd' });
    const yp = H - 50, lp = LW / 3; [[C.g1, C.g2], [C.m1, C.m2], [C.d1, C.d2]].forEach(([a, b], i) => { rect(M + i * lp, yp, lp, 21); tx(a, M + (i + .5) * lp, yp + 8.5, { s: 7, al: 'c' }); tx(b, M + (i + .5) * lp, yp + 17, { s: 7, al: 'c' }); });
    tx(C.mention, W / 2, yp + 29, { f: FI, s: 7, al: 'c' });
    if (interne) tx(interne, W / 2, yp + 39, { f: FB, s: ajuste(interne, FB, 7.5, LW), al: 'c' }); };
  const cadre = (lignes, s) => { const lm = Math.max(...lignes.map(l => l.reduce((a, m) => a + larg(m[0], m[1] ? FB : F, s), 0))); if (lm > LW - 10) s *= (LW - 10) / lm; const h = lignes.length * (s + 3.2) + 7; rect(M, y, LW, h); lignes.forEach((l, i) => riche(l, M + 5, y + 5 + s * .9 + i * (s + 3.2), s)); y += h; };
  const ratees = [], vf = estVF(P), Q = lesQ(P);
  nouvelle();

  if (type === 'questionnaire') {
    const lus = {}; for (const u of new Set(DOC.images(P))) { try { const o = await DOC.lireImage(u); o.im = await image(o); lus[u] = o; } catch (er) { lus[u] = null; ratees.push(u); } }
    cadre([[["N'écrivez rien sur ce questionnaire. ", 1], ['Répondez sur la feuille de réponses, en face du même numéro.']],
      vf ? [['Pour chaque phrase, dites si elle est '], ['vraie', 1], [' ou '], ['fausse', 1], ['.']] : [['Une seule bonne réponse par question.']],
      (P.minutes ? [['Durée : ', 1], [`${P.minutes} minutes.   `]] : []).concat([['Pour réussir : ', 1], [texteReussite(P) + '.']])], 9.5);
    let n = 0; const S = 10.2, IL = 12.6, taille = (o, lm, hm, km) => { const k = Math.min(lm / o.w, hm / o.h, km); return [o.w * k, o.h * k]; };
    const mesure = (q, o, large) => { const li = o ? (large ? 200 : 145) : 0, lt = LW - 31 - li - 66, l = couper(q.t.trim(), F, S, lt), ch = vf ? [] : q.c.map((t, z) => ({ l: couper(`${String.fromCharCode(65 + z)}.  ${t}`, F, S, lt), im: q.ci && q.ci[z] && lus[q.ci[z]] }));
      const d = o ? taille(o, large ? 192 : 138, large ? 200 : 110, .9) : null; let ht = l.length * IL; ch.forEach(c => { ht += c.l.length * IL + 1; if (c.im) { c.d = taille(c.im, 110, 60, .9); ht += c.d[1] + 3; } });
      return { li, l, ch, d, ht, h: Math.max(ht + 7, 25, d ? d[1] + 7 : 0) }; };
    const trace = (q, o, m) => { n++; const mil = y + m.h / 2; tx(String(n), M + 25, mil + 4, { f: FB, s: 11, al: 'd' });
      if (o) page.drawImage(o.im, { x: M + 31 + (m.li - 6 - m.d[0]) / 2, y: H - mil - m.d[1] / 2, width: m.d[0], height: m.d[1] });
      let yy = mil - m.ht / 2 + S * .85; const x = M + 33 + m.li; m.l.forEach(l => { tx(l, x, yy, { s: S }); yy += IL; });
      m.ch.forEach(c => { c.l.forEach(l => { tx(l, x, yy, { s: S }); yy += IL; }); if (c.im) { page.drawImage(c.im.im, { x: x + 14, y: H - yy + S * .8 - c.d[1], width: c.d[0], height: c.d[1] }); yy += c.d[1] + 3; } yy += 1; });
      if (q.i && !o && !q.vue) tx('[image introuvable]', x, y + m.h - 2, { s: 7, c: gris });
      if (vf) tx('Vrai ou Faux ?', W - M - 3, mil + 3, { s: 8, al: 'd', c: gris }); y += m.h; ligne(M, y, W - M, y); };
    P.themes.forEach((th, ti) => { const blocs = [];
      for (let i = 0; i < th.q.length;) { const q = th.q[i], o = q.i ? lus[q.i] : null; let j = i + 1; while (o && j < th.q.length && th.q[j].i && lus[th.q[j].i] && lus[th.q[j].i].cle === o.cle) j++;
        if (o && j - i > 1) { const d = taille(o, 480, P.auto ? 310 : 230, 1.3), l = th.q.slice(i, j).map(z => [z, mesure(Object.assign({}, z, { i: null }), null)]); blocs.push({ o, d, l, h: d[1] + 20 + l.reduce((a, z) => a + z[1].h, 0) }); }
        else { const large = !!o && (/abaque|plaque|tableau|courbe|charge/i.test(q.t) || /abaque|tableau/i.test(th.nom)) && o.w > 300, m = mesure(q, o, large); blocs.push({ l: [[q, m]], seul: o, h: m.h }); }
        i = j; }
      if (y + 8 + 19 + blocs[0].h > BAS && y > HAUT + 60) nouvelle(); else y += 8;
      rect(M, y, LW, 19, { fond: noir }); const lib = `Thème ${ti + 1} – ${th.nom}  (${th.q.length} points)`; tx(lib, M + 6, y + 13.2, { f: FB, s: ajuste(lib, FB, 10.8, LW - 12), c: blanc }); y += 19;
      blocs.forEach(b => { if (y + b.h > BAS && y > HAUT) { nouvelle(); }
        if (b.o) { const nb = b.l.length; tx(`Image pour les questions ${n + 1} ${nb === 2 ? 'et' : 'à'} ${n + nb}`, M + 4, y + 11, { f: FB, s: 8.5 }); page.drawImage(b.o.im, { x: W / 2 - b.d[0] / 2, y: H - y - 15 - b.d[1], width: b.d[0], height: b.d[1] }); y += b.d[1] + 20;
          b.l.forEach(([q, m]) => trace(Object.assign({ vue: true }, q), null, m)); }
        else trace(b.l[0][0], b.seul, b.l[0][1]); }); });
  } else {
    const cor = type === 'correction', K = DOC.colonnes(Q, P.themes.length), B = K.bornes, nc = Math.max(2, ...Q.map(q => q.c.length)), noms = vf ? ['Vrai', 'Faux'] : Array.from({ length: nc }, (_, k) => String.fromCharCode(65 + k));
    const CW = 254.1, wn = 35, wt = 42, wc = 62, wr = (CW - wn - wt - wc) / nc, cx = k => wn + wr * (k + .5);
    const colonne = (x, a, b, h) => { let yy = y; const y0 = yy, bas = () => ligne(x, yy, x + CW, yy);
      for (let k = a; k < b; k++) { const q = Q[k], th = P.themes[q.ti], debut = k === 0 || Q[k - 1].ti !== q.ti, m = yy => yy + h / 2;
        if (debut || k === a) { rect(x, yy, CW, h, { fond: noir }); const lib = `Thème ${q.ti + 1} – ${th.nom}${debut ? '' : ' (suite)'}`; tx(lib, x + 5, m(yy) + 3, { f: FB, s: ajuste(lib, FB, 9, CW - 10), c: blanc }); yy += h;
          noms.forEach((t, z) => tx(t, x + cx(z), m(yy) + 3, { f: FB, s: 8, al: 'c' })); if (!cor) { tx('Correction', x + CW - wt - wc / 2, m(yy) + 3, { f: FB, s: 7.5, al: 'c' }); tx('Points', x + CW - wt / 2, m(yy) + 3, { f: FB, s: 7.5, al: 'c' }); } yy += h; bas(); }
        if (Math.floor(k / 5) % 2) rect(x, yy, CW, h, { fond, sans: 1 });
        tx(String(k + 1), x + 27, m(yy) + 3.6, { f: FB, s: 10.5, al: 'd' }); q.c.forEach((_, z) => caseV(x + cx(z), m(yy), cor && q.b === z)); if (!cor) tx('......', x + CW - wt / 2, m(yy) + 3, { s: 9, al: 'c', c: gris });
        if (!cor) { ligne(x + CW - wt - wc, yy, x + CW - wt - wc, yy + h); ligne(x + CW - wt, yy, x + CW - wt, yy + h); } yy += h; bas();
        if (k === Q.length - 1 || Q[k + 1].ti !== q.ti) { rect(x, yy, CW, h, { fond: blanc }); riche([[`Total T${q.ti + 1} : `, 1], [`${cor ? '' : '......... '}/ ${th.q.length}`]], x + 5, m(yy) + 3.2, 9.5); if (th.s) tx(`minimum ${mini(th)}`, x + CW - 5, m(yy) + 3.2, { s: 9, al: 'd' }); yy += h; } }
      ligne(x, y0, x, yy, noir, .75); ligne(x + CW, y0, x + CW, yy, noir, .75); ligne(x, yy, x + CW, yy, noir, .75); return yy; };
    if (cor) cadre([[['Réservée au testeur, ne pas donner au candidat. ', 1], ['La case cochée est la bonne réponse. Même disposition que la feuille du candidat.']],
      [['Colonne « Correction » remplie par le candidat : ', 1], ["c'est elle qui compte. Réponse vide, ou deux cases cochées sans correction : 0."]]], 8.8);
    else { [['Nom :', 'Prénom :'], ['Entreprise :', 'Date du test :']].forEach(l => { l.forEach((t, i) => { const x = M + i * (LW + 10) / 2; tx(t, x + 3, y + 17, { f: FB, s: 10.5 }); ligne(x, y + 23, x + (LW - 10) / 2, y + 23, noir, .75); }); y += 24; }); y += 8;
      cadre([[['Une seule réponse par question. ', 1], ['Cochez avec une croix. '], ['Vérifiez que le numéro est le même que sur le questionnaire.', 1]],
        [["Vous changez d'avis ? ", 1], [`Écrivez ${vf ? 'V ou F' : 'la bonne lettre'} dans la colonne « Correction ». Si cette colonne est remplie, c'est elle qui compte.`]],
        (P.minutes ? [['Durée : ', 1], [`${P.minutes} minutes.   `]] : []).concat([['Pour réussir : ', 1], [texteReussite(P) + '.']])], 9.2); }
    y += 8;
    for (let g = 0; g < K.pages; g++) { const der = g === K.pages - 1; if (g) { nouvelle(); if (!cor) { tx('Candidat (nom et prénom) : ' + '.'.repeat(70), M, y + 10, { f: FB, s: 10.5 }); y += 18; } }
      const nl = Math.max(K.haut(B[2 * g], B[2 * g + 1]), K.haut(B[2 * g + 1], B[2 * g + 2])), dispo = BAS - y - (cor ? (der ? 34 : 4) : der ? 112 : 24), h = Math.min(16, dispo / nl);
      const y1 = colonne(M, B[2 * g], B[2 * g + 1], h), y2 = B[2 * g + 1] < B[2 * g + 2] ? colonne(W - M - CW, B[2 * g + 1], B[2 * g + 2], h) : y; y = Math.max(y1, y2) + 8;
      if (!der && !cor) tx('Tournez la feuille : la suite est au verso ->', W - M, y + 8, { f: FB, s: 10.5, al: 'd' }); }
    if (cor) cadre([[['Pour réussir : ', 1], [`au moins ${miniTotal(P)} / ${total(P)} au total${P.themes.some(t => t.s) ? ', et le minimum atteint dans chaque thème' : ''}.`]]], 10.5);
    else { rect(M, y, LW, 42); riche([['Réservé au testeur    ', 1], [P.themes.map((_, k) => `T${k + 1} ......`).join(' + ') + '  =  '], [`TOTAL : ......... / ${total(P)}`, 1], [`  (minimum ${miniTotal(P)})`]], M + 5, y + 15, 9.8);
      let x = M + 5; const yy = y + 33, mot = (t, b) => { tx(t, x, yy, { f: b ? FB : F, s: 10 }); x += larg(t, b ? FB : F, 10) + 5; }, cs = () => { caseV(x + 4, yy - 3.4); x += 13; };
      if (P.themes.some(t => t.s)) { mot('Minimum atteint dans chaque thème :'); x += 3; cs(); mot('Oui'); x += 5; cs(); mot('Non'); x += 30; } cs(); mot('RÉUSSI', 1); x += 12; cs(); mot('NON RÉUSSI', 1); y += 42;
      rect(M, y, LW / 2, 48); rect(M + LW / 2, y, LW / 2, 48); tx('Nom et signature du testeur :', M + 5, y + 11, { s: 8.8 }); tx('Signature du candidat :', M + LW / 2 + 5, y + 11, { s: 8.8 }); y += 48; }
  }
  pages.forEach((pg, i) => { page = pg; const a = `Page ${i + 1} sur ${pages.length}`; tx(a, W - M - 4, 14 + 49.5 + 17, { s: 9, al: 'd' }); });
  doc.setTitle(`${e.numero} V${e.version} – ${e.titre} – ${sous}`); doc.setAuthor(C.g1); doc.setProducer('Évaluations WANTZ'); doc.setCreator('Évaluations WANTZ');
  return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), nom: DOC.nomFichier(P, T, e).replace(/\.docx$/, type === 'correction' ? ' - TESTEUR.pdf' : '.pdf'), ratees, pages: pages.length };
};

// =====================================================================
//  ÉCRAN FORMATEUR « Version papier » : z = zone d'affichage, appel = appel sécurisé (nom + code), qui = « Prénom NOM »
// =====================================================================
DOC.ecranPapier = async (z, appel, qui, actif) => {
  z.innerHTML = '<div class="vide">Chargement…</div>'; let L;
  try { L = await appel('ev_docs_liste'); } catch (er) { if (!actif()) return; const m = (er && er.message) || ''; z.innerHTML = `<div class="carte vide">${/ev_docs_liste/.test(m) ? 'La version papier n\'est pas encore activée par l\'administrateur.' : 'Impossible de charger la liste. ' + EV.esc(m)}</div>`; return; }
  if (!actif()) return;
  const tests = []; L.docs.forEach(d => { let t = tests.find(x => x.id === d.test_id); if (!t) tests.push(t = { id: d.test_id, nom: d.nom, type: d.type, famille: d.famille, d: {} }); t.d[d.doc] = d; });
  const bloc = (titre, l) => l.length ? `<div class="groupe-titre">${titre}</div><div class="liste">${l.map(t => `<div class="item"><div class="infos"><div class="nom">${EV.esc(t.nom)}</div><div class="discret">${DOC.TYPES.filter(T => t.d[T.k]).map(T => `${EV.esc(t.d[T.k].numero)} v${t.d[T.k].version}`).join(' · ')}</div></div>
    <div class="rangee">${DOC.TYPES.filter(T => t.d[T.k]).map(T => `<button class="${T.k === 'correction' ? 'secondaire' : 'btn'}" data-t="${t.id}" data-k="${T.k}">${{ questionnaire: '📄 Questionnaire', reponses: '✏ Réponses', correction: '🔑 Correction' }[T.k]}</button>`).join('')}${Object.keys(t.d).length > 1 ? `<button class="principal" data-t="${t.id}" data-k="tous">Les ${Object.keys(t.d).length}</button>` : ''}</div></div>`).join('')}</div>` : '';
  z.innerHTML = `<h2>🖨 Version papier</h2><div class="carte"><p style="margin:0"><b>Réservé aux formateurs du centre.</b> Ne pas envoyer à un client ni à un candidat.</p><p class="discret" style="margin:6px 0 0">Chaque document sorti est enregistré (nom, date) et visible par l'administrateur. Pour une panne, gardez les PDF sur votre tablette.</p></div>
    ${bloc('CACES®', tests.filter(t => t.type === 'caces'))}${bloc('Autorisations de conduite et autres', tests.filter(t => t.type !== 'caces'))}${tests.length ? '' : '<div class="carte vide">Aucun document disponible pour l\'instant : l\'administrateur doit d\'abord les exporter.</div>'}`;
  let occupe = false;
  z.onclick = async ev => { const b = ev.target.closest('[data-k]'); if (!b || occupe) return; const t = tests.find(x => x.id === b.dataset.t); if (!t) return; occupe = true; const lib = b.textContent; b.textContent = '⏳ Préparation…';
    try { const ks = b.dataset.k === 'tous' ? DOC.TYPES.map(T => T.k).filter(k => t.d[k]) : [b.dataset.k], fs = [], n = new Date();
      for (const k of ks) { const d = await appel('ev_doc_lire', { p_version: t.d[k].id }); const f = await DOC.pdf(d.contenu, k, d, d.centre, `Document interne WANTZ – ne pas diffuser – sorti par ${qui} le ${n.toLocaleDateString('fr-FR')} à ${n.getHours()} h ${String(n.getMinutes()).padStart(2, '0')}`);
        fs.push(Object.assign(f, { id: t.d[k].id, url: URL.createObjectURL(f.blob), file: new File([f.blob], f.nom, { type: 'application/pdf' }) })); }
      if (actif()) DOC.fenetrePdf(fs, L.collegues, appel);
    } catch (er) { EV.erreur(er); } finally { occupe = false; if (b.isConnected) b.textContent = lib; } };
};
DOC.fenetrePdf = (fs, collegues, appel) => {
  const rates = fs.reduce((a, f) => a + f.ratees.length, 0), partage = !!(navigator.canShare && navigator.canShare({ files: fs.map(f => f.file) })), g = document.createElement('div'); g.className = 'modale-fond';
  g.innerHTML = `<div class="modale"><h3>🖨 ${fs.length > 1 ? 'Documents prêts' : 'Document prêt'}</h3>${rates ? `<p class="etiq att">⚠ ${rates} image(s) manquante(s) : vérifiez la connexion et recommencez.</p>` : ''}
    <div class="pile">${fs.map(f => `<div><div class="discret">${EV.esc(f.nom)} · ${f.pages} page${f.pages > 1 ? 's' : ''}</div><div class="rangee"><a class="btn principal" href="${f.url}" target="_blank" rel="noopener">Ouvrir / Imprimer</a><a class="btn" href="${f.url}" download="${EV.esc(f.nom)}">Enregistrer</a></div></div>`).join('')}
    ${partage ? `<div class="doc-bloc"><label class="champ" style="min-width:0">📤 Envoyer : pour qui ?<select id="pour"><option value="">Choisir…</option><option value="moi">Moi-même</option>${collegues.map(c => `<option value="${c.id}">${EV.esc(c.nom)}</option>`).join('')}</select></label><button class="secondaire large" style="margin-top:8px" data-envoyer>Envoyer</button><p class="discret">Entre formateurs seulement, jamais à un client.</p></div>`
      : '<p class="discret">Envoi direct impossible sur cet appareil : enregistrez le PDF.</p>'}
    <button class="btn" data-fermer>Fermer</button></div></div>`;
  document.body.appendChild(g); let occupe = false;
  g.onclick = async ev => { if (ev.target.matches('[data-fermer]')) { g.remove(); setTimeout(() => fs.forEach(f => URL.revokeObjectURL(f.url)), 120000); return; }
    if (!ev.target.matches('[data-envoyer]') || occupe) return; const v = g.querySelector('#pour').value; if (!v) return EV.toast('Choisissez d\'abord pour qui.', 'err');
    occupe = true; let ids = [];
    const annuler = () => { ids.forEach(id => appel('ev_doc_envoi_annuler', { p_sortie: id }).catch(() => { })); };
    try { ids = await Promise.all(fs.map(f => appel('ev_doc_envoi', { p_version: f.id, p_pour: v === 'moi' ? null : v })));
      await navigator.share({ files: fs.map(f => f.file), title: fs[0].nom }); EV.toast('Envoi enregistré ✔');
    } catch (er) { annuler(); if (er.name === 'NotAllowedError') EV.toast('Touchez de nouveau « Envoyer ».', 'err'); else if (er.name !== 'AbortError') EV.erreur(er); } finally { occupe = false; } };
};

// ---------------- Admin : documents sortis par les formateurs ----------------
DOC.sorties = async () => {
  const r = await EV.db.from('ev_doc_sorties').select('*').order('le', { ascending: false }).limit(500);
  if (r.error) return EV.toast(/ev_doc_sorties/.test(r.error.message || '') ? 'Le fichier migration_v1100.sql n\'a pas encore été passé dans Supabase.' : r.error.message, 'err');
  const nomDoc = k => (DOC.TYPES.find(T => T.k === k) || { nom: k }).nom, g = document.createElement('div'); g.className = 'modale-fond';
  const lignes = q => r.data.filter(s => !q || `${s.formateur} ${s.test_nom} ${s.numero} ${nomDoc(s.doc)} ${s.pour}`.toLowerCase().includes(q)).map(s => { const d = new Date(s.le); return `<tr><td style="white-space:nowrap">${d.toLocaleDateString('fr-FR')} ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}</td><td>${EV.esc(s.formateur)}</td><td>${EV.esc(s.numero)} v${s.version}<br><span class="discret">${EV.esc(s.test_nom)} – ${nomDoc(s.doc)}</span></td><td>${s.action === 'envoye' ? '📤 Envoyé' : 'Ouvert'}</td><td>${EV.esc(s.pour)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="vide">Aucune sortie.</td></tr>';
  g.innerHTML = `<div class="modale" style="max-width:820px"><div class="rangee" style="justify-content:space-between"><h3>📋 Documents sortis par les formateurs</h3><button class="mini" data-x aria-label="Fermer">✕</button></div><p class="discret">« Pour » est déclaré par le formateur. Lignes effacées après 1 an.</p>
    <input type="text" placeholder="🔍 Formateur, test, FORM…" style="width:100%"><div class="defile" style="margin-top:8px"><table class="tab"><thead><tr><th>Date</th><th>Formateur</th><th>Document</th><th>Action</th><th>Pour</th></tr></thead><tbody>${lignes('')}</tbody></table></div></div>`;
  document.body.appendChild(g); g.querySelector('input').oninput = e => { g.querySelector('tbody').innerHTML = lignes(e.target.value.trim().toLowerCase()); }; g.querySelector('[data-x]').onclick = () => g.remove();
};
})();
