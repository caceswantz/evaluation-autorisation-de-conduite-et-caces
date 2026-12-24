// =====================================================================
//  ÉVALUATIONS WANTZ — module TESTS THÉORIQUES (questionnaires)
//  Chargé après commun.js. La partie pratique (fonctions « …Prat ») n'est pas modifiée :
//  les fonctions ci-dessous choisissent seulement pratique ou théorie selon le contenu du test.
// =====================================================================

EV.estTheo = c => !!(c && c.nature === 'theorie');

// ---------- Aiguillage pratique / théorie ----------
EV.normaliser = (c, type) => EV.estTheo(c) ? EV.normaliserTheo(c) : EV.normaliserPrat(c, type);
EV.convertir = (c, versType) => EV.estTheo(c) ? EV.convertirTheo(c) : EV.convertirPrat(c, versType);
EV.totalPoints = c => EV.estTheo(c) ? EV.nbQuestions(c) : EV.totalPointsPrat(c);
EV.verifierContenu = (c, nom) => EV.estTheo(c) ? EV.verifierTheo(c, nom) : EV.verifierPrat(c, nom);
EV.calculer = (c, etat, type) => EV.estTheo(c) ? EV.calculerTheo(c, etat) : EV.calculerPrat(c, etat, type);
EV.Editeur = function (zone, opts) { return EV.estTheo(opts.test && opts.test.contenu) ? EV.EditeurTheo(zone, opts) : EV.EditeurPrat(zone, opts); };
EV.genererPDF = (ev, o) => EV.estTheo(ev.contenu) ? EV.genererPDFTheo(ev, o) : EV.genererPDFPrat(ev);
EV.unite = c => EV.estTheo(c) ? 'questions' : 'points';

// ---------- Modèle d'un questionnaire ----------
// contenu = { version, nature:'theorie', seuil, seuil_theme,
//   chrono:{ actif, minutes, bloquant, visible, sur_bilan },
//   themes:[ { id, nom, seuil (null = valeur du test), questions:[ { id, texte, image (adresse ou null), choix:[texte…], choix_images:[adresse ou null…], bonne:index } ] } ] }
EV.VF = ['Vrai', 'Faux'];
EV.nouvelleQuestion = () => ({ id: EV.uid(), texte: '', image: null, choix: EV.VF.slice(), choix_images: [null, null], bonne: null });
EV.nouveauContenuTheo = () => ({ version: 1, nature: 'theorie', seuil: 70, seuil_theme: 50, melanger: true,
  chrono: { actif: true, minutes: 60, bloquant: true, visible: true, sur_bilan: false },
  themes: [{ id: EV.uid(), nom: '', seuil: null, questions: [EV.nouvelleQuestion()] }] });

EV.normaliserTheo = c => {
  c = EV.clone(c || {});
  const ch = c.chrono || {};
  const r = { version: 1, nature: 'theorie', seuil: c.seuil == null ? 70 : EV.num(c.seuil), seuil_theme: c.seuil_theme == null ? 50 : EV.num(c.seuil_theme),
    melanger: c.melanger !== false,   // questions mélangées dans chaque thème (l'ordre des thèmes ne change pas)
    categories: EV.listeCats(c.categories),   // ex. ['1A','3','5'] : le formateur coche celles de sa formation au lancement
    max_questions: c.max_questions == null || c.max_questions === '' ? 25 : Math.max(1, EV.num(c.max_questions)),
    chrono: { actif: ch.actif !== false, minutes: ch.minutes == null ? 60 : Math.max(1, EV.num(ch.minutes)), bloquant: ch.bloquant !== false,
      visible: ch.visible !== false, sur_bilan: !!ch.sur_bilan },
    themes: (c.themes || []).map(th => ({ id: th.id || EV.uid(), nom: th.nom || '', seuil: (th.seuil === '' || th.seuil == null) ? null : EV.num(th.seuil),
      questions: (th.questions || []).map(q => {
        let choix = Array.isArray(q.choix) && q.choix.length ? q.choix.map(x => String(x ?? '')) : EV.VF.slice();
        let bonne = q.bonne;
        if (typeof bonne === 'string') { const i = choix.findIndex(x => x.trim().toLowerCase() === bonne.trim().toLowerCase()); bonne = i >= 0 ? i : (/^[0-9]+$/.test(bonne) ? +bonne : null); }
        if (typeof bonne === 'boolean') bonne = bonne ? 0 : 1;
        if (!(Number.isInteger(bonne) && bonne >= 0 && bonne < choix.length)) bonne = null;
        const ci = Array.isArray(q.choix_images) ? q.choix_images : [];
        return { id: q.id || EV.uid(), texte: q.texte || '', image: q.image ? String(q.image) : null, choix,
          choix_images: choix.map((x, i) => ci[i] ? String(ci[i]) : null), bonne, cats: EV.listeCats(q.cats), essentielle: !!q.essentielle };
      }) })) };
  if (c.papier) r.papier = true;   // test réservé à l'impression : jamais proposé aux formateurs
  if (Array.isArray(c.categories_choisies)) r.categories_choisies = EV.listeCats(c.categories_choisies);
  return r;
};
// ---------- Catégories (ex. R489 : 1A, 3, 5…) ----------
// Question sans catégorie = commune (toujours posée). Question avec catégories = posée si l'une d'elles est cochée au lancement.
EV.listeCats = l => { const r = []; (Array.isArray(l) ? l : String(l || '').split(/[,;]/)).forEach(x => { x = String(x ?? '').trim().toUpperCase(); if (x && !r.includes(x)) r.push(x); }); return r; };
EV.aCategories = c => !!(c && EV.estTheo(c) && Array.isArray(c.categories) && c.categories.length && !c.categories_choisies);
// Copie du questionnaire limitée aux catégories choisies : les questions communes, puis les « fondamentales » des catégories
// choisies (toujours posées, ex. abaques), puis les autres à tour de rôle et au hasard jusqu'au maximum c.max_questions
EV.contenuPourCategories = (c, choisies) => {
  c = EV.normaliserTheo(c); choisies = EV.listeCats(choisies).filter(x => c.categories.includes(x));
  const melange = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const toutes = c.themes.flatMap(th => th.questions);
  const communes = toutes.filter(q => !q.cats.length);
  const garde = new Set(communes.map(q => q.id));
  toutes.forEach(q => { if (q.essentielle && q.cats.some(k => choisies.includes(k))) garde.add(q.id); });
  const parCat = choisies.map(k => melange(toutes.filter(q => q.cats.length && q.cats.includes(k))));
  let place = Math.max(0, c.max_questions - garde.size), ajout = true;
  while (place > 0 && ajout) { ajout = false;
    for (const l of parCat) { while (l.length && garde.has(l[0].id)) l.shift(); if (l.length && place > 0) { garde.add(l.shift().id); place--; ajout = true; } } }
  c.themes = c.themes.map(th => Object.assign({}, th, { questions: th.questions.filter(q => garde.has(q.id)) })).filter(th => th.questions.length);
  c.categories_choisies = choisies;
  return c;
};
EV.resumeTaille = t => { const c = EV.normaliser(t.contenu, t.type);
  return EV.aCategories(c) ? `jusqu'à ${Math.min(c.max_questions, EV.nbQuestions(c))} questions · ${c.categories.length} catégories` : `${EV.fmt(EV.totalPoints(c))} ${EV.unite(c)}`; };
EV.nbPourCategories = (c, choisies) => EV.nbQuestions(EV.contenuPourCategories(c, choisies));
// Test prêt à lancer : nom complété (« – cat. 1A, 3 ») et questions des catégories choisies
EV.testPourCategories = (t, choisies) => { if (!EV.aCategories(t.contenu)) return t;
  const r = EV.clone(t); r.contenu = EV.contenuPourCategories(t.contenu, choisies);
  r.nom = t.nom + ' – cat. ' + r.contenu.categories_choisies.join(', '); return r; };
EV.convertirTheo = c => { const r = EV.normaliserTheo(c); r.themes.forEach(th => { th.id = EV.uid(); th.questions.forEach(q => q.id = EV.uid()); }); return r; };
EV.nbQuestions = c => (c.themes || []).reduce((a, th) => a + (th.questions || []).length, 0);
EV.verifierTheo = (c, nom) => {
  const pb = [];
  if (nom !== undefined && !String(nom).trim()) pb.push('Le nom du test est vide.');
  if (!c.themes.length) pb.push('Il faut au moins un thème.');
  if (!(c.seuil > 0 && c.seuil <= 100)) pb.push('Le seuil de réussite doit être entre 1 et 100 %.');
  if (c.chrono.actif && !(c.chrono.minutes >= 1)) pb.push('La durée du chrono doit être d\'au moins 1 minute.');
  let n = 0;
  c.themes.forEach((th, i) => {
    const nt = th.nom || ('Thème ' + (i + 1));
    if (!th.nom.trim()) pb.push(`Thème ${i + 1} : nom manquant.`);
    if (!th.questions.length) pb.push(`${nt} : aucune question.`);
    th.questions.forEach(q => { n++;
      if (!q.texte.trim()) pb.push(`Question ${n} : texte manquant.`);
      if (q.choix.length < 2 || q.choix.some((x, i) => !String(x).trim() && !q.choix_images[i])) pb.push(`Question ${n} : il faut au moins 2 réponses, toutes remplies (texte ou image).`);
      if (q.bonne == null) pb.push(`Question ${n} : bonne réponse non indiquée.`);
      q.cats.filter(k => !c.categories.includes(k)).forEach(k => pb.push(`Question ${n} : catégorie « ${k} » absente de la liste des catégories du test.`));
    });
  });
  return pb;
};

// ---------- Calcul ----------
// etat = { reponses:{ questionId: index }, debut, fin, duree, temps_depasse }
EV.etatTheoVide = () => ({ reponses: {}, debut: null, fin: null, duree: 0, temps_depasse: false });
EV.calculerTheo = (c, etat) => {
  etat = etat || EV.etatTheoVide();
  const rep = etat.reponses || {};
  const r = { theo: true, themes: [], total: 0, max: 0, raisons: [], elimine: false, reussi: false, pourcent: 0, questions: [], sans_reponse: 0 };
  let n = 0;
  c.themes.forEach(th => {
    const rt = { id: th.id, nom: th.nom, obtenu: 0, max: 0, neutralise: false, exercices: [] };
    th.questions.forEach(q => { n++;
      const choisi = rep[q.id]; const repondu = Number.isInteger(choisi);
      const juste = repondu && choisi === q.bonne;
      if (!repondu) r.sans_reponse++;
      rt.max++; if (juste) rt.obtenu++;
      r.questions.push({ num: n, theme: th.nom, texte: q.texte, image: q.image, choix: q.choix, choix_images: q.choix_images, choisi: repondu ? choisi : null, bonne: q.bonne, juste });
    });
    const s = th.seuil == null ? EV.num(c.seuil_theme) : EV.num(th.seuil);
    rt.pourcent = rt.max ? Math.round(rt.obtenu / rt.max * 1000) / 10 : 0;
    rt.seuil = s; rt.minimum = Math.round(rt.max * s) / 100;
    rt.ok = s <= 0 || rt.obtenu * 100 >= rt.max * s;
    if (!rt.ok) r.raisons.push(`Thème « ${th.nom} » : ${rt.obtenu} / ${rt.max} (minimum ${EV.fmt(rt.minimum)}).`);
    r.total += rt.obtenu; r.max += rt.max; r.themes.push(rt);
  });
  r.minimum = Math.round(r.max * EV.num(c.seuil)) / 100;
  r.pourcent = r.max ? Math.round(r.total / r.max * 1000) / 10 : 0;
  const ok = r.max > 0 && r.total * 100 >= r.max * EV.num(c.seuil);
  if (!ok) r.raisons.unshift(`Total ${r.total} / ${r.max} : minimum ${EV.fmt(r.minimum)} (${EV.fmt(c.seuil)} %).`);
  r.reussi = ok && r.raisons.length === 0;
  return r;
};

