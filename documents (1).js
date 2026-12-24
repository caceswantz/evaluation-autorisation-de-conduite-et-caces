// ===== ÉVALUATIONS WANTZ — documents qualité (FORM) des tests théoriques CACES : export Word, versions, historique =====
// Chargé par admin.html seulement. Les fichiers Word sont fabriqués sur l'appareil, sans bibliothèque extérieure.
'use strict';
(() => {
const DOC = window.DOC = {};
DOC.TYPES = [
  { k: 'questionnaire', nom: 'Questionnaire', titre: 'QUESTIONNAIRE', fichier: 'Questionnaire', conseil: 'word' },
  { k: 'reponses', nom: 'Feuille de réponses', titre: 'FEUILLE DE RÉPONSES', fichier: 'Feuille de reponses', conseil: 'word' },
  { k: 'correction', nom: 'Grille de correction', titre: 'GRILLE DE CORRECTION', fichier: 'Grille de correction', conseil: 'word' }];
DOC.CENTRE = { nom: 'CENTRE DE FORMATION WANTZ', logo: null, g1: 'Centre de formation WANTZ', g2: "Route d'Aspach - 68700 CERNAY",
  m1: 'http://www.groupewantz.com', m2: 'manutention@groupewantz.com', d1: 'Tél : 03.89.75.88.07', d2: 'Fax : 03.89.39.89.25',
  mention: "La seule version valide est celle de l'intranet" };
DOC.INITIALES = 'OJ';   // initiales proposées par défaut (modifiables document par document)
DOC.possible = t => t.type === 'caces' && EV.estTheo(t.contenu_valide || t.contenu);
DOC.auj = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------------- Contenu : photo légère d'un test, empreintes, différences ----------------
DOC.photo = t => {
  const brut = t.contenu_valide || t.contenu, c = EV.normaliserTheo(brut), sansId = (brut.themes || []).some(th => (th.questions || []).some(q => !q.id));
  let n = 0;
  return { famille: t.famille || '', grille: ((t.nom || '').match(/\((grille[^)]*)\)/i) || [])[1] || '', seuil: c.seuil, seuil_theme: c.seuil_theme, minutes: c.chrono.actif ? c.chrono.minutes : null,
    themes: c.themes.map(th => ({ nom: th.nom, s: th.seuil == null ? c.seuil_theme : th.seuil,
      q: th.questions.map(q => { n++; const r = { id: sansId ? 'p' + n : q.id, t: q.texte, c: q.choix, b: q.bonne }; if (q.image) r.i = q.image;
        if (q.choix_images.some(Boolean)) r.ci = q.choix_images; return r; }) })) };
};
DOC.images = p => ((p && p.themes) || []).flatMap(th => th.q.flatMap(q => [q.i].concat(q.ci || []))).filter(Boolean);
const lesQ = p => p.themes.flatMap((th, ti) => th.q.map(q => Object.assign({ ti }, q)));
const regles = p => [p.famille, p.grille, p.seuil, p.themes.map(th => [th.nom, th.s, th.q.length])];
DOC.empreinte = (p, k) => JSON.stringify(k === 'questionnaire' ? [regles(p), p.minutes, lesQ(p).map(q => [q.t, q.c, q.i || 0, q.ci || 0])]
  : k === 'reponses' ? [regles(p), p.minutes, lesQ(p).map(q => q.c.length)] : [regles(p), lesQ(p).map(q => [q.b, q.c.length])]);
DOC.differences = (a, b, k) => {
  const A = lesQ(a), B = lesQ(b), num = (l, id) => l.findIndex(x => x.id === id) + 1, r = [];
  B.forEach((q, i) => { const o = A.find(x => x.id === q.id); if (!o) return r.push(`question ${i + 1} ajoutée`);
    const m = [];
    if (k === 'questionnaire') { if (o.t !== q.t) m.push('texte modifié'); if ((o.i || '') !== (q.i || '')) m.push(!o.i ? 'image ajoutée' : !q.i ? 'image retirée' : 'image remplacée');
      if (JSON.stringify([o.c, o.ci || 0]) !== JSON.stringify([q.c, q.ci || 0])) m.push('choix modifiés'); }
    if (k === 'correction' && o.b !== q.b) m.push('bonne réponse modifiée');
    if (m.length) r.push(`question ${i + 1} : ${m.join(', ')}`); });
  A.forEach(o => { if (!num(B, o.id)) r.push(`ancienne question ${num(A, o.id)} retirée`); });
  if (!r.length && A.some((o, i) => B[i] && B[i].id !== o.id)) r.push('ordre des questions modifié');
  if (a.seuil !== b.seuil || JSON.stringify(a.themes.map(t => t.s)) !== JSON.stringify(b.themes.map(t => t.s))) r.push('seuil de réussite modifié');
  if (k !== 'correction' && a.minutes !== b.minutes) r.push('durée modifiée');
  if (JSON.stringify(a.themes.map(t => t.nom)) !== JSON.stringify(b.themes.map(t => t.nom))) r.push('thèmes modifiés');
  if (a.famille !== b.famille || a.grille !== b.grille) r.push('titre modifié');
  const s = (r.length ? r : ['mise à jour']).join(' ; '); return s.charAt(0).toUpperCase() + s.slice(1);
};

// ---------------- Petit fabricant de ZIP (un .docx est un ZIP) ----------------
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
DOC.zip = fichiers => {
  const enc = new TextEncoder(), blocs = [], centre = []; let pos = 0, tc = 0;
  const d = new Date(), h = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), j = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  fichiers.forEach(([nom, data]) => { const n = enc.encode(nom), b = typeof data === 'string' ? enc.encode(data) : data, c = crc32(b);
    const e = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const u2 = x => { v.setUint16(o, x, true); o += 2; }, u4 = x => { v.setUint32(o, x, true); o += 4; };
      u4(sig); if (extra) u2(20); u2(20); u2(0x0800); u2(0); u2(h); u2(j); u4(c); u4(b.length); u4(b.length); u2(n.length); u2(0); if (extra) { u2(0); u2(0); u2(0); u4(0); u4(pos); } return new Uint8Array(v.buffer); };
    const ce = e(0x02014b50, true); centre.push(ce, n); tc += ce.length + n.length;
    const l = e(0x04034b50, false); blocs.push(l, n, b); pos += l.length + n.length + b.length; });
  const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true); f.setUint32(12, tc, true); f.setUint32(16, pos, true);
  return new Blob([...blocs, ...centre, new Uint8Array(f.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
};

// ---------------- Briques Word (XML) ----------------
const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LARG = 10466;
// morceau de texte : r('texte', { b, i, c: couleur, s: taille en points })
const r = (t, o = {}) => { const sym = /^[☐☒]$/.test(t);
  const pr = (sym ? '<w:rFonts w:ascii="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:eastAsia="Segoe UI Symbol" w:cs="Segoe UI Symbol"/>' : '') + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '')
    + (o.c ? `<w:color w:val="${o.c}"/>` : '') + `<w:sz w:val="${Math.round((o.s || 11) * 2)}"/><w:szCs w:val="${Math.round((o.s || 11) * 2)}"/>`;
  return String(t).split('\n').map((l, i) => `<w:r><w:rPr>${pr}</w:rPr>${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${x(l)}</w:t></w:r>`).join(''); };
const p = (runs, o = {}) => `<w:p><w:pPr>${o.keep ? '<w:keepNext/>' : ''}${o.saut ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="${Math.round((o.av || 0) * 20)}" w:after="${Math.round((o.ap || 0) * 20)}" w:line="${o.h ? Math.round(o.h * 20) : 240}" w:lineRule="${o.h ? 'exact' : 'auto'}"/>`
  + `${o.al ? `<w:jc w:val="${o.al}"/>` : ''}</w:pPr>${Array.isArray(runs) ? runs.join('') : runs}</w:p>`;
const esp = h => p(r('', { s: 1 }), { h });
const N = 'single:6:000000', G = 'single:4:999999';
// cellule : c(largeur, contenu, { span, fond, b: { top, left, bottom, right }, va })
const c = (w, contenu, o = {}) => { const b = o.b || {};
  const bd = ['top', 'left', 'bottom', 'right'].filter(k => b[k]).map(k => { const [v, s, col] = b[k].split(':'); return `<w:${k} w:val="${v}" w:sz="${s}" w:space="0" w:color="${col}"/>`; }).join('');
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span > 1 ? `<w:gridSpan w:val="${o.span}"/>` : ''}${bd ? `<w:tcBorders>${bd}</w:tcBorders>` : ''}${o.fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fond}"/>` : ''}<w:vAlign w:val="${o.va || 'center'}"/></w:tcPr>${contenu}</w:tc>`; };
const tr = (cells, h, exact) => `<w:tr><w:trPr><w:cantSplit/>${h ? `<w:trHeight w:val="${Math.round(h * 20)}" w:hRule="${exact ? 'exact' : 'atLeast'}"/>` : ''}</w:trPr>${cells.join('')}</w:tr>`;
const tab = (ws, lignes, marge = 70) => `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${marge}" w:type="dxa"/><w:right w:w="${marge}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${lignes.join('')}</w:tbl>`;
const TOUR = { top: N, left: N, bottom: N, right: N };
const cadre = lignes => tab([LARG], [tr([c(LARG, lignes.map(l => p(l, { av: 1, ap: 1 })).join(''), { b: TOUR })])]);
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
let NUM_IMG = 1;
const img = (rid, wpt, hpt, alt) => { const id = NUM_IMG++, cx = Math.round(wpt * 12700), cy = Math.round(hpt * 12700);
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}" descr="${x(alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Image ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };

// Lit une image (adresse ou donnée) → { u8, ext, w, h, cle } ; convertie en JPEG si Word ne connaît pas son format
DOC.lireImage = async url => {
  const rep = await fetch(url); if (!rep.ok) throw new Error('image ' + rep.status);
  let blob = await rep.blob(); const bmp = await createImageBitmap(blob), w = bmp.width, h = bmp.height;
  let u8 = new Uint8Array(await blob.arrayBuffer()), ext = u8[0] === 0xFF && u8[1] === 0xD8 ? 'jpeg' : u8[0] === 0x89 && u8[1] === 0x50 ? 'png' : null;
  if (!ext) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0);
    blob = await new Promise(f => cv.toBlob(f, 'image/jpeg', .9)); u8 = new Uint8Array(await blob.arrayBuffer()); ext = 'jpeg'; }
  return { u8, ext, w, h, cle: u8.length + '-' + crc32(u8) };
};

