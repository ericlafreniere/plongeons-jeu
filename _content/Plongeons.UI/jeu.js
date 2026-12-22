// Pont entre le jeu (C#) et le navigateur ou la vue web d'Android.
export { creer as creerPlongeur, confettis } from './plongeur.js';

// ---------- Stockage local ----------
export function lire(c) { try { return localStorage.getItem('plongeons.' + c); } catch { return null; } }
export function ecrire(c, v) { try { localStorage.setItem('plongeons.' + c, v); } catch { } }

// ---------- Voix du navigateur ----------
function voixFrancaise() {
  const v = speechSynthesis.getVoices().filter(x => /^fr\b/i.test(x.lang));
  return v.find(x => /^fr[-_]CA/i.test(x.lang)) ?? v[0];
}
// Les voix arrivent parfois après le chargement : on les attend au plus 1,5 s.
export async function parler(texte) {
  if (!('speechSynthesis' in window)) return false;
  for (let i = 0; i < 15 && !voixFrancaise(); i++) await new Promise(r => setTimeout(r, 100));
  const voix = voixFrancaise();
  if (!voix) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.voice = voix; u.lang = voix.lang; u.rate = .9;
  speechSynthesis.speak(u);
  return true;
}

// ---------- Champ de réponse ----------
const tactile = () => matchMedia('(pointer: coarse)').matches;
const voir = e => e.scrollIntoView({ block: 'nearest', behavior: 'instant' });

// Un clavier Android peut suggérer des mots malgré autocomplete, autocorrect et spellcheck.
// Chromium demande un clavier sans suggestions pour un champ qui a déjà été de type « password ».
function sansSuggestions(champ) {
  if (champ.dataset.discret) return;
  champ.dataset.discret = "1"; champ.type = "password"; champ.type = "text";
}

export function saisir(champ) {
  if (champ.classList.contains("mot")) sansSuggestions(champ);
  champ.focus(); voir(champ);
}

// Au doigt, on ferme le clavier pour voir le plongeon ; au clavier d'ordinateur, on garde la main.
export function apresReponse(champ, fini) {
  if (tactile()) { champ.blur(); document.querySelector('.scene')?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  else if (fini) document.getElementById('suivant')?.focus();
  else champ.focus();
}

// Clavier ouvert : le champ et le crochet restent visibles.
(window.visualViewport ?? window).addEventListener('resize', () => {
  const a = document.activeElement;
  if (a?.matches?.('.reponse input')) requestAnimationFrame(() => voir(a.form));
});

// ---------- Fenêtre de confirmation ----------
export function ouvrir(d) { d.showModal(); }
export function fermer(d) { d.close(); }

// ---------- Fanfare ----------
let musique;
export function jouerFanfare() {
  arreterFanfare();
  musique = new Audio(new URL('./fanfare.wav', import.meta.url));
  musique.play().catch(() => { }); // Sans son, l'écran de fin reste complet.
}
export function arreterFanfare() { musique?.pause(); musique = undefined; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { arreterFanfare(); window.speechSynthesis?.cancel(); } });

// ---------- Bouton Retour ----------
// Une entrée d'historique « garde » permet d'intercepter Retour hors du menu.
let ignorer = false;
export function surRetour(jeu) {
  if (history.state?.garde) history.replaceState(null, '');
  addEventListener('popstate', () => { if (ignorer) ignorer = false; else jeu.invokeMethodAsync('Retour'); });
}
export function entrer() { if (!history.state?.garde) history.pushState({ garde: true }, ''); }
export function sortir() { if (history.state?.garde) { ignorer = true; history.back(); } }