// =====================================================================
//  IMAGES (espace « ev-images » de Supabase, lecture publique)
// =====================================================================
EV.BUCKET_IMAGES = 'ev-images';
// Réduit la photo (1400 px maxi, JPEG) pour qu'elle s'affiche vite et prenne peu de place
EV.reduireImage = file => new Promise((ok, ko) => {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => { const m = 1400, s = Math.min(1, m / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url); cv.toBlob(b => b ? ok(b) : ko(new Error('Image illisible.')), 'image/jpeg', 0.82); };
  img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Ce fichier n\'est pas une image lisible.')); };
  img.src = url;
});
EV.envoyerImage = async file => {
  const blob = await EV.reduireImage(file);
  const nom = `${new Date().toISOString().slice(0, 10)}-${EV.uid()}.jpg`;
  const { error } = await EV.db.storage.from(EV.BUCKET_IMAGES).upload(nom, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('Envoi de l\'image impossible : ' + error.message);
  return EV.db.storage.from(EV.BUCKET_IMAGES).getPublicUrl(nom).data.publicUrl;
};
EV.choisirEtEnvoyerImage = () => new Promise(resolve => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return resolve(null);
    EV.toast('Envoi de l\'image…');
    try { const u = await EV.envoyerImage(f); EV.toast('Image ajoutée ✔'); resolve(u); } catch (e) { EV.erreur(e); resolve(null); } };
  inp.click();
});
EV.agrandirImage = url => {
  const f = document.createElement('div'); f.className = 'image-plein';
  f.innerHTML = `<img src="${EV.esc(url)}" alt=""><button class="principal">✖ Fermer</button>`;
  f.onclick = () => f.remove(); document.body.appendChild(f);
};
// Import : les images livrées dans le fichier (data:…) sont envoyées dans l'espace images, puis remplacées par leur adresse
EV.envoyerImagesDuContenu = async (c, suivi) => {
  const liste = []; (c.themes || []).forEach(th => (th.questions || []).forEach(q => {
    if (q.image && String(q.image).startsWith('data:')) liste.push([q, 'image', null]);
    (q.choix_images || []).forEach((x, k) => { if (x && String(x).startsWith('data:')) liste.push([q, 'choix_images', k]); }); }));
  let n = 0; const deja = {};   // une même image utilisée par plusieurs questions n'est envoyée qu'une fois
  for (const [q, champ, k] of liste) {
    const src = k == null ? q[champ] : q[champ][k], url = deja[src] || (deja[src] = await EV.envoyerImage(await (await fetch(src)).blob()));
    if (k == null) q[champ] = url; else q[champ][k] = url;
    n++; if (suivi) suivi(n, liste.length);
  }
  return liste.length;
};
EV.nbImagesAEnvoyer = c => EV.imagesDuContenu(c).filter(u => String(u).startsWith('data:')).length;
// Nom du fichier d'une image à partir de son adresse (pour le nettoyage)
EV.nomImage = url => { const m = String(url || '').match(/\/ev-images\/([^?#]+)/); return m ? decodeURIComponent(m[1]) : null; };
EV.imagesDuContenu = c => { const l = []; ((c && c.themes) || []).forEach(th => (th.questions || []).forEach(q => {
  if (q.image) l.push(q.image); (q.choix_images || []).forEach(x => x && l.push(x)); })); return l; };

// =====================================================================
//  ÉDITEUR DE QUESTIONNAIRE
// =====================================================================
EV.EditeurTheo = function (zone, opts) {
  const t = EV.clone(opts.test);
  t.type = t.type || 'autorisation';
  t.contenu = EV.normaliserTheo(t.contenu || EV.nouveauContenuTheo());
  const ro = !!opts.lectureSeule, dis = ro ? 'disabled' : '';
  const btn = (act, txt, titre, cls = 'mini') => ro ? '' : `<button type="button" class="${cls}" data-act="${act}" title="${titre}">${txt}</button>`;
  const estVF = q => q.choix.length === 2 && q.choix[0] === 'Vrai' && q.choix[1] === 'Faux';

  function rendre() {
    const c = t.contenu, ch = c.chrono;
    let num = 0;
    let h = `<div class="ed-entete carte">
      <label class="champ large">Nom du questionnaire<input data-f="nom" value="${EV.esc(t.nom || '')}" ${dis} placeholder="ex. CACES® R486 – Théorie"></label>
      <div class="ligne-champs">
        <label class="champ">Type<select data-f="type" ${opts.typeModifiable && !ro ? '' : 'disabled'}>
          <option value="autorisation" ${t.type === 'autorisation' ? 'selected' : ''}>Autorisation de conduite</option>
          ${opts.peutCaces || t.type === 'caces' ? `<option value="caces" ${t.type === 'caces' ? 'selected' : ''}>CACES®</option>` : ''}</select></label>
        <label class="champ">Famille<select data-f="famille" ${dis}><option value="">—</option>${EV.FAMILLES.map(f => `<option ${t.famille === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="champ petit">Catégorie / groupe<input data-f="categorie" value="${EV.esc(t.categorie || '')}" ${dis} placeholder="ex. Théorie"></label>
      </div>
      <div class="ligne-champs regles">
        <label class="champ petit">Seuil de réussite (%)<input type="number" min="1" max="100" step="0.5" data-c="seuil" value="${c.seuil}" ${dis}></label>
        <label class="champ petit">Minimum par thème (%)<input type="number" min="0" max="100" step="0.5" data-c="seuil_theme" value="${c.seuil_theme}" ${dis}><small>0 = pas de minimum</small></label>
      </div>
      <div class="ligne-champs regles">
        <label class="case"><input type="checkbox" data-ch="actif" ${ch.actif ? 'checked' : ''} ${dis}> ⏱ Chrono</label>
        <label class="champ mini-champ">Minutes<input type="number" min="1" step="1" data-ch="minutes" value="${ch.minutes}" ${dis || (ch.actif ? '' : 'disabled')}></label>
        <label class="case"><input type="checkbox" data-ch="bloquant" ${ch.bloquant ? 'checked' : ''} ${ch.actif ? dis : 'disabled'}> Fin automatique</label>
        <label class="case"><input type="checkbox" data-ch="visible" ${ch.visible ? 'checked' : ''} ${ch.actif ? dis : 'disabled'}> Visible du candidat</label>
        <label class="case"><input type="checkbox" data-ch="sur_bilan" ${ch.sur_bilan ? 'checked' : ''} ${ch.actif ? dis : 'disabled'}> Durée sur le bilan</label>
      </div>
      <div class="ligne-champs regles"><label class="case"><input type="checkbox" data-c="melanger" ${c.melanger ? 'checked' : ''} ${dis}> 🔀 Mélanger les questions dans chaque thème</label></div>
      <div class="ligne-champs regles">
        <label class="champ">🏷 Catégories (choisies au lancement)<input data-cats="liste" value="${EV.esc(c.categories.join(', '))}" ${dis} placeholder="vide = pas de catégories · ex. 1A, 3, 5"></label>
        ${c.categories.length ? `<label class="champ petit">Maximum de questions<input type="number" min="1" step="1" data-c="max_questions" value="${c.max_questions}" ${dis}></label>` : ''}
      </div>
      <div class="ed-total">Total : <b data-total>${EV.nbQuestions(c)}</b> questions (1 point chacune)</div></div>`;
    c.themes.forEach((th, ti) => {
      h += `<div class="carte ed-theme" data-ti="${ti}"><div class="ed-titre-theme"><span class="puce">Thème ${ti + 1}</span>
        <input class="gros" data-th="nom" value="${EV.esc(th.nom)}" ${dis} placeholder="Nom du thème">
        <label class="champ mini-champ">Min. %<input type="number" min="0" max="100" step="0.5" data-th="seuil" value="${th.seuil == null ? '' : th.seuil}" placeholder="${c.seuil_theme}" ${dis}></label>
        <span class="sous-total">${th.questions.length} q.</span>
        ${btn('th-haut', '↑', 'Monter')}${btn('th-bas', '↓', 'Descendre')}${btn('th-suppr', '🗑', 'Supprimer le thème', 'mini danger')}</div>`;
      th.questions.forEach((q, qi) => { num++;
        h += `<div class="ed-exo" data-qi="${qi}"><div class="ed-titre-exo"><span class="puce">Q${num}</span>
          <select data-q="genre" ${dis} style="max-width:180px;min-height:40px;border-radius:8px;border:1px solid #d1d5db">
            <option value="vf" ${estVF(q) ? 'selected' : ''}>Vrai / Faux</option><option value="choix" ${estVF(q) ? '' : 'selected'}>Choix multiples</option></select>
          <span style="flex:1"></span>${btn('q-haut', '↑', 'Monter')}${btn('q-bas', '↓', 'Descendre')}${btn('q-suppr', '🗑', 'Supprimer la question', 'mini danger')}</div>
          ${c.categories.length ? `<div class="ed-cats"><span class="discret">🏷 Catégories :</span>${c.categories.map(k => `<label class="case"><input type="checkbox" data-qcat="${EV.esc(k)}" ${q.cats.includes(k) ? 'checked' : ''} ${dis}> ${EV.esc(k)}</label>`).join('')}<span class="discret">${q.cats.length ? '' : '(aucune = question commune)'}</span>${q.cats.length ? `<label class="case" title="Toujours posée quand sa catégorie est choisie"><input type="checkbox" data-qess="1" ${q.essentielle ? 'checked' : ''} ${dis}> ⭐ Fondamentale</label>` : ''}</div>` : ''}
          <textarea rows="2" data-q="texte" ${dis} placeholder="Texte de la question" style="margin-top:6px">${EV.esc(q.texte)}</textarea>
          <div class="ed-img">${q.image ? `<img class="vignette" src="${EV.esc(q.image)}" alt="" data-zoom="${EV.esc(q.image)}">` : ''}
            ${btn('q-img', q.image ? '📷 Changer l\'image' : '📷 Ajouter une image', '', 'lien')}${q.image ? btn('q-img-suppr', '✖ Retirer l\'image', '', 'lien') : ''}</div>
          <div class="ed-choix">${q.choix.map((x, ci) => `<div class="ed-choix-ligne" data-ci="${ci}">
            <label class="case" title="Bonne réponse"><input type="radio" name="b-${q.id}" data-q="bonne" ${q.bonne === ci ? 'checked' : ''} ${dis}> ✔</label>
            <input data-q="choix" value="${EV.esc(x)}" ${dis || (estVF(q) ? 'readonly' : '')} placeholder="Réponse ${String.fromCharCode(65 + ci)}${estVF(q) ? '' : ' (texte ou image)'}">
            ${q.choix_images[ci] ? `<img class="vignette petite" src="${EV.esc(q.choix_images[ci])}" alt="" data-zoom="${EV.esc(q.choix_images[ci])}">` : ''}
            ${estVF(q) ? '' : (q.choix_images[ci] ? btn('c-img-suppr', '✖📷', 'Retirer l\'image de cette réponse') : btn('c-img', '📷', 'Image pour cette réponse'))}
            ${estVF(q) || q.choix.length <= 2 ? '' : btn('c-suppr', '✖', 'Retirer cette réponse', 'mini danger')}</div>`).join('')}
            ${estVF(q) || q.choix.length >= 6 ? '' : btn('c-ajout', '+ Ajouter une réponse', '', 'lien')}
            <div class="discret">Cochez ✔ la bonne réponse.</div></div></div>`;
      });
      h += `${btn('q-ajout', '+ Ajouter une question', '', 'secondaire')}</div>`;
    });
    h += btn('th-ajout', '+ Ajouter un thème', '', 'secondaire large');
    zone.innerHTML = h;
  }
  const pos = el => { const g = s => { const x = el.closest('[' + s + ']'); return x ? +x.getAttribute(s) : null; }; return { ti: g('data-ti'), qi: g('data-qi'), ci: g('data-ci') }; };
  const bouger = (a, i, d) => { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; };
  zone.addEventListener('input', e => {
    const el = e.target, p = pos(el), c = t.contenu, val = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.f) { if (el.dataset.f === 'type') { t.type = val; return; } t[el.dataset.f] = val; return; }
    if (el.dataset.cats) return;   // lu à la sortie du champ (change)
    if (el.dataset.qess) { c.themes[p.ti].questions[p.qi].essentielle = val; return; }
    if (el.dataset.qcat) { const q = c.themes[p.ti].questions[p.qi], k = el.dataset.qcat;
      q.cats = val ? EV.listeCats(q.cats.concat(k)).filter(x => c.categories.includes(x)) : q.cats.filter(x => x !== k); rendre(); return; }
    if (el.dataset.c) { c[el.dataset.c] = el.type === 'checkbox' ? val : EV.num(val); return; }
    if (el.dataset.ch) { c.chrono[el.dataset.ch] = el.type === 'checkbox' ? val : Math.max(1, EV.num(val)); if (el.dataset.ch === 'actif') rendre(); return; }
    const th = c.themes[p.ti];
    if (el.dataset.th) { th[el.dataset.th] = el.dataset.th === 'seuil' ? (val === '' ? null : EV.num(val)) : val; return; }
    const q = th.questions[p.qi];
    if (el.dataset.q === 'texte') q.texte = val;
    else if (el.dataset.q === 'choix') q.choix[p.ci] = val;
    else if (el.dataset.q === 'bonne') q.bonne = p.ci;
    else if (el.dataset.q === 'genre') { if (val === 'vf') { q.choix = EV.VF.slice(); q.choix_images = [null, null]; if (q.bonne > 1) q.bonne = null; } else if (estVF(q)) { q.choix = ['', '', '']; q.choix_images = [null, null, null]; q.bonne = null; } rendre(); }
  });
  zone.addEventListener('change', e => { const el = e.target; if (!el.dataset.cats) return;
    const c = t.contenu, l = EV.listeCats(el.value), retirees = c.categories.filter(k => !l.includes(k));
    const touchees = c.themes.reduce((a, th) => a + th.questions.filter(q => q.cats.some(k => retirees.includes(k))).length, 0);
    if (touchees && !confirm(`Retirer la catégorie ${retirees.join(', ')} ? ${touchees} question${touchees > 1 ? 's' : ''} la ${touchees > 1 ? 'portent' : 'porte'} : elle${touchees > 1 ? 's' : ''} n'y ser${touchees > 1 ? 'ont' : 'a'} plus rattachée${touchees > 1 ? 's' : ''}.`)) { el.value = c.categories.join(', '); return; }
    c.categories = l; c.themes.forEach(th => th.questions.forEach(q => q.cats = q.cats.filter(k => l.includes(k)))); rendre(); });
  zone.addEventListener('click', async e => {
    const z = e.target.closest('[data-zoom]'); if (z) { EV.agrandirImage(z.dataset.zoom); return; }
    const b = e.target.closest('[data-act]'); if (!b || ro) return;
    const p = pos(b), c = t.contenu, th = p.ti != null ? c.themes[p.ti] : null, q = th && p.qi != null ? th.questions[p.qi] : null;
    switch (b.dataset.act) {
      case 'th-ajout': c.themes.push({ id: EV.uid(), nom: '', seuil: null, questions: [EV.nouvelleQuestion()] }); break;
      case 'th-haut': bouger(c.themes, p.ti, -1); break;
      case 'th-bas': bouger(c.themes, p.ti, 1); break;
      case 'th-suppr': if (!confirm(`Supprimer le thème « ${th.nom || 'sans nom'} » et ses ${th.questions.length} questions ?`)) return; c.themes.splice(p.ti, 1); break;
      case 'q-ajout': th.questions.push(EV.nouvelleQuestion()); break;
      case 'q-haut': bouger(th.questions, p.qi, -1); break;
      case 'q-bas': bouger(th.questions, p.qi, 1); break;
      case 'q-suppr': if (!confirm('Supprimer cette question ?')) return; th.questions.splice(p.qi, 1); break;
      case 'c-ajout': q.choix.push(''); q.choix_images.push(null); break;
      case 'c-suppr': q.choix.splice(p.ci, 1); q.choix_images.splice(p.ci, 1); if (q.bonne === p.ci) q.bonne = null; else if (q.bonne > p.ci) q.bonne--; break;
      case 'q-img': case 'c-img': { const url = await EV.choisirEtEnvoyerImage(); if (!url) return;
        if (b.dataset.act === 'q-img') q.image = url; else q.choix_images[p.ci] = url; break; }
      case 'q-img-suppr': q.image = null; break;
      case 'c-img-suppr': q.choix_images[p.ci] = null; break;
      default: return;
    }
    rendre();
  });
  rendre();
  return { lire: () => { const r = EV.clone(t); r.nom = String(r.nom || '').trim(); r.contenu = EV.normaliserTheo(r.contenu); return r; },
    problemes: () => EV.verifierTheo(EV.normaliserTheo(t.contenu), t.nom) };
};

// =====================================================================
//  PDF DU BILAN THÉORIQUE (noir et blanc, logo Wantz en filigrane)
// =====================================================================
// ---------- Grille de réponses d'un questionnaire (réservée formateur) ----------
EV.genererGrillePDF = async t => {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
  const doc = await PDFDocument.create();
  const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
  const noir = rgb(0, 0, 0), gris = rgb(0.45, 0.45, 0.45), W = 595.28, H = 841.89, M = 36;
  const ok = {};
  const propre = (s, f) => Array.from(String(s ?? '').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[‐-‒−]/g, '-').replace(/→/g, '->').replace(/[  ]/g, ' ').replace(/[\r\n\t]/g, ' '))
    .map(ch => { const k = f.name + ch; if (!(k in ok)) { try { f.widthOfTextAtSize(ch, 10); ok[k] = true; } catch (e) { ok[k] = false; } } return ok[k] ? ch : '?'; }).join('');
  const coupe = (s, f, sz, max) => { s = propre(s, f); if (f.widthOfTextAtSize(s, sz) <= max) return s; while (s.length > 1 && f.widthOfTextAtSize(s + '...', sz) > max) s = s.slice(0, -1); return s.trimEnd() + '...'; };
  const c = EV.normaliserTheo(t.contenu), avecCats = c.categories.length > 0, nb = EV.nbQuestions(c);
  const col = avecCats ? [M, M + 26, M + 392, M + 460] : [M, M + 26, M + 440];   // N°, Question, Réponse, (Catégories)
  const titre = propre(t.nom, F), jour = EV.dateFr(EV.aujourdhui());
  let page, y; const pages = [];
  const entete = () => { page.drawRectangle({ x: M - 4, y: y - 8, width: W - 2 * M + 8, height: 18, color: rgb(0.88, 0.88, 0.88) });
    ['N°', 'Question', 'Réponse'].concat(avecCats ? ['Catégories'] : []).forEach((x, k) => page.drawText(x, { x: col[k], y: y - 3, size: 9, font: FB, color: noir })); y -= 22; };
  const nouvelle = () => { page = doc.addPage([W, H]); pages.push(page);
    const tx = 'WANTZ', sz = 120, lw = FB.widthOfTextAtSize(tx, sz), a = Math.PI / 6;
    page.drawText(tx, { x: W / 2 - (lw / 2 * Math.cos(a) - 0.35 * sz * Math.sin(a)), y: H / 2 - (lw / 2 * Math.sin(a) + 0.35 * sz * Math.cos(a)), size: sz, font: FB, color: rgb(0.5, 0.5, 0.5), opacity: 0.07, rotate: degrees(30) });
    y = H - M;
    if (pages.length === 1) {
      page.drawRectangle({ x: M - 4, y: y - 50, width: W - 2 * M + 8, height: 54, borderColor: noir, borderWidth: 1.2 });
      page.drawText('Centre de formation WANTZ', { x: M + 6, y: y - 14, size: 12, font: FB });
      page.drawText('GRILLE DE RÉPONSES', { x: M + 6, y: y - 29, size: 10, font: FB });
      page.drawText(coupe(`${t.nom} · ${nb} questions${avecCats ? ' · catégories ' + c.categories.join(', ') : ''}`, F, 9, W - 2 * M - 12), { x: M + 6, y: y - 42, size: 9, font: F });
      y -= 60; }
    page.drawRectangle({ x: M - 4, y: y - 14, width: W - 2 * M + 8, height: 18, color: noir });
    const b = 'RÉSERVÉ FORMATEUR - NE PAS REMETTRE AU CANDIDAT', bw = FB.widthOfTextAtSize(b, 10);
    page.drawText(b, { x: (W - bw) / 2, y: y - 9, size: 10, font: FB, color: rgb(1, 1, 1) }); y -= 26;
    entete(); };
  const place = h => { if (y - h < M + 20) nouvelle(); };
  nouvelle();
  let n = 0;
  c.themes.forEach(th => {
    place(40);
    page.drawRectangle({ x: M - 4, y: y - 6, width: W - 2 * M + 8, height: 16, color: rgb(0.95, 0.95, 0.95) });
    page.drawLine({ start: { x: M - 4, y: y + 10 }, end: { x: W - M + 4, y: y + 10 }, thickness: 1, color: noir });
    page.drawText(coupe(th.nom, FB, 9.5, W - 2 * M), { x: M, y: y - 2, size: 9.5, font: FB }); y -= 19;
    th.questions.forEach(q => { n++; place(16);
      const vf = q.choix.length === 2 && /^vrai$/i.test(q.choix[0]) && /^faux$/i.test(q.choix[1]);
      const rep = q.bonne == null ? '—' : vf ? q.choix[q.bonne].toUpperCase() : String.fromCharCode(65 + q.bonne) + ' - ' + (q.choix[q.bonne] || '');
      const img = q.image || (q.choix_images || []).some(Boolean);
      page.drawText(String(n), { x: col[0], y, size: 9, font: F });
      page.drawText(coupe((img ? '[image] ' : '') + q.texte, F, 8.5, col[2] - col[1] - 8), { x: col[1], y, size: 8.5, font: F });
      page.drawText(coupe(rep, FB, 9, (avecCats ? col[3] : W - M) - col[2] - 6), { x: col[2], y, size: 9, font: FB });
      if (avecCats) page.drawText(coupe((q.essentielle && q.cats.length ? '* ' : '') + (q.cats.length ? q.cats.join(', ') : 'commune'), F, 8.5, W - M - col[3]), { x: col[3], y, size: 8.5, font: F, color: q.cats.length ? noir : gris });
      page.drawLine({ start: { x: M - 4, y: y - 4 }, end: { x: W - M + 4, y: y - 4 }, thickness: 0.3, color: rgb(0.7, 0.7, 0.7) });
      y -= 14.5; });
    y -= 4; });
  if (avecCats) { place(16); page.drawText('* question fondamentale : toujours posée quand sa catégorie est choisie · « commune » : posée pour toutes les catégories', { x: M, y: y - 4, size: 7.5, font: F, color: gris }); }
  pages.forEach((p, i) => p.drawText(coupe(`Grille de réponses - ${titre} - page ${i + 1} / ${pages.length} - imprimée le ${jour}`, F, 7.5, W - 2 * M), { x: M, y: 18, size: 7.5, font: F, color: gris }));
  return await doc.save();
};
EV.ouvrirGrille = async t => {
  if (!EV.estTheo(t.contenu)) return EV.toast('La grille de réponses existe pour les questionnaires théoriques.', 'err');
  try { const b = await EV.genererGrillePDF(t);
    const f = new File([b], `GRILLE - ${EV.nomPropre(t.nom)}.pdf`, { type: 'application/pdf' }), u = URL.createObjectURL(f);
    const fond = document.createElement('div'); fond.className = 'modale-fond';
    fond.innerHTML = `<div class="modale"><h3>📄 Grille de réponses</h3><p class="etiq att">🔒 Réservée au formateur : ne pas remettre au candidat.</p>
      <div class="dossier-fichiers"><div class="dossier-f corr"><div><b>📄 GRILLE</b><div class="discret">${EV.esc(f.name)}</div></div>
      <a class="btn" href="${u}" target="_blank" rel="noopener">Ouvrir</a><a class="btn" href="${u}" download="${EV.esc(f.name)}">Télécharger</a></div></div>
      <div class="pile"><button class="secondaire" data-fermer>Fermer</button></div></div>`;
    document.body.appendChild(fond);
    fond.addEventListener('click', e => { if (e.target.matches('[data-fermer]') || e.target === fond) { fond.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } });
  } catch (e) { EV.erreur(e); }
};
EV.genererPDFTheo = async (ev, o) => {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
  const doc = await PDFDocument.create();
  const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
  const noir = rgb(0, 0, 0), gris = rgb(0.4, 0.4, 0.4), fond = rgb(0.9, 0.9, 0.9);
  const W = 595.28, H = 841.89, M = 36, LW = W - 2 * M;
  const ok = {};
  const propre = (s, font) => Array.from(String(s ?? '').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[‐-‒−]/g, '-').replace(/→/g, '->').replace(/[  ]/g, ' ').replace(/[\r\t]/g, ' '))
    .map(ch => { const k = font.name + ch; if (!(k in ok)) { try { font.widthOfTextAtSize(ch, 10); ok[k] = true; } catch (e) { ok[k] = false; } } return ok[k] ? ch : '?'; }).join('');
  const larg = (s, f, t) => f.widthOfTextAtSize(propre(s, f), t);
  const couper = (s, f, t, mw) => { const out = []; String(s ?? '').split('\n').forEach(par => { let cur = '';
    par.split(/\s+/).filter(Boolean).forEach(m => { const x = cur ? cur + ' ' + m : m; if (larg(x, f, t) <= mw) cur = x; else { if (cur) out.push(cur); cur = m; } }); out.push(cur); }); return out; };
  const logoBytes = await EV.chargerLogo(); let logo = null;
  if (logoBytes) { try { logo = await doc.embedPng(logoBytes); } catch (e) { try { logo = await doc.embedJpg(logoBytes); } catch (e2) { } } }
  let page, y; const pages = [];
  const nouvelle = () => { page = doc.addPage([W, H]); pages.push(page);
    if (logo) { const s = Math.min((W * 0.7) / logo.width, (H * 0.45) / logo.height); page.drawImage(logo, { x: (W - logo.width * s) / 2, y: (H - logo.height * s) / 2, width: logo.width * s, height: logo.height * s, opacity: 0.08 }); }
    else { const tx = 'WANTZ', sz = 120, lw = FB.widthOfTextAtSize(tx, sz), a = Math.PI / 6;
      page.drawText(tx, { x: W / 2 - (lw / 2 * Math.cos(a) - 0.35 * sz * Math.sin(a)), y: H / 2 - (lw / 2 * Math.sin(a) + 0.35 * sz * Math.cos(a)), size: sz, font: FB, color: rgb(0.5, 0.5, 0.5), opacity: 0.07, rotate: degrees(30) }); }
    y = H - M; };
  const texte = (s, x, yy, t = 10, f = F, c = noir) => page.drawText(propre(s, f), { x, y: yy, size: t, font: f, color: c });
  const place = h => { if (y - h < M + 24) nouvelle(); };
  const c = EV.normaliserTheo(ev.contenu), etat = ev.etat || {}, r = EV.calculerTheo(c, etat);

  nouvelle();
  page.drawRectangle({ x: M, y: y - 58, width: LW, height: 58, borderColor: noir, borderWidth: 1.2 });
  texte('Centre de formation WANTZ', M + 10, y - 18, 11, FB);
  texte((EV.TYPES[ev.test_type] || '').toUpperCase() + (o && o.correction ? ' — CORRECTION DU TEST THÉORIQUE (FORMATEUR)' : ' — BILAN D\'ÉVALUATION THÉORIQUE'), M + 10, y - 33, 10, FB);
  couper(ev.test_nom, F, 10, LW - 20).slice(0, 1).forEach(l => texte(l, M + 10, y - 48, 10));
  y -= 70;
  const info = [['Candidat', `${(ev.stagiaire_nom || '').toUpperCase()} ${ev.stagiaire_prenom || ''}`.trim()], ['Entreprise', ev.stagiaire_entreprise || '—'],
    ['Date du test', EV.dateFr(ev.date_test)], ['Testeur', `${ev.testeur?.prenom || ''} ${(ev.testeur?.nom || '').toUpperCase()}`.trim() + (ev.testeur?.entreprise ? ' — ' + ev.testeur.entreprise : '')]];
  if (c.chrono.actif && c.chrono.sur_bilan && etat.duree) info.push(['Durée du test', EV.duree(etat.duree) + (etat.temps_depasse ? ' (temps limite atteint)' : '')]);
  info.forEach(([k, v]) => { texte(k + ' :', M, y, 10, FB); texte(v, M + 120, y, 10); y -= 15; });
  y -= 4;
  page.drawRectangle({ x: M, y: y - 44, width: LW, height: 44, borderColor: noir, borderWidth: 2, color: r.reussi ? undefined : fond });
  texte(r.reussi ? 'RÉSULTAT : RÉUSSI' : 'RÉSULTAT : NON RÉUSSI', M + 12, y - 19, 15, FB);
  texte(`Total : ${r.total} / ${r.max} (${EV.fmt(r.pourcent)} %) — seuil de réussite : ${EV.fmt(c.seuil)} % (${EV.fmt(r.minimum)})` + (r.sans_reponse ? ` — ${r.sans_reponse} question(s) sans réponse` : ''), M + 12, y - 35, 9.5);
  y -= 56;
  if (r.raisons.length) { texte('Motif(s) :', M, y, 9.5, FB); y -= 13; r.raisons.forEach(m => couper('• ' + m, F, 9, LW - 10).forEach(l => { place(12); texte(l, M + 8, y, 9); y -= 12; })); y -= 4; }
  // Résultats par thème (tableau ; un thème insuffisant ressort en gras et encadré)
  place(40); texte('Résultats par thème', M, y, 11, FB); y -= 8;
  const col = [M + 6, M + LW * 0.50, M + LW * 0.63, M + LW * 0.74, M + LW * 0.84];
  const entete = () => { page.drawRectangle({ x: M, y: y - 16, width: LW, height: 16, color: fond });
    ['Thème', 'Bonnes rép.', '%', 'Minimum', 'Résultat'].forEach((h, k) => texte(h, col[k], y - 11.5, 8.5, FB)); y -= 16; };
  entete();
  r.themes.forEach(rt => {
    const nl = couper(rt.nom, rt.ok ? F : FB, 9.5, LW * 0.46), h = Math.max(20, nl.length * 11 + 9);
    if (y - h < M + 24) { nouvelle(); entete(); }
    if (rt.ok) page.drawLine({ start: { x: M, y: y - h }, end: { x: M + LW, y: y - h }, thickness: 0.5, color: gris });
    else page.drawRectangle({ x: M, y: y - h, width: LW, height: h, borderColor: noir, borderWidth: 2 });
    const f = rt.ok ? F : FB, yy = y - 13;
    nl.forEach((l, k) => texte(l, col[0], yy - k * 11, 9.5, f));
    texte(`${rt.obtenu} / ${rt.max}`, col[1], yy, 9.5, f);
    texte(`${EV.fmt(rt.pourcent)} %`, col[2], yy, 9.5, f);
    texte(rt.seuil > 0 ? `${EV.fmt(rt.seuil)} %` : '—', col[3], yy, 9.5, f);
    texte(rt.seuil <= 0 ? '—' : rt.ok ? 'OK' : 'INSUFFISANT', col[4], yy, 9.5, FB);
    y -= h; });
  y -= 16;
  // Correction : uniquement dans le PDF réservé au formateur
  if (o && o.correction) {
    place(60);
    page.drawRectangle({ x: M, y: y - 24, width: LW, height: 24, borderColor: noir, borderWidth: 1.5, color: fond });
    texte('CORRECTION — RÉSERVÉ AU FORMATEUR — NE PAS REMETTRE AU CANDIDAT', M + 10, y - 16, 10, FB); y -= 38;
    let th = null;
    // Images : chargées une seule fois chacune (une même image peut servir à plusieurs questions)
    const cacheImg = {};
    const imagePDF = async url => {
      if (!(url in cacheImg)) cacheImg[url] = (async () => {
        try { const rep = await fetch(url, { cache: 'no-store' }); if (!rep.ok) return null;
          const oct = new Uint8Array(await rep.arrayBuffer());
          const png = oct[0] === 0x89 && oct[1] === 0x50;
          return png ? await doc.embedPng(oct) : await doc.embedJpg(oct);
        } catch (e) { return null; } })();
      return cacheImg[url];
    };
    for (const q of r.questions) {
      if (q.theme !== th) { th = q.theme; place(40); texte(th, M, y, 10, FB); y -= 14; }
      const marque = q.juste ? 'JUSTE' : (q.choisi == null ? 'SANS RÉPONSE' : 'FAUX');
      const im = q.image ? await imagePDF(q.image) : null;
      const lignes = couper(`${q.num}. ${q.texte}` + (q.image && !im ? '  (avec image)' : ''), F, 8.5, LW - 90);
      const lib = k => (q.choix[k] && String(q.choix[k]).trim()) ? q.choix[k] : 'Réponse ' + String.fromCharCode(65 + k) + ' (image)';
      const repTxt = `Réponse : ${q.choisi == null ? 'sans réponse' : lib(q.choisi)}` + (q.juste ? '' : `   —   Attendu : ${q.bonne == null ? '?' : lib(q.bonne)}`);
      const sc = im ? Math.min((LW / 2) / im.width, 130 / im.height, 1) : 0, w = im ? im.width * sc : 0, h = im ? im.height * sc : 0;
      place(lignes.length * 10.5 + 12 + (im ? h + 12 : 0));
      lignes.forEach((l, k) => { texte(l, M + 4, y, 8.5);
        if (k === 0) {   // pastille : JUSTE en vert, FAUX en rouge, SANS RÉPONSE encadrée (le mot reste lisible en noir et blanc)
          const tw = larg(marque, FB, 8), bw = Math.max(tw + 12, 44), bx = M + LW - bw;
          const coul = q.juste ? rgb(0.09, 0.5, 0.24) : q.choisi == null ? null : rgb(0.78, 0.12, 0.12);
          if (coul) page.drawRectangle({ x: bx, y: y - 3.5, width: bw, height: 12.5, color: coul });
          else page.drawRectangle({ x: bx, y: y - 3.5, width: bw, height: 12.5, borderColor: noir, borderWidth: 1 });
          texte(marque, bx + (bw - tw) / 2, y, 8, FB, coul ? rgb(1, 1, 1) : noir);
        }
        y -= 10.5; });
      if (im) {   // image en petit sous la question (demi-largeur, 130 pt de haut maxi)
        y -= 2;
        page.drawImage(im, { x: M + 16, y: y - h, width: w, height: h });
        page.drawRectangle({ x: M + 16, y: y - h, width: w, height: h, borderColor: gris, borderWidth: 0.5 });
        y -= h + 10;
      }
      texte(repTxt, M + 16, y, 8, q.juste ? F : FB, q.juste ? gris : noir); y -= 12;
    }
    y -= 6;
  }
  // Signatures
  if (ev.observations) { const ls = couper(ev.observations, F, 9, LW - 12); place(22 + ls.length * 12); texte('Observations :', M, y, 10, FB); y -= 14; ls.forEach(l => { texte(l, M + 6, y, 9); y -= 12; }); y -= 6; }
  place(130); texte(`Fait le ${EV.dateFr(ev.date_test)}`, M, y, 9); y -= 14;
  const cadre = async (x, titre, img) => { page.drawRectangle({ x, y: y - 95, width: 230, height: 95, borderColor: noir, borderWidth: 1 }); texte(titre, x + 8, y - 13, 9, FB);
    if (img) { try { const im = await doc.embedPng(img); const s = Math.min(210 / im.width, 70 / im.height); page.drawImage(im, { x: x + 10, y: y - 90, width: im.width * s, height: im.height * s }); } catch (e) { } } };
  if (ev.signature_candidat) await cadre(M, 'Signature du candidat', ev.signature_candidat);
  await cadre(M + LW - 230, 'Signature du testeur', ev.testeur?.signature || null);
  pages.forEach((p, i) => p.drawText(propre(`${ev.test_nom} — ${(ev.stagiaire_nom || '').toUpperCase()} ${ev.stagiaire_prenom || ''} — page ${i + 1} / ${pages.length}`, F), { x: M, y: 18, size: 7.5, font: F, color: gris }));
  return await doc.save();
};

// ---------- Réponses du candidat (écran réservé au formateur) ----------
EV.voirReponses = ev => {
  const c = EV.normaliserTheo(ev.contenu), r = EV.calculerTheo(c, ev.etat || {});
  const f = document.createElement('div'); f.className = 'signature-plein reponses-plein';
  const lib = (q, k) => (q.choix[k] && String(q.choix[k]).trim()) ? EV.esc(q.choix[k]) : 'Réponse ' + String.fromCharCode(65 + k);
  const carte = q => `<div class="carte rq ${q.juste ? 'juste' : 'faux'}"><div class="rq-tete"><b>${q.num}.</b> ${EV.esc(q.texte)}
      <span class="etiq ${q.juste ? 'ok' : 'ko'}">${q.juste ? '✔ Juste' : q.choisi == null ? '— Sans réponse' : '✖ Faux'}</span></div>
    ${q.image ? `<img class="vignette" src="${EV.esc(q.image)}" alt="" data-zoom="${EV.esc(q.image)}" onerror="this.remove()">` : ''}
    <div class="rq-choix">${q.choix.map((x, k) => `<div class="rq-c ${k === q.bonne ? 'bonne' : ''} ${k === q.choisi ? 'choisi' : ''}">
      ${q.choix_images && q.choix_images[k] ? `<img class="vignette petite" src="${EV.esc(q.choix_images[k])}" alt="" data-zoom="${EV.esc(q.choix_images[k])}" onerror="this.remove()">` : ''}
      <span>${lib(q, k)}</span>${k === q.choisi ? '<span class="rq-m">◀ sa réponse</span>' : ''}${k === q.bonne ? '<span class="rq-m">✔ bonne réponse</span>' : ''}</div>`).join('')}</div></div>`;
  const rendre = seulErr => {
    let th = null, h = '';
    const bandeau = nom => { const rt = r.themes.find(t => t.nom === nom) || {};
      const res = rt.max ? `${rt.ok === false ? '✖' : '✔'} ${rt.obtenu} / ${rt.max} · ${EV.fmt(rt.pourcent)} %${rt.ok === false ? ' — insuffisant' : ''}` : '';
      return `<div class="theme-bandeau ${rt.ok === false ? 'ko' : ''}"><span>📘 ${EV.esc(String(nom).toUpperCase())}</span>${res ? `<span class="res">${res}</span>` : ''}</div>`; };
    r.questions.filter(q => !seulErr || !q.juste).forEach(q => { if (q.theme !== th) { th = q.theme; h += bandeau(th); } h += carte(q); });
    EV.$('#rq-liste', f).innerHTML = h || '<div class="carte vide">Aucune erreur 👍</div>';
  };
  f.innerHTML = `<div class="rangee" style="justify-content:space-between;align-items:center">
      <div><div class="sp-titre" style="text-align:left">🔍 Réponses de ${EV.esc(String(ev.stagiaire_nom || '').toUpperCase())} ${EV.esc(ev.stagiaire_prenom || '')}</div>
      <div class="discret">${EV.esc(ev.test_nom || '')} · ${r.total} / ${r.max} (${EV.fmt(r.pourcent)} %) · réservé au formateur</div></div>
      <button class="principal" data-a="fermer">✖ Fermer</button></div>
    <div class="rangee" style="margin:10px 0"><label class="case"><input type="checkbox" id="rq-err"> Afficher seulement les erreurs</label>
      <button class="btn" data-a="pdf">📄 PDF formateur (avec correction)</button></div>
    <div id="rq-liste"></div>`;
  document.body.appendChild(f);
  rendre(false);
  EV.$('#rq-err', f).onchange = e => rendre(e.target.checked);
  f.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]'); if (z) { EV.agrandirImage(z.dataset.zoom); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'fermer') f.remove();
    if (b.dataset.a === 'pdf') EV.actionsPDF(ev, { correction: true });
  });
};