// ---------------- Mise en page des colonnes (feuille de réponses et correction) ----------------
// Hauteur, en lignes, d'une colonne allant de la question i à la question j (non comprise)
DOC.colonnes = (Q, nbTh) => {
  const n = Q.length, haut = (i, j) => { if (j <= i) return 0; let h = j - i; for (let t = Q[i].ti; t <= Q[j - 1].ti; t++) h += 2; for (let k = i; k < j; k++) if (k === n - 1 || Q[k + 1].ti !== Q[k].ti) h++; return h; };
  const deb = Q.map((q, i) => i === 0 || Q[i - 1].ti !== q.ti);
  const coupe = i => { if (i <= 0 || i >= n || deb[i]) return 0; let a = 1, b = 1; for (let k = i - 1; k > 0 && !deb[k]; k--) a++; for (let k = i + 1; k < n && !deb[k]; k++) b++; return a < 4 || b < 4 ? 900 : 100; };
  // petit test : une seule page, 2 colonnes
  let mieux = null;
  for (let i = 1; i <= n; i++) { const a = haut(0, i), b = haut(i, n); if (a > 23 || b > 23) continue; const s = coupe(i) + Math.max(a, b); if (!mieux || s < mieux.s) mieux = { s, v: [0, i, n] }; }
  if (mieux) return { pages: 1, bornes: mieux.v, haut };
  for (let i = 1; i < n; i++) { const a = haut(0, i); if (a > 36) break;
    for (let j = i + 1; j < n; j++) { const b = haut(i, j); if (b > 36) break;
      for (let k = Math.max(j + 1, 1); k <= n; k++) { const d = haut(j, k); if (d > 38) break; const e = haut(k, n); if (e > 38) continue;
        const s = coupe(i) + coupe(j) + coupe(k) + Math.max(a, b) * .5 + Math.max(d, e); if (!mieux || s < mieux.s) mieux = { s, v: [0, i, j, k, n] }; } } }
  if (mieux) return { pages: 2, bornes: mieux.v, haut };
  const v = [0]; while (v[v.length - 1] < n) { const i = v[v.length - 1]; let j = i + 1; while (j < n && haut(i, j + 1) <= 36) j++; v.push(j); }   // très long : on remplit à la suite
  if (v.length % 2 === 0) v.push(n);
  return { pages: (v.length - 1) / 2, bornes: v, haut };
};
const estVF = P => lesQ(P).every(q => q.c.length === 2 && q.c[0].trim().toLowerCase() === 'vrai' && q.c[1].trim().toLowerCase() === 'faux');
const mini = th => Math.ceil(th.q.length * (th.s || 0) / 100 - 1e-9);
const total = P => lesQ(P).length, miniTotal = P => Math.ceil(total(P) * P.seuil / 100 - 1e-9);
const texteReussite = P => `${miniTotal(P)} / ${total(P)} au total` + (P.themes.some(t => t.s) ? (P.themes.every(t => t.s === P.themes[0].s) ? ` et au moins ${P.themes[0].s} % des points dans chaque thème` : ' et le minimum de points dans chaque thème') : '');

