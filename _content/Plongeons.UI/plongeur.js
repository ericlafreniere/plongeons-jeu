// Dessin et animation du plongeur et des confettis, communs à Android et au web.
// La scène mesure 24 unités de haut ; « t » va de 0 à 1 pendant le plongeon, puis l'après-plongeon commence.
const DUREE = 3200, REMONTEE = 900;
const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const doux = k => k * k * (3 - 2 * k);
const calme = matchMedia('(prefers-reduced-motion: reduce)');

const PEAU = '#FFC8A0', PEAU_OMBRE = '#EDAE84', MAILLOT = '#E8432E', MAILLOT_OMBRE = '#C2321F',
  JAUNE = '#FFC933', JAUNE_OMBRE = '#E0A512', CHEVEUX = '#6E4628', MASQUE = '#12324F';

// Poses vues de profil, tournées vers la droite. Angles en degrés depuis le bas du corps, positifs vers l'avant.
// b : bras (épaule, coude) ; j : jambe (hanche, genou, pointe du pied)
const POSES = {
  debout:   { b: [[8, 12], [-10, 8]],      j: [[3, 0, 90], [-5, 0, 90]] },
  elan:     { b: [[-40, -20], [-50, -25]], j: [[42, -75, 90], [36, -72, 90]] },
  bras:     { b: [[172, 6], [186, -6]],    j: [[2, 0, 25], [-3, 0, 20]] },
  groupe:   { b: [[62, 40], [50, 46]],     j: [[118, -128, 40], [108, -124, 40]] },
  etoile:   { b: [[150, 18], [100, -24]],  j: [[24, -18, 40], [-26, -14, 20]] },
  flotte:   { b: [[160, 10], [205, -10]],  j: [[14, -10, 20], [-14, -8, 10]] },
  coucou:   { b: [[150, 25], [40, 60]],    j: [[8, -20, 40], [-8, -20, 40]] },
};
const melange = (p, q, k) => {
  const m = (a, b) => a.map((v, i) => Array.isArray(v) ? m(v, b[i]) : mix(v, b[i], k));
  return { b: m(p.b, q.b), j: m(p.j, q.j) };
};