// ---------- Choix de la nature d'un nouveau test ----------
EV.choisirNature = () => new Promise(resolve => {
  const fond = document.createElement('div'); fond.className = 'modale-fond';
  fond.innerHTML = `<div class="modale"><h3>Nouveau test</h3><div class="pile">
    <button class="principal" data-n="pratique">🚜 Test pratique (grille)</button>
    <button class="principal" data-n="theorie">📝 Test théorique (questionnaire)</button>
    <button class="secondaire" data-n="">Annuler</button></div></div>`;
  document.body.appendChild(fond);
  fond.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; fond.remove(); resolve(b.dataset.n || null); };
});

// ---------- Petite fenêtre de saisie du code formateur ----------
EV.demanderCode = (titre, codeAttendu) => new Promise(resolve => {
  const fond = document.createElement('div'); fond.className = 'modale-fond';
  fond.innerHTML = `<div class="modale"><h3>🔒 ${EV.esc(titre)}</h3><p class="discret">Code personnel du formateur (4 chiffres)</p>
    <div class="pile"><input class="code-input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••">
    <button class="principal" data-ok>Valider</button><button class="secondaire" data-non>Annuler</button></div></div>`;
  document.body.appendChild(fond);
  const inp = EV.$('input', fond); setTimeout(() => inp.focus(), 50);
  const fin = v => { fond.remove(); resolve(v); };
  const valider = () => { if (inp.value.trim() === String(codeAttendu).trim()) fin(true); else { inp.value = ''; EV.toast('Code incorrect.', 'err'); inp.focus(); } };
  EV.$('[data-ok]', fond).onclick = valider; EV.$('[data-non]', fond).onclick = () => fin(false);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') valider(); });
});