DOC.grille = (P, i0, i1, i2, haut, dispo, cor) => {
  const Q = lesQ(P), vf = estVF(P), nc = Math.max(2, ...Q.map(q => q.c.length)), noms = vf ? ['Vrai', 'Faux'] : Array.from({ length: nc }, (_, k) => String.fromCharCode(65 + k));
  const wN = 700, wT = 850, wC = 1250, wR = 5083 - wN - wT - wC, wc = Math.floor(wR / nc), ws1 = [wN].concat(noms.map((_, k) => k === nc - 1 ? wR - wc * (nc - 1) : wc), [wC, wT]), ws = ws1.concat([300], ws1), nb = ws1.length;
  const col = (a, b) => { const l = [];
    for (let k = a; k < b; k++) { const q = Q[k], th = P.themes[q.ti], debut = k === 0 || Q[k - 1].ti !== q.ti;
      if (debut || k === a) { const lib = `Thème ${q.ti + 1} – ${th.nom}${debut ? '' : ' (suite)'}`; l.push([c(5083, p(r(lib, { b: 1, c: 'FFFFFF', s: Math.max(6.5, Math.min(9.5, Math.floor(9.5 * 54 / lib.length * 2) / 2)) })), { span: nb, fond: '000000', b: TOUR })]);
        l.push([''].concat(noms, cor ? ['', ''] : ['Correction', 'Points']).map((t, z) => c(ws1[z], p(r(t, { b: 1, s: z > nc ? 8 : 9 }), { al: 'center' }), { b: Object.assign({ bottom: G }, z === 0 ? { left: N } : {}, z === nb - 1 ? { right: N } : {}) }))); }
      const gris = Math.floor(k / 5) % 2 ? 'E4E4E4' : null;
      l.push([String(k + 1)].concat(noms.map((_, z) => z < q.c.length ? (cor && q.b === z ? '☒' : '☐') : ''), ['', cor ? '' : '……']).map((t, z) => c(ws1[z], p(r(t, { b: z === 0, s: z === 0 ? 11.5 : z === nb - 1 ? 10 : 12, c: z === nb - 1 ? '777777' : null }), { al: z === 0 ? 'right' : 'center' }),
        { fond: gris, b: Object.assign({ bottom: G }, z === 0 ? { left: N } : {}, z === nb - 1 ? { right: N } : {}, !cor && z === nb - 2 ? { left: G, right: G } : {}) })));
      if (k === Q.length - 1 || Q[k + 1].ti !== q.ti) { const g = ws1.slice(0, nc + 1).reduce((x1, y) => x1 + y, 0);
        l.push([c(g, p([r(`Total T${q.ti + 1} : `, { b: 1, s: 10.5 }), r(`${cor ? '' : '……… '}/ ${th.q.length}`, { s: 10.5 })]), { span: nc + 1, b: { top: N, left: N, bottom: N } }),
          c(5083 - g, p(r(th.s ? `minimum ${mini(th)}` : '', { s: 10 }), { al: 'right' }), { span: 2, b: { top: N, right: N, bottom: N } })]); } }
    return l; };
  const A = col(i0, i1), B = col(i1, i2), n = Math.max(A.length, B.length), h = Math.min(16, Math.floor(dispo / n * 10) / 10), vide = [c(5083, p(r('', { s: 2 })), { span: nb })];
  return tab(ws, Array.from({ length: n }, (_, k) => tr((A[k] || vide).concat([c(300, p(r('', { s: 2 })))], B[k] || vide), h, true)));
};

