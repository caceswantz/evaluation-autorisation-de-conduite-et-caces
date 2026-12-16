// =====================================================================
//  ÉVALUATIONS WANTZ — fabrication d'un QR code (sans Internet, sans bibliothèque)
//  EV.qrSVG(texte) → dessin SVG noir et blanc. Mode octets, correction d'erreur « M », versions 1 à 10.
// =====================================================================
(function () {
  const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // codes de correction par bloc (niveau M)
  const BLOCS = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];           // nombre de blocs (niveau M)
  const brut = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const nbDonnees = v => Math.floor(brut(v) / 8) - ECC[v] * BLOCS[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
  const diviseur = d => { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1;
    for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1]; } root = mul(root, 0x02); } return r; };
  const reste = (data, div) => { const r = div.map(() => 0);
    for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); } return r; };
  const alignements = (v, taille) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2;
    const pas = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2; const r = [6]; for (let p = taille - 7; r.length < n; p -= pas) r.splice(1, 0, p); return r; };

  function fabriquer(texte) {
    const octets = Array.from(new TextEncoder().encode(String(texte)));
    let v = 1; while (v <= 10 && octets.length + (v < 10 ? 2 : 3) > nbDonnees(v)) v++;
    if (v > 10) throw new Error('Texte trop long pour le QR code.');
    // --- données ---
    const bits = []; const ajout = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    ajout(4, 4); ajout(octets.length, v < 10 ? 8 : 16); octets.forEach(b => ajout(b, 8));
    const cap = nbDonnees(v) * 8; ajout(0, Math.min(4, cap - bits.length)); ajout(0, (8 - bits.length % 8) % 8);
    for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) ajout(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // --- correction d'erreur + entrelacement ---
    const nb = BLOCS[v], le = ECC[v], total = Math.floor(brut(v) / 8), courts = nb - total % nb, longCourt = Math.floor(total / nb);
    const div = diviseur(le), blocs = []; let k = 0;
    for (let i = 0; i < nb; i++) { const d = data.slice(k, k + longCourt - le + (i < courts ? 0 : 1)); k += d.length;
      const e = reste(d, div); if (i < courts) d.push(0); blocs.push(d.concat(e)); }
    const mots = []; for (let i = 0; i < blocs[0].length; i++) for (let j = 0; j < nb; j++) if (i !== longCourt - le || j >= courts) mots.push(blocs[j][i]);
    // --- grille ---
    const T = v * 4 + 17, M = [], F = [];
    for (let y = 0; y < T; y++) { M.push(new Array(T).fill(false)); F.push(new Array(T).fill(false)); }
    const fixe = (x, y, noir) => { M[y][x] = noir; F[y][x] = true; };
    for (let i = 0; i < T; i++) { fixe(6, i, i % 2 === 0); fixe(i, 6, i % 2 === 0); }
    const repere = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < T && y >= 0 && y < T) fixe(x, y, d !== 2 && d !== 4); } };
    repere(3, 3); repere(T - 4, 3); repere(3, T - 4);
    const al = alignements(v, T);
    al.forEach((a, i) => al.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fixe(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const format = masque => { const d = (0 << 3) | masque; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) fixe(8, i, bit(i)); fixe(8, 7, bit(6)); fixe(8, 8, bit(7)); fixe(7, 8, bit(8));
      for (let i = 9; i < 15; i++) fixe(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) fixe(T - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) fixe(8, T - 15 + i, bit(i)); fixe(8, T - 8, true); };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) === 1, a = T - 11 + i % 3, c = Math.floor(i / 3); fixe(a, c, bit); fixe(c, a, bit); } }
    let i = 0;
    for (let droite = T - 1; droite >= 1; droite -= 2) { if (droite === 6) droite = 5;
      for (let vert = 0; vert < T; vert++) for (let j = 0; j < 2; j++) { const x = droite - j, monte = ((droite + 1) & 2) === 0, y = monte ? T - 1 - vert : vert;
        if (!F[y][x] && i < mots.length * 8) { M[y][x] = ((mots[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
    // --- masque : on garde le plus lisible ---
    const formule = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
      (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const appliquer = m => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (!F[y][x] && formule[m](x, y)) M[y][x] = !M[y][x]; };
    const penalite = () => { let p = 0, noirs = 0;
      for (let a = 0; a < T; a++) { let cl = null, nl = 0, cc = null, nc = 0;
        for (let b = 0; b < T; b++) { if (M[a][b] === cl) { nl++; if (nl === 5) p += 3; else if (nl > 5) p++; } else { cl = M[a][b]; nl = 1; }
          if (M[b][a] === cc) { nc++; if (nc === 5) p += 3; else if (nc > 5) p++; } else { cc = M[b][a]; nc = 1; }
          if (M[a][b]) noirs++;
          if (a < T - 1 && b < T - 1 && M[a][b] === M[a][b + 1] && M[a][b] === M[a + 1][b] && M[a][b] === M[a + 1][b + 1]) p += 3; } }
      return p + Math.floor(Math.abs(noirs * 20 - T * T * 10) / (T * T)) * 10; };
    let meilleur = 0, min = Infinity;
    for (let m = 0; m < 8; m++) { appliquer(m); format(m); const p = penalite(); if (p < min) { min = p; meilleur = m; } appliquer(m); }
    appliquer(meilleur); format(meilleur);
    return M;
  }

  EV.qrSVG = texte => {
    const M = fabriquer(texte), T = M.length, q = 4;
    let d = ''; M.forEach((l, y) => l.forEach((n, x) => { if (n) d += `M${x + q} ${y + q}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T + 2 * q} ${T + 2 * q}" shape-rendering="crispEdges" class="qr"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  };
})();