// =====================================================================
//  ORDRE DES QUESTIONS (mélange dans chaque thème, l'ordre des thèmes reste le même)
// =====================================================================
EV.ordreQuestions = c => {
  const melange = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return c.themes.flatMap(th => { const ids = th.questions.map(q => q.id); return c.melanger ? melange(ids) : ids; });
};

// =====================================================================
//  NOTICE AVANT LE TEST (même texte sur tablette, ordinateur et téléphone)
//  info = { nb, seuil, seuil_theme, chrono, themes:[{ nom, nb, seuil }] }
// =====================================================================
EV.infoNotice = c => ({ nb: EV.nbQuestions(c), seuil: c.seuil, seuil_theme: c.seuil_theme, chrono: c.chrono,
  themes: c.themes.map(th => ({ nom: th.nom, nb: th.questions.length, seuil: th.seuil == null ? EV.num(c.seuil_theme) : EV.num(th.seuil) })) });
EV.noticeHTML = (info, o = {}) => {
  const ch = info.chrono || {}, mini = Math.ceil(info.nb * EV.num(info.seuil) / 100 - 1e-9);
  const seuils = info.themes.map(t => t.seuil), tousPareils = seuils.every(s => s === seuils[0]);
  const themes = info.themes.map(t => `<li><b>${EV.esc(t.nom)}</b> : ${t.nb} question${t.nb > 1 ? 's' : ''}${t.seuil > 0 ? ` — au moins ${Math.ceil(t.nb * t.seuil / 100 - 1e-9)} bonne${Math.ceil(t.nb * t.seuil / 100 - 1e-9) > 1 ? 's' : ''} réponse${Math.ceil(t.nb * t.seuil / 100 - 1e-9) > 1 ? 's' : ''}` : ''}</li>`).join('');
  return `<div class="carte notice">
    <h2>📋 Avant de commencer${o.nom ? ' — ' + EV.esc(o.nom) : ''}</h2>
    <div class="notice-bloc"><div class="notice-titre">✔ Pour réussir</div><ul>
      <li>Le test contient <b>${info.nb} questions</b>.</li>
      <li>Il faut au moins <b>${EV.fmt(info.seuil)} % de bonnes réponses</b> au total, soit <b>${mini} sur ${info.nb}</b>.</li>
      ${seuils.some(s => s > 0) ? `<li>Et au moins <b>${tousPareils ? EV.fmt(seuils[0]) + ' %' : 'le minimum indiqué'}</b> dans <b>chaque thème</b> :</li>` : ''}
    </ul><ul class="notice-themes">${themes}</ul>
      ${ch.actif ? `<p>⏱ Durée : <b>${ch.minutes} minutes</b>${ch.bloquant ? ' — à la fin du temps, le test s\'arrête tout seul' : ''}.${ch.visible ? ' Le temps restant est affiché en haut de l\'écran.' : ''}</p>` : ''}
      <p>⚠ Une question <b>sans réponse compte 0</b>.</p></div>
    <div class="notice-bloc"><div class="notice-titre">✋ Comment répondre</div><ul>
      <li>Touchez la réponse choisie : elle est <b>encadrée avec ✔</b>.</li>
      <li>Vous changez d'avis ? Touchez une autre réponse.</li>
      <li><b>Suivante ▶</b> et <b>◀</b> pour avancer ou revenir. <b>▦</b> pour voir toutes les questions et aller directement à un numéro.</li>
      <li>Le bouton <b>✔ Terminer le test</b> apparaît quand vous avez répondu à toutes les questions.</li></ul>
      <div class="notice-exemple"><div class="notice-titre">Exemple — à essayer, ne compte pas</div>
        <div class="qcm-texte">Avant de conduire un engin, je vérifie son état.</div>
        <div class="qcm-choix vf"><button type="button" class="qcm-rep" data-ex="0"><span>Vrai</span></button><button type="button" class="qcm-rep" data-ex="1"><span>Faux</span></button></div></div></div>
    <div class="notice-bloc"><div class="notice-titre">🚫 Règles</div><ul>
      <li>Pas de documents, pas d'aide, pas de discussion avec les autres candidats.</li>
      ${o.telephone ? '<li>Ne quittez pas cette page pendant le test : <b>le formateur est prévenu</b>.</li>' : ''}
      <li>Une fois le test commencé, il est <b>interdit de quitter la salle</b> pendant toute la durée de l'épreuve.</li></ul></div>
    ${o.bouton === false ? '' : '<button class="principal large" data-pret>✔ J\'ai lu, je suis prêt</button>'}
  </div>`;
};
// L'exemple réagit comme une vraie question
EV.activerNotice = zone => zone.addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (!b) return;
  b.parentElement.querySelectorAll('[data-ex]').forEach(x => { const oui = x === b; x.classList.toggle('choisie', oui);
    const c = x.querySelector('.coche'); if (oui && !c) x.insertAdjacentHTML('beforeend', '<span class="coche">✔</span>'); if (!oui && c) c.remove(); }); });