// ---------------- Corps des 3 documents ----------------
DOC.corpsQuestionnaire = async (P, media) => {
  const vf = estVF(P), lus = {}, ratees = []; let n = 0;
  for (const u of new Set(DOC.images(P))) { try { lus[u] = await DOC.lireImage(u); } catch (e) { lus[u] = null; ratees.push(u); } }
  const rid = o => media(o);
  let s = cadre([[r("N'écrivez rien sur ce questionnaire. ", { b: 1, s: 10.5 }), r('Répondez sur la feuille de réponses, en face du même numéro.', { s: 10.5 })],
    vf ? [r('Pour chaque phrase, dites si elle est ', { s: 10.5 }), r('vraie', { b: 1, s: 10.5 }), r(' ou ', { s: 10.5 }), r('fausse', { b: 1, s: 10.5 }), r('.', { s: 10.5 })] : [r('Une seule bonne réponse par question.', { s: 10.5 })],
    (P.minutes ? [r('Durée : ', { b: 1, s: 10.5 }), r(`${P.minutes} minutes.   `, { s: 10.5 })] : []).concat([r('Pour réussir : ', { b: 1, s: 10.5 }), r(texteReussite(P) + '.', { s: 10.5 })])]);
  const ws = [620, 2900, 1100, 4546, 1300], dessin = (o, lm, hm, kmax, alt) => { const k = Math.min(lm / o.w, hm / o.h, kmax); return img(rid(o), o.w * k, o.h * k, alt); };
  P.themes.forEach((th, ti) => { const l = [tr([c(LARG, p(r(`Thème ${ti + 1} – ${th.nom}  (${th.q.length} points)`, { b: 1, c: 'FFFFFF', s: 11.5 }), { keep: true }), { span: 5, fond: '000000' })], 20)];
    const rang = (q, o, larg, keep) => { const num = ++n, bas = { bottom: G };
      const txt = p(r(q.t.trim()), { av: 2, ap: 2, keep }) + (vf ? '' : q.c.map((t, z) => { const im = q.ci && q.ci[z] && lus[q.ci[z]]; return p([r(`${String.fromCharCode(65 + z)}.  ${t}`), im ? ' ' + dessin(im, 110, 60, .9, `Question ${num}, choix ${String.fromCharCode(65 + z)}`) : ''].join(''), { ap: 1, keep }); }).join(''));
      const cs = [c(620, p(r(String(num), { b: 1, s: 12 }), { al: 'right', keep }), { b: bas })], vfT = c(1300, p(r(vf ? 'Vrai ou Faux ?' : '', { s: 9, c: '444444' }), { al: 'right' }), { b: bas });
      if (o) cs.push(c(larg ? 4000 : 2900, p(dessin(o, larg ? 192 : 138, larg ? 200 : 110, .9, `Image de la question ${num}`), { al: 'center', av: 3, ap: 3 }), { span: larg ? 2 : 1, b: bas }), c(larg ? 4546 : 5646, txt, { span: larg ? 1 : 2, b: bas }));
      else if (q.i) cs.push(c(8546, p(r('[image introuvable]', { i: 1, s: 9 })) + txt, { span: 3, b: bas }));
      else cs.push(c(8546, txt, { span: 3, b: bas }));
      cs.push(vfT); return tr(cs, 27); };
    for (let i = 0; i < th.q.length;) { const q = th.q[i], o = q.i ? lus[q.i] : null; let j = i + 1;
      while (o && j < th.q.length && th.q[j].i && lus[th.q[j].i] && lus[th.q[j].i].cle === o.cle) j++;
      if (o && j - i > 1) { // même image pour plusieurs questions qui se suivent : une seule grande image au-dessus
        l.push(tr([c(LARG, p(r(`Image pour les questions ${n + 1} ${j - i === 2 ? 'et' : 'à'} ${n + j - i}`, { b: 1, s: 9 }), { keep: true, av: 3 }) + p(dessin(o, 480, 230, 1.3, `Image des questions ${n + 1} à ${n + j - i}`), { al: 'center', keep: true, ap: 3 }), { span: 5 })]));
        for (; i < j; i++) l.push(rang(Object.assign({}, th.q[i], { i: null }), null, false, i < j - 1)); }
      else { l.push(rang(q, o, !!o && (/abaque|plaque|tableau|courbe|charge/i.test(q.t) || /abaque|tableau/i.test(th.nom)) && o.w > 300, false)); i++; } }
    s += esp(8) + tab(ws, l); });
  return { xml: s + esp(2), ratees };
};
const boiteFin = P => { const s = 10.5, nT = P.themes.length, moit = LARG / 2;
  return tab([moit, moit], [tr([c(LARG, p([r('Réservé au testeur    ', { b: 1, s }), r(P.themes.map((_, k) => `T${k + 1} ……`).join(' + ') + '  =  ', { s }), r(`TOTAL : ……… / ${total(P)}`, { b: 1, s }), r(`  (minimum ${miniTotal(P)})`, { s })], { av: 3, ap: 3, keep: true })
    + p((P.themes.some(t => t.s) ? [r('Minimum atteint dans chaque thème :  '), r('☐'), r(' Oui   '), r('☐'), r(' Non          ')] : []).concat([r('☐'), r('  RÉUSSI     ', { b: 1 }), r('☐'), r('  NON RÉUSSI', { b: 1 })]), { ap: 3, keep: true }), { span: 2, b: { top: N, left: N, right: N } })]),
    tr(['Nom et signature du testeur :', 'Signature du candidat :'].map(t => c(moit, p(r(t, { s: 9.5 })), { va: 'top', b: TOUR })), 46)]); };