export function creer(canvas) {
  const c = canvas.getContext('2d');
  let w = 0, h = 0, u = 0, image = 0, vivant = true;
  let depart = null, reussi = true;

  const taille = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 3), r = canvas.getBoundingClientRect();
    w = r.width; h = r.height; u = h / 24;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    c.setTransform(d, 0, 0, d, 0, 0);
    if (w && h) dessiner(performance.now());
  });
  taille.observe(canvas);

  const rond = (x, y, r, couleur) => { c.fillStyle = couleur; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 2 * PI); c.fill(); };
  const trait = (pts, largeur, couleur) => {
    c.strokeStyle = couleur; c.lineWidth = largeur; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  };
  const bout = ([x, y], angle, l) => { const a = angle * PI / 180; return [x + sin(a) * l, y + cos(a) * l]; };

  // ---------- Décor ----------
  function ciel(s, eau) {
    const g = c.createLinearGradient(0, 0, 0, eau);
    g.addColorStop(0, '#3FA9D8'); g.addColorStop(.65, '#8ED8EE'); g.addColorStop(1, '#D8F3F5');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const sx = w - 5 * u, sy = 4.2 * u;
    c.save(); c.translate(sx, sy); c.rotate(s * .06);
    for (let i = 0; i < 12; i++) {
      c.rotate(PI / 6);
      c.fillStyle = 'rgba(255,214,80,.55)';
      c.beginPath(); c.moveTo(-.35 * u, 2.4 * u); c.lineTo(0, (3.3 + .25 * sin(s * 2 + i)) * u); c.lineTo(.35 * u, 2.4 * u); c.fill();
    }
    c.restore();
    rond(sx, sy, 2.7 * u, 'rgba(255,226,120,.45)'); rond(sx, sy, 1.9 * u, JAUNE);
    rond(sx - .5 * u, sy - .5 * u, .9 * u, 'rgba(255,240,180,.7)');
    for (let i = 0; i < 3; i++) {
      const e = [1, .75, .55][i], large = w + 12 * u;
      const x = (w * (.2 + .37 * i) + s * u * (.35 - .08 * i)) % large - 6 * u, y = (3.2 + 2.1 * i) * u;
      c.globalAlpha = .95 - i * .15;
      for (const [dx, dy, r] of [[-1.7, .3, 1], [-.5, -.35, 1.35], [.9, -.1, 1.15], [2, .4, .8]]) rond(x + dx * u * e, y + dy * u * e, r * u * e, '#fff');
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - 2.6 * u * e, y + .2 * u * e, 5.3 * u * e, 1.05 * u * e, .5 * u * e); c.fill();
      c.globalAlpha = 1;
    }
    // Îles au loin
    c.fillStyle = '#7FC4CF';
    c.beginPath(); c.ellipse(w * .62, eau + .4 * u, 6 * u, 2 * u, 0, PI, 2 * PI); c.fill();
    c.fillStyle = '#94CFD6';
    c.beginPath(); c.ellipse(w * .8, eau + .4 * u, 4 * u, 1.3 * u, 0, PI, 2 * PI); c.fill();
  }

  function plongeoir(pont, eau, flexion) {
    const bord = w * .4;
    trait([[w * .055, pont + u], [w * .055, h]], .7 * u, '#0B3A56');
    trait([[w * .145, pont + u], [w * .145, h]], .7 * u, '#0B3A56');
    for (let y = pont + 2.2 * u; y < eau + 2 * u; y += 1.5 * u) trait([[w * .055, y], [w * .145, y]], .32 * u, '#2A6C8E');
    c.beginPath(); c.moveTo(0, pont); c.lineTo(w * .2, pont); c.quadraticCurveTo(w * .32, pont, bord, pont + flexion);
    c.lineTo(bord, pont + flexion + .6 * u); c.quadraticCurveTo(w * .32, pont + .9 * u, w * .2, pont + .95 * u); c.lineTo(0, pont + .95 * u); c.closePath();
    c.fillStyle = '#F4F7FA'; c.fill();
    c.fillStyle = MAILLOT;
    c.beginPath(); c.moveTo(bord - 1.5 * u, pont + flexion * .86); c.lineTo(bord, pont + flexion); c.lineTo(bord, pont + flexion + .6 * u); c.lineTo(bord - 1.5 * u, pont + flexion * .86 + .65 * u); c.fill();
  }

  function vague(y, amplitude, vitesse, longueur, s) {
    c.beginPath(); c.moveTo(0, h + 2);
    for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, y + sin(x / (longueur * u) + s * vitesse) * amplitude * u + sin(x / (longueur * .43 * u) - s * vitesse * .7) * amplitude * .35 * u);
    c.lineTo(w, h + 2); c.closePath();
  }

  function eauArriere(s, eau) {
    vague(eau - .35 * u, .32, 1.6, 2.1, s); c.fillStyle = '#3E9FC4'; c.fill();
  }

  function eauAvant(s, eau) {
    vague(eau + .15 * u, .3, 2.1, 1.7, s);
    const g = c.createLinearGradient(0, eau, 0, h);
    g.addColorStop(0, 'rgba(31,127,168,.72)'); g.addColorStop(.6, 'rgba(18,103,143,.88)'); g.addColorStop(1, '#0E5F85');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = .16 * u;
    c.save(); c.clip();
    // Rayons de lumière
    for (let i = 0; i < 4; i++) {
      const x = w * (.12 + .26 * i) + sin(s * .5 + i) * u;
      const r = c.createLinearGradient(0, eau, 0, h);
      r.addColorStop(0, 'rgba(255,255,255,.17)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = r; c.beginPath(); c.moveTo(x, eau); c.lineTo(x + 1.4 * u, eau); c.lineTo(x - 1 * u, h); c.lineTo(x - 4 * u, h); c.fill();
    }
    // Poissons
    for (let i = 0; i < 2; i++) {
      const sens = i ? -1 : 1, tour = w + 8 * u;
      let x = (s * u * (.9 + .3 * i) + i * w * .6) % tour - 4 * u; if (i) x = w - x;
      const y = eau + (3.4 + 1.4 * i) * u + sin(s * 1.3 + i * 2) * .3 * u;
      c.save(); c.translate(x, y); c.scale(sens, 1);
      c.fillStyle = i ? '#FF9A76' : JAUNE;
      c.beginPath(); c.ellipse(0, 0, .8 * u, .45 * u, 0, 0, 2 * PI); c.fill();
      const q = .3 * u * sin(s * 9 + i);
      c.beginPath(); c.moveTo(-.6 * u, 0); c.lineTo(-1.3 * u, -.45 * u + q); c.lineTo(-1.3 * u, .45 * u + q); c.fill();
      rond(.42 * u, -.1 * u, .11 * u, MASQUE);
      c.restore();
    }
    // Bulles
    for (let i = 0; i < 9; i++) {
      const k = (s * (.14 + .02 * (i % 3)) + i * .37) % 1;
      const x = w * (.07 + .108 * i) + sin(s * 2 + i) * .3 * u, y = h - (h - eau - .6 * u) * k, r = (.14 + .09 * (i % 3)) * u;
      c.globalAlpha = .75 * (1 - k * .5);
      c.strokeStyle = '#DFF6FF'; c.lineWidth = .09 * u; c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.stroke();
      rond(x - r * .3, y - r * .3, r * .25, '#fff');
    }
    c.globalAlpha = 1;
    c.restore();
    // Crête
    c.beginPath();
    for (let x = 0; x <= w + 6; x += 6) {
      const y = eau + .15 * u + sin(x / (1.7 * u) + s * 2.1) * .3 * u + sin(x / (1.7 * .43 * u) - s * 2.1 * .7) * .3 * .35 * u;
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .15 * u; c.stroke();
  }

  // ---------- Plongeur : origine au bassin, debout les pieds sont 4 unités plus bas ----------
  function jambe([hanche, genou, pied], arriere) {
    const peau = arriere ? PEAU_OMBRE : PEAU, palme = arriere ? JAUNE_OMBRE : JAUNE;
    const o = [0, 0], g = bout(o, hanche, 1.9 * u), a2 = hanche + genou, p = bout(g, a2, 1.75 * u);
    trait([o, g, p], .85 * u, peau);
    trait([o, bout(o, hanche, .95 * u)], 1.15 * u, arriere ? MAILLOT_OMBRE : MAILLOT);
    // Palme : évasée au bout
    const f = a2 + pied, b = bout(p, f, 2.1 * u), n = [cos(f * PI / 180), -sin(f * PI / 180)];
    c.fillStyle = palme; c.beginPath();
    c.moveTo(p[0] - n[0] * .35 * u, p[1] - n[1] * .35 * u);
    c.lineTo(b[0] - n[0] * .75 * u, b[1] - n[1] * .75 * u);
    c.quadraticCurveTo(...bout(b, f, .35 * u), b[0] + n[0] * .6 * u, b[1] + n[1] * .6 * u);
    c.lineTo(p[0] + n[0] * .35 * u, p[1] + n[1] * .35 * u); c.closePath(); c.fill();
    trait([p, bout(p, f, 1.5 * u)], .12 * u, 'rgba(120,80,0,.45)');
    rond(p[0], p[1], .45 * u, palme);
  }

  function bras([epaule, coude], arriere) {
    const peau = arriere ? PEAU_OMBRE : PEAU, o = [.05 * u, -2.5 * u];
    const k = bout(o, epaule, 1.45 * u), m = bout(k, epaule + coude, 1.4 * u);
    trait([o, k, m], .62 * u, peau); rond(m[0], m[1], .4 * u, peau);
  }

  function tete(s, sourire) {
    c.save(); c.translate(.15 * u, -4.35 * u);
    trait([[0, .8 * u], [-.1 * u, 1.5 * u]], .8 * u, PEAU_OMBRE);
    rond(-.1 * u, -.15 * u, 1.32 * u, CHEVEUX);
    rond(.12 * u, .08 * u, 1.18 * u, PEAU);
    c.fillStyle = CHEVEUX; c.beginPath(); c.arc(-.02 * u, -.1 * u, 1.26 * u, 1.05 * PI, 1.88 * PI);
    c.quadraticCurveTo(.3 * u, -.5 * u, -.75 * u, -.15 * u); c.fill();
    c.beginPath(); c.moveTo(-.5 * u, -1.2 * u); c.quadraticCurveTo(-.3 * u, -2 * u, .35 * u, -1.75 * u); c.quadraticCurveTo(0, -1.5 * u, .3 * u, -1.15 * u); c.fill();
    rond(-.45 * u, .2 * u, .24 * u, PEAU_OMBRE);
    // Masque et tuba
    trait([[-1.25 * u, -.12 * u], [.4 * u, -.12 * u]], .26 * u, MASQUE);
    trait([[.55 * u, .72 * u], [-.35 * u, .85 * u], [-.85 * u, .3 * u], [-1 * u, -1.9 * u]], .26 * u, JAUNE_OMBRE);
    trait([[-1 * u, -1.6 * u], [-1.02 * u, -2 * u]], .32 * u, MAILLOT);
    c.fillStyle = MASQUE; c.beginPath(); c.roundRect(.12 * u, -.68 * u, 1.35 * u, 1.05 * u, .4 * u); c.fill();
    c.fillStyle = '#BDEBFF'; c.beginPath(); c.roundRect(.28 * u, -.52 * u, 1.05 * u, .74 * u, .28 * u); c.fill();
    const cligne = s % 3.7 < .12;
    if (cligne) trait([[.65 * u, -.13 * u], [1.02 * u, -.13 * u]], .12 * u, MASQUE);
    else { rond(.84 * u, -.13 * u, .2 * u, MASQUE); rond(.91 * u, -.2 * u, .07 * u, '#fff'); }
    trait([[.4 * u, -.35 * u], [.52 * u, -.42 * u]], .12 * u, '#fff');
    // Bouche
    c.beginPath();
    if (sourire) { c.fillStyle = '#9E2F3A'; c.arc(.72 * u, .55 * u, .34 * u, 0, PI); c.closePath(); c.fill(); }
    else { rond(.82 * u, .72 * u, .22 * u, '#9E2F3A'); }
    c.restore();
  }

  function plongeur(s, x, y, angle, pose, sourire) {
    c.save(); c.translate(x, y); c.rotate(angle * PI / 180);
    bras(pose.b[1], true); jambe(pose.j[1], true);
    trait([[0, -.1 * u], [.05 * u, -2.3 * u]], 1.75 * u, MAILLOT);
    trait([[-.55 * u, -1.15 * u], [.65 * u, -1.15 * u]], .42 * u, JAUNE);
    jambe(pose.j[0], false); tete(s, sourire); bras(pose.b[0], false);
    c.restore();
  }

  // ---------- Éclaboussures ----------
  function gouttes(cx, eau, k, petit) {
    if (k <= 0 || k >= 1) return;
    const n = petit ? 14 : 54, haut = petit ? 5 : 13.5, large = petit ? 2.6 : 11;
    if (!petit) { // Rideau d'eau
      c.globalAlpha = .5 * (1 - k); c.fillStyle = '#E6F8FF';
      for (const cote of [-1, 1]) {
        c.beginPath(); c.moveTo(cx + cote * u, eau + .5 * u);
        c.quadraticCurveTo(cx + cote * 3 * u, eau - 13 * u * sin(k * PI) , cx + cote * (4 + 5 * k) * u, eau - 8 * u * sin(k * PI));
        c.quadraticCurveTo(cx + cote * 5 * u, eau - 3 * u * sin(k * PI), cx + cote * 5.4 * u, eau + .5 * u); c.fill();
      }
      c.globalAlpha = 1;
    }
    for (let i = 0; i < n; i++) {
      const e = (i / (n - 1) - .5) * 2, alea = .55 + .45 * abs(sin(i * 12.9898));
      const px = cx + e * large * u * (.25 + k), py = eau - haut * u * alea * 4 * k * (1 - k) * (1 - .55 * abs(e));
      if (py < eau + .2 * u) rond(px, py, u * (petit ? .24 : .42) * alea * (1 - k * .45), ['#fff', '#BFEBFF', '#7FD0F2'][i % 3]);
    }
    // Ondes
    for (let i = 0; i < 2; i++) {
      const r = (petit ? 3 : 8) * u * borne(k * 1.3 - i * .25);
      if (!r) continue;
      c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = .2 * u;
      c.beginPath(); c.ellipse(cx, eau + .3 * u, r, r * .13, 0, 0, 2 * PI); c.stroke(); c.globalAlpha = 1;
    }
  }

  function dessiner(ms) {
    const s = ms / 1000, eau = h * .74, pont = h * .48;
    const ecoule = depart === null ? 0 : ms - depart;
    const t = borne(ecoule / DUREE), k2 = borne((ecoule - DUREE) / REMONTEE);
    const part = (a, b) => borne((t - a) / (b - a));
    const marche = part(0, .4), elan = part(.4, .5), air = part(.5, .8), apres = part(.8, 1);
    const pas = marche * 3 * PI, x0 = w * .1, x1 = w * .37, chute = x1 + w * .34;
    const flexion = elan < 1 ? sin(elan * PI) * .8 * u : sin(air * 22) * .5 * u * (1 - air);
    const debout = pont - 3.75 * u;
    let x = mix(x0, x1, marche), y = debout, angle = 0, pose = POSES.debout, sourire = true;

    ciel(s, eau); eauArriere(s, eau); plongeoir(pont, eau, flexion);

    if (t === 0) y += sin(s * 3) * .12 * u + .1 * u;
    else if (marche < 1) {
      const a = sin(pas);
      y -= abs(a) * .3 * u;
      pose = { b: [[8 - a * 34, 22], [-10 + a * 34, 22]], j: [[a * 30, -max0(-a) * 45 - 4, 90 - a * 10], [-a * 30, -max0(a) * 45 - 4, 90 + a * 10]] };
      const pose0 = borne(marche * 8) * borne((1 - marche) * 8); pose = melange(POSES.debout, pose, pose0);
    } else if (elan < 1) {
      const bas = sin(elan * PI);
      pose = elan < .5 ? melange(POSES.debout, POSES.elan, doux(elan * 2)) : melange(POSES.elan, POSES.bras, doux(elan * 2 - 1));
      y += bas * 1.5 * u + flexion;
    } else if (air < 1) {
      x = mix(x1, chute, air);
      const arrivee = reussi ? eau - 3.2 * u : eau - .6 * u;
      y = debout + (arrivee - debout) * air * air - h * .5 * air * (1 - air);
      if (reussi) { // Périlleux avant groupé, puis corps tendu tête première
        angle = 540 * doux(air) * .35 + 540 * air * .65;
        pose = air < .25 ? melange(POSES.bras, POSES.groupe, doux(air * 4)) : air < .55 ? POSES.groupe : melange(POSES.groupe, POSES.bras, doux(borne((air - .55) / .25)));
      } else {
        angle = 90 * doux(air); sourire = air < .3;
        const gigote = sin(s * 24) * 16 * air;
        pose = melange(POSES.bras, POSES.etoile, borne(air * 3));
        pose = { b: [[pose.b[0][0] + gigote, pose.b[0][1]], [pose.b[1][0] - gigote, pose.b[1][1]]], j: [[pose.j[0][0] - gigote, pose.j[0][1], pose.j[0][2]], [pose.j[1][0] + gigote, pose.j[1][1], pose.j[1][2]]] };
      }
    } else if (k2 === 0) {
      x = chute;
      if (reussi) { angle = 180; pose = POSES.bras; y = eau - 3.2 * u + doux(apres) * 13 * u; }
      else { angle = 90; pose = POSES.flotte; y = eau - .6 * u + sin(apres * PI) * .9 * u; sourire = false; }
    } else { // Il refait surface en saluant
      const houle = sin(s * 2.6) * .25 * u, sortie = doux(k2);
      x = chute;
      const salut = sin(s * 7) * 16;
      pose = { b: [[POSES.coucou.b[0][0] + salut, 25], POSES.coucou.b[1]], j: POSES.coucou.j };
      y = mix(eau + 9 * u, eau + 1.5 * u, sortie) + houle;
      if (!reussi && k2 < .35) { angle = 90; pose = POSES.flotte; y = eau - .6 * u + k2 / .35 * 5 * u; sourire = false; }
    }

    plongeur(s, x, y, angle, pose, sourire);
    eauAvant(s, eau);
    if (apres > 0) gouttes(chute, eau, borne((ecoule - DUREE * .8) / (reussi ? 700 : 1250)), reussi);
    if (k2 === 1 && !reussi) { // Petit jet d'eau du tuba
      const j = (s * .55) % 1;
      for (let i = 0; i < 5; i++) { const k = borne(j * 3 - i * .12); if (k > 0 && k < 1) rond(chute - (.8 + k * 1.6 + i * .1) * u, y - 6.3 * u - 9 * k * (1 - k) * u + k * k * 3 * u, .2 * u, '#E6F8FF'); }
    }
  }
  const max0 = v => Math.max(0, v);

  function boucle(ms) {
    if (!vivant) return;
    if (w && h) dessiner(calme.matches ? (depart === null ? 0 : depart + DUREE + REMONTEE) : ms);
    image = requestAnimationFrame(boucle);
  }
  image = requestAnimationFrame(boucle);

  return {
    plonger(ok) { reussi = ok; depart = performance.now(); },
    attendre() { depart = null; },
    /** Pour les captures de vérification : fige la scène à un instant donné, en ms. */
    figer(ok, ms) { vivant = false; reussi = ok; depart = 1000; dessiner(1000 + ms); },
    detruire() { vivant = false; cancelAnimationFrame(image); taille.disconnect(); },
  };
}

/** Pluie de confettis par-dessus l'écran de fin ; ne capte aucun toucher. */
export function confettis(canvas) {
  if (calme.matches) return;
  const c = canvas.getContext('2d'), couleurs = [JAUNE, '#FF7A66', '#7EE0B5', '#fff'], debut = performance.now();
  (function boucle(ms) {
    if (!canvas.isConnected) return;
    const t = Math.max(0, ms - debut) / 4500, w = canvas.width = innerWidth, h = canvas.height = innerHeight;
    if (t >= 1) return;
    for (let i = 0; i < 90; i++) {
      c.save();
      c.translate((i * 67 % 101) / 101 * w + sin(t * 14 + i) * 14, (t * 2.2 - (i % 17) / 17) * h);
      c.rotate(t * 14 + i); c.scale(1, cos(t * 30 + i));
      c.fillStyle = couleurs[i % 4]; c.fillRect(-4, -7, 8, 14); c.restore();
    }
    requestAnimationFrame(boucle);
  })(debut);
}