// =====================================================================
//  DOSSIER À ENVOYER (ex. à Morgane) : 1 PDF des bilans + 1 PDF des corrections
// =====================================================================
EV.nomPropre = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _.-]/g, ' ').replace(/\s+/g, ' ').trim();
EV.fusionnerPDF = async (evs, correction, suivi, o) => {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const out = await PDFDocument.create(), FB = await out.embedFont(StandardFonts.HelveticaBold), FR = await out.embedFont(StandardFonts.Helvetica);
  const nomDe = ev => `${String(ev.stagiaire_nom || '').toUpperCase()} ${ev.stagiaire_prenom || ''}`.trim();
  const noteDe = ev => `${EV.fmt(+ev.total)} / ${EV.fmt(+ev.total_max)}`;
  const coupe = (t, f, sz, max) => { t = String(t || ''); while (t.length > 1 && f.widthOfTextAtSize(t, sz) > max) t = t.slice(0, -2) + '…'; return t; };
  const lignes = [];
  for (const ev of evs) {
    const src = await PDFDocument.load(await EV.genererPDF(ev, { correction }));
    const pages = await out.copyPages(src, src.getPageIndices());
    lignes.push({ ev, debut: out.getPageCount() });
    pages.forEach(p => { out.addPage(p);
      const { width: W, height: H } = p.getSize();
      if (correction) {   // bandeau noir sur CHAQUE page des corrections
        p.drawRectangle({ x: 0, y: H - 26, width: W, height: 26, color: rgb(0, 0, 0) });
        const tx = 'CORRECTION - RÉSERVÉ FORMATEUR - NE PAS REMETTRE AU CANDIDAT', tw = FB.widthOfTextAtSize(tx, 11);
        p.drawText(tx, { x: (W - tw) / 2, y: H - 17.5, size: 11, font: FB, color: rgb(1, 1, 1) });
      } });
    if (suivi) suivi(lignes.length, evs.length);
  }
  if (!correction && evs.length > 1 && o && o.session) {   // sommaire de SESSION : une ligne par candidat, une colonne par épreuve
    const W = 595.28, H = 841.89, M = 40, total = out.getPageCount();
    const ep = e => e.nature === 'theorie' ? 'Théorie' : 'Cat. ' + (o.catDe ? o.catDe(e) : '?');
    const cands = []; const parNom = {};
    lignes.forEach((l, i) => { const k = nomDe(l.ev); const fin = (i + 1 < lignes.length ? lignes[i + 1].debut : total) - 1;
      if (!parNom[k]) { parNom[k] = { nom: k, ent: l.ev.stagiaire_entreprise || '', debut: l.debut, fin, evs: [] }; cands.push(parNom[k]); }
      parNom[k].fin = Math.max(parNom[k].fin, fin); parNom[k].evs.push(l.ev); });
    const epreuves = [...new Set(evs.map(ep))].sort((a, b) => (a === 'Théorie' ? '0' : '1' + a.padStart(8)).localeCompare(b === 'Théorie' ? '0' : '1' + b.padStart(8)));
    const testeurDe = e => `${e.testeur?.prenom || ''} ${(e.testeur?.nom || '').toUpperCase()}`.trim() || e.formateur_nom || '—';
    const court = e => e.testeur?.nom ? (e.testeur.prenom ? e.testeur.prenom[0] + '. ' : '') + e.testeur.nom.toUpperCase() : testeurDe(e);
    const roles = {}; evs.forEach(e => { const t = testeurDe(e); (roles[t] = roles[t] || new Set()).add(e.nature === 'theorie' ? 'théorie' : 'cat. ' + (o.catDe ? o.catDe(e) : '?')); });
    const avecEnt = epreuves.length <= 3, PAR = 20, nbS = Math.ceil(cands.length / PAR);
    const xN = M, xC = M + 22, xE = M + 160, xP = W - M - 44, x0 = avecEnt ? M + 262 : M + 160, wEp = (xP - x0) / epreuves.length;
    const ok = cands.filter(c => c.evs.every(e => e.reussi)).length;
    for (let s = 0; s < nbS; s++) {
      const p = out.insertPage(s, [W, H]); let y = H - M;
      p.drawText('Centre de formation WANTZ', { x: M, y: y - 12, size: 12, font: FB }); y -= 34;
      p.drawText('DOSSIER DES BILANS - SESSION', { x: M, y, size: 18, font: FB }); y -= 20;
      if (o.titre) { p.drawText(coupe(o.titre, FB, 11, W - 2 * M), { x: M, y, size: 11, font: FB }); y -= 16; }
      const jf = o.fin ? new Date(o.fin + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long' }) + ' ' + EV.dateFr(o.fin) : '';
      p.drawText(`${jf ? 'Fin de formation : ' + jf + '  ·  ' : ''}${cands.length} candidat${cands.length > 1 ? 's' : ''}`, { x: M, y, size: 11, font: jf ? FB : FR }); y -= 16;
      p.drawText(coupe('Testeur' + (Object.keys(roles).length > 1 ? 's' : '') + ' : ' + Object.keys(roles).map(t => `${t} (${[...roles[t]].join(', ')})`).join(' · '), FR, 10.5, W - 2 * M), { x: M, y, size: 10.5, font: FR }); y -= 26;
      p.drawRectangle({ x: M - 4, y: y - 6, width: W - 2 * M + 8, height: 20, color: rgb(0, 0, 0) });
      const blanc = { size: 10, font: FB, color: rgb(1, 1, 1) };
      p.drawText('N°', Object.assign({ x: xN, y }, blanc)); p.drawText('Candidat', Object.assign({ x: xC, y }, blanc));
      if (avecEnt) p.drawText('Entreprise', Object.assign({ x: xE, y }, blanc));
      epreuves.forEach((t, k) => p.drawText(coupe(t, FB, 10, wEp - 4), Object.assign({ x: x0 + k * wEp, y }, blanc)));
      p.drawText('Pages', Object.assign({ x: xP, y }, blanc)); y -= 26;
      cands.slice(s * PAR, (s + 1) * PAR).forEach((c, k) => { const n = s * PAR + k + 1, ko = c.evs.some(e => !e.reussi);
        if (ko) p.drawRectangle({ x: M - 4, y: y - 17, width: W - 2 * M + 8, height: 32, borderColor: rgb(0, 0, 0), borderWidth: 1.5, color: rgb(0.88, 0.88, 0.88) });
        p.drawText(String(n), { x: xN, y, size: 10, font: FR });
        p.drawText(coupe(c.nom, FB, 10.5, (avecEnt ? xE : x0) - xC - 6), { x: xC, y, size: 10.5, font: FB });
        if (avecEnt) p.drawText(coupe(c.ent || '—', FR, 9.5, x0 - xE - 6), { x: xE, y, size: 9.5, font: FR });
        epreuves.forEach((t, j) => { const e = c.evs.find(v => ep(v) === t), x = x0 + j * wEp;
          if (!e) { p.drawText('—', { x, y, size: 10, font: FR }); return; }
          p.drawText(e.reussi ? 'RÉUSSI' : 'NON RÉUSSI', { x, y, size: 9, font: FB });
          p.drawText(coupe(e.nature === 'theorie' ? `${EV.fmt(+e.total)} / ${EV.fmt(+e.total_max)}` : court(e), FR, 7.5, wEp - 4), { x, y: y - 11, size: 7.5, font: FR, color: rgb(0.25, 0.25, 0.25) }); });
        p.drawText(c.debut + nbS + 1 === c.fin + nbS + 1 ? String(c.debut + nbS + 1) : `${c.debut + nbS + 1} à ${c.fin + nbS + 1}`, { x: xP, y, size: 9.5, font: FR });
        p.drawLine({ start: { x: M - 4, y: y - 18 }, end: { x: W - M + 4, y: y - 18 }, thickness: 0.4, color: rgb(0.6, 0.6, 0.6) });
        y -= 34; });
      if (s === nbS - 1) { y -= 6; p.drawText(`Résultat : ${ok} candidat${ok > 1 ? 's' : ''} réussi${ok > 1 ? 's' : ''} sur ${cands.length} · lignes grisées et encadrées : au moins un « NON RÉUSSI ».`, { x: M, y, size: 9.5, font: FR }); }
      if (nbS > 1) p.drawText(`Sommaire ${s + 1} / ${nbS}`, { x: M, y: 24, size: 8, font: FR });
    }
  } else if (!correction && evs.length > 1) {   // page « sommaire » au début : tous les candidats d'un coup d'œil
    const PAR = 24, nbS = Math.ceil(lignes.length / PAR), W = 595.28, H = 841.89, M = 40;
    const tests = [...new Set(evs.map(e => e.test_nom))], dates = [...new Set(evs.map(e => EV.dateFr(e.date_test)))];
    const ok = evs.filter(e => e.reussi).length;
    const testeurDe = e => `${e.testeur?.prenom || ''} ${(e.testeur?.nom || '').toUpperCase()}`.trim() || e.formateur_nom || '—';
    const testeurs = [...new Set(evs.map(testeurDe))], plusieurs = testeurs.length > 1;
    // N°, Candidat, Entreprise, Note, Résultat, Page (+ Testeur quand ils sont plusieurs)
    const col = plusieurs ? [M, M + 24, M + 165, M + 260, M + 310, M + 385, M + 488] : [M, M + 28, M + 215, M + 340, M + 405, M + 480];
    for (let s = 0; s < nbS; s++) {
      const p = out.insertPage(s, [W, H]); let y = H - M;
      p.drawText('Centre de formation WANTZ', { x: M, y: y - 12, size: 12, font: FB }); y -= 34;
      p.drawText('DOSSIER DES BILANS', { x: M, y, size: 18, font: FB }); y -= 20;
      p.drawText(coupe(tests.join(' / '), FR, 11, W - 2 * M), { x: M, y, size: 11, font: FR }); y -= 16;
      p.drawText(`${dates.join(', ')}  ·  ${evs.length} candidats  ·  ${ok} réussi${ok > 1 ? 's' : ''}  ·  ${evs.length - ok} non réussi${evs.length - ok > 1 ? 's' : ''}`, { x: M, y, size: 11, font: FR }); y -= 16;
      p.drawText(plusieurs ? 'Testeurs : ' + coupe(testeurs.join(', '), FR, 11, W - 2 * M - 70) : 'Testeur : ' + testeurs[0], { x: M, y, size: 11, font: FB }); y -= 26;
      p.drawRectangle({ x: M - 4, y: y - 6, width: W - 2 * M + 8, height: 20, color: rgb(0, 0, 0) });
      (plusieurs ? ['N°', 'Candidat', 'Entreprise', 'Note', 'Résultat', 'Testeur', 'Page'] : ['N°', 'Candidat', 'Entreprise', 'Note', 'Résultat', 'Page']).forEach((t, k) => p.drawText(t, { x: col[k], y, size: 10, font: FB, color: rgb(1, 1, 1) }));
      y -= 26;
      lignes.slice(s * PAR, (s + 1) * PAR).forEach((l, k) => { const n = s * PAR + k + 1, e = l.ev;
        if (!e.reussi) p.drawRectangle({ x: M - 4, y: y - 7, width: W - 2 * M + 8, height: 22, borderColor: rgb(0, 0, 0), borderWidth: 1.5, color: rgb(0.88, 0.88, 0.88) });
        p.drawText(String(n), { x: col[0], y, size: 10, font: FR });
        p.drawText(coupe(nomDe(e), FB, 11, col[2] - col[1] - 8), { x: col[1], y, size: 11, font: FB });
        p.drawText(coupe(e.stagiaire_entreprise || '—', FR, 10, col[3] - col[2] - 8), { x: col[2], y, size: 10, font: FR });
        p.drawText(noteDe(e), { x: col[3], y, size: 10, font: FR });
        p.drawText(e.reussi ? 'RÉUSSI' : 'NON RÉUSSI', { x: col[4], y, size: plusieurs ? 9 : 10, font: FB });
        if (plusieurs) p.drawText(coupe(e.testeur?.nom ? (e.testeur.prenom ? e.testeur.prenom[0] + '. ' : '') + e.testeur.nom.toUpperCase() : testeurDe(e), FR, 9, col[6] - col[5] - 6), { x: col[5], y, size: 9, font: FR });
        p.drawText(String(l.debut + 1 + nbS), { x: col[plusieurs ? 6 : 5], y, size: 10, font: FR });
        p.drawLine({ start: { x: M - 4, y: y - 8 }, end: { x: W - M + 4, y: y - 8 }, thickness: 0.4, color: rgb(0.6, 0.6, 0.6) });
        y -= 24; });
      if (nbS > 1) p.drawText(`Sommaire ${s + 1} / ${nbS}`, { x: M, y: 24, size: 8, font: FR });
    }
  }
  return await out.save();
};
// Dossier de séance : découpé par date de fin de formation (lue dans le Planning au moment où on l'ouvre,
// corrigeable à la main). o.fins(ids) → [{id, auto, manuel}] ; o.corriger(ids, date). Sans o : comme avant.
EV.jourCourt = d => { if (!d) return ''; const x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('fr-FR', { weekday: 'short' }) + ' ' + EV.dateFr(d).slice(0, 5); };
// o.session : dossier de session (théorie + pratique, plusieurs testeurs) → une ligne par candidat,
//   o.catDe(e) : épreuve d'un bilan (« Théorie », « A », « 3 »…), o.noter(paquets) : noter l'envoi, o.titreSession
EV.envoyerDossier = async (evs, titre, o) => {
  const xs = o && o.session ? { session: true, catDe: o.catDe, noter: o.noter, titreSession: o.titreSession } : {};
  if (!o || !o.fins || evs.length < 2 || evs.some(e => !e.id)) return EV.preparerDossier(evs, titre, o && o.session ? xs : undefined);
  const fond = document.createElement('div'); fond.className = 'modale-fond';
  fond.innerHTML = `<div class="modale"><h3>📂 Dossier de la ${o.session ? 'session' : 'séance'}</h3><p class="discret">Lecture des dates de fin de formation dans le Planning…</p></div>`;
  document.body.appendChild(fond);
  const nomDe = e => `${String(e.stagiaire_nom || '').toUpperCase()} ${e.stagiaire_prenom || ''}`.trim();
  const cands = {}; evs.forEach(e => (cands[nomDe(e)] = cands[nomDe(e)] || []).push(e));   // un candidat peut avoir plusieurs bilans
  let fins = {}, manuel = {};
  const lire = async () => { const r = await o.fins(evs.map(e => e.id)); const f = {}, m = {};
    (r || []).forEach(x => { f[x.id] = x.manuel || x.auto || null; m[x.id] = !!x.manuel; });
    fins = {}; manuel = {};
    Object.keys(cands).forEach(k => { const e = cands[k].find(x => m[x.id]) || cands[k].find(x => f[x.id]) || cands[k][0];   // date corrigée d'abord
      fins[k] = f[e.id] || null; manuel[k] = !!m[e.id]; }); };
  try { await lire(); } catch (er) { fond.remove(); return EV.preparerDossier(evs, titre, o.session ? xs : undefined); }   // pas encore installé / hors ligne : comme avant
  const groupes = () => { const g = {}; evs.forEach(e => { const k = fins[nomDe(e)] || ''; (g[k] = g[k] || []).push(e); });
    return Object.keys(g).sort((a, b) => (a || '9999').localeCompare(b || '9999')).map(k => ({ fin: k, evs: g[k], n: new Set(g[k].map(nomDe)).size })); };
  const tri = l => l.slice().sort((a, b) => (fins[a] || '9999').localeCompare(fins[b] || '9999') || a.localeCompare(b, 'fr'));   // par date de fin, puis alphabétique
  const nbC = Object.keys(cands).length;
  let edit = null;
  const rendre = () => { const gs = groupes();
    EV.$('.modale', fond).innerHTML = `<h3>📂 Dossier de la ${o.session ? 'session' : 'séance'} · ${nbC} candidats</h3>
      <p class="discret">Date de fin de formation lue dans le Planning. Touchez ✏ pour la corriger.</p>
      <div class="fins-liste">${tri(Object.keys(cands)).map((k, i) => `<div class="fin-ligne"><b>${EV.esc(k)}</b>
        ${edit === k ? `<span class="fin-edit"><input type="date" value="${fins[k] || ''}" data-date><button class="btn" data-ok="${i}">OK</button></span>`
          : `<span class="${fins[k] ? '' : 'etiq att'}">${fins[k] ? 'fin ' + EV.esc(EV.jourCourt(fins[k])) + (manuel[k] ? ' ✎' : '') : 'date de fin inconnue'}</span><button class="btn petit" data-edit="${i}" title="Corriger la date de fin">✏</button>`}</div>`).join('')}</div>
      <div class="pile">${gs.length > 1 ? `<button class="principal envoi-separe" data-g="separe">📤 Envoyer le dossier<span>${gs.length} PDF séparés : ${gs.map(g => EV.esc(g.fin ? 'fin ' + EV.jourCourt(g.fin) : 'date de fin inconnue') + ' (' + g.n + ')').join(' · ')}</span></button>
        <details class="autres-choix"><summary>Autres choix</summary><div class="pile">
          ${gs.map((g, i) => `<button class="secondaire" data-g="${i}">Seulement ${g.fin ? 'fin ' + EV.esc(EV.jourCourt(g.fin)) : 'date de fin inconnue'} (${g.n})</button>`).join('')}
          <button class="secondaire" data-g="tout">Tout dans un seul PDF (${nbC})</button></div></details>`
        : `<button class="principal" data-g="tout">📄 Préparer le dossier (${nbC})</button>`}
        <button class="secondaire" data-fermer>Fermer</button></div>`; };
  const gs0 = groupes();
  fond.addEventListener('click', async e => {
    if (e.target.matches('[data-fermer]') || e.target === fond) { fond.remove(); return; }
    const liste = tri(Object.keys(cands));
    const ed = e.target.closest('[data-edit]'); if (ed) { edit = liste[+ed.dataset.edit]; rendre(); const i = EV.$('[data-date]', fond); if (i) i.focus(); return; }
    const okb = e.target.closest('[data-ok]'); if (okb) { const d = EV.$('[data-date]', fond).value;
      if (!d) return EV.toast('Choisissez une date.', 'err');
      okb.disabled = true; try { await o.corriger(cands[liste[+okb.dataset.ok]].map(x => x.id), d); await lire(); edit = null; rendre(); EV.toast('Date de fin corrigée ✔'); } catch (er) { EV.erreur(er); okb.disabled = false; } return; }
    const g = e.target.closest('[data-g]'); if (!g) return;
    const gs = groupes(); fond.remove();
    if (g.dataset.g === 'separe') return EV.preparerDossier(evs, titre || 'evaluations', Object.assign({ lots: gs }, xs));
    const choix = g.dataset.g === 'tout' ? { fin: null, evs } : gs[+g.dataset.g];
    EV.preparerDossier(choix.evs, (titre || 'evaluations') + (choix.fin ? ' - fin ' + EV.dateFr(choix.fin).slice(0, 5).replace('/', '-') : (g.dataset.g === 'tout' ? '' : ' - fin inconnue')),
      Object.assign({ paquet: g.dataset.g === 'tout' ? '' : (choix.fin || 'inconnue') }, xs));
  });
  if (gs0.length === 1) {   // tous finissent le même jour (ou aucun n'est dans le Planning) : comme avant, avec un lien pour corriger
    fond.remove(); return EV.preparerDossier(evs, titre, Object.assign({ fin: gs0[0].fin, paquet: '', corriger: () => { document.body.appendChild(fond); rendre(); } }, xs)); }
  rendre();
};
// Envoi d'un dossier de SESSION (historique formateur ou admin).
// f.complets(ids) → bilans complets des collègues · f.corriger(ids, date) · f.noter(cle, paquets) · f.apres() : rafraîchir l'écran
EV.envoyerSession = async (SG, gn, f) => {
  const g = SG.groupes[gn]; if (!g) return;
  const miens = g.ids.filter(i => !SG.L[i].autre).map(i => SG.L[i]), autres = g.ids.filter(i => SG.L[i].autre).map(i => SG.L[i].id);
  let evs = miens;
  if (autres.length) { try { const c = await f.complets(autres); evs = miens.concat(c || []);
      if ((c || []).length < autres.length) EV.toast(`${autres.length - (c || []).length} bilan(s) d'un collègue n'ont pas pu être récupérés.`, 'err'); }
    catch (e) { EV.erreur(e); return; } }
  const nm = (g.manque || []).length, nf = (g.futur || []).length;
  if (nm + nf) { const l = (g.manque || []).concat((g.futur || []).map(x => x + ' (prévu plus tard)'));
    if (!confirm(`Le dossier n'est pas complet : il manque ${nm + nf} bilan${nm + nf > 1 ? 's' : ''}${nf ? ` (dont ${nf} prévu${nf > 1 ? 's' : ''} plus tard)` : ''}.\n\n${l.slice(0, 12).join('\n')}${l.length > 12 ? '\n…' : ''}\n\nEnvoyer quand même ?`)) return; }
  const envois = (SG.S.envois || []).filter(v => v.cle === g.cle);
  if (envois.length) { const v = envois[envois.length - 1], d = new Date(v.envoye_le);
    if (!confirm(`Ce dossier a déjà été envoyé par ${v.envoye_par}${isNaN(d) ? '' : ' le ' + d.toLocaleDateString('fr-FR') + ' à ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0')}.\n\nLe renvoyer quand même ?`)) return; }
  const rows = g.ids.map(i => SG.sess[SG.L[i].id]).filter(Boolean), fam = [...new Set(rows.map(r => r.famille))].join(', ');
  const types = [...new Set(evs.map(e => e.test_type === 'caces' ? 'CACES®' : 'Autorisation de conduite'))].join(' / ');
  const debut = rows.map(r => r.debut).sort()[0];
  EV.envoyerDossier(evs, 'session ' + fam, { session: true, titreSession: `Session ${fam} · ${types}${debut ? ' · début le ' + EV.dateFr(debut) : ''}`,
    catDe: e => EV.catDeEval(e, SG.sess[e.id]),
    fins: async ids => ids.map(id => { const e = evs.find(x => x.id === id) || {}, r = SG.sess[id]; return { id, manuel: e.fin_formation || null, auto: r ? r.fin : null }; }),
    corriger: async (ids, d) => { await f.corriger(ids, d); ids.forEach(id => { const e = evs.find(x => x.id === id); if (e) e.fin_formation = d; }); },
    noter: async paquets => { await f.noter(g.cle, paquets); if (f.apres) setTimeout(f.apres, 300); } });
};
// x.fin : tous finissent le même jour (lien « corriger ») · x.lots : [{ evs, fin }] → BILANS et CORRECTIONS séparés par date de fin
EV.preparerDossier = async (evs, titre, x) => {
  if (!evs.length) return EV.toast('Aucune évaluation choisie.', 'err');
  const rang = e => !x || !x.session ? '' : (e.nature === 'theorie' ? '0' : '1' + String(x.catDe ? x.catDe(e) : '').padStart(4, ' '));   // session : théorie, puis catégories
  const alpha = l => l.slice().sort((a, b) => (String(a.stagiaire_nom).toUpperCase() + ' ' + a.stagiaire_prenom).localeCompare(String(b.stagiaire_nom).toUpperCase() + ' ' + b.stagiaire_prenom, 'fr') || rang(a).localeCompare(rang(b)));   // ordre alphabétique
  evs = alpha(evs);
  const lots = x && x.lots ? x.lots.map(l => ({ evs: alpha(l.evs), fin: l.fin })) : [{ evs, fin: undefined }];
  const nonSignes = evs.filter(e => e.a_signer).length;
  const fond = document.createElement('div'); fond.className = 'modale-fond';
  fond.innerHTML = `<div class="modale"><h3>📤 Dossier à envoyer</h3><p class="discret" id="dos-etat">Préparation des PDF…</p></div>`;
  document.body.appendChild(fond);
  const etat = t => { const z = EV.$('#dos-etat', fond); if (z) z.textContent = t; };
  const bilans = [], corr = [];   // { file, label }
  try {
    const jour = EV.dateFr(EV.aujourdhui()).replace(/\//g, '-'), base = EV.nomPropre(titre || 'evaluations');
    for (const [k, l] of lots.entries()) {
      const suf = l.fin === undefined ? '' : l.fin ? ' - fin ' + EV.dateFr(l.fin).slice(0, 5).replace('/', '-') : ' - fin inconnue';
      const lib = l.fin === undefined ? '' : ` – ${l.fin ? 'fin ' + EV.jourCourt(l.fin) : 'date de fin inconnue'} (${l.evs.length})`;
      const pre = lots.length > 1 ? `Paquet ${k + 1} / ${lots.length} – ` : '';
      const b = await EV.fusionnerPDF(l.evs, false, (i, n) => etat(`${pre}Bilans : ${i} / ${n}…`), x && x.session ? { session: true, catDe: x.catDe, fin: l.fin === undefined ? x.fin : l.fin, titre: x.titreSession } : undefined);
      bilans.push({ file: new File([b], `BILANS - ${base}${suf} - ${jour}.pdf`, { type: 'application/pdf' }), label: '📄 BILANS' + lib });
      const theo = l.evs.filter(e => EV.estTheo(e.contenu));
      if (theo.length) { const c = await EV.fusionnerPDF(theo, true, (i, n) => etat(`${pre}Corrections : ${i} / ${n}…`));
        corr.push({ file: new File([c], `CORRECTIONS - ${base}${suf} - ${jour}.pdf`, { type: 'application/pdf' }), label: '🔒 CORRECTIONS' + lib }); }
    }
  } catch (e) { fond.remove(); EV.erreur(e); return; }
  const liste = bilans.map(f => Object.assign(f, { corr: false })).concat(corr.map(f => Object.assign(f, { corr: true })));
  const fichiers = liste.map(f => f.file), urls = fichiers.map(f => URL.createObjectURL(f));
  const partage = navigator.canShare && navigator.canShare({ files: fichiers });
  EV.$('.modale', fond).innerHTML = `<h3>📤 Dossier prêt (${evs.length} évaluation${evs.length > 1 ? 's' : ''}${lots.length > 1 ? ', ' + lots.length + ' dates de fin' : ''})</h3>
    ${x && 'fin' in x ? `<p class="discret">Fin de formation : ${x.fin ? EV.esc(EV.jourCourt(x.fin)) + ' pour tous' : 'inconnue (candidats non trouvés dans le Planning)'} · <a href="#" data-corr-fins>✏ ${x.fin ? 'corriger' : 'indiquer'}</a></p>` : ''}
    ${nonSignes ? `<p class="etiq att">✍ ${nonSignes} bilan${nonSignes > 1 ? 's' : ''} pas encore signé${nonSignes > 1 ? 's' : ''} par le testeur</p>` : ''}
    <div class="dossier-fichiers">${liste.map((f, i) => `<div class="dossier-f ${f.corr ? 'corr' : ''}"><div><b>${EV.esc(f.label)}</b><div class="discret">${EV.esc(f.file.name)}</div></div>
      <a class="btn" href="${urls[i]}" target="_blank" rel="noopener">Ouvrir</a><a class="btn" href="${urls[i]}" download="${EV.esc(f.file.name)}">Télécharger</a></div>`).join('')}</div>
    <div class="pile">${partage ? '<button class="principal" data-partager>📤 Envoyer les ' + fichiers.length + ' PDF (mail, Drive…)</button>' : ''}
      ${x && x.noter ? '<button class="btn" data-noter>✔ Marquer comme envoyé</button><p class="discret" style="margin:0">Après un envoi par « Envoyer », c\'est noté tout seul. Si vous l\'envoyez autrement (téléchargement), touchez « Marquer comme envoyé ».</p>' : ''}
      <button class="secondaire" data-fermer>Fermer</button></div>`;
  const paquets = x && x.lots ? lots.map(l => l.fin || 'inconnue') : [x && x.paquet !== undefined ? x.paquet : ''];
  const noter = async () => { if (!x || !x.noter) return; try { await x.noter(paquets); EV.toast('Envoi noté ✔ : les autres testeurs le verront.'); const b = EV.$('[data-noter]', fond); if (b) { b.disabled = true; b.textContent = '✔ Envoi noté'; } } catch (er) { EV.erreur(er); } };
  fond.addEventListener('click', async e => {
    if (e.target.matches('[data-fermer]') || e.target === fond) { fond.remove(); setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 60000); }
    if (e.target.matches('[data-corr-fins]')) { e.preventDefault(); fond.remove(); x.corriger(); }
    if (e.target.matches('[data-partager]')) { try { await navigator.share({ files: fichiers, title: fichiers[0].name }); await noter(); } catch (er) { if (er.name !== 'AbortError') EV.erreur(er); } }
    if (e.target.matches('[data-noter]')) await noter();
  });
};