DOC.corpsReponses = P => {
  const Q = lesQ(P), vf = estVF(P), C = DOC.colonnes(Q), B = C.bornes, s = 10, wi = [1250, 3783, 200, 1550, 3683];
  let o = tab(wi, [['Nom :', 'Prénom :'], ['Entreprise :', 'Date du test :']].map(([a, b]) => tr([a, '', '', b, ''].map((t, k) => c(wi[k], p(r(t, { b: 1 })), { b: k === 2 ? {} : { bottom: N } })), 24))) + esp(8);
  o += cadre([[r('Une seule réponse par question. ', { b: 1, s }), r('Cochez avec une croix. ', { s }), r('Vérifiez que le numéro est le même que sur le questionnaire.', { b: 1, s })],
    [r("Vous changez d'avis ? ", { b: 1, s }), r(`Écrivez ${vf ? 'V ou F' : 'la bonne lettre'} dans la colonne « Correction ». Si cette colonne est remplie, c'est elle qui compte.`, { s })],
    (P.minutes ? [r('Durée : ', { b: 1, s }), r(`${P.minutes} minutes.   `, { s })] : []).concat([r('Pour réussir : ', { b: 1, s }), r(texteReussite(P) + '.', { s })])]) + esp(8);
  for (let g = 0; g < C.pages; g++) { const der = g === C.pages - 1;
    if (g) o += p(r('Candidat (nom et prénom) : ………………………………………………………', { b: 1 }), { ap: 5, saut: true });
    o += DOC.grille(P, B[2 * g], B[2 * g + 1], B[2 * g + 2], C.haut, g === 0 ? (der ? 365 : 490) : (der ? 515 : 600), false);
    o += der ? esp(7) + boiteFin(P) + esp(1) : p(r('Tournez la feuille : la suite est au verso →', { b: 1 }), { al: 'right', av: 4 }); }
  return o;
};
DOC.corpsCorrection = P => {
  const Q = lesQ(P), C = DOC.colonnes(Q), B = C.bornes, s = 10;
  let o = cadre([[r('Réservée au testeur, ne pas donner au candidat. ', { b: 1, s }), r('La case ', { s }), r('☒', { s }), r(' indique la bonne réponse. Les questions sont placées comme sur la feuille du candidat.', { s })],
    [r('Colonne « Correction » remplie par le candidat : ', { b: 1, s }), r("c'est elle qui compte. Une réponse vide, ou deux cases cochées sans correction, compte 0.", { s })]]) + esp(8);
  for (let g = 0; g < C.pages; g++) { if (g) o += p(r('', { s: 1 }), { saut: true, h: 1 });
    o += DOC.grille(P, B[2 * g], B[2 * g + 1], B[2 * g + 2], C.haut, 540, true); }
  return o + esp(8) + cadre([[r('Pour réussir : ', { b: 1 }), r(`au moins ${miniTotal(P)} / ${total(P)} au total${P.themes.some(t => t.s) ? ', et le minimum atteint dans chaque thème' : ''}.`)]]) + esp(1);
};

// ---------------- Assemblage du fichier Word ----------------
// e = { numero, version, date_version, initiales, titre }, centre = en-tête et pied de page
DOC.word = async (P, type, e, centre) => {
  const C = Object.assign({}, DOC.CENTRE, centre || {}), T = DOC.TYPES.find(t => t.k === type), medias = [], cles = {}; NUM_IMG = 1;
  const media = o => { if (!cles[o.cle]) { cles[o.cle] = 'rImg' + (medias.length + 1); medias.push(o); } return cles[o.cle]; };
  let ratees = [], corps;
  if (type === 'questionnaire') { const q = await DOC.corpsQuestionnaire(P, media); corps = q.xml; ratees = q.ratees; }
  else corps = type === 'reponses' ? DOC.corpsReponses(P) : DOC.corpsCorrection(P);
  let logo = null; try { logo = await DOC.lireImage(C.logo || 'logo-entete.jpg'); } catch (er) { }
  const wh = [1952, 5243, 1715, 1546], B = TOUR, k = logo ? Math.min(348.3 / logo.w, 43.6 / logo.h) : 0, champ = f => `<w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:instrText xml:space="preserve"> ${f} </w:instrText></w:r><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>`;
  const sous = T.titre + (P.grille ? ' – ' + P.grille : '');
  const entete = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>` + tab(wh, [
    tr([c(7195, p(logo ? img('rLogo', logo.w * k, logo.h * k, 'Logo') : r(''), { al: 'center' }), { span: 2, b: B }), c(3261, p(r(C.nom, { b: 1, i: 1, s: 15 }), { al: 'center' }), { span: 2, b: B })], 49.5),
    tr([c(1952, p(r(`${e.numero} / Version ${e.version}`, { s: 10 })) + p(r(EV.dateFr(e.date_version), { s: 10 })), { b: B }), c(6958, p(r(e.titre, { b: 1, i: 1, s: 18 }), { al: 'center' }) + p(r(sous, { b: 1, i: 1, s: 13 }), { al: 'center' }), { span: 2, b: B }),
      c(1546, p([r('Page ', { s: 10 }), champ('PAGE'), r(' sur ', { s: 10 }), champ('NUMPAGES')], { al: 'right' }) + p(r(e.initiales || '', { s: 10 }), { al: 'right' }), { b: B })])], 108) + p(r('', { s: 8 })) + '</w:hdr>';
  const pc = (w, a, b) => c(w, p(r(a, { s: 8 }), { al: 'center' }) + p(r(b, { s: 8 }), { al: 'center' }), { b: B });
  const pied = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>` + tab([3470, 3507, 3479], [tr([pc(3470, C.g1, C.g2), pc(3507, C.m1, C.m2), pc(3479, C.d1, C.d2)])], 108) + p(r(C.mention, { b: 1, i: 1, s: 8 }), { al: 'center' }) + '</w:ftr>';
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corps}<w:sectPr><w:headerReference w:type="default" r:id="rEnt"/><w:footerReference w:type="default" r:id="rPied"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1950" w:right="720" w:bottom="720" w:left="720" w:header="284" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', rel = l => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id, t, c1]) => `<Relationship Id="${id}" Type="${t}" Target="${c1}"/>`).join('')}</Relationships>`;
  const CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', F = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${CT}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}styles+xml"/><Override PartName="/word/settings.xml" ContentType="${CT}settings+xml"/><Override PartName="/word/header1.xml" ContentType="${CT}header+xml"/><Override PartName="/word/footer1.xml" ContentType="${CT}footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', rel([['rId1', R + '/officeDocument', 'word/document.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']])],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(`${e.numero} V${e.version} – ${e.titre} – ${sous}`)}</dc:title><dc:creator>${x(C.g1)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
    ['word/document.xml', doc],
    ['word/_rels/document.xml.rels', rel([['rSt', R + '/styles', 'styles.xml'], ['rSe', R + '/settings', 'settings.xml'], ['rEnt', R + '/header', 'header1.xml'], ['rPied', R + '/footer', 'footer1.xml']].concat(medias.map((m, i) => ['rImg' + (i + 1), R + '/image', `media/image${i + 1}.${m.ext}`])))],
    ['word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableauNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`],
    ['word/settings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${NS}><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/header1.xml', entete], ['word/footer1.xml', pied]];
  if (logo) { F.push(['word/_rels/header1.xml.rels', rel([['rLogo', R + '/image', `media/logo.${logo.ext}`]])], [`word/media/logo.${logo.ext}`, logo.u8]); }
  medias.forEach((m, i) => F.push([`word/media/image${i + 1}.${m.ext}`, m.u8]));
  return { blob: DOC.zip(F), nom: DOC.nomFichier(P, T, e), ratees };
};
DOC.nomFichier = (P, T, e) => `${e.numero} V${e.version} - ${P.famille} ${T.fichier}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '-').replace(/\s+/g, ' ').trim() + '.docx';

// =====================================================================
//  ÉCRANS (admin) : fenêtre « Documents », historique, en-tête et pied de page
// =====================================================================
const bd = r1 => { if (r1.error) { const m = r1.error.message || ''; throw new Error(/ev_doc_/.test(m) && /(find|exist|introuvable|inconnue)/i.test(m) ? 'Le fichier migration_v180.sql n\'a pas encore été passé dans Supabase.' : m); } return r1.data; };
const fenetre = (html, large) => { const f = document.createElement('div'); f.className = 'modale-fond'; f.innerHTML = `<div class="modale" ${large ? 'style="max-width:720px"' : ''}>${html}</div>`; document.body.appendChild(f); return f; };
DOC.lireFiche = async cle => { const l = bd(await EV.db.from('ev_doc_fiches').select('*').eq('cle', cle)); return (l[0] && l[0].valeur) || null; };
DOC.sauverFiche = async (cle, valeur) => bd(await EV.db.from('ev_doc_fiches').upsert({ cle, valeur, modifie_le: new Date().toISOString() }, { onConflict: 'cle' }));
DOC.titreParDefaut = t => `TEST THEORIQUE CACES® ${String(t.famille || '').replace(/^R(\d)/, 'R.$1')}`.trim();
DOC.telecharger = (blob, nom) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); };

DOC.ouvrir = async t => {
  let fiche, vers, centre; const P = DOC.photo(t), cle = String(t.id);
  const charger = async () => { [fiche, centre] = [await DOC.lireFiche(cle), await DOC.lireFiche('centre')];
    vers = bd(await EV.db.from('ev_doc_versions').select('*').eq('test_id', t.id)).sort((a, b) => b.version - a.version);
    fiche = Object.assign({ titre: DOC.titreParDefaut(t), docs: {} }, fiche || {});
    DOC.TYPES.forEach(T => { fiche.docs[T.k] = Object.assign({ numero: '', version: 1, date: DOC.auj() }, fiche.docs[T.k] || {}); if (!fiche.docs[T.k].initiales) fiche.docs[T.k].initiales = DOC.INITIALES; }); };
  try { await charger(); } catch (e) { return EV.erreur(e); }
  const der = k => vers.find(v => v.doc === k), change = k => { const d = der(k); return !!d && DOC.empreinte(d.contenu, k) !== DOC.empreinte(P, k); };
  // version que portera le prochain export : saisie à la main si elle diffère de la dernière exportée
  const etat = k => { const d = der(k), f = fiche.docs[k]; if (!d) return { e: 'neuf', lib: 'Jamais exporté', cl: '' };
    if (+f.version !== d.version) return { e: 'manuel', lib: `Sera exporté en version ${f.version}`, cl: 'att' };
    return change(k) ? { e: 'modifie', lib: `Modifié : passera en version ${d.version + 1}`, cl: 'att' } : { e: 'ajour', lib: 'À jour ✔', cl: 'ok' }; };
  const f = fenetre('', true), M = f.firstChild; let attente = Promise.resolve();
  const dessiner = () => { M.innerHTML = `<div class="rangee" style="justify-content:space-between"><h3>📄 Documents – ${EV.esc(t.nom)}</h3><button class="mini" data-fermer aria-label="Fermer">✕</button></div>
      <label class="champ petit">Titre dans l'en-tête<input type="text" data-titre value="${EV.esc(fiche.titre)}"></label>
      ${t.en_attente ? '<p class="discret">⏳ Ce test a des modifications à valider : c\'est la version validée qui est exportée.</p>' : ''}
      ${DOC.TYPES.map((T, i) => { const d = fiche.docs[T.k], s = etat(T.k); return `<div class="doc-bloc" data-doc="${T.k}"><div class="rangee" style="justify-content:space-between"><b>${i + 1}. ${T.nom}</b><span class="etiq ${s.cl}" data-etat>${s.lib}</span></div>
        <div class="doc-champs"><label class="champ petit">Numéro<input type="text" data-f="numero" value="${EV.esc(d.numero)}" placeholder="FORM-…"></label>
          <label class="champ petit">Version<input type="number" min="0" step="1" data-f="version" value="${EV.esc(d.version)}"></label>
          <label class="champ petit">Date<input type="date" data-f="date" value="${EV.esc(d.date)}"></label>
          <label class="champ petit">Initiales<input type="text" data-f="initiales" value="${EV.esc(d.initiales)}" placeholder="OJ"></label></div>
        <div class="rangee"><button class="secondaire" data-export="${T.k}">★ Word (conseillé)</button><button class="btn" data-histo="${T.k}">🕘 Historique</button></div></div>`; }).join('')}
      <div class="rangee" style="justify-content:space-between;margin-top:12px"><button class="lien" data-centre>⚙ En-tête et pied de page</button><button class="principal" data-export="tous">⬇ Exporter les 3</button></div>`; };
  const enregistrer = () => (attente = attente.catch(() => {}).then(() => DOC.sauverFiche(cle, fiche)));
  const lire = () => { fiche.titre = M.querySelector('[data-titre]').value.trim() || DOC.titreParDefaut(t);
    M.querySelectorAll('[data-doc]').forEach(b => { const d = fiche.docs[b.dataset.doc]; b.querySelectorAll('[data-f]').forEach(i => { d[i.dataset.f] = i.dataset.f === 'version' ? (i.value === '' ? '' : Math.max(0, Math.round(+i.value))) : i.value.trim(); }); }); };
  dessiner();
  M.addEventListener('change', async e => { if (!e.target.matches('[data-f],[data-titre]')) return; lire();
    M.querySelectorAll('[data-doc]').forEach(b => { const s = etat(b.dataset.doc), z = b.querySelector('[data-etat]'); z.textContent = s.lib; z.className = 'etiq ' + s.cl; });
    try { await enregistrer(); } catch (er) { EV.erreur(er); } });

  // Demande « nouvelle version » ou « garder la version » pour les documents modifiés
  const demander = ks => new Promise(fin => { const noms = ks.map(k => { const T = DOC.TYPES.find(y => y.k === k), d = der(k); return `<li><b>${T.nom}</b> (version ${d.version}) : ${EV.esc(DOC.differences(d.contenu, P, k))}</li>`; }).join('');
    const un = ks.length === 1 ? der(ks[0]) : null, g = fenetre(`<h3>Ce qui a changé</h3><ul class="doc-liste">${noms}</ul><label class="champ petit">Commentaire (facultatif)<input type="text" id="doc-com" maxlength="300"></label>
      <div class="rangee" style="margin-top:12px;flex-direction:column;align-items:stretch"><button class="principal" data-c="nouvelle">${un ? `Nouvelle version ${un.version + 1}` : 'Nouvelle version'}</button><button class="secondaire" data-c="garder">${un ? `Garder la version ${un.version}` : 'Garder les versions actuelles'} (faute de frappe)</button><button class="btn" data-c="">Annuler</button></div>`);
    g.onclick = ev => { const b = ev.target.closest('[data-c]'); if (!b) return; const com = g.querySelector('#doc-com').value.trim(); g.remove(); fin(b.dataset.c ? { choix: b.dataset.c, com } : null); }; });

  const exporter = async ks => {
    lire(); await enregistrer();
    for (const k of ks) { const d = fiche.docs[k], T = DOC.TYPES.find(y => y.k === k), l = der(k);
      if (!d.numero) throw new Error(`${T.nom} : remplissez d'abord le numéro (ex. FORM-60).`);
      if (d.version === '' || !d.date) throw new Error(`${T.nom} : remplissez la version et la date.`);
      if (l && +d.version !== l.version && vers.some(v => v.doc === k && v.version === +d.version)) throw new Error(`${T.nom} : la version ${d.version} existe déjà dans l'historique. Choisissez un autre numéro de version.`); }
    const mod = ks.filter(k => etat(k).e === 'modifie'); let rep = null;
    if (mod.length) { rep = await demander(mod); if (!rep) return; }
    // 1) on fabrique d'abord tous les fichiers ; 2) on n'enregistre les versions que si tout a réussi
    const prets = [];
    for (const k of ks) { const d = fiche.docs[k], l = der(k), s = etat(k).e, n = Object.assign({}, d, { version: +d.version }); let action = 'rien', chg = '';
      if (s === 'neuf') { action = 'creer'; chg = 'Version de départ'; }
      else if (s === 'manuel') { action = 'creer'; chg = change(k) ? DOC.differences(l.contenu, P, k) : 'Version changée à la main'; if (d.date === l.date_version) n.date = DOC.auj(); }
      else if (s === 'modifie' && rep.choix === 'nouvelle') { action = 'creer'; n.version = l.version + 1; n.date = DOC.auj(); chg = DOC.differences(l.contenu, P, k); }
      else if (s === 'modifie') { action = 'garder'; chg = [l.changements, `Corrigé le ${EV.dateFr(DOC.auj())} sans changer de version : ${DOC.differences(l.contenu, P, k)}${rep.com ? ' (' + rep.com + ')' : ''}`].filter(Boolean).join(' · '); }
      else if (d.numero !== l.numero || d.initiales !== l.initiales || d.date !== l.date_version || fiche.titre !== l.titre) action = 'entete';
      const w = await DOC.word(P, k, { numero: n.numero, version: n.version, date_version: n.date, initiales: n.initiales, titre: fiche.titre }, centre);
      prets.push({ k, l, n, action, chg, w, com: rep && s === 'modifie' ? rep.com : '' }); }
    for (const o of prets) { const e = { numero: o.n.numero, date_version: o.n.date, initiales: o.n.initiales, titre: fiche.titre };
      if (o.action === 'creer') bd(await EV.db.from('ev_doc_versions').insert(Object.assign(e, { test_id: t.id, test_nom: t.nom, doc: o.k, version: o.n.version, changements: o.chg, commentaire: o.com, contenu: P })));
      else if (o.action === 'garder') bd(await EV.db.from('ev_doc_versions').update(Object.assign(e, { changements: o.chg, contenu: P })).eq('id', o.l.id));
      else if (o.action === 'entete') bd(await EV.db.from('ev_doc_versions').update(e).eq('id', o.l.id));
      Object.assign(fiche.docs[o.k], { version: o.n.version, date: o.n.date }); }
    await enregistrer(); await charger(); dessiner();
    const rates = prets.reduce((a, o) => a + o.w.ratees.length, 0);
    for (const o of prets) { DOC.telecharger(o.w.blob, o.w.nom); if (prets.length > 1) await new Promise(z => setTimeout(z, 700)); }
    pret(prets.map(o => o.w), rates);
  };
  const pret = (l, rates) => { const g = fenetre(`<h3>✔ ${l.length > 1 ? 'Documents prêts' : 'Document prêt'}</h3>${rates ? `<p class="etiq att">⚠ ${rates} image(s) n'ont pas pu être chargées. Vérifiez la connexion, puis réexportez.</p>` : ''}
      <p class="discret">Le téléchargement a démarré. S'il n'est pas arrivé, touchez le nom du fichier.</p><div class="doc-prets">${l.map((w, i) => `<button class="btn" data-re="${i}">⬇ ${EV.esc(w.nom)}</button>`).join('')}</div><div class="rangee" style="margin-top:12px;justify-content:flex-end"><button class="principal" data-ok>OK</button></div>`);
    g.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.re) DOC.telecharger(l[+b.dataset.re].blob, l[+b.dataset.re].nom); else g.remove(); }; };

  const histo = k => { const T = DOC.TYPES.find(y => y.k === k), g = fenetre('', true), H = g.firstChild;
    const dess = () => { const l = vers.filter(v => v.doc === k); H.innerHTML = `<div class="rangee" style="justify-content:space-between"><h3>🕘 Historique – ${T.nom}</h3><button class="mini" data-x aria-label="Fermer">✕</button></div>
      ${l.length ? `<div class="defile"><table class="tab"><thead><tr><th>Version</th><th>Date</th><th>Ce qui a changé</th><th>Par</th><th></th></tr></thead><tbody>${l.map((v, i) => `<tr><td><b>${v.version}</b><br><span class="discret">${EV.esc(v.numero)}</span></td><td>${EV.dateFr(v.date_version)}</td>
        <td>${EV.esc(v.changements)}${v.commentaire ? `<br><i>${EV.esc(v.commentaire)}</i>` : ''}</td><td>${EV.esc(v.initiales)}</td><td><div class="rangee"><button class="btn" style="white-space:nowrap" data-v="${v.id}">⬇ Word</button>${i === 0 ? `<button class="mini danger" data-sv="${v.id}" title="Supprimer cette version">🗑</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="vide">Aucune version exportée pour l\'instant.</p>'}`; };
    dess();
    g.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.x !== undefined) return g.remove();
      const v = vers.find(y => String(y.id) === (b.dataset.v || b.dataset.sv)); if (!v) return;
      try { b.disabled = true;
        if (b.dataset.v) { const w = await DOC.word(v.contenu, k, v, centre); DOC.telecharger(w.blob, w.nom); EV.toast(w.ratees.length ? `${w.ratees.length} image(s) introuvable(s) dans cette version.` : 'Document exporté ✔', w.ratees.length ? 'err' : 'ok'); }
        else if (confirm(`Supprimer la version ${v.version} de l'historique ?\n\nÀ faire seulement si elle a été créée par erreur (essai…).`)) {
          bd(await EV.db.from('ev_doc_versions').delete().eq('id', v.id)); const av = vers.find(y => y.doc === k && y.id !== v.id);
          if (av) { Object.assign(fiche.docs[k], { version: av.version, date: av.date_version }); await enregistrer(); }
          await charger(); dessiner(); dess(); }
      } catch (er) { EV.erreur(er); } finally { b.disabled = false; } }; };

  const reglerCentre = () => { const C = Object.assign({}, DOC.CENTRE, centre || {}); let logo = C.logo;
    const ch = (k, l) => `<label class="champ petit">${l}<input type="text" data-k="${k}" value="${EV.esc(C[k])}"></label>`;
    const g = fenetre(`<h3>⚙ En-tête et pied de page</h3><p class="discret">Valable pour tous les documents exportés.</p>
      <div class="champ petit">Logo<div><img data-logo src="${EV.esc(logo || 'logo-entete.jpg')}" alt="Logo de l'en-tête" style="max-width:100%;max-height:60px"></div><input type="file" accept="image/*" data-fic></div>
      ${ch('nom', "Nom dans l'en-tête")}<div class="doc-deux">${ch('g1', 'Bas de page, à gauche')}${ch('g2', 'Adresse')}${ch('m1', 'Site internet')}${ch('m2', 'E-mail')}${ch('d1', 'Téléphone')}${ch('d2', 'Fax')}</div>${ch('mention', 'Phrase du bas de page')}
      <div class="rangee" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-non>Annuler</button><button class="principal" data-oui>💾 Enregistrer</button></div>`, true);
    g.querySelector('[data-fic]').onchange = async ev => { try { const bmp = await createImageBitmap(ev.target.files[0]), k = Math.min(1, 1200 / bmp.width), cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      const x2 = cv.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, cv.width, cv.height); x2.drawImage(bmp, 0, 0, cv.width, cv.height); logo = cv.toDataURL('image/jpeg', .9); g.querySelector('[data-logo]').src = logo; } catch (er) { EV.toast('Image illisible.', 'err'); } };
    g.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.non !== undefined) return g.remove();
      try { const v = { logo }; g.querySelectorAll('[data-k]').forEach(i => { v[i.dataset.k] = i.value.trim(); }); await DOC.sauverFiche('centre', v); centre = v; g.remove(); EV.toast('En-tête et pied de page enregistrés ✔'); } catch (er) { EV.erreur(er); } }; };

  let occupe = false;
  M.onclick = async e => { const b = e.target.closest('button'); if (!b || occupe) return;
    if (b.dataset.fermer !== undefined) { lire(); try { await enregistrer(); } catch (er) { EV.erreur(er); } return f.remove(); }
    if (b.dataset.histo) return histo(b.dataset.histo);
    if (b.dataset.centre !== undefined) return reglerCentre();
    if (b.dataset.export) { occupe = true; const lib = b.textContent; b.textContent = '⏳ Préparation…';
      try { await exporter(b.dataset.export === 'tous' ? DOC.TYPES.map(T => T.k) : [b.dataset.export]); } catch (er) { EV.erreur(er); } finally { occupe = false; if (b.isConnected) b.textContent = lib; } } };
};
})();
