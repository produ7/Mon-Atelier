/* =========================================================
   MON ATELIER — gestion du matériel créatif
   Tout est enregistré dans le navigateur (localStorage).
   Pense à faire une sauvegarde de temps en temps (⚙️).
   ========================================================= */

const CLE = 'mon-atelier-stock-v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const STATUTS = ['Idée', 'En cours', 'En pause', 'Terminé'];
const EPAISSEURS = ['Lace (très fin)', 'Fingering (fin)', 'Sport', 'DK', 'Worsted (moyen)', 'Aran', 'Bulky (épais)', 'Super bulky (très épais)'];

const DEFAUT = {
  categories: [
    { id: 'laine', nom: 'Laine', icone: '🧶', type: 'laine', sous: ['Acrylique', 'Coton', 'Mérinos', 'Alpaga', 'Mohair', 'Mélange'] },
    { id: 'livres', nom: 'Livres', icone: '📚', type: 'standard', sous: ['Tricot', 'Crochet', 'Dessin', 'Scrapbooking', 'Autre'] },
    { id: 'dessin', nom: 'Dessin', icone: '🎨', type: 'standard', sous: ['Crayons de couleur', 'Feutres', 'Aquarelle', 'Pinceaux', 'Papier'] },
    { id: 'scrap', nom: 'Scrapbooking', icone: '✂️', type: 'standard', sous: ['Papiers', 'Tampons', 'Encres', 'Stickers', 'Washi tape', 'Embellissements'] },
    { id: 'carnets', nom: 'Carnets', icone: '📓', type: 'standard', sous: ['Vierges', 'Pointillés', 'Lignés', 'Commencés'] }
  ],
  items: [],
  projets: []
};

let etat = charger();
let vue = { page: 'accueil', catId: null, sous: '', filtre: '', statut: '', recherche: '' };
let modalValider = null;

/* ---------- Sauvegarde ---------- */
function charger() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (d && Array.isArray(d.categories)) return { categories: d.categories, items: d.items || [], projets: d.projets || [] };
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAUT));
}
function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); }
  catch (e) { toast('⚠️ Impossible d’enregistrer (stockage plein ?)'); }
}

/* ---------- Petits outils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const arrondi = n => Math.round(n * 10) / 10;
const fmt = n => arrondi(n).toLocaleString('fr-FR');
const euros = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const cat = id => etat.categories.find(c => c.id === id);
const estLaine = it => cat(it.catId)?.type === 'laine';
const toutesLaines = () => etat.items.filter(estLaine);
const lienSur = u => /^https?:\/\//i.test(u) ? u : 'https://' + u;
const classeStatut = s => 'statut-' + norm(s).replace(/\s+/g, '-');
const vide = msg => `<div class="vide">${msg}</div>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('visible');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('visible'), 2200);
}
function correspond(obj, q) {
  const texte = norm(Object.values(obj).map(v => typeof v === 'object' ? JSON.stringify(v) : v).join(' '));
  return norm(q).split(/\s+/).filter(Boolean).every(mot => texte.includes(mot));
}
function hexVersRgb(h) {
  h = String(h || '#cccccc').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function distance(a, b) {
  const [r1, g1, b1] = hexVersRgb(a), [r2, g2, b2] = hexVersRgb(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}
function idYoutube(url) {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/* ---------- Navigation ---------- */
function lien(cible, icone, texte, badge = '') {
  const actif = (vue.page === 'cat' && cible === 'cat:' + vue.catId) || cible === vue.page;
  return `<button class="nav-lien ${actif ? 'actif' : ''}" data-nav="${esc(cible)}"><span>${esc(icone)}</span>${esc(texte)}${badge !== '' ? `<em>${badge}</em>` : ''}</button>`;
}
function renderNav() {
  const nb = id => etat.items.filter(i => i.catId === id).length;
  const enCours = etat.projets.filter(p => p.statut === 'En cours').length;
  $('#nav').innerHTML = `
    ${lien('accueil', '🏠', 'Accueil')}
    <div class="nav-titre">Mon matériel</div>
    ${etat.categories.map(c => lien('cat:' + c.id, c.icone, c.nom, nb(c.id))).join('')}
    <div class="nav-titre">Outils</div>
    ${lien('calcul', '⚖️', 'Calculateur laine')}
    ${lien('projets', '📌', 'Projets', enCours || '')}
    ${lien('reglages', '⚙️', 'Catégories & sauvegarde')}`;
}
function aller(cible) {
  if (cible.startsWith('cat:')) {
    vue.page = 'cat'; vue.catId = cible.slice(4); vue.sous = ''; vue.filtre = '';
  } else vue.page = cible;
  vue.recherche = '';
  $('#rechercheGlobale').value = '';
  document.body.classList.remove('menu-ouvert');
  render();
  window.scrollTo(0, 0);
}
function render() {
  renderNav();
  const pages = { accueil: pageAccueil, cat: pageCategorie, calcul: pageCalcul, projets: pageProjets, reglages: pageReglages, recherche: pageRecherche };
  $('#page').innerHTML = (pages[vue.page] || pageAccueil)();
  if (vue.page === 'cat') renderListe();
  if (vue.page === 'calcul') calculer();
}

/* ---------- Cartes ---------- */
function carteItem(it, montrerCat = false) {
  const c = cat(it.catId) || { icone: '📦', nom: '?' };
  const laine = c.type === 'laine';
  const visuel = it.image
    ? `<img class="carte-img" src="${esc(lienSur(it.image))}" alt="" loading="lazy">`
    : laine
      ? `<div class="carte-img" style="background:${esc(it.couleurHex || '#cccccc')}"></div>`
      : `<div class="carte-img icone">${esc(c.icone)}</div>`;

  const infos = [];
  if (laine) {
    const pel = num(it.poidsPelote) ? num(it.stock) / num(it.poidsPelote) : 0;
    infos.push(`<p class="couleur-ligne"><span class="pastille" style="background:${esc(it.couleurHex || '#cccccc')}"></span>${esc(it.couleurNom || 'Couleur ?')}</p>`);
    infos.push(`<p class="stock"><strong>${fmt(num(it.stock))} g</strong>${pel ? ` <small>≈ ${fmt(pel)} pelote${pel > 1 ? 's' : ''} de ${fmt(num(it.poidsPelote))} g</small>` : ''}</p>`);
    const tags = [it.epaisseur, it.aiguilles ? `🪡 ${it.aiguilles} mm` : '', it.metrage ? `${it.metrage} m / pelote` : ''].filter(Boolean);
    if (tags.length) infos.push(`<div class="tags">${tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`);
  } else {
    infos.push(`<p>Quantité : <strong>${esc(it.quantite === '' || it.quantite == null ? 1 : it.quantite)}</strong></p>`);
  }
  if (num(it.prix)) infos.push(`<p class="prix">${euros(num(it.prix))}${laine ? ' / pelote' : ''}</p>`);
  if (it.emplacement) infos.push(`<p class="place">📍 ${esc(it.emplacement)}</p>`);
  if (it.notes) infos.push(`<p class="notes">${esc(it.notes)}</p>`);
  const sousTitre = [montrerCat ? c.icone + ' ' + c.nom : '', it.marque, it.sous].filter(Boolean).join(' · ');

  return `<article class="carte">
    ${visuel}
    <div class="carte-corps">
      <h3>${esc(it.nom)}</h3>
      ${sousTitre ? `<p class="sous">${esc(sousTitre)}</p>` : ''}
      ${infos.join('')}
    </div>
    <div class="carte-actions">
      <div class="compteur">
        <button class="btn-icone" data-action="moins" data-id="${it.id}" title="${laine ? 'Retirer une pelote' : 'Retirer 1'}">−</button>
        <span>${laine ? 'pelote' : 'qté'}</span>
        <button class="btn-icone" data-action="plus" data-id="${it.id}" title="${laine ? 'Ajouter une pelote' : 'Ajouter 1'}">+</button>
      </div>
      <button class="btn-icone" data-action="modif-item" data-id="${it.id}" title="Modifier">✏️</button>
      <button class="btn-icone danger" data-action="suppr-item" data-id="${it.id}" title="Supprimer">🗑</button>
    </div>
  </article>`;
}

function carteProjet(p) {
  const videos = (p.videos || []).map(v => {
    const yt = idYoutube(v.url);
    return yt
      ? `<button class="video" data-action="lire-video" data-yt="${yt}" title="${esc(v.titre)}">
           <img src="https://img.youtube.com/vi/${yt}/mqdefault.jpg" alt="" loading="lazy">
           <span class="play">▶</span><span class="video-titre">${esc(v.titre || 'Tuto vidéo')}</span>
         </button>`
      : `<a class="video-lien" href="${esc(lienSur(v.url))}" target="_blank" rel="noopener">🎬 ${esc(v.titre || v.url)}</a>`;
  });
  const ytVideos = videos.filter(v => v.startsWith('<button')).join('');
  const autresVideos = videos.filter(v => !v.startsWith('<button')).join('');

  const mat = (p.materiel || []).map(m => {
    const it = etat.items.find(i => i.id === m.itemId);
    if (!it) return '';
    const stockTxt = estLaine(it) ? ` <small>(stock : ${fmt(num(it.stock))} g)</small>` : '';
    return `<li><button class="lien" data-action="voir-item" data-id="${it.id}">${esc(cat(it.catId)?.icone || '')} ${esc(it.nom)}${it.couleurNom ? ' – ' + esc(it.couleurNom) : ''}</button>${m.qte ? ' : <b>' + esc(m.qte) + '</b>' : ''}${stockTxt}</li>`;
  }).join('');

  const av = num(p.avancement);
  return `<article class="carte">
    ${p.image ? `<img class="carte-img" src="${esc(lienSur(p.image))}" alt="" loading="lazy">` : ''}
    <div class="carte-corps">
      <span class="statut ${classeStatut(p.statut)}">${esc(p.statut)}</span>
      <h3>${esc(p.nom)}</h3>
      ${[p.technique, p.debut ? 'commencé le ' + new Date(p.debut).toLocaleDateString('fr-FR') : ''].filter(Boolean).length
        ? `<p class="sous">${esc([p.technique, p.debut ? 'commencé le ' + new Date(p.debut).toLocaleDateString('fr-FR') : ''].filter(Boolean).join(' · '))}</p>` : ''}
      <div class="barre" title="${av} %"><div style="width:${av}%"></div></div>
      <small>Avancement : ${av} %</small>
      ${p.description ? `<p class="notes">${esc(p.description)}</p>` : ''}
      ${ytVideos ? `<div class="videos">${ytVideos}</div>` : ''}
      ${autresVideos}
      ${mat ? `<p><b>🧺 Matériel :</b></p><ul class="materiel">${mat}</ul>` : ''}
    </div>
    <div class="carte-actions">
      <button class="btn-icone" data-action="modif-projet" data-id="${p.id}" title="Modifier">✏️</button>
      <button class="btn-icone danger" data-action="suppr-projet" data-id="${p.id}" title="Supprimer">🗑</button>
    </div>
  </article>`;
}

/* ---------- Pages ---------- */
function pageAccueil() {
  const cartes = etat.categories.map(c => {
    const its = etat.items.filter(i => i.catId === c.id);
    const extra = c.type === 'laine'
      ? `${fmt(its.reduce((s, i) => s + num(i.stock), 0))} g en stock`
      : `${fmt(its.reduce((s, i) => s + (i.quantite === '' || i.quantite == null ? 1 : num(i.quantite)), 0))} pièce(s)`;
    return `<button class="stat" data-nav="cat:${esc(c.id)}"><span class="stat-icone">${esc(c.icone)}</span><strong>${its.length}</strong><span>${esc(c.nom)}</span><small>${extra}</small></button>`;
  }).join('');
  const enCours = etat.projets.filter(p => p.statut === 'En cours');
  return `
    <h1>Bonjour 👋</h1>
    <p class="intro">Tout ton matériel au même endroit. Tape dans la recherche en haut pour savoir en 2 secondes si tu as déjà quelque chose.</p>
    <div class="stats">
      ${cartes}
      <button class="stat" data-nav="projets"><span class="stat-icone">📌</span><strong>${enCours.length}</strong><span>Projets en cours</span><small>${etat.projets.length} au total</small></button>
    </div>
    <div class="raccourcis">
      <button class="btn btn-principal" data-nav="calcul">⚖️ Combien de laine j’ai ?</button>
      <button class="btn" data-action="ajout-projet">+ Nouveau projet</button>
    </div>
    ${enCours.length ? `<h2>📌 Projets en cours</h2><div class="grille">${enCours.map(carteProjet).join('')}</div>` : ''}`;
}

function pageCategorie() {
  const c = cat(vue.catId);
  if (!c) { vue.page = 'accueil'; return pageAccueil(); }
  return `
    <div class="entete">
      <h1>${esc(c.icone)} ${esc(c.nom)}</h1>
      <button class="btn btn-principal" data-action="ajout-item" data-cat="${esc(c.id)}">+ Ajouter</button>
    </div>
    <div class="barre-filtres">
      <input type="search" id="filtreCat" placeholder="Filtrer dans ${esc(c.nom)}…" value="${esc(vue.filtre)}">
      <div class="puces">${['', ...c.sous].map(s => `<button class="puce ${vue.sous === s ? 'active' : ''}" data-action="filtre-sous" data-sous="${esc(s)}">${s ? esc(s) : 'Tout'}</button>`).join('')}</div>
    </div>
    <div id="liste"></div>`;
}
function renderListe() {
  const el = $('#liste');
  const c = cat(vue.catId);
  if (!el || !c) return;
  const items = etat.items
    .filter(i => i.catId === c.id && (!vue.sous || i.sous === vue.sous) && (!vue.filtre || correspond(i, vue.filtre)))
    .sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  let resume = `<p class="resume">${items.length} élément(s)</p>`;
  if (c.type === 'laine') resume = `<p class="resume">${items.length} laine(s) · ${fmt(items.reduce((s, i) => s + num(i.stock), 0))} g au total</p>`;
  el.innerHTML = items.length
    ? resume + `<div class="grille">${items.map(i => carteItem(i)).join('')}</div>`
    : vide(vue.filtre || vue.sous ? 'Rien ne correspond à ce filtre.' : 'Aucun élément pour l’instant. Clique sur <b>+ Ajouter</b> pour commencer.');
}

function pageRecherche() {
  const q = vue.recherche;
  const items = etat.items.filter(i => correspond(i, q));
  const projets = etat.projets.filter(p => correspond(p, q));
  return `
    <h1>🔍 « ${esc(q)} »</h1>
    <p class="intro">${items.length} élément(s) dans ton matériel · ${projets.length} projet(s)</p>
    ${items.length ? `<div class="grille">${items.map(i => carteItem(i, true)).join('')}</div>` : ''}
    ${projets.length ? `<h2>📌 Projets</h2><div class="grille">${projets.map(carteProjet).join('')}</div>` : ''}
    ${!items.length && !projets.length ? vide('Tu n’as rien qui correspond… tu peux l’acheter sans culpabiliser 😉') : ''}`;
}

function pageProjets() {
  const liste = etat.projets.filter(p => !vue.statut || p.statut === vue.statut);
  return `
    <div class="entete">
      <h1>📌 Mes projets</h1>
      <button class="btn btn-principal" data-action="ajout-projet">+ Nouveau projet</button>
    </div>
    <div class="barre-filtres">
      <div class="puces">${['', ...STATUTS].map(s => `<button class="puce ${vue.statut === s ? 'active' : ''}" data-action="filtre-statut" data-statut="${esc(s)}">${s || 'Tous'} (${etat.projets.filter(p => !s || p.statut === s).length})</button>`).join('')}</div>
    </div>
    ${liste.length ? `<div class="grille">${liste.map(carteProjet).join('')}</div>` : vide('Aucun projet ici. Ajoute ton premier projet avec ses vidéos tuto !')}`;
}

function pageCalcul() {
  const laines = toutesLaines();
  const couleurs = [...new Set(laines.map(l => l.couleurNom).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const epais = [...new Set(laines.map(l => l.epaisseur).filter(Boolean))];
  return `
    <h1>⚖️ Calculateur de laine</h1>
    <p class="intro">Dis-moi la couleur et combien de grammes il te faut : je regarde ce que tu as déjà.</p>
    <div class="panneau">
      <div class="calc-form">
        <label>Couleur
          <input id="cCouleur" list="dl-calc-coul" placeholder="ex : bleu, rose poudré…">
          <datalist id="dl-calc-coul">${couleurs.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        </label>
        <label>Grammes nécessaires
          <input id="cGrammes" type="number" min="0" step="10" placeholder="ex : 500">
        </label>
        <label>Épaisseur
          <select id="cEpais"><option value="">Toutes</option>${epais.map(e => `<option>${esc(e)}</option>`).join('')}</select>
        </label>
        <label class="check"><input type="checkbox" id="cProche"> Teintes proches de <input type="color" id="cHex" value="#3b5ba5"></label>
      </div>
      ${couleurs.length ? `<p class="aide">Couleurs en stock :</p><div class="puces">${couleurs.map(c => `<button class="puce" data-action="choisir-couleur" data-couleur="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    </div>
    <div id="calcResultat"></div>`;
}

function calculer() {
  const out = $('#calcResultat');
  if (!out) return;
  const txt = norm($('#cCouleur').value);
  const besoin = num($('#cGrammes').value);
  const ep = $('#cEpais').value;
  const proche = $('#cProche').checked;
  const hex = $('#cHex').value;
  const laines = toutesLaines();

  if (!laines.length) { out.innerHTML = vide('Ajoute d’abord des laines dans ton stock 🧶'); return; }
  if (!txt && !proche) { out.innerHTML = '<p class="aide">Tape une couleur (ou coche « Teintes proches ») pour lancer la recherche.</p>'; return; }

  const cands = laines
    .filter(l => !ep || l.epaisseur === ep)
    .filter(l => (txt && norm(l.couleurNom + ' ' + l.nom).includes(txt)) || (proche && distance(hex, l.couleurHex) < 90))
    .sort((a, b) => num(b.stock) - num(a.stock));

  if (!cands.length) { out.innerHTML = vide('Aucune laine de cette couleur dans ton stock. Essaie « Teintes proches » 🎨'); return; }

  const total = cands.reduce((s, l) => s + num(l.stock), 0);
  const nomLaine = l => `<b>${esc(l.nom)}</b>${l.marque ? ' (' + esc(l.marque) + ')' : ''} – ${esc(l.couleurNom || '')}`;
  let verdict = '';

  if (!besoin) {
    verdict = `<div class="verdict ok">Tu as <b>${fmt(total)} g</b> de laine qui correspond. Indique les grammes nécessaires pour savoir si ça suffit.</div>`;
  } else {
    const seules = cands.filter(l => num(l.stock) >= besoin);
    if (seules.length) {
      verdict = `<div class="verdict ok">✅ <b>Oui, tu as assez !</b> Tu peux utiliser :<ul>${seules.map(l => {
        const p = num(l.poidsPelote);
        return `<li>${nomLaine(l)} → ${fmt(num(l.stock))} g en stock${p ? `, prends <b>${Math.ceil(besoin / p)} pelote(s)</b>` : ''}</li>`;
      }).join('')}</ul></div>`;
    } else {
      // On essaie de combiner des laines de même épaisseur
      const groupes = {};
      cands.forEach(l => (groupes[l.epaisseur || 'épaisseur non précisée'] ||= []).push(l));
      let combo = null;
      for (const [g, ls] of Object.entries(groupes)) {
        const t = ls.reduce((s, l) => s + num(l.stock), 0);
        if (t >= besoin && (!combo || ls.length < combo.ls.length)) combo = { g, ls };
      }
      if (combo) {
        let reste = besoin;
        const lignes = [];
        for (const l of combo.ls) {
          if (reste <= 0) break;
          const prendre = Math.min(num(l.stock), reste);
          reste -= prendre;
          lignes.push(`<li>${nomLaine(l)} → prends <b>${fmt(prendre)} g</b></li>`);
        }
        verdict = `<div class="verdict moyen">🟡 <b>Possible en mélangeant</b> (même épaisseur : ${esc(combo.g)}) :<ul>${lignes.join('')}</ul>
          <small>Attention : vérifie que les teintes et les bains de couleur vont bien ensemble.</small></div>`;
      } else {
        const top = cands[0];
        const manque = besoin - num(top.stock);
        const p = num(top.poidsPelote);
        const nbAcheter = p ? Math.ceil(manque / p) : 0;
        verdict = `<div class="verdict non">❌ <b>Pas assez.</b> Au total tu as ${fmt(total)} g qui correspondent.<br>
          Avec ${nomLaine(top)}, il te manque <b>${fmt(manque)} g</b>${nbAcheter ? ` → <b>${nbAcheter} pelote(s)</b> à acheter${num(top.prix) ? ` (≈ ${euros(nbAcheter * num(top.prix))})` : ''}` : ''}.</div>`;
      }
    }
  }

  const lignes = cands.map(l => {
    const stock = num(l.stock), p = num(l.poidsPelote);
    let statut = '—';
    if (besoin) {
      if (stock >= besoin) statut = `<span class="ok-txt">Suffit seule</span>${p ? ` · ${Math.ceil(besoin / p)} pelote(s)` : ''}`;
      else {
        const m = besoin - stock;
        statut = `<span class="non-txt">Manque ${fmt(m)} g</span>${p ? ` · ${Math.ceil(m / p)} pelote(s) à acheter` : ''}`;
      }
    }
    return `<tr>
      <td><span class="pastille" style="background:${esc(l.couleurHex || '#cccccc')}"></span></td>
      <td><button class="lien" data-action="voir-item" data-id="${l.id}">${esc(l.nom)}</button><br><small>${esc([l.marque, l.couleurNom].filter(Boolean).join(' · '))}</small></td>
      <td>${esc(l.epaisseur || '—')}</td>
      <td><b>${fmt(stock)} g</b>${p ? `<br><small>≈ ${fmt(stock / p)} pelote(s)</small>` : ''}</td>
      <td>${esc(l.emplacement || '—')}</td>
      <td>${statut}</td>
    </tr>`;
  }).join('');

  out.innerHTML = verdict + `<div class="table-wrap"><table>
    <thead><tr><th></th><th>Laine</th><th>Épaisseur</th><th>Stock</th><th>Rangée</th><th>Pour ${besoin ? fmt(besoin) + ' g' : '…'}</th></tr></thead>
    <tbody>${lignes}</tbody></table></div>`;
}

function pageReglages() {
  return `
    <h1>⚙️ Catégories & sauvegarde</h1>
    <section class="panneau">
      <h2>Mes catégories</h2>
      <p class="aide">Modifie un nom ou un emoji directement, ajoute ou retire des sous-catégories.</p>
      ${etat.categories.map(c => `
        <div class="cat-ligne">
          <input class="icone-input" value="${esc(c.icone)}" data-cat-champ="icone" data-id="${esc(c.id)}">
          <input value="${esc(c.nom)}" data-cat-champ="nom" data-id="${esc(c.id)}">
          <span class="tag">${c.type === 'laine' ? 'type laine (couleur, grammes…)' : 'type classique'}</span>
          <button class="btn-icone danger" data-action="suppr-cat" data-id="${esc(c.id)}" title="Supprimer la catégorie">🗑</button>
          <div class="puces">
            ${c.sous.map((s, i) => `<span class="puce">${esc(s)} <button data-action="suppr-sous" data-id="${esc(c.id)}" data-i="${i}" title="Retirer">×</button></span>`).join('')}
            <span class="ajout-sous"><input placeholder="+ sous-catégorie" data-sous-input="${esc(c.id)}"><button class="btn btn-petit" data-action="ajout-sous" data-id="${esc(c.id)}">Ajouter</button></span>
          </div>
        </div>`).join('')}
      <h2>Nouvelle catégorie</h2>
      <div class="ligne">
        <input id="nouvIcone" class="icone-input" value="📦">
        <input id="nouvNom" placeholder="ex : Tissus, Perles, Fils à broder…">
        <select id="nouvType">
          <option value="standard">Classique (quantité)</option>
          <option value="laine">Type laine (couleur + grammes + calculateur)</option>
        </select>
        <button class="btn btn-principal" data-action="ajout-cat">Créer</button>
      </div>
    </section>

    <section class="panneau">
      <h2>💾 Sauvegarde</h2>
      <p class="aide">Tes données sont gardées dans ce navigateur. Télécharge une sauvegarde de temps en temps (et pour les retrouver sur un autre ordi ou téléphone).</p>
      <div class="ligne-boutons">
        <button class="btn" data-action="export">⬇️ Télécharger ma sauvegarde</button>
        <label class="btn" style="margin:0">⬆️ Importer une sauvegarde<input type="file" id="importFichier" accept=".json,application/json" hidden></label>
        <button class="btn danger" data-action="reset">Tout effacer</button>
      </div>
    </section>`;
}

/* ---------- Modale ---------- */
function ouvrirModal(titre, corps, valider) {
  $('#modalTitre').textContent = titre;
  $('#modalCorps').innerHTML = corps;
  modalValider = valider;
  $('#modal').classList.add('ouvert');
  setTimeout(() => $('#modalCorps input')?.focus(), 50);
}
function fermerModal() {
  $('#modal').classList.remove('ouvert');
  modalValider = null;
}
$('#modalForm').addEventListener('submit', e => {
  e.preventDefault();
  if (modalValider && modalValider(new FormData(e.target)) !== false) {
    fermerModal();
    sauver();
    render();
  }
});

function formItem(catId, id) {
  const c = cat(catId);
  const it = id ? etat.items.find(i => i.id === id) : {};
  const laine = c.type === 'laine';
  const ch = (name, label, type = 'text', attrs = '') =>
    `<label>${label}<input type="${type}" name="${name}" value="${esc(it[name] ?? '')}" ${attrs}></label>`;

  const couleursConnues = [...new Set(toutesLaines().map(l => l.couleurNom).filter(Boolean))];
  let corps = ch('nom', 'Nom *', 'text', `required placeholder="${laine ? 'ex : Drops Nepal' : 'ex : Aquarelle Winsor & Newton 12 couleurs'}"`);
  corps += `<div class="grille-form">
    <label>Sous-catégorie
      <input name="sous" list="dl-sous" value="${esc(it.sous ?? vue.sous ?? '')}" placeholder="choisir ou écrire">
      <datalist id="dl-sous">${c.sous.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
    </label>
    ${ch('marque', laine ? 'Marque' : 'Marque / auteur')}`;

  if (laine) {
    corps += `
      ${ch('couleurNom', 'Nom de la couleur', 'text', 'list="dl-coul" placeholder="ex : bleu marine"')}
      <datalist id="dl-coul">${couleursConnues.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <label>Teinte (pour la recherche par couleur)<input type="color" name="couleurHex" value="${esc(it.couleurHex || '#cccccc')}"></label>
      <label>Épaisseur<input name="epaisseur" list="dl-ep" value="${esc(it.epaisseur ?? '')}" placeholder="choisir ou écrire"></label>
      <datalist id="dl-ep">${EPAISSEURS.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      ${ch('aiguilles', 'Aiguilles / crochet (mm)', 'text', 'placeholder="ex : 4"')}
      ${ch('poidsPelote', 'Poids d’une pelote (g)', 'number', 'min="0" step="any" placeholder="ex : 50"')}
      ${ch('metrage', 'Métrage d’une pelote (m)', 'number', 'min="0" step="any"')}
      <label>Nombre de pelotes (calcule le stock)<input type="number" name="nbPelotes" min="0" step="any" placeholder="ex : 3"
        oninput="const p=this.form.poidsPelote.value; if(p) this.form.stock.value=Math.round(this.value*p*10)/10"></label>
      ${ch('stock', 'Stock total (g) *', 'number', 'min="0" step="any" required')}
      ${ch('prix', 'Prix d’une pelote (€)', 'number', 'min="0" step="0.01"')}`;
  } else {
    corps += ch('quantite', 'Quantité', 'number', 'min="0" step="any" placeholder="1"') + ch('prix', 'Prix (€)', 'number', 'min="0" step="0.01"');
  }
  corps += ch('emplacement', '📍 Rangé où ?', 'text', 'placeholder="ex : boîte bleue, étagère 2"') + `</div>`;
  if (laine) corps += `<p class="astuce">💡 Pelote entamée ? Pèse-la et corrige le stock total. Les boutons − / + sur la carte retirent ou ajoutent une pelote entière.</p>`;
  corps += ch('image', 'Photo (lien d’une image)', 'text', 'placeholder="https://…"');
  corps += `<label>Notes<textarea name="notes" rows="2">${esc(it.notes)}</textarea></label>`;

  ouvrirModal((id ? 'Modifier' : 'Ajouter') + ' – ' + c.icone + ' ' + c.nom, corps, fd => {
    const d = Object.fromEntries(fd);
    delete d.nbPelotes;
    ['prix', 'poidsPelote', 'metrage', 'stock', 'quantite'].forEach(k => { if (k in d) d[k] = d[k] === '' ? '' : num(d[k]); });
    if (!laine && d.quantite === '') d.quantite = 1;
    d.nom = d.nom.trim();
    d.sous = (d.sous || '').trim();
    if (d.sous && !c.sous.includes(d.sous)) c.sous.push(d.sous);
    if (id) Object.assign(it, d);
    else etat.items.push({ id: uid(), catId, ...d });
    toast(id ? '✏️ Modifié' : '✅ Ajouté');
  });
}

function optionsItems(selection) {
  return '<option value="">— choisir dans mon stock —</option>' + etat.categories.map(c => {
    const its = etat.items.filter(i => i.catId === c.id);
    return its.length ? `<optgroup label="${esc(c.icone + ' ' + c.nom)}">${its.map(i =>
      `<option value="${i.id}" ${i.id === selection ? 'selected' : ''}>${esc(i.nom)}${i.couleurNom ? ' – ' + esc(i.couleurNom) : ''}</option>`).join('')}</optgroup>` : '';
  }).join('');
}
const ligneVideo = (v = {}) => `<div class="ligne">
  <input name="vTitre" placeholder="Titre (ex : Tuto col roulé)" value="${esc(v.titre)}">
  <input name="vUrl" placeholder="Lien YouTube ou autre site" value="${esc(v.url)}">
  <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;
const ligneMat = (m = {}) => `<div class="ligne">
  <select name="mItem">${optionsItems(m.itemId)}</select>
  <input name="mQte" placeholder="Quantité (ex : 300 g, 2 feuilles)" value="${esc(m.qte)}">
  <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;

function formProjet(id) {
  const p = id ? etat.projets.find(x => x.id === id) : { statut: 'En cours', videos: [], materiel: [], avancement: 0 };
  const corps = `
    <label>Nom du projet *<input name="nom" required value="${esc(p.nom)}" placeholder="ex : Pull torsadé pour maman"></label>
    <div class="grille-form">
      <label>Statut<select name="statut">${STATUTS.map(s => `<option ${s === p.statut ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Technique<input name="technique" list="dl-tech" value="${esc(p.technique)}" placeholder="Tricot, crochet, scrap…">
        <datalist id="dl-tech">${['Tricot', 'Crochet', 'Dessin', 'Aquarelle', 'Scrapbooking', 'Bullet journal', 'Couture', 'Broderie'].map(t => `<option value="${t}">`).join('')}</datalist></label>
      <label>Commencé le<input type="date" name="debut" value="${esc(p.debut)}"></label>
      <label>Avancement : <output>${num(p.avancement)}</output> %
        <input type="range" name="avancement" min="0" max="100" step="5" value="${num(p.avancement)}" oninput="this.previousElementSibling.value=this.value"></label>
    </div>
    <label>Description / notes<textarea name="description" rows="3" placeholder="Taille, modifications, rang où je me suis arrêtée…">${esc(p.description)}</textarea></label>
    <label>Photo (lien d’une image)<input name="image" value="${esc(p.image)}" placeholder="https://…"></label>
    <fieldset><legend>🎬 Vidéos tuto</legend>
      <div id="lignesVideos">${(p.videos.length ? p.videos : [{}]).map(ligneVideo).join('')}</div>
      <button type="button" class="btn btn-petit" data-action="ajout-ligne-video">+ Ajouter une vidéo</button>
    </fieldset>
    <fieldset><legend>🧺 Matériel utilisé (de mon stock)</legend>
      <div id="lignesMat">${(p.materiel.length ? p.materiel : [{}]).map(ligneMat).join('')}</div>
      <button type="button" class="btn btn-petit" data-action="ajout-ligne-mat">+ Ajouter du matériel</button>
    </fieldset>`;

  ouvrirModal(id ? 'Modifier le projet' : 'Nouveau projet', corps, fd => {
    const titres = fd.getAll('vTitre'), urls = fd.getAll('vUrl');
    const videos = urls.map((u, i) => ({ titre: titres[i].trim(), url: u.trim() })).filter(v => v.url);
    const mItems = fd.getAll('mItem'), mQtes = fd.getAll('mQte');
    const materiel = mItems.map((it, i) => ({ itemId: it, qte: mQtes[i].trim() })).filter(m => m.itemId);
    const data = {
      nom: fd.get('nom').trim(), statut: fd.get('statut'), technique: fd.get('technique').trim(),
      debut: fd.get('debut'), avancement: num(fd.get('avancement')), description: fd.get('description'),
      image: fd.get('image').trim(), videos, materiel
    };
    if (id) Object.assign(p, data);
    else etat.projets.unshift({ id: uid(), ...data });
    toast(id ? '✏️ Projet modifié' : '📌 Projet ajouté');
  });
}

/* ---------- Clics ---------- */
document.addEventListener('click', e => {
  if (e.target.id === 'modal') return fermerModal();
  const nav = e.target.closest('[data-nav]');
  if (nav) return aller(nav.dataset.nav);
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const { action, id } = b.dataset;
  const item = id ? etat.items.find(i => i.id === id) : null;

  switch (action) {
    case 'menu': document.body.classList.toggle('menu-ouvert'); break;
    case 'fermer-modal': fermerModal(); break;

    case 'ajout-item': formItem(b.dataset.cat); break;
    case 'modif-item': formItem(item.catId, id); break;
    case 'suppr-item':
      if (confirm(`Supprimer « ${item.nom} » ?`)) {
        etat.items = etat.items.filter(i => i.id !== id);
        sauver(); render(); toast('🗑 Supprimé');
      }
      break;
    case 'plus':
    case 'moins': {
      const sens = action === 'plus' ? 1 : -1;
      if (estLaine(item)) item.stock = Math.max(0, arrondi(num(item.stock) + sens * (num(item.poidsPelote) || 50)));
      else item.quantite = Math.max(0, num(item.quantite) + sens);
      sauver(); render();
      break;
    }
    case 'voir-item':
      vue.page = 'cat'; vue.catId = item.catId; vue.sous = ''; vue.filtre = item.nom;
      vue.recherche = ''; $('#rechercheGlobale').value = '';
      fermerModal(); render(); window.scrollTo(0, 0);
      break;
    case 'filtre-sous': vue.sous = b.dataset.sous; render(); break;
    case 'filtre-statut': vue.statut = b.dataset.statut; render(); break;

    case 'ajout-projet': formProjet(); break;
    case 'modif-projet': formProjet(id); break;
    case 'suppr-projet': {
      const p = etat.projets.find(x => x.id === id);
      if (confirm(`Supprimer le projet « ${p.nom} » ?`)) {
        etat.projets = etat.projets.filter(x => x.id !== id);
        sauver(); render(); toast('🗑 Projet supprimé');
      }
      break;
    }
    case 'lire-video':
      b.outerHTML = `<div class="video lecture"><iframe src="https://www.youtube.com/embed/${b.dataset.yt}?autoplay=1" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
      break;
    case 'ajout-ligne-video': $('#lignesVideos').insertAdjacentHTML('beforeend', ligneVideo()); break;
    case 'ajout-ligne-mat': $('#lignesMat').insertAdjacentHTML('beforeend', ligneMat()); break;
    case 'suppr-ligne': b.closest('.ligne').remove(); break;

    case 'choisir-couleur': $('#cCouleur').value = b.dataset.couleur; calculer(); break;

    case 'ajout-sous': ajouterSous(id); break;
    case 'suppr-sous': {
      const c = cat(id);
      c.sous.splice(+b.dataset.i, 1);
      sauver(); render();
      break;
    }
    case 'ajout-cat': {
      const nom = $('#nouvNom').value.trim();
      if (!nom) return toast('Donne un nom à la catégorie');
      etat.categories.push({ id: uid(), nom, icone: $('#nouvIcone').value.trim() || '📦', type: $('#nouvType').value, sous: [] });
      sauver(); render(); toast('✅ Catégorie créée');
      break;
    }
    case 'suppr-cat': {
      const c = cat(id);
      const n = etat.items.filter(i => i.catId === id).length;
      if (confirm(`Supprimer la catégorie « ${c.nom} »${n ? ` et ses ${n} élément(s)` : ''} ?`)) {
        etat.categories = etat.categories.filter(x => x.id !== id);
        etat.items = etat.items.filter(i => i.catId !== id);
        sauver(); render();
      }
      break;
    }

    case 'export': {
      const blob = new Blob([JSON.stringify(etat, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mon-atelier-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      break;
    }
    case 'reset':
      if (confirm('Tout effacer (matériel, projets, catégories) ? Fais une sauvegarde avant !') && confirm('Vraiment sûr(e) ?')) {
        etat = JSON.parse(JSON.stringify(DEFAUT));
        sauver(); aller('accueil');
      }
      break;
  }
});

function ajouterSous(catId) {
  const input = document.querySelector(`[data-sous-input="${catId}"]`);
  const v = input.value.trim();
  const c = cat(catId);
  if (v && !c.sous.includes(v)) { c.sous.push(v); sauver(); render(); }
}

/* ---------- Saisie ---------- */
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'rechercheGlobale') {
    vue.recherche = t.value;
    if (t.value.trim()) vue.page = 'recherche';
    else if (vue.page === 'recherche') vue.page = 'accueil';
    render();
  } else if (t.id === 'filtreCat') {
    vue.filtre = t.value;
    renderListe();
  } else if (['cCouleur', 'cGrammes', 'cEpais', 'cProche', 'cHex'].includes(t.id)) {
    if (t.id === 'cHex') $('#cProche').checked = true;
    calculer();
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.catChamp) {
    const c = cat(t.dataset.id);
    c[t.dataset.catChamp] = t.value.trim() || c[t.dataset.catChamp];
    sauver(); renderNav();
  } else if (t.id === 'importFichier' && t.files[0]) {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      try {
        const d = JSON.parse(lecteur.result);
        if (!Array.isArray(d.categories)) throw new Error();
        if (!confirm('Remplacer toutes tes données actuelles par cette sauvegarde ?')) return;
        etat = { categories: d.categories, items: d.items || [], projets: d.projets || [] };
        sauver(); render(); toast('✅ Sauvegarde importée');
      } catch (err) { toast('⚠️ Ce fichier n’est pas une sauvegarde valide'); }
    };
    lecteur.readAsText(t.files[0]);
    t.value = '';
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') fermerModal();
  if (e.key === 'Enter' && e.target.dataset.sousInput) ajouterSous(e.target.dataset.sousInput);
});

/* ---------- Démarrage ---------- */
render();


/* =========================================================
   ✂️ PELOTES ENTAMÉES — à coller À LA FIN de script.js
   ========================================================= */

// Calcule pelotes pleines + entamées et met à jour le stock total
function prepLaine(it) {
  const p = num(it.poidsPelote);
  if (!Array.isArray(it.entamees)) {
    // Anciennes fiches : on découpe le stock en pleines + reste entamé
    it.entamees = [];
    const s = num(it.stock);
    if (p) {
      it.pleines = Math.floor(s / p);
      const reste = arrondi(s - it.pleines * p);
      if (reste > 0) it.entamees.push(reste);
    } else {
      it.pleines = 0;
      if (s > 0) it.entamees.push(s);
    }
  }
  it.pleines = Math.max(0, num(it.pleines));
  it.entamees = it.entamees.map(num).filter(g => g > 0);
  it.stock = arrondi(it.pleines * p + it.entamees.reduce((a, g) => a + g, 0));
  return it;
}

// Nouvelle carte (remplace l'ancienne)
function carteItem(it, montrerCat = false) {
  const c = cat(it.catId) || { icone: '📦', nom: '?' };
  const laine = c.type === 'laine';
  if (laine) prepLaine(it);
  const visuel = it.image
    ? `<img class="carte-img" src="${esc(lienSur(it.image))}" alt="" loading="lazy">`
    : laine
      ? `<div class="carte-img" style="background:${esc(it.couleurHex || '#cccccc')}"></div>`
      : `<div class="carte-img icone">${esc(c.icone)}</div>`;

  const infos = [];
  if (laine) {
    const p = num(it.poidsPelote);
    infos.push(`<p class="couleur-ligne"><span class="pastille" style="background:${esc(it.couleurHex || '#cccccc')}"></span>${esc(it.couleurNom || 'Couleur ?')}</p>`);
    infos.push(`<p class="stock"><strong>${fmt(it.stock)} g</strong> <small>au total</small></p>`);
    infos.push(`<p>🧶 <b>${it.pleines}</b> pelote${it.pleines > 1 ? 's' : ''} pleine${it.pleines > 1 ? 's' : ''}${p ? ` <small>de ${fmt(p)} g</small>` : ''}</p>`);
    if (it.entamees.length) {
      infos.push(`<p>✂️ <b>${it.entamees.length}</b> entamée${it.entamees.length > 1 ? 's' : ''} <small>(clique pour changer le poids)</small></p>
        <div class="entamees">${it.entamees.map((g, i) =>
          `<button class="entamee" data-action="modif-entamee" data-id="${it.id}" data-i="${i}" title="Modifier le poids restant">${fmt(g)} g</button>`).join('')}</div>`);
    }
    if (!p) infos.push(`<p class="astuce">⚠️ Indique le poids d’une pelote (✏️) pour compter les pleines.</p>`);
    const tags = [it.epaisseur, it.aiguilles ? `🪡 ${it.aiguilles} mm` : '', it.metrage ? `${it.metrage} m / pelote` : ''].filter(Boolean);
    if (tags.length) infos.push(`<div class="tags">${tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`);
  } else {
    infos.push(`<p>Quantité : <strong>${esc(it.quantite === '' || it.quantite == null ? 1 : it.quantite)}</strong></p>`);
  }
  if (num(it.prix)) infos.push(`<p class="prix">${euros(num(it.prix))}${laine ? ' / pelote' : ''}</p>`);
  if (it.emplacement) infos.push(`<p class="place">📍 ${esc(it.emplacement)}</p>`);
  if (it.notes) infos.push(`<p class="notes">${esc(it.notes)}</p>`);
  const sousTitre = [montrerCat ? c.icone + ' ' + c.nom : '', it.marque, it.sous].filter(Boolean).join(' · ');

  return `<article class="carte">
    ${visuel}
    <div class="carte-corps">
      <h3>${esc(it.nom)}</h3>
      ${sousTitre ? `<p class="sous">${esc(sousTitre)}</p>` : ''}
      ${infos.join('')}
    </div>
    <div class="carte-actions">
      <div class="compteur">
        <button class="btn-icone" data-action="moins" data-id="${it.id}" title="${laine ? 'Retirer une pelote pleine' : 'Retirer 1'}">−</button>
        <span>${laine ? 'pleine' : 'qté'}</span>
        <button class="btn-icone" data-action="plus" data-id="${it.id}" title="${laine ? 'Ajouter une pelote pleine' : 'Ajouter 1'}">+</button>
      </div>
      ${laine ? `<button class="btn-icone" data-action="entamer" data-id="${it.id}" title="Entamer une pelote pleine">✂️</button>` : ''}
      <button class="btn-icone" data-action="modif-item" data-id="${it.id}" title="Modifier">✏️</button>
      <button class="btn-icone danger" data-action="suppr-item" data-id="${it.id}" title="Supprimer">🗑</button>
    </div>
  </article>`;
}

const ligneEntamee = (g = '') => `<div class="ligne">
  <input type="number" name="entamee" min="0" step="any" placeholder="Poids restant (g)" value="${esc(g)}">
  <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;

// Nouveau formulaire (remplace l'ancien)
function formItem(catId, id) {
  const c = cat(catId);
  const it = id ? etat.items.find(i => i.id === id) : {};
  const laine = c.type === 'laine';
  if (laine && id) prepLaine(it);
  const ch = (name, label, type = 'text', attrs = '') =>
    `<label>${label}<input type="${type}" name="${name}" value="${esc(it[name] ?? '')}" ${attrs}></label>`;

  const couleursConnues = [...new Set(toutesLaines().map(l => l.couleurNom).filter(Boolean))];
  let corps = ch('nom', 'Nom *', 'text', `required placeholder="${laine ? 'ex : Drops Nepal' : 'ex : Aquarelle Winsor & Newton 12 couleurs'}"`);
  corps += `<div class="grille-form">
    <label>Sous-catégorie
      <input name="sous" list="dl-sous" value="${esc(it.sous ?? vue.sous ?? '')}" placeholder="choisir ou écrire">
      <datalist id="dl-sous">${c.sous.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
    </label>
    ${ch('marque', laine ? 'Marque' : 'Marque / auteur')}`;

  if (laine) {
    corps += `
      ${ch('couleurNom', 'Nom de la couleur', 'text', 'list="dl-coul" placeholder="ex : bleu marine"')}
      <datalist id="dl-coul">${couleursConnues.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <label>Teinte (pour la recherche par couleur)<input type="color" name="couleurHex" value="${esc(it.couleurHex || '#cccccc')}"></label>
      <label>Épaisseur<input name="epaisseur" list="dl-ep" value="${esc(it.epaisseur ?? '')}" placeholder="choisir ou écrire"></label>
      <datalist id="dl-ep">${EPAISSEURS.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      ${ch('aiguilles', 'Aiguilles / crochet (mm)', 'text', 'placeholder="ex : 4"')}
      ${ch('poidsPelote', 'Poids d’une pelote neuve (g) *', 'number', 'min="0" step="any" required placeholder="ex : 50"')}
      ${ch('metrage', 'Métrage d’une pelote (m)', 'number', 'min="0" step="any"')}
      ${ch('pleines', '🧶 Pelotes pleines', 'number', 'min="0" step="1" placeholder="ex : 3"')}
      ${ch('prix', 'Prix d’une pelote (€)', 'number', 'min="0" step="0.01"')}`;
  } else {
    corps += ch('quantite', 'Quantité', 'number', 'min="0" step="any" placeholder="1"') + ch('prix', 'Prix (€)', 'number', 'min="0" step="0.01"');
  }
  corps += ch('emplacement', '📍 Rangé où ?', 'text', 'placeholder="ex : boîte bleue, étagère 2"') + `</div>`;
  if (laine) {
    corps += `<fieldset><legend>✂️ Pelotes entamées</legend>
      <p class="astuce">Pèse chaque pelote entamée et note ce qu’il reste. Le stock total se calcule tout seul.</p>
      <div id="lignesEntamees">${(it.entamees || []).map(ligneEntamee).join('')}</div>
      <button type="button" class="btn btn-petit" data-action="ajout-entamee">+ Ajouter une pelote entamée</button>
    </fieldset>`;
  }
  corps += ch('image', 'Photo (lien d’une image)', 'text', 'placeholder="https://…"');
  corps += `<label>Notes<textarea name="notes" rows="2">${esc(it.notes)}</textarea></label>`;

  ouvrirModal((id ? 'Modifier' : 'Ajouter') + ' – ' + c.icone + ' ' + c.nom, corps, fd => {
    const entamees = fd.getAll('entamee').map(num).filter(g => g > 0);
    const d = Object.fromEntries(fd);
    delete d.entamee;
    ['prix', 'poidsPelote', 'metrage', 'quantite', 'pleines'].forEach(k => { if (k in d) d[k] = d[k] === '' ? '' : num(d[k]); });
    if (!laine && d.quantite === '') d.quantite = 1;
    if (laine) d.entamees = entamees;
    d.nom = d.nom.trim();
    d.sous = (d.sous || '').trim();
    if (d.sous && !c.sous.includes(d.sous)) c.sous.push(d.sous);
    let cible;
    if (id) cible = Object.assign(it, d);
    else { cible = { id: uid(), catId, ...d }; etat.items.push(cible); }
    if (laine) prepLaine(cible);
    toast(id ? '✏️ Modifié' : '✅ Ajouté');
  });
}

// Boutons des pelotes (passent avant les anciens)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const { action, id } = b.dataset;

  if (action === 'ajout-entamee') {
    $('#lignesEntamees').insertAdjacentHTML('beforeend', ligneEntamee());
    $('#lignesEntamees .ligne:last-child input').focus();
    return;
  }
  if (!['plus', 'moins', 'entamer', 'modif-entamee'].includes(action)) return;
  const it = etat.items.find(i => i.id === id);
  if (!it || !estLaine(it)) return; // les autres catégories gardent l'ancien fonctionnement
  e.stopImmediatePropagation();
  prepLaine(it);

  if (action === 'plus') it.pleines++;
  if (action === 'moins') {
    if (it.pleines > 0) it.pleines--;
    else return toast('Plus de pelote pleine');
  }
  if (action === 'entamer') {
    if (it.pleines < 1) return toast('Aucune pelote pleine à entamer');
    const r = prompt('Combien de grammes reste-t-il sur la pelote que tu entames ?', it.poidsPelote || '');
    if (r === null) return;
    it.pleines--;
    if (num(r) > 0) it.entamees.push(num(r));
  }
  if (action === 'modif-entamee') {
    const i = +b.dataset.i;
    const r = prompt('Poids restant de cette pelote (g) ?\n0 = pelote terminée', it.entamees[i]);
    if (r === null) return;
    if (num(r) > 0) it.entamees[i] = num(r);
    else it.entamees.splice(i, 1);
  }
  prepLaine(it);
  sauver();
  render();
}, true);

// On convertit les laines déjà enregistrées
toutesLaines().forEach(prepLaine);
sauver();
render();


/* =========================================================
   🖍️ MES CRAYONS & FEUTRES (couleur par couleur)
   à coller À LA FIN de script.js
   ========================================================= */
const CATS_COULEURS = ['dessin'];               // catégories où on peut lister les couleurs
const ETATS_COUL = ['Bon', 'Presque fini', 'À racheter'];
const aCouleurs = catId => { const c = cat(catId); return !!c && (CATS_COULEURS.includes(c.id) || CATS_COULEURS.includes(norm(c.nom))); };

// Devine une teinte à partir du nom (pour l'ajout rapide)
function devinerHex(nom) {
  const n = norm(nom);
  const table = [
    ['bleu ciel', '#7ec8f0'], ['bleu marine', '#1f2f5c'], ['turquoise', '#30c0c0'], ['bleu', '#2f6fd0'],
    ['vert pomme', '#8fd14f'], ['vert sapin', '#1f5c3a'], ['vert', '#3aa55a'], ['jaune', '#f5d033'],
    ['orange', '#f28c28'], ['rouge', '#d93030'], ['bordeaux', '#7a1f30'], ['rose', '#f07aa8'],
    ['violet', '#8a4fc0'], ['lila', '#c0a0e0'], ['marron', '#7a4a2a'], ['brun', '#7a4a2a'],
    ['beige', '#e8d5b0'], ['ocre', '#c8902a'], ['gris', '#9a9a9a'], ['noir', '#222222'],
    ['blanc', '#f8f8f8'], ['dore', '#d4af37'], ['argent', '#c0c0c0'], ['peau', '#f1c9a5']
  ];
  const t = table.find(([mot]) => n.includes(mot));
  return t ? t[1] : '#cccccc';
}

const ligneCouleur = (k = {}) => `<div class="ligne ligne-couleur">
  <input type="color" name="coulHex" value="${esc(k.hex || '#e05050')}" title="Teinte">
  <input name="coulNom" placeholder="Nom ou n° (ex : 107 Rouge cerise)" value="${esc(k.nom)}">
  <input type="number" name="coulQte" min="0" step="1" value="${esc(k.qte ?? 1)}" title="Combien j'en ai">
  <select name="coulEtat">${ETATS_COUL.map(e => `<option ${e === (k.etat || 'Bon') ? 'selected' : ''}>${e}</option>`).join('')}</select>
  <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;

const blocCouleurs = it => `<fieldset class="fs-couleurs"><legend>🖍️ Mes couleurs (crayons, feutres…)</legend>
  <p class="astuce">Ajoute chaque crayon ou feutre que tu as : nom ou numéro, teinte, combien, et s’il faut le racheter.</p>
  <div id="lignesCouleurs">${(it.couleurs || []).map(ligneCouleur).join('')}</div>
  <button type="button" class="btn btn-petit" data-action="ajout-couleur">+ Ajouter une couleur</button>
  <label style="margin-top:.8rem">⚡ Ajout rapide : écris une couleur par ligne
    <textarea name="coulRapide" rows="3" placeholder="Rouge&#10;Bleu ciel&#10;107 Vert sapin"></textarea></label>
</fieldset>`;

// Ouvre le formulaire normal + ajoute la partie couleurs
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const { action, id } = b.dataset;

  if (action === 'ajout-couleur') {
    $('#lignesCouleurs').insertAdjacentHTML('beforeend', ligneCouleur());
    $('#lignesCouleurs .ligne:last-child [name=coulNom]').focus();
    return;
  }
  if (action !== 'ajout-item' && action !== 'modif-item') return;
  const it = id ? etat.items.find(i => i.id === id) : null;
  const catId = it ? it.catId : b.dataset.cat;
  if (!aCouleurs(catId)) return;
  e.stopImmediatePropagation();

  formItem(catId, id);
  $('#modalCorps .grille-form').insertAdjacentHTML('afterend', blocCouleurs(it || {}));

  const validerNormal = modalValider;
  const avant = etat.items.length;
  modalValider = fd => {
    const hex = fd.getAll('coulHex'), noms = fd.getAll('coulNom'), qtes = fd.getAll('coulQte'), etats = fd.getAll('coulEtat');
    const couleurs = noms.map((n, i) => ({ nom: n.trim(), hex: hex[i], qte: num(qtes[i]), etat: etats[i] })).filter(k => k.nom);
    String(fd.get('coulRapide') || '').split('\n').map(s => s.trim()).filter(Boolean)
      .forEach(nom => couleurs.push({ nom, hex: devinerHex(nom), qte: 1, etat: 'Bon' }));
    ['coulHex', 'coulNom', 'coulQte', 'coulEtat', 'coulRapide'].forEach(k => fd.delete(k));
    const r = validerNormal(fd);
    const cible = id ? etat.items.find(i => i.id === id) : (etat.items.length > avant ? etat.items[etat.items.length - 1] : null);
    if (cible) cible.couleurs = couleurs;
    return r;
  };
}, true);

// Affiche les couleurs sur les cartes
function chipsCouleurs(it) {
  const ks = it.couleurs || [];
  const aRacheter = ks.filter(k => k.etat === 'À racheter').length;
  const total = ks.reduce((s, k) => s + num(k.qte), 0);
  return `<div class="couleurs-crayons">
    <p><b>🖍️ ${ks.length} couleur${ks.length > 1 ? 's' : ''}</b> <small>${fmt(total)} pièce(s)${aRacheter ? ` · <span class="non-txt">${aRacheter} à racheter</span>` : ''}</small></p>
    <div class="chips-coul">${ks.map(k => `<span class="chip-coul ${k.etat === 'À racheter' ? 'racheter' : k.etat === 'Presque fini' ? 'presque' : ''}" title="${esc(k.nom)} – ${esc(k.etat)}">
      <i style="background:${esc(k.hex)}"></i>${esc(k.nom)}${num(k.qte) > 1 ? ` ×${k.qte}` : ''}</span>`).join('')}</div>
  </div>`;
}
function decorerCartes() {
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.querySelector('.couleurs-crayons')) return;
    const b = carte.querySelector('[data-action="modif-item"]');
    if (!b) return;
    const it = etat.items.find(i => i.id === b.dataset.id);
    if (it && it.couleurs && it.couleurs.length) carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', chipsCouleurs(it));
  });
}
new MutationObserver(decorerCartes).observe($('#page'), { childList: true, subtree: true });
decorerCartes();


/* =========================================================
   ✏️ CRAYONS & FEUTRES dans Dessin
   ========================================================= */
(function () {
  const dessin = etat.categories.find(c => c.id === 'dessin' || norm(c.nom) === 'dessin');
  if (!dessin) return;
  const ajouts = [
    'Crayons de couleur', 'Crayons graphite / mine', 'Crayons aquarellables', 'Crayons pastel',
    'Feutres', 'Feutres à alcool', 'Feutres pinceau', 'Feutres fins (fineliners)', 'Marqueurs peinture / Posca'
  ];
  ajouts.forEach(s => { if (!dessin.sous.includes(s)) dessin.sous.push(s); });
  sauver();
  render();
})();


/* =========================================================
   📐 DIMENSIONS dans Scrapbooking — à coller À LA FIN de script.js
   ========================================================= */
const CATS_DIMENSIONS = ['scrap', 'scrapbooking'];     // id ou nom des catégories concernées
const FORMATS = [
  ['30 × 30 cm', 30, 30], ['12 × 12 pouces', 30.5, 30.5], ['20 × 20 cm', 20, 20], ['15 × 15 cm', 15, 15],
  ['10 × 10 cm', 10, 10], ['A3', 29.7, 42], ['A4', 21, 29.7], ['A5', 14.8, 21], ['A6', 10.5, 14.8]
];
const aDimensions = catId => { const c = cat(catId); return !!c && (CATS_DIMENSIONS.includes(c.id) || CATS_DIMENSIONS.includes(norm(c.nom))); };
const texteDim = dm => !dm ? '' : (dm.format && dm.format !== 'Autre' ? dm.format + (dm.l && dm.h && !/×/.test(dm.format) ? ` (${fmt(dm.l)} × ${fmt(dm.h)} cm)` : '') : `${fmt(dm.l)} × ${fmt(dm.h)} cm`);

const blocDimensions = dm => `<fieldset class="fs-dim"><legend>📐 Dimensions</legend>
  <div class="grille-form">
    <label>Format
      <select name="dimFormat" onchange="const o=this.selectedOptions[0]; if(o.dataset.l){ this.form.dimL.value=o.dataset.l; this.form.dimH.value=o.dataset.h; }">
        <option value="">—</option>
        ${FORMATS.map(([n, l, h]) => `<option data-l="${l}" data-h="${h}" ${dm.format === n ? 'selected' : ''}>${n}</option>`).join('')}
        <option ${dm.format === 'Autre' ? 'selected' : ''}>Autre</option>
      </select></label>
    <span></span>
    <label>Largeur (cm)<input type="number" name="dimL" min="0" step="any" value="${esc(dm.l ?? '')}" placeholder="ex : 30"></label>
    <label>Hauteur (cm)<input type="number" name="dimH" min="0" step="any" value="${esc(dm.h ?? '')}" placeholder="ex : 30"></label>
  </div>
</fieldset>`;

// On repère quelle fiche s'ouvre (avant tous les autres boutons)
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || (b.dataset.action !== 'ajout-item' && b.dataset.action !== 'modif-item')) return;
  const id = b.dataset.id;
  const it = id ? etat.items.find(i => i.id === id) : null;
  const catId = it ? it.catId : b.dataset.cat;
  if (!aDimensions(catId)) return;
  const avant = etat.items.length;

  setTimeout(() => {   // la fenêtre est ouverte : on ajoute les champs
    const grille = $('#modalCorps .grille-form');
    if (!grille || !$('#modal').classList.contains('ouvert')) return;
    grille.insertAdjacentHTML('afterend', blocDimensions((it && it.dimensions) || {}));

    const validerAvant = modalValider;
    modalValider = fd => {
      const dm = { format: fd.get('dimFormat') || '', l: num(fd.get('dimL')), h: num(fd.get('dimH')) };
      ['dimFormat', 'dimL', 'dimH'].forEach(k => fd.delete(k));
      const r = validerAvant(fd);
      const cible = id ? etat.items.find(i => i.id === id) : (etat.items.length > avant ? etat.items[etat.items.length - 1] : null);
      if (cible) {
        if (dm.format || dm.l || dm.h) cible.dimensions = dm;
        else delete cible.dimensions;
      }
      return r;
    };
  }, 0);
}, true);

// Affiche les dimensions sur les cartes
function decorerDimensions() {
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.querySelector('.dim-ligne')) return;
    const b = carte.querySelector('[data-action="modif-item"]');
    if (!b) return;
    const it = etat.items.find(i => i.id === b.dataset.id);
    if (!it || !it.dimensions) return;
    const t = texteDim(it.dimensions);
    if (t) carte.querySelector('.carte-corps h3').insertAdjacentHTML('afterend', `<p class="dim-ligne"><span class="tag">📐 ${esc(t)}</span></p>`);
  });
}
new MutationObserver(decorerDimensions).observe($('#page'), { childList: true, subtree: true });
decorerDimensions();


/* =========================================================
   📓 CARNETS + 📐 PAPIER POUR CARNET + 🎨 KIT SCRAPBOOKING
   à coller À LA FIN de script.js (après le bloc dimensions)
   ========================================================= */

/* ---------- 1. Dimensions aussi dans Carnets ---------- */
CATS_DIMENSIONS.push('carnets', 'carnet');

/* ---------- Outils communs ---------- */
const CAT_SCRAP = ['scrap', 'scrapbooking'];
const estScrap = catId => { const c = cat(catId); return !!c && (CAT_SCRAP.includes(c.id) || CAT_SCRAP.includes(norm(c.nom))); };
const estCarnet = it => { const c = cat(it.catId); return !!c && (c.id === 'carnets' || ['carnets', 'carnet'].includes(norm(c.nom))); };
const aDims = it => it.dimensions && num(it.dimensions.l) > 0 && num(it.dimensions.h) > 0;
const qteDe = it => (it.quantite === '' || it.quantite == null) ? 1 : num(it.quantite);

const TEINTES = {
  'Rose': '#f4a6c1', 'Rouge': '#d93a3a', 'Orange': '#f29340', 'Jaune': '#f5d547', 'Vert': '#5fb26b',
  'Vert sauge': '#a7b99a', 'Bleu': '#4a86d6', 'Bleu clair': '#9fd0f0', 'Violet': '#9a6cc9', 'Marron': '#8a5a3b',
  'Beige': '#e8d6b5', 'Crème': '#f7f0dc', 'Blanc': '#ffffff', 'Gris': '#a0a0a0', 'Noir': '#222222',
  'Doré': '#d4af37', 'Argenté': '#c4c4c4', 'Multicolore': 'conic-gradient(#e44, #fb3, #4c4, #39f, #a5e, #e44)'
};
// Couleurs qui vont bien ensemble
const ACCORDS = {
  'Rose': ['Vert sauge', 'Doré', 'Blanc', 'Gris', 'Crème'], 'Rouge': ['Blanc', 'Noir', 'Doré', 'Beige'],
  'Orange': ['Bleu', 'Marron', 'Crème', 'Jaune'], 'Jaune': ['Gris', 'Bleu', 'Blanc', 'Vert'],
  'Vert': ['Rose', 'Beige', 'Marron', 'Blanc'], 'Vert sauge': ['Rose', 'Crème', 'Doré', 'Blanc'],
  'Bleu': ['Blanc', 'Jaune', 'Orange', 'Argenté'], 'Bleu clair': ['Rose', 'Blanc', 'Argenté', 'Beige'],
  'Violet': ['Jaune', 'Argenté', 'Gris', 'Rose'], 'Marron': ['Beige', 'Crème', 'Vert', 'Orange'],
  'Beige': ['Marron', 'Blanc', 'Doré', 'Vert sauge'], 'Crème': ['Marron', 'Rose', 'Vert sauge', 'Doré'],
  'Blanc': ['Noir', 'Doré', 'Rose', 'Bleu'], 'Gris': ['Jaune', 'Rose', 'Blanc', 'Noir'],
  'Noir': ['Blanc', 'Doré', 'Rouge', 'Argenté'], 'Doré': ['Noir', 'Blanc', 'Crème', 'Rose'],
  'Argenté': ['Bleu', 'Gris', 'Blanc', 'Violet'], 'Multicolore': ['Blanc', 'Noir']
};
const pastilleT = t => `<i class="pt" style="background:${TEINTES[t] || '#ccc'}" title="${esc(t)}"></i>`;
const scrapItems = () => etat.items.filter(i => estScrap(i.catId));
const tousThemes = () => [...new Set(scrapItems().flatMap(i => i.themes || []))].sort((a, b) => a.localeCompare(b, 'fr'));

/* ---------- 2. Thèmes & couleurs dans le formulaire Scrapbooking ---------- */
const blocTheme = it => `<fieldset class="fs-theme"><legend>🏷️ Thèmes & couleurs</legend>
  <label>Thèmes (sépare-les par des virgules)
    <input name="themesTxt" value="${esc((it.themes || []).join(', '))}" placeholder="ex : Noël, Vintage, Bébé, Voyage"></label>
  ${tousThemes().length ? `<p class="aide">Mes thèmes (clique pour ajouter) :</p><div class="puces">${tousThemes().map(t =>
    `<button type="button" class="puce" data-action="theme-form" data-theme="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>` : ''}
  <p class="aide">Couleurs principales :</p>
  <div class="teintes-choix">${Object.keys(TEINTES).map(t =>
    `<label class="teinte-choix"><input type="checkbox" name="teinte" value="${esc(t)}" ${(it.teintes || []).includes(t) ? 'checked' : ''}>${pastilleT(t)}${esc(t)}</label>`).join('')}</div>
</fieldset>`;

window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  if (b.dataset.action === 'theme-form') {
    const inp = $('#modalCorps [name=themesTxt]');
    const liste = inp.value.split(',').map(s => s.trim()).filter(Boolean);
    if (!liste.includes(b.dataset.theme)) liste.push(b.dataset.theme);
    inp.value = liste.join(', ');
    return;
  }
  if (b.dataset.action !== 'ajout-item' && b.dataset.action !== 'modif-item') return;
  const id = b.dataset.id;
  const it = id ? etat.items.find(i => i.id === id) : null;
  const catId = it ? it.catId : b.dataset.cat;
  if (!estScrap(catId)) return;
  const avant = etat.items.length;

  setTimeout(() => {
    const grille = $('#modalCorps .grille-form');
    if (!grille || !$('#modal').classList.contains('ouvert')) return;
    grille.insertAdjacentHTML('afterend', blocTheme(it || {}));
    const validerAvant = modalValider;
    modalValider = fd => {
      const themes = [...new Set(String(fd.get('themesTxt') || '').split(',').map(s => s.trim()).filter(Boolean))];
      const teintes = fd.getAll('teinte');
      fd.delete('themesTxt'); fd.delete('teinte');
      const r = validerAvant(fd);
      const cible = id ? etat.items.find(i => i.id === id) : (etat.items.length > avant ? etat.items[etat.items.length - 1] : null);
      if (cible) { cible.themes = themes; cible.teintes = teintes; }
      return r;
    };
  }, 0);
}, true);

/* ---------- 3. Panneau « Qu'est-ce qui va bien ensemble ? » ---------- */
const kit = { teintes: [], types: [], themes: [], accords: true };

function panneauKit() {
  const c = cat(vue.catId);
  const utilisees = [...new Set(scrapItems().flatMap(i => i.teintes || []))];
  const teintes = Object.keys(TEINTES).filter(t => utilisees.includes(t));
  const themes = tousThemes();
  const puces = (groupe, liste, avecPastille) => liste.map(v =>
    `<button class="puce ${kit[groupe].includes(v) ? 'active' : ''}" data-kit="${groupe}" data-v="${esc(v)}">${avecPastille ? pastilleT(v) : ''}${esc(v)}</button>`).join('');
  return `<section class="panneau" id="panneauKit">
    <h2>🎨 Qu’est-ce qui va bien ensemble ?</h2>
    <p class="aide">Choisis des couleurs, des types de matériaux et des thèmes : je te montre ce que tu as qui s’accorde.</p>
    <div class="kit-filtres">
      <div><b>Couleurs</b>
        ${teintes.length ? `<div class="puces">${puces('teintes', teintes, true)}</div>
        <label class="check"><input type="checkbox" id="kitAccords" ${kit.accords ? 'checked' : ''}> Ajouter les couleurs qui s’accordent</label>`
        : '<p class="aide">Coche des couleurs sur tes matériaux (✏️) pour filtrer ici.</p>'}</div>
      <div><b>Types de matériaux</b><div class="puces">${puces('types', c.sous, false)}</div></div>
      <div><b>Thèmes</b>${themes.length ? `<div class="puces">${puces('themes', themes, false)}</div>`
        : '<p class="aide">Ajoute des thèmes à tes matériaux (✏️) et ils apparaîtront ici automatiquement.</p>'}</div>
    </div>
    <div class="ligne-boutons"><button class="btn btn-petit" data-kit="reset">↺ Effacer les filtres</button></div>
    <div id="kitResultat"></div>
  </section>`;
}

function renderKit() {
  const el = $('#kitResultat');
  if (!el) return;
  if (!kit.teintes.length && !kit.types.length && !kit.themes.length) {
    el.innerHTML = '<p class="aide">👆 Sélectionne au moins un filtre pour composer ton kit.</p>';
    return;
  }
  const accords = [];
  if (kit.accords) kit.teintes.forEach(t => (ACCORDS[t] || []).forEach(a => { if (!kit.teintes.includes(a) && !accords.includes(a)) accords.push(a); }));
  const teintes = [...kit.teintes, ...accords];

  const res = scrapItems()
    .filter(i => !kit.types.length || kit.types.includes(i.sous))
    .filter(i => !teintes.length || (i.teintes || []).some(t => teintes.includes(t)))
    .filter(i => !kit.themes.length || (i.themes || []).some(t => kit.themes.includes(t)))
    .map(i => ({ i, score: (i.teintes || []).filter(t => kit.teintes.includes(t)).length * 2
      + (i.teintes || []).filter(t => accords.includes(t)).length
      + (i.themes || []).filter(t => kit.themes.includes(t)).length * 2 }))
    .sort((a, b) => b.score - a.score);

  if (!res.length) { el.innerHTML = vide('Rien ne correspond… essaie avec moins de filtres.'); return; }

  const groupes = {};
  res.forEach(r => (groupes[r.i.sous || 'Sans type'] ||= []).push(r.i));
  el.innerHTML = `
    <p class="verdict ok">✨ <b>Ton kit : ${res.length} matériau${res.length > 1 ? 'x' : ''}</b> dans ${Object.keys(groupes).length} type(s).
      ${accords.length ? `<br><small>Couleurs qui s’accordent ajoutées : ${accords.map(a => pastilleT(a) + esc(a)).join(' ')}</small>` : ''}</p>
    ${Object.entries(groupes).map(([type, its]) => `
      <div class="kit-groupe"><h3>${esc(type)} <small>(${its.length})</small></h3>
        <div class="kit-items">${its.map(i => `
          <button class="kit-item" data-action="voir-item" data-id="${i.id}">
            <span class="kit-pts">${(i.teintes || []).map(pastilleT).join('')}</span>
            <b>${esc(i.nom)}</b>
            <small>${esc([aDims(i) ? texteDim(i.dimensions) : '', (i.themes || []).join(', '), i.emplacement ? '📍 ' + i.emplacement : ''].filter(Boolean).join(' · '))}</small>
          </button>`).join('')}</div>
      </div>`).join('')}`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-kit]');
  if (!b) return;
  if (b.dataset.kit === 'reset') {
    kit.teintes = []; kit.types = []; kit.themes = [];
    document.querySelectorAll('#panneauKit .puce.active').forEach(p => p.classList.remove('active'));
  } else {
    const liste = kit[b.dataset.kit], v = b.dataset.v;
    const i = liste.indexOf(v);
    if (i >= 0) liste.splice(i, 1); else liste.push(v);
    b.classList.toggle('active', i < 0);
  }
  renderKit();
});

/* ---------- 4. Calculateur : quel papier pour mon carnet ? ---------- */
const ZONES = [
  ['pleine', 'La page entière', 1, 1], ['demi-h', 'La moitié (haut ou bas)', 1, .5],
  ['demi-v', 'La moitié (gauche ou droite)', .5, 1], ['quart', 'Un quart de page', .5, .5],
  ['double', 'La double page', 2, 1]
];
const calcPapier = { carnet: '', zone: 'pleine', marge: 0 };

function panneauPapier() {
  const carnets = etat.items.filter(i => estCarnet(i) && aDims(i));
  if (carnets.length && !carnets.some(c => c.id === calcPapier.carnet)) calcPapier.carnet = carnets[0].id;
  return `<section class="panneau" id="calcCarnet">
    <h2>📓 Quel papier pour mon carnet ?</h2>
    ${!carnets.length ? '<p class="aide">Ajoute les dimensions de tes carnets (✏️ dans Carnets) pour utiliser ce calcul.</p>' : `
    <div class="calc-form">
      <label>Carnet<select id="ppCarnet">${carnets.map(c => `<option value="${c.id}" ${c.id === calcPapier.carnet ? 'selected' : ''}>${esc(c.nom)} – ${esc(texteDim(c.dimensions))}</option>`).join('')}</select></label>
      <label>Je veux couvrir<select id="ppZone">${ZONES.map(z => `<option value="${z[0]}" ${z[0] === calcPapier.zone ? 'selected' : ''}>${z[1]}</option>`).join('')}</select></label>
      <label>Marge tout autour (cm)<input id="ppMarge" type="number" min="0" step="0.1" value="${calcPapier.marge}"></label>
    </div>
    <div id="ppResultat"></div>`}
  </section>`;
}

function calculerPapier() {
  const el = $('#ppResultat');
  if (!el) return;
  const carnet = etat.items.find(i => i.id === calcPapier.carnet);
  if (!carnet) return;
  const z = ZONES.find(x => x[0] === calcPapier.zone);
  const m = num(calcPapier.marge);
  const w = arrondi(num(carnet.dimensions.l) * z[2] - 2 * m);
  const h = arrondi(num(carnet.dimensions.h) * z[3] - 2 * m);
  if (w <= 0 || h <= 0) { el.innerHTML = vide('La marge est trop grande pour cette zone.'); return; }

  const papiers = scrapItems().filter(aDims);
  if (!papiers.length) { el.innerHTML = vide('Ajoute les dimensions de tes papiers dans Scrapbooking (✏️).'); return; }

  const e = 1e-9;
  const morceaux = (L, H) => Math.max(Math.floor(L / w + e) * Math.floor(H / h + e), Math.floor(L / h + e) * Math.floor(H / w + e));
  const res = papiers.map(p => ({ p, n: morceaux(num(p.dimensions.l), num(p.dimensions.h)), q: qteDe(p) }));
  const ok = res.filter(r => r.n > 0).sort((a, b) => b.n * b.q - a.n * a.q);
  const non = res.filter(r => !r.n);

  el.innerHTML = `
    <div class="verdict ${ok.length ? 'ok' : 'non'}">Morceau à découper : <b>${fmt(w)} × ${fmt(h)} cm</b><br>
      ${ok.length ? `✅ <b>${ok.length} papier${ok.length > 1 ? 's' : ''}</b> ${ok.length > 1 ? 'conviennent' : 'convient'}.` : '❌ Aucun de tes papiers n’est assez grand pour ça.'}</div>
    ${ok.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Papier</th><th>Format</th><th>1 feuille donne</th><th>Avec mon stock</th><th>Rangé</th></tr></thead>
      <tbody>${ok.map(({ p, n, q }) => `<tr>
        <td>${(p.teintes || []).map(pastilleT).join('')} <button class="lien" data-action="voir-item" data-id="${p.id}">${esc(p.nom)}</button>
          <br><small>${esc([p.sous, (p.themes || []).join(', ')].filter(Boolean).join(' · '))}</small></td>
        <td>${esc(texteDim(p.dimensions))}</td>
        <td><b>${n} morceau${n > 1 ? 'x' : ''}</b></td>
        <td>${fmt(q)} feuille(s) → <b>${fmt(n * q)}</b> ${z[0] === 'double' ? 'double(s) page(s)' : z[0] === 'pleine' ? 'page(s)' : 'morceau(x)'}</td>
        <td>${esc(p.emplacement || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${non.length ? `<p class="aide">Trop petits : ${non.map(r => `${esc(r.p.nom)} (${esc(texteDim(r.p.dimensions))})`).join(', ')}</p>` : ''}`;
}

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'ppCarnet') calcPapier.carnet = t.value;
  else if (t.id === 'ppZone') calcPapier.zone = t.value;
  else if (t.id === 'ppMarge') calcPapier.marge = t.value;
  else if (t.id === 'kitAccords') { kit.accords = t.checked; renderKit(); return; }
  else return;
  calculerPapier();
});
document.addEventListener('change', e => {
  if (e.target.id === 'kitAccords') { kit.accords = e.target.checked; renderKit(); }
});

/* ---------- 5. Ajout automatique des panneaux et des étiquettes ---------- */
function decorerScrap() {
  // Panneau kit dans Scrapbooking
  if (vue.page === 'cat' && estScrap(vue.catId) && !$('#panneauKit') && $('.barre-filtres')) {
    $('.barre-filtres').insertAdjacentHTML('afterend', panneauKit());
    renderKit();
  }
  // Panneau papier dans le calculateur
  if (vue.page === 'calcul' && !$('#calcCarnet') && $('#calcResultat')) {
    $('#page').insertAdjacentHTML('beforeend', panneauPapier());
    calculerPapier();
  }
  // Thèmes et couleurs sur les cartes
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.querySelector('.theme-ligne')) return;
    const b = carte.querySelector('[data-action="modif-item"]');
    if (!b) return;
    const it = etat.items.find(i => i.id === b.dataset.id);
    if (!it || (!(it.themes || []).length && !(it.teintes || []).length)) return;
    carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', `<div class="theme-ligne">
      ${(it.teintes || []).map(pastilleT).join('')}
      ${(it.themes || []).map(t => `<span class="tag tag-theme">🏷️ ${esc(t)}</span>`).join('')}</div>`);
  });
}
new MutationObserver(decorerScrap).observe($('#page'), { childList: true, subtree: true });
decorerScrap();


/* =========================================================
   📷 PHOTOS DEPUIS LA GALERIE — à coller À LA FIN de script.js
   ========================================================= */

// Réduit la photo pour qu'elle prenne peu de place dans le navigateur
function photoReduite(fichier, max = 700) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = ko;
    img.src = URL.createObjectURL(fichier);
  });
}

// Ajoute le bouton « galerie » dans chaque formulaire qui a un champ photo
function ajouterBoutonPhoto() {
  const champ = $('#modalCorps [name="image"]');
  if (!champ || champ.dataset.galerie) return;
  champ.dataset.galerie = '1';
  const label = champ.closest('label');
  if (label && label.firstChild.nodeType === 3) label.firstChild.textContent = '📷 Photo (galerie ou lien)';
  label.insertAdjacentHTML('afterend', `<div class="photo-choix">
    <label class="btn btn-petit">🖼️ Choisir dans la galerie<input type="file" accept="image/*" class="photo-fichier" hidden></label>
    <button type="button" class="btn btn-petit danger" data-action="photo-retirer">Retirer la photo</button>
    <img class="photo-apercu" alt="">
  </div>`);
  majApercu();
}
function majApercu() {
  const champ = $('#modalCorps [name="image"]'), apercu = $('#modalCorps .photo-apercu');
  if (!champ || !apercu) return;
  const v = champ.value.trim();
  const estPhoto = v.startsWith('data:');
  champ.style.display = estPhoto ? 'none' : '';
  apercu.style.display = v ? 'block' : 'none';
  if (v) apercu.src = estPhoto ? v : lienSur(v);
  $('#modalCorps [data-action="photo-retirer"]').style.display = v ? '' : 'none';
}
new MutationObserver(ajouterBoutonPhoto).observe($('#modalCorps'), { childList: true });

document.addEventListener('change', async e => {
  if (!e.target.classList.contains('photo-fichier') || !e.target.files[0]) return;
  try {
    $('#modalCorps [name="image"]').value = await photoReduite(e.target.files[0]);
    majApercu();
  } catch (err) { toast('⚠️ Impossible de lire cette photo'); }
  e.target.value = '';
});
document.addEventListener('input', e => { if (e.target.name === 'image' && e.target.closest('#modalCorps')) majApercu(); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-action="photo-retirer"]')) {
    $('#modalCorps [name="image"]').value = '';
    majApercu();
  }
});

// Corrige l'affichage des photos de la galerie sur les cartes
function corrigerPhotos() {
  document.querySelectorAll('#page img[src^="https://data:"]').forEach(img => {
    img.src = img.getAttribute('src').replace('https://', '');
  });
}
new MutationObserver(corrigerPhotos).observe($('#page'), { childList: true, subtree: true });
corrigerPhotos();

// Clique sur une photo pour l'agrandir
document.body.insertAdjacentHTML('beforeend', '<div id="zoomPhoto" class="zoom-photo"><img alt=""></div>');
document.addEventListener('click', e => {
  const img = e.target.closest('#page img.carte-img');
  if (img) { $('#zoomPhoto img').src = img.src; $('#zoomPhoto').classList.add('ouvert'); return; }
  if (e.target.closest('#zoomPhoto')) $('#zoomPhoto').classList.remove('ouvert');
});


/* =========================================================
   ✨ PACK « PLUS » — à coller À LA FIN de script.js
   (après tous les autres blocs)
   Courses · Envies · Stock bas · Compteur de rangs · Déduire la laine
   Galerie · Patrons · Rangements · Statistiques · Mode sombre · Idée au hasard
   ========================================================= */

/* ---------- Chargement : on garde aussi les nouvelles listes ---------- */
function charger() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (d && Array.isArray(d.categories)) return Object.assign({ items: [], projets: [] }, d);
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAUT));
}
function completerEtat() {
  etat.reglages = Object.assign({ seuilLaine: 100, seuilQte: 0 }, etat.reglages || {});
  etat.courses = etat.courses || [];
  etat.envies = etat.envies || [];
}
completerEtat();

// Import d'une sauvegarde (garde courses, envies, réglages)
window.addEventListener('change', e => {
  const t = e.target;
  if (t.id !== 'importFichier' || !t.files[0]) return;
  e.stopImmediatePropagation();
  const lecteur = new FileReader();
  lecteur.onload = () => {
    try {
      const d = JSON.parse(lecteur.result);
      if (!Array.isArray(d.categories)) throw new Error();
      if (!confirm('Remplacer toutes tes données actuelles par cette sauvegarde ?')) return;
      etat = Object.assign({ items: [], projets: [] }, d);
      completerEtat(); sauver(); render(); toast('✅ Sauvegarde importée');
    } catch (err) { toast('⚠️ Ce fichier n’est pas une sauvegarde valide'); }
  };
  lecteur.readAsText(t.files[0]);
  t.value = '';
}, true);

/* ---------- Petits outils ---------- */
const auHasard = a => a[Math.floor(Math.random() * a.length)];
const lienItem = i => `<button class="lien" data-action="voir-item" data-id="${i.id}">${esc(i.nom)}</button>`;
const grammesDe = q => { const m = String(q || '').match(/(\d+(?:[.,]\d+)?)\s*g\b/i) || String(q || '').trim().match(/^(\d+(?:[.,]\d+)?)$/); return m ? num(m[1]) : 0; };
const dateFr = d => d ? new Date(d).toLocaleDateString('fr-FR') : '';
function valeurItem(it) {
  if (estLaine(it)) return num(it.poidsPelote) ? num(it.prix) * num(it.stock) / num(it.poidsPelote) : 0;
  return num(it.prix) * qteDe(it);
}
function estBas(it) {
  if (estLaine(it)) { prepLaine(it); return num(it.stock) <= num(etat.reglages.seuilLaine); }
  return qteDe(it) <= num(etat.reglages.seuilQte);
}
// Ouvre la fiche avec tous les champs (couleurs, dimensions, thèmes…)
function ouvrirFiche(id) {
  const b = document.createElement('button');
  b.dataset.action = 'modif-item'; b.dataset.id = id; b.hidden = true;
  document.body.appendChild(b); b.click(); b.remove();
}

/* ---------- 🛒 Liste de courses ---------- */
function listeAuto() {
  const out = [];
  etat.items.forEach(it => {
    if (estBas(it)) out.push(estLaine(it)
      ? { type: 'laine', it, txt: it.nom + (it.couleurNom ? ' – ' + it.couleurNom : ''), detail: `il reste ${fmt(it.stock)} g`, hex: it.couleurHex }
      : { type: 'qte', it, txt: it.nom, detail: `quantité : ${fmt(qteDe(it))}` });
    (it.couleurs || []).forEach((k, i) => {
      if (k.etat === 'À racheter') out.push({ type: 'couleur', it, i, txt: k.nom, detail: it.nom, hex: k.hex });
    });
  });
  return out;
}
function pageCourses() {
  const auto = listeAuto();
  const r = etat.reglages;
  return `
    <div class="entete"><h1>🛒 Liste de courses</h1>
      <button class="btn" data-plus="copier-courses">📋 Copier la liste</button></div>
    <section class="panneau">
      <h2>⚡ À racheter (automatique)</h2>
      <p class="aide">Les laines presque finies, le matériel épuisé et les couleurs marquées « À racheter ».</p>
      ${auto.length ? `<ul class="courses">${auto.map(a => `
        <li>${a.hex ? `<i class="pt" style="background:${esc(a.hex)}"></i>` : esc(cat(a.it.catId)?.icone || '')}
          <span><b>${esc(a.txt)}</b> <small>${esc(a.detail)}</small></span>
          <button class="btn btn-petit" data-plus="achete-auto" data-type="${a.type}" data-id="${a.it.id}" data-i="${a.i ?? ''}">✔️ Acheté</button></li>`).join('')}</ul>`
        : '<p class="aide">Rien à racheter pour l’instant 🎉</p>'}
      <details class="seuils"><summary>⚙️ Quand considérer qu’un stock est bas ?</summary>
        <div class="calc-form">
          <label>Laine : moins de (g)<input type="number" id="seuilLaine" min="0" step="10" value="${esc(r.seuilLaine)}"></label>
          <label>Autre matériel : quantité ≤<input type="number" id="seuilQte" min="0" step="1" value="${esc(r.seuilQte)}"></label>
        </div></details>
    </section>
    <section class="panneau">
      <h2>✍️ Ma liste</h2>
      <div class="ligne"><input id="nouvelleCourse" placeholder="ex : colle double face, 2 pelotes de coton rose…">
        <button class="btn btn-principal" data-plus="ajout-course">Ajouter</button></div>
      ${etat.courses.length ? `<ul class="courses">${etat.courses.map(c => `
        <li class="${c.fait ? 'fait' : ''}"><label class="check"><input type="checkbox" data-course="${c.id}" ${c.fait ? 'checked' : ''}> ${esc(c.texte)}</label>
          <button class="btn-icone danger" data-plus="suppr-course" data-id="${c.id}">✕</button></li>`).join('')}</ul>
        ${etat.courses.some(c => c.fait) ? '<button class="btn btn-petit" data-plus="vider-courses">🧹 Retirer les cochées</button>' : ''}`
        : '<p class="aide">Ta liste est vide.</p>'}
    </section>`;
}

/* ---------- 💝 Liste d'envies ---------- */
function pageEnvies() {
  const total = etat.envies.reduce((s, e) => s + num(e.prix), 0);
  return `
    <div class="entete"><h1>💝 Mes envies</h1>
      <button class="btn btn-principal" data-plus="ajout-envie">+ Nouvelle envie</button></div>
    ${etat.envies.length ? `<p class="resume">${etat.envies.length} envie(s)${total ? ' · ' + euros(total) + ' au total' : ''}</p>
    <div class="grille">${etat.envies.map(e => {
      const c = cat(e.catId) || { icone: '📦', nom: '' };
      return `<article class="carte">
        ${e.image ? `<img class="carte-img" src="${esc(e.image.startsWith('data:') ? e.image : lienSur(e.image))}" alt="">` : `<div class="carte-img icone">${esc(c.icone)}</div>`}
        <div class="carte-corps">
          <h3>${esc(e.nom)}</h3><p class="sous">${esc(c.icone + ' ' + c.nom)}</p>
          ${num(e.prix) ? `<p class="prix">${euros(num(e.prix))}</p>` : ''}
          ${e.lien ? `<p><a href="${esc(lienSur(e.lien))}" target="_blank" rel="noopener">🔗 Voir en magasin</a></p>` : ''}
          ${e.notes ? `<p class="notes">${esc(e.notes)}</p>` : ''}
        </div>
        <div class="carte-actions">
          <button class="btn btn-petit" data-plus="envie-achetee" data-id="${e.id}">✅ Acheté</button>
          <button class="btn-icone" data-plus="envie-courses" data-id="${e.id}" title="Ajouter à la liste de courses">🛒</button>
          <button class="btn-icone" data-plus="modif-envie" data-id="${e.id}" title="Modifier">✏️</button>
          <button class="btn-icone danger" data-plus="suppr-envie" data-id="${e.id}" title="Supprimer">🗑</button>
        </div></article>`;
    }).join('')}</div>` : vide('Note ici le matériel qui te fait envie. Quand tu l’achètes, il passe dans ton stock en un clic !')}`;
}
function formEnvie(id) {
  const e = id ? etat.envies.find(x => x.id === id) : { catId: etat.categories[0]?.id };
  ouvrirModal(id ? 'Modifier l’envie' : 'Nouvelle envie', `
    <label>Quoi ? *<input name="nom" required value="${esc(e.nom)}" placeholder="ex : Feutres Posca pastel"></label>
    <div class="grille-form">
      <label>Catégorie<select name="catId">${etat.categories.map(c => `<option value="${c.id}" ${c.id === e.catId ? 'selected' : ''}>${esc(c.icone + ' ' + c.nom)}</option>`).join('')}</select></label>
      <label>Prix (€)<input type="number" name="prix" min="0" step="0.01" value="${esc(e.prix ?? '')}"></label>
    </div>
    <label>Lien du magasin<input name="lien" value="${esc(e.lien)}" placeholder="https://…"></label>
    <label>Photo<input name="image" value="${esc(e.image)}" placeholder="https://…"></label>
    <label>Notes<textarea name="notes" rows="2">${esc(e.notes)}</textarea></label>`, fd => {
    const d = Object.fromEntries(fd);
    d.nom = d.nom.trim(); d.prix = d.prix === '' ? '' : num(d.prix);
    if (id) Object.assign(e, d); else etat.envies.unshift({ id: uid(), ...d });
    toast('💝 Envie enregistrée');
  });
}

/* ---------- 🏆 Galerie des projets terminés ---------- */
function pageGalerie() {
  const finis = etat.projets.filter(p => p.statut === 'Terminé')
    .sort((a, b) => String(b.fin || '').localeCompare(String(a.fin || '')));
  return `<h1>🏆 Mes réalisations</h1>
    <p class="intro">${finis.length} projet(s) terminé(s). Bravo ! 👏</p>
    ${finis.length ? `<div class="grille galerie">${finis.map(p => {
      const jours = p.debut && p.fin ? Math.max(1, Math.round((new Date(p.fin) - new Date(p.debut)) / 864e5)) : 0;
      const mat = (p.materiel || []).map(m => etat.items.find(i => i.id === m.itemId)).filter(Boolean);
      return `<article class="carte">
        ${p.image ? `<img class="carte-img grande" src="${esc(p.image.startsWith('data:') ? p.image : lienSur(p.image))}" alt="">` : '<div class="carte-img icone grande">🏆</div>'}
        <div class="carte-corps">
          <h3>${esc(p.nom)}</h3>
          <p class="sous">${esc([p.technique, p.fin ? 'terminé le ' + dateFr(p.fin) : '', jours ? `en ${jours} jour${jours > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '))}</p>
          ${mat.length ? `<p><small>🧺 ${mat.map(i => esc(i.nom)).join(', ')}</small></p>` : ''}
          ${p.description ? `<p class="notes">${esc(p.description)}</p>` : ''}
        </div>
        <div class="carte-actions"><button class="btn-icone" data-action="modif-projet" data-id="${p.id}" title="Modifier">✏️</button></div>
      </article>`;
    }).join('')}</div>` : vide('Quand un projet passe en « Terminé », il apparaît ici.')}`;
}

/* ---------- 📦 Mes rangements ---------- */
let filtreRangement = '';
function pageRangements() {
  return `<h1>📦 Mes rangements</h1>
    <p class="intro">Tout ton matériel regroupé par boîte, tiroir ou étagère (champ « Rangé où ? »).</p>
    <div class="barre-filtres"><input type="search" id="rgFiltre" placeholder="Chercher une boîte ou un objet…" value="${esc(filtreRangement)}"></div>
    <div id="rgListe">${listeRangements()}</div>`;
}
function listeRangements() {
  const groupes = {};
  etat.items.forEach(it => {
    const cle = (it.emplacement || '').trim() || '❓ Rangement non indiqué';
    (groupes[cle] ||= []).push(it);
  });
  const q = filtreRangement;
  const entrees = Object.entries(groupes)
    .filter(([lieu, its]) => !q || correspond({ lieu }, q) || its.some(i => correspond(i, q)))
    .sort(([a], [b]) => a.startsWith('❓') - b.startsWith('❓') || a.localeCompare(b, 'fr'));
  if (!entrees.length) return vide(etat.items.length ? 'Aucun rangement ne correspond.' : 'Ajoute du matériel avec « Rangé où ? » rempli.');
  return `<div class="rangements">${entrees.map(([lieu, its]) => `
    <section class="boite"><h3>${lieu.startsWith('❓') ? '' : '📦 '}${esc(lieu)} <small>(${its.length})</small></h3>
      <ul>${its.sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map(i => `
        <li>${esc(cat(i.catId)?.icone || '')} ${lienItem(i)}
          <small>${esc(estLaine(i) ? `${i.couleurNom || ''} · ${fmt(i.stock)} g` : `× ${fmt(qteDe(i))}`)}</small></li>`).join('')}</ul>
    </section>`).join('')}</div>`;
}

/* ---------- 📊 Statistiques ---------- */
function barresStats(lignes) {
  const max = Math.max(...lignes.map(l => l.v), 1);
  return lignes.length ? `<div class="barres">${lignes.map(l => `
    <div class="barre-ligne"><span class="barre-nom">${l.label}</span>
      <div class="barre-fond"><div style="width:${(l.v / max) * 100}%;${l.couleur ? 'background:' + l.couleur : ''}"></div></div>
      <span class="barre-val">${l.txt}</span></div>`).join('')}</div>` : '<p class="aide">Pas encore de données.</p>';
}
function pageStats() {
  const laines = toutesLaines();
  laines.forEach(prepLaine);
  const valeur = etat.items.reduce((s, i) => s + valeurItem(i), 0);
  const grammes = laines.reduce((s, l) => s + num(l.stock), 0);
  const coulCrayons = etat.items.reduce((s, i) => s + (i.couleurs || []).length, 0);

  const parCat = etat.categories.map(c => {
    const its = etat.items.filter(i => i.catId === c.id);
    const v = its.reduce((s, i) => s + valeurItem(i), 0);
    return { label: esc(c.icone + ' ' + c.nom), v: its.length, txt: `${its.length}${v ? ' · ' + euros(v) : ''}` };
  });
  const coul = {};
  laines.forEach(l => { const k = (l.couleurNom || 'Sans nom').trim(); (coul[k] ||= { g: 0, hex: l.couleurHex }).g += num(l.stock); });
  const topCoul = Object.entries(coul).sort((a, b) => b[1].g - a[1].g).slice(0, 6)
    .map(([n, o]) => ({ label: `<i class="pt" style="background:${esc(o.hex || '#ccc')}"></i>${esc(n)}`, v: o.g, txt: fmt(o.g) + ' g', couleur: o.hex }));
  const marques = {};
  etat.items.forEach(i => { if (i.marque) marques[i.marque.trim()] = (marques[i.marque.trim()] || 0) + 1; });
  const topMarques = Object.entries(marques).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, v]) => ({ label: esc(n), v, txt: v }));
  const themes = {};
  etat.items.forEach(i => (i.themes || []).forEach(t => themes[t] = (themes[t] || 0) + 1));
  const topThemes = Object.entries(themes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, v]) => ({ label: '🏷️ ' + esc(n), v, txt: v }));
  const statuts = STATUTS.map(s => ({ label: esc(s), v: etat.projets.filter(p => p.statut === s).length })).map(o => ({ ...o, txt: o.v }));
  const envies = etat.envies.reduce((s, e) => s + num(e.prix), 0);

  return `<h1>📊 Mes statistiques</h1>
    <div class="stats chiffres">
      <div class="stat"><span class="stat-icone">📦</span><strong>${etat.items.length}</strong><span>éléments</span></div>
      <div class="stat"><span class="stat-icone">💶</span><strong>${euros(valeur)}</strong><span>valeur estimée</span><small>(là où le prix est noté)</small></div>
      <div class="stat"><span class="stat-icone">🧶</span><strong>${grammes >= 1000 ? fmt(grammes / 1000) + ' kg' : fmt(grammes) + ' g'}</strong><span>de laine</span></div>
      <div class="stat"><span class="stat-icone">🖍️</span><strong>${coulCrayons}</strong><span>couleurs de crayons/feutres</span></div>
      <div class="stat"><span class="stat-icone">🏆</span><strong>${etat.projets.filter(p => p.statut === 'Terminé').length}</strong><span>projets terminés</span></div>
      <div class="stat"><span class="stat-icone">💝</span><strong>${euros(envies)}</strong><span>d’envies</span></div>
    </div>
    <div class="stats-grille">
      <section class="panneau"><h2>Par catégorie</h2>${barresStats(parCat)}</section>
      <section class="panneau"><h2>Couleurs de laine</h2>${barresStats(topCoul)}</section>
      <section class="panneau"><h2>Marques préférées</h2>${barresStats(topMarques)}</section>
      <section class="panneau"><h2>Projets</h2>${barresStats(statuts)}</section>
      <section class="panneau"><h2>Thèmes de scrap</h2>${barresStats(topThemes)}</section>
    </div>`;
}

/* ---------- 🎲 Idée au hasard ---------- */
function ideeHasard() {
  const choix = [];
  const themes = tousThemes();
  if (themes.length) choix.push(() => {
    const t = auHasard(themes);
    const parType = {};
    scrapItems().filter(i => (i.themes || []).includes(t)).forEach(i => (parType[i.sous || 'Autre'] ||= []).push(i));
    const sel = Object.values(parType).map(auHasard).slice(0, 4);
    const carnets = etat.items.filter(estCarnet);
    const c = carnets.length ? auHasard(carnets) : null;
    return `📒 <b>Une page « ${esc(t)} »</b>${c ? ` dans ${lienItem(c)}` : ''} avec : ${sel.map(lienItem).join(', ')}`;
  });
  const laines = toutesLaines().filter(l => { prepLaine(l); return num(l.stock) >= 30; });
  if (laines.length) choix.push(() => {
    const l = auHasard(laines), g = num(l.stock);
    const idee = g < 100 ? 'des petits amigurumis, des marque-pages ou des fleurs au crochet'
      : g < 300 ? 'un bonnet, des mitaines ou un tote bag'
      : g < 600 ? 'une écharpe, un snood ou un châle' : 'un pull, un gilet ou un plaid';
    return `🧶 Avec <b>${fmt(g)} g</b> de ${lienItem(l)}${l.couleurNom ? ' (' + esc(l.couleurNom) + ')' : ''}, tu pourrais faire ${idee}.`;
  });
  const coul = etat.items.flatMap(i => (i.couleurs || []).filter(k => k.etat !== 'À racheter'));
  if (coul.length >= 3) choix.push(() => {
    const s = [...coul].sort(() => Math.random() - .5).slice(0, 3);
    return `🎨 <b>Défi palette</b> : un dessin avec seulement ${s.map(k => `<span class="chip-coul"><i style="background:${esc(k.hex)}"></i>${esc(k.nom)}</span>`).join(' ')}`;
  });
  const attente = etat.projets.filter(p => p.statut === 'En pause' || p.statut === 'Idée');
  if (attente.length) choix.push(() => { const p = auHasard(attente); return `📌 Et si tu reprenais <b>${esc(p.nom)}</b> ? <small>(${esc(p.statut)})</small>`; });
  if (!choix.length) return 'Ajoute un peu de matériel (laines, thèmes de scrap, couleurs de crayons) et je te proposerai des idées !';
  return auHasard(choix)();
}

/* ---------- 📄 Patrons + date de fin dans les projets ---------- */
const lignePatron = (pt = {}) => {
  const estImg = String(pt.lien || '').startsWith('data:');
  return `<div class="ligne ligne-patron">
    <input name="patTitre" placeholder="Titre (ex : Grille du pull)" value="${esc(pt.titre)}">
    <input name="patLien" placeholder="Lien (site, Google Drive, PDF en ligne…)" value="${esc(pt.lien)}" ${estImg ? 'style="display:none"' : ''}>
    <img class="patron-apercu" ${estImg ? `src="${esc(pt.lien)}"` : 'style="display:none"'} alt="">
    <label class="btn btn-petit" title="Photo de la grille depuis la galerie">🖼️<input type="file" accept="image/*" class="patron-fichier" hidden></label>
    <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;
};
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  if (b.dataset.action === 'ajout-patron') { $('#lignesPatrons').insertAdjacentHTML('beforeend', lignePatron()); return; }
  if (b.dataset.action !== 'ajout-projet' && b.dataset.action !== 'modif-projet') return;
  const id = b.dataset.id;
  const p = id ? etat.projets.find(x => x.id === id) : null;
  const avant = etat.projets.length;
  setTimeout(() => {
    const fsVideos = $('#lignesVideos')?.closest('fieldset');
    if (!fsVideos || $('#lignesPatrons')) return;
    fsVideos.insertAdjacentHTML('afterend', `<fieldset><legend>📄 Patrons & grilles</legend>
      <div id="lignesPatrons">${((p && p.patrons) || []).map(lignePatron).join('')}</div>
      <button type="button" class="btn btn-petit" data-action="ajout-patron">+ Ajouter un patron</button></fieldset>`);
    const validerAvant = modalValider;
    modalValider = fd => {
      const titres = fd.getAll('patTitre'), liens = fd.getAll('patLien');
      const patrons = liens.map((l, i) => ({ titre: titres[i].trim(), lien: l.trim() })).filter(x => x.lien);
      fd.delete('patTitre'); fd.delete('patLien');
      const r = validerAvant(fd);
      const cible = id ? etat.projets.find(x => x.id === id) : (etat.projets.length > avant ? etat.projets[0] : null);
      if (cible) {
        cible.patrons = patrons;
        if (cible.statut === 'Terminé') { cible.fin = cible.fin || new Date().toISOString().slice(0, 10); cible.avancement = 100; }
        else delete cible.fin;
      }
      return r;
    };
  }, 0);
}, true);
document.addEventListener('change', async e => {
  if (!e.target.classList.contains('patron-fichier') || !e.target.files[0]) return;
  const ligne = e.target.closest('.ligne-patron');
  try {
    const data = await photoReduite(e.target.files[0], 1400);
    ligne.querySelector('[name=patLien]').value = data;
    ligne.querySelector('[name=patLien]').style.display = 'none';
    const img = ligne.querySelector('.patron-apercu');
    img.src = data; img.style.display = '';
  } catch (err) { toast('⚠️ Impossible de lire cette image'); }
  e.target.value = '';
});

/* ---------- Laine : retirer des grammes du stock ---------- */
function deduireLaine(it, g) {
  prepLaine(it);
  let reste = g;
  it.entamees.sort((a, b) => a - b);
  while (reste > 0) {
    if (it.entamees.length) {
      if (it.entamees[0] <= reste) reste -= it.entamees.shift();
      else { it.entamees[0] = arrondi(it.entamees[0] - reste); reste = 0; }
    } else if (it.pleines > 0 && num(it.poidsPelote)) {
      it.pleines--; it.entamees.push(num(it.poidsPelote));
    } else break;
  }
  prepLaine(it);
  return arrondi(reste);
}

/* ---------- Clics du pack ---------- */
document.addEventListener('click', e => {
  // Compteur de rangs
  const r = e.target.closest('[data-rang]');
  if (r) {
    const p = etat.projets.find(x => x.id === r.dataset.id);
    if (r.dataset.rang === '+') p.rangs = num(p.rangs) + 1;
    if (r.dataset.rang === '-') p.rangs = Math.max(0, num(p.rangs) - 1);
    if (r.dataset.rang === '0' && confirm('Remettre le compteur à zéro ?')) p.rangs = 0;
    sauver();
    r.closest('.rangs').querySelector('.rang-num').textContent = num(p.rangs);
    return;
  }
  // Déduire la laine d'un projet
  const dd = e.target.closest('[data-deduire]');
  if (dd) {
    const p = etat.projets.find(x => x.id === dd.dataset.id);
    const m = p.materiel[+dd.dataset.deduire];
    const it = etat.items.find(i => i.id === m.itemId);
    const g = grammesDe(m.qte);
    if (!confirm(`Retirer ${fmt(g)} g de « ${it.nom} » de ton stock ?`)) return;
    const manque = deduireLaine(it, g);
    m.deduit = true;
    sauver(); render();
    toast(manque ? `⚠️ Il manquait ${fmt(manque)} g dans le stock` : `➖ ${fmt(g)} g retirés du stock`);
    return;
  }
  // Patron en image : l'agrandir
  const z = e.target.closest('[data-patron-img]');
  if (z) {
    const p = etat.projets.find(x => x.id === z.dataset.id);
    $('#zoomPhoto img').src = p.patrons[+z.dataset.patronImg].lien;
    $('#zoomPhoto').classList.add('ouvert');
    return;
  }
  if (e.target.closest('[data-action="sombre"]')) {
    document.body.classList.toggle('sombre');
    try { localStorage.setItem('mon-atelier-sombre', document.body.classList.contains('sombre') ? '1' : ''); } catch (err) {}
    renderNav();
    return;
  }
  if (e.target.closest('[data-plus="idee"]')) { $('#ideeTexte').innerHTML = ideeHasard(); return; }

  const b = e.target.closest('[data-plus]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.plus) {
    case 'ajout-course': {
      const v = $('#nouvelleCourse').value.trim();
      if (!v) return;
      etat.courses.push({ id: uid(), texte: v, fait: false });
      sauver(); rafraichir();
      $('#nouvelleCourse').focus();
      break;
    }
    case 'suppr-course': etat.courses = etat.courses.filter(c => c.id !== id); sauver(); rafraichir(); break;
    case 'vider-courses': etat.courses = etat.courses.filter(c => !c.fait); sauver(); rafraichir(); break;
    case 'achete-auto': {
      const it = etat.items.find(i => i.id === id);
      if (b.dataset.type === 'couleur') it.couleurs[+b.dataset.i].etat = 'Bon';
      else if (b.dataset.type === 'laine') {
        const n = prompt(`Combien de pelotes pleines de « ${it.nom} » as-tu achetées ?`, '1');
        if (n === null) return;
        prepLaine(it); it.pleines += num(n); prepLaine(it);
      } else {
        const n = prompt(`Combien de « ${it.nom} » as-tu acheté ?`, '1');
        if (n === null) return;
        it.quantite = qteDe(it) + num(n);
      }
      sauver(); rafraichir(); toast('✅ Stock mis à jour');
      break;
    }
    case 'copier-courses': {
      const lignes = [...listeAuto().map(a => `- ${a.txt} (${a.detail})`), ...etat.courses.filter(c => !c.fait).map(c => `- ${c.texte}`)];
      const texte = '🛒 Liste de courses\n' + (lignes.join('\n') || '(vide)');
      (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject())
        .then(() => toast('📋 Liste copiée !'))
        .catch(() => prompt('Copie ta liste :', texte));
      break;
    }
    case 'ajout-envie': formEnvie(); break;
    case 'modif-envie': formEnvie(id); break;
    case 'suppr-envie':
      if (confirm('Supprimer cette envie ?')) { etat.envies = etat.envies.filter(x => x.id !== id); sauver(); rafraichir(); }
      break;
    case 'envie-courses': {
      const en = etat.envies.find(x => x.id === id);
      etat.courses.push({ id: uid(), texte: en.nom + (num(en.prix) ? ` (${euros(num(en.prix))})` : ''), fait: false });
      sauver(); renderNav(); toast('🛒 Ajouté à la liste de courses');
      break;
    }
    case 'envie-achetee': {
      const en = etat.envies.find(x => x.id === id);
      const c = cat(en.catId) || etat.categories[0];
      const it = { id: uid(), catId: c.id, nom: en.nom, prix: en.prix, image: en.image || '', notes: en.notes || '' };
      if (c.type !== 'laine') it.quantite = 1;
      etat.items.push(it);
      etat.envies = etat.envies.filter(x => x.id !== id);
      sauver();
      vue.page = 'cat'; vue.catId = c.id; vue.sous = ''; vue.filtre = '';
      render();
      ouvrirFiche(it.id);
      toast('🎉 Ajouté à ton stock, complète la fiche !');
      break;
    }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.course) {
    const c = etat.courses.find(x => x.id === t.dataset.course);
    c.fait = t.checked; sauver(); rafraichir();
  } else if (t.id === 'seuilLaine' || t.id === 'seuilQte') {
    etat.reglages[t.id] = num(t.value); sauver(); rafraichir();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'rgFiltre') { filtreRangement = e.target.value; $('#rgListe').innerHTML = listeRangements(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'nouvelleCourse') $('[data-plus="ajout-course"]').click();
});

/* ---------- Nouvelles pages + menu ---------- */
const MES_PAGES = { courses: pageCourses, envies: pageEnvies, galerie: pageGalerie, rangements: pageRangements, stats: pageStats };
function routerMesPages() {
  const f = MES_PAGES[vue.page];
  if (f && !$(`#page [data-ma-page="${vue.page}"]`)) $('#page').innerHTML = `<div data-ma-page="${vue.page}">${f()}</div>`;
}
function rafraichir() { $('#page').innerHTML = ''; routerMesPages(); renderNav(); }

function menuPlus() {
  if ($('#nav .nav-plus')) return;
  const nbCourses = listeAuto().length + etat.courses.filter(c => !c.fait).length;
  $('#nav').insertAdjacentHTML('beforeend', `
    <div class="nav-titre nav-plus">Plus</div>
    ${lien('courses', '🛒', 'Liste de courses', nbCourses || '')}
    ${lien('envies', '💝', 'Mes envies', etat.envies.length || '')}
    ${lien('rangements', '📦', 'Mes rangements')}
    ${lien('galerie', '🏆', 'Réalisations', etat.projets.filter(p => p.statut === 'Terminé').length || '')}
    ${lien('stats', '📊', 'Statistiques')}
    <button class="nav-lien" data-action="sombre"><span>${document.body.classList.contains('sombre') ? '☀️' : '🌙'}</span>${document.body.classList.contains('sombre') ? 'Mode clair' : 'Mode sombre'}</button>`);
}

/* ---------- Décorations des cartes et de l'accueil ---------- */
function decorerPlus() {
  routerMesPages();

  // Accueil : alerte + idée au hasard
  if (vue.page === 'accueil' && $('.raccourcis') && !$('#ideeHasard')) {
    const n = listeAuto().length;
    $('.raccourcis').insertAdjacentHTML('afterend', `
      ${n ? `<div class="alerte-bas">⚠️ <span><b>${n}</b> chose${n > 1 ? 's' : ''} à racheter ou presque fini${n > 1 ? 'es' : 'e'}</span>
        <button class="btn btn-petit" data-nav="courses">🛒 Voir la liste</button></div>` : ''}
      <section class="panneau" id="ideeHasard"><h2>🎲 Idée au hasard</h2>
        <p id="ideeTexte">${ideeHasard()}</p>
        <button class="btn btn-principal" data-plus="idee">🎲 Une autre idée</button></section>`);
  }

  // Badge « stock bas » sur le matériel
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.plus) return;
    carte.dataset.plus = '1';
    const bi = carte.querySelector('[data-action="modif-item"]');
    if (bi) {
      const it = etat.items.find(i => i.id === bi.dataset.id);
      if (it && estBas(it)) carte.querySelector('.carte-corps').insertAdjacentHTML('afterbegin', '<span class="badge-bas">⚠️ Stock bas</span>');
      return;
    }
    const bp = carte.querySelector('[data-action="modif-projet"]');
    if (!bp || carte.closest('.galerie')) return;
    const p = etat.projets.find(x => x.id === bp.dataset.id);
    if (!p) return;
    const corps = carte.querySelector('.carte-corps');

    // Déduire la laine utilisée
    const lis = carte.querySelectorAll('.materiel li');
    let k = 0;
    (p.materiel || []).forEach((m, idx) => {
      const it = etat.items.find(i => i.id === m.itemId);
      if (!it) return;
      const li = lis[k++];
      if (!li || !estLaine(it)) return;
      const g = grammesDe(m.qte);
      if (m.deduit) li.insertAdjacentHTML('beforeend', ' <small class="ok-txt">✔️ déduit</small>');
      else if (g) li.insertAdjacentHTML('beforeend', ` <button class="puce puce-deduire" data-deduire="${idx}" data-id="${p.id}" title="Retirer du stock">➖ déduire ${fmt(g)} g</button>`);
    });

    // Patrons
    if ((p.patrons || []).length) corps.insertAdjacentHTML('beforeend', `<p><b>📄 Patrons :</b></p><div class="puces">${p.patrons.map((pt, i) =>
      pt.lien.startsWith('data:')
        ? `<button class="puce" data-patron-img="${i}" data-id="${p.id}">🖼️ ${esc(pt.titre || 'Grille')}</button>`
        : `<a class="puce" href="${esc(lienSur(pt.lien))}" target="_blank" rel="noopener">📄 ${esc(pt.titre || 'Patron')}</a>`).join('')}</div>`);

    // Compteur de rangs
    if (p.statut !== 'Terminé') corps.insertAdjacentHTML('beforeend', `<div class="rangs">
      <span>🧮 Rangs</span>
      <button class="btn-icone" data-rang="-" data-id="${p.id}">−</button>
      <b class="rang-num">${num(p.rangs)}</b>
      <button class="btn-icone" data-rang="+" data-id="${p.id}">+</button>
      <button class="btn-icone" data-rang="0" data-id="${p.id}" title="Remettre à zéro">↺</button></div>`);
    else if (p.fin) corps.insertAdjacentHTML('beforeend', `<p class="ok-txt">🏁 Terminé le ${dateFr(p.fin)}</p>`);
  });
}

new MutationObserver(menuPlus).observe($('#nav'), { childList: true });
new MutationObserver(decorerPlus).observe($('#page'), { childList: true, subtree: true });

// Démarrage
try { if (localStorage.getItem('mon-atelier-sombre')) document.body.classList.add('sombre'); } catch (e) {}
render();


/* =========================================================
   🚀 PACK 2 — à coller À LA FIN de script.js (après plus.js)
   Compte mail + synchro · Scanner code-barres/QR · Nuancier
   Outils tricot · Journal de projet · Favoris · Livres (lu, note, ISBN)
   Budget & achats · Ajout en masse
   ========================================================= */

/* 👇👇 COLLE ICI LA CONFIG FIREBASE (voir les explications) 👇👇 */
var FIREBASE_CONFIG = {
  apiKey: "AIzaSyAcSIX1jQ2aqrPGf8h64Z0nu87QS9kEbg0",
  authDomain: "mon-atelier-kathy.firebaseapp.com",
  projectId: "mon-atelier-kathy",
  storageBucket: "mon-atelier-kathy.firebasestorage.app",
  messagingSenderId: "459407169323",
  appId: "1:459407169323:web:7154b013332ec8d855d76e",
  measurementId: "G-3F47KNNVRF"
};
/* exemple :
var FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "mon-atelier-12345.firebaseapp.com",
  projectId: "mon-atelier-12345",
  storageBucket: "mon-atelier-12345.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
*/

/* ---------- Variables (var : utilisables partout) ---------- */
var fbAuth = null, fbDb = null, fbUser = null, envoiTimer = null, syncTexte = '';
var dernierCat = null, dernierId = null;
var scanMode = null, scanCode = '', lecteurScan = null, pack2Pret = false;

/* ---------- Réglages et données en plus ---------- */
function completerEtat() {
  etat.reglages = Object.assign({ seuilLaine: 100, seuilQte: 0, budget: 0 }, etat.reglages || {});
  etat.courses = etat.courses || [];
  etat.envies = etat.envies || [];
  etat.achats = etat.achats || [];
}
completerEtat();
if (!etat.reglages.achatsActifs) {          // le matériel déjà là ne compte pas comme un achat
  etat.items.forEach(i => { if (!i.ajoute) i.ajoute = 'avant'; });
  etat.reglages.achatsActifs = true;
}

/* ---------- Sauvegarde (+ achats + envoi au compte) ---------- */
function sauver() {
  marquerAchats();
  try { localStorage.setItem(CLE, JSON.stringify(etat)); }
  catch (e) { toast('⚠️ Impossible d’enregistrer (stockage plein ?)'); }
  if (pack2Pret) { majInfoSync({ modif: true }); planifierEnvoi(); }
}
function marquerAchats() {
  if (!etat.reglages || !etat.reglages.achatsActifs) return;
  const auj = new Date().toISOString().slice(0, 10);
  etat.items.forEach(it => {
    if (!it.ajoute) it.ajoute = auj;
    if (it.ajoute === auj) it.depense = arrondi(valeurItem(it) * 100) / 100;   // figé le lendemain
  });
}

/* ---------- Outils ---------- */
function chargerScript(src) {
  return new Promise((ok, ko) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = ko;
    document.head.appendChild(s);
  });
}
const estLivre = catId => { const c = cat(catId); return !!c && (c.id === 'livres' || ['livres', 'livre'].includes(norm(c.nom))); };
const estIsbn = c => /^97[89]\d{10}$/.test(String(c).trim());
function teinteDe(hex) {
  let [r, g, b] = hexVersRgb(hex).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

// Retient quelle fiche est ouverte
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || (b.dataset.action !== 'ajout-item' && b.dataset.action !== 'modif-item')) return;
  const it = b.dataset.id ? etat.items.find(i => i.id === b.dataset.id) : null;
  dernierId = it ? it.id : null;
  dernierCat = it ? it.catId : b.dataset.cat;
}, true);

/* =========================================================
   📚 LIVRES : infos depuis l'ISBN
   ========================================================= */
async function infosIsbn(isbn) {
  try {
    const d = await (await fetch('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn)).json();
    const v = d.items && d.items[0] && d.items[0].volumeInfo;
    if (v) return {
      titre: v.title + (v.subtitle ? ' – ' + v.subtitle : ''),
      auteur: (v.authors || []).join(', '),
      image: v.imageLinks ? String(v.imageLinks.thumbnail || '').replace('http://', 'https://') : ''
    };
  } catch (e) {}
  try {
    const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`);
    if (r.ok) {
      const d = await r.json();
      let auteur = '';
      if (d.authors && d.authors[0]) { try { auteur = (await (await fetch('https://openlibrary.org' + d.authors[0].key + '.json')).json()).name || ''; } catch (e) {} }
      return { titre: d.title, auteur, image: `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg` };
    }
  } catch (e) {}
  return null;
}
async function remplirDepuisIsbn() {
  const f = $('#modalForm');
  const code = f.querySelector('[name=code]').value.trim();
  if (!estIsbn(code)) return toast('Ce n’est pas un ISBN (13 chiffres commençant par 978 ou 979)');
  toast('🔎 Recherche du livre…');
  const inf = await infosIsbn(code);
  if (!inf) return toast('Livre introuvable, remplis à la main');
  if (inf.titre) f.querySelector('[name=nom]').value = inf.titre;
  if (inf.auteur && f.querySelector('[name=marque]')) f.querySelector('[name=marque]').value = inf.auteur;
  if (inf.image && !f.querySelector('[name=image]').value) { f.querySelector('[name=image]').value = inf.image; if (typeof majApercu === 'function') majApercu(); }
  toast('📚 Livre trouvé !');
}

/* ---------- Champs en plus dans les fiches (code-barres, lecture) ---------- */
function champsEnPlus() {
  const corps = $('#modalCorps');
  const grille = corps.querySelector('.grille-form');
  if (!grille || !corps.querySelector('[name=emplacement]') || corps.querySelector('[name=code]')) return;
  const it = dernierId ? etat.items.find(i => i.id === dernierId) || {} : {};
  let html = `<label>🏷️ Code-barres / QR
    <span class="ligne" style="margin:0"><input name="code" value="${esc(it.code ?? '')}" placeholder="scanne ou tape le code">
    <button type="button" class="btn-icone" data-plus2="scan-form" title="Scanner">📷</button></span></label>`;
  if (estLivre(dernierCat)) {
    html += `<label>📖 Lecture<select name="lecture">${['', 'Pas lu', 'En cours', 'Lu'].map(v => `<option ${v === (it.lecture || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>⭐ Ma note<select name="note">${['', '1', '2', '3', '4', '5'].map(v => `<option value="${v}" ${v === String(it.note || '') ? 'selected' : ''}>${v ? '★'.repeat(v) + '☆'.repeat(5 - v) : '—'}</option>`).join('')}</select></label>
      <span><button type="button" class="btn btn-petit" data-plus2="isbn">🔎 Remplir avec l’ISBN</button></span>`;
  }
  grille.insertAdjacentHTML('beforeend', html);
}
new MutationObserver(champsEnPlus).observe($('#modalCorps'), { childList: true });

/* =========================================================
   📷 SCANNER CODE-BARRES / QR
   ========================================================= */
document.body.insertAdjacentHTML('beforeend', `
  <div id="scanner" class="scanner-fond"><div class="scanner">
    <div class="modal-tete"><h2>📷 Scanner un code</h2><button class="btn-icone" data-plus2="scan-fermer">✕</button></div>
    <div id="scanVideo"></div><div id="scanFichierZone" hidden></div>
    <div class="ligne-boutons scan-actions">
      <label class="btn btn-petit">📸 Photo du code<input type="file" accept="image/*" id="scanFichier" hidden></label>
      <span class="ligne" style="margin:0;flex:1"><input id="scanManuel" placeholder="ou tape le code"><button class="btn btn-petit" data-plus2="scan-ok">OK</button></span>
    </div>
    <div id="scanResultat"></div>
  </div></div>`);
$('.topbar').insertAdjacentHTML('beforeend', '<button class="btn btn-scan" data-plus2="scanner" title="Scanner un code-barres">📷<span> Scanner</span></button>');

async function ouvrirScanner(mode) {
  scanMode = mode;
  $('#scanner').classList.add('ouvert');
  $('#scanResultat').innerHTML = '';
  $('#scanManuel').value = '';
  $('#scanVideo').innerHTML = '<p class="aide">Chargement de la caméra…</p>';
  try {
    await chargerScript('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js');
    $('#scanVideo').innerHTML = '';
    lecteurScan = new Html5Qrcode('scanVideo');
    await lecteurScan.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 150 } }, code => codeTrouve(code), () => {});
  } catch (e) {
    $('#scanVideo').innerHTML = '<p class="aide">📵 Caméra indisponible ici. Prends une photo du code ou tape-le.<br><small>(Sur CodePen, ouvre l’aperçu en plein écran ↗ pour autoriser la caméra.)</small></p>';
  }
}
async function arreterCamera() {
  try { if (lecteurScan && lecteurScan.isScanning) await lecteurScan.stop(); } catch (e) {}
  lecteurScan = null;
  $('#scanVideo').innerHTML = '';
}
async function fermerScanner() { await arreterCamera(); $('#scanner').classList.remove('ouvert'); }

async function codeTrouve(code) {
  code = String(code).trim();
  if (!code) return;
  scanCode = code;
  await arreterCamera();
  if (scanMode === 'form') {
    $('#modalForm [name=code]').value = code;
    await fermerScanner();
    if (estLivre(dernierCat) && estIsbn(code)) remplirDepuisIsbn();
    return;
  }
  const its = etat.items.filter(i => String(i.code || '').trim() === code);
  if (its.length) {
    $('#scanResultat').innerHTML = `<div class="verdict ok">✅ <b>Tu l’as déjà !</b> <small>(code ${esc(code)})</small></div>
      ${its.map(i => `<div class="scan-item">${esc(cat(i.catId)?.icone || '')} <b>${esc(i.nom)}</b>
        <small>${esc(estLaine(i) ? `${i.couleurNom || ''} · ${fmt(i.stock)} g` : `× ${fmt(qteDe(i))}`)}${i.emplacement ? ' · 📍 ' + esc(i.emplacement) : ''}</small>
        <button class="btn btn-petit" data-plus2="scan-voir" data-id="${i.id}">Voir</button></div>`).join('')}
      <button class="btn btn-petit" data-plus2="scanner">📷 Scanner autre chose</button>`;
  } else {
    const livreId = etat.categories.find(c => estLivre(c.id))?.id;
    $('#scanResultat').innerHTML = `<div class="verdict non">🆕 <b>Pas dans ton stock</b> <small>(code ${esc(code)})</small></div>
      <label>L’ajouter dans<select id="scanCat">${etat.categories.map(c => `<option value="${c.id}" ${estIsbn(code) && c.id === livreId ? 'selected' : ''}>${esc(c.icone + ' ' + c.nom)}</option>`).join('')}</select></label>
      <button class="btn btn-principal" data-plus2="scan-ajouter">➕ Ajouter à mon stock</button>
      <p class="aide">…ou c’est un objet que tu as déjà mais sans code :</p>
      <div class="ligne"><select id="scanAssocier">${optionsItems()}</select><button class="btn btn-petit" data-plus2="scan-associer">🔗 Associer</button></div>`;
  }
}

/* =========================================================
   📔 JOURNAL DE PROJET
   ========================================================= */
function ouvrirJournal(id) {
  const p = etat.projets.find(x => x.id === id);
  const entrees = (p.journal || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  ouvrirModal('📔 Journal – ' + p.nom, `
    <label>Nouvelle note<textarea name="jTexte" rows="3" placeholder="Où j’en suis, ce que j’ai changé, une astuce…"></textarea></label>
    <label>Photo<input name="image" placeholder="https://…"></label>
    <div class="journal">${entrees.length ? entrees.map(j => `
      <div class="journal-entree">
        <div class="journal-date">${new Date(j.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
          <button type="button" class="btn-icone danger" data-plus2="journal-suppr" data-id="${p.id}" data-j="${j.id}" title="Supprimer">🗑</button></div>
        ${j.texte ? `<p>${esc(j.texte)}</p>` : ''}
        ${j.image ? `<img src="${esc(j.image.startsWith('data:') ? j.image : lienSur(j.image))}" alt="">` : ''}
      </div>`).join('') : '<p class="aide">Pas encore de note. Ajoute la première ! 🌱</p>'}</div>`, fd => {
    const texte = String(fd.get('jTexte') || '').trim(), image = String(fd.get('image') || '').trim();
    if (!texte && !image) { fermerModal(); return false; }
    (p.journal ||= []).push({ id: uid(), date: new Date().toISOString(), texte, image });
    toast('📔 Note ajoutée');
  });
}

/* =========================================================
   📥 AJOUT EN MASSE
   ========================================================= */
function ouvrirMasse(catId) {
  const c = cat(catId), laine = c.type === 'laine';
  const cols = laine ? 'Nom ; Marque ; Couleur ; Pelotes pleines ; Poids d’une pelote (g) ; Prix ; Rangé où'
    : 'Nom ; Marque ; Sous-catégorie ; Quantité ; Prix ; Rangé où';
  ouvrirModal('📥 Ajout en masse – ' + c.icone + ' ' + c.nom, `
    <p class="astuce">Une ligne = un objet. Sépare les colonnes par des <b>;</b> ou colle directement depuis Excel / Google Sheets.<br>
      Colonnes : <b>${cols}</b><br>Seul le nom est obligatoire, tu peux laisser les autres vides.</p>
    <label>Ta liste<textarea name="masse" rows="9" placeholder="${laine ? 'Drops Nepal ; Drops ; Bleu marine ; 3 ; 50 ; 3,50 ; Boîte bleue' : 'Posca 5M ; Uni ; Feutres ; 8 ; 2,90 ; Tiroir 1'}"></textarea></label>`, fd => {
    const lignes = String(fd.get('masse') || '').split('\n').map(l => l.trim()).filter(Boolean);
    let n = 0;
    lignes.forEach((l, i) => {
      const x = l.split(/\t|;/).map(s => s.trim());
      if (!x[0] || (i === 0 && norm(x[0]) === 'nom')) return;
      const it = { id: uid(), catId, nom: x[0], marque: x[1] || '', ajoute: 'avant' };
      if (laine) Object.assign(it, { couleurNom: x[2] || '', couleurHex: devinerHex(x[2] || ''), pleines: num(x[3]), poidsPelote: x[4] ? num(x[4]) : '', prix: x[5] ? num(x[5]) : '', emplacement: x[6] || '', entamees: [] });
      else {
        Object.assign(it, { sous: x[2] || '', quantite: x[3] ? num(x[3]) : 1, prix: x[4] ? num(x[4]) : '', emplacement: x[5] || '' });
        if (it.sous && !c.sous.includes(it.sous)) c.sous.push(it.sous);
      }
      if (laine) prepLaine(it);
      etat.items.push(it); n++;
    });
    if (!n) { toast('Aucune ligne valide'); return false; }
    toast(`📥 ${n} élément(s) ajouté(s)`);
  });
}

/* =========================================================
   🎨 NUANCIER
   ========================================================= */
function pageNuancier() {
  const laines = toutesLaines().filter(l => num(l.stock) > 0 || num(l.pleines) > 0)
    .map(l => ({ l, t: teinteDe(l.couleurHex) }))
    .sort((a, b) => (a.t.s < .15) - (b.t.s < .15) || (a.t.s < .15 ? b.t.l - a.t.l : a.t.h - b.t.h));
  const crayons = etat.items.flatMap(i => (i.couleurs || []).map(k => ({ k, i, t: teinteDe(k.hex) })))
    .sort((a, b) => (a.t.s < .15) - (b.t.s < .15) || (a.t.s < .15 ? b.t.l - a.t.l : a.t.h - b.t.h));
  return `<h1>🎨 Mon nuancier</h1>
    <p class="intro">Toutes tes couleurs d’un coup d’œil, classées du rouge au violet. Clique sur une laine pour voir sa fiche.</p>
    <h2>🧶 Laines (${laines.length})</h2>
    ${laines.length ? `<div class="nuancier">${laines.map(({ l }) => `
      <button class="nuance" data-action="voir-item" data-id="${l.id}" title="${esc(l.nom)}">
        <span class="nuance-coul" style="background:${esc(l.couleurHex || '#ccc')}"></span>
        <b>${esc(l.couleurNom || l.nom)}</b><small>${esc(l.nom)} · ${fmt(l.stock)} g</small></button>`).join('')}</div>`
      : vide('Ajoute des laines avec leur teinte pour remplir le nuancier.')}
    <h2>🖍️ Crayons & feutres (${crayons.length})</h2>
    ${crayons.length ? `<div class="nuancier petit">${crayons.map(({ k, i }) => `
      <button class="nuance" data-action="voir-item" data-id="${i.id}" title="${esc(k.nom)} – ${esc(i.nom)}">
        <span class="nuance-coul" style="background:${esc(k.hex)}"></span>
        <b>${esc(k.nom)}</b><small>${esc(i.nom)}</small></button>`).join('')}</div>`
      : vide('Ajoute les couleurs de tes crayons et feutres (✏️ dans Dessin).')}`;
}

/* =========================================================
   🧮 OUTILS TRICOT & CROCHET
   ========================================================= */
const AIGUILLES = [
  [2, '0', '14'], [2.25, '1', '13'], [2.5, '1.5', '—'], [2.75, '2', '12'], [3, '2.5', '11'], [3.25, '3', '10'],
  [3.5, '4', '—'], [3.75, '5', '9'], [4, '6', '8'], [4.5, '7', '7'], [5, '8', '6'], [5.5, '9', '5'],
  [6, '10', '4'], [6.5, '10.5', '3'], [7, '—', '2'], [8, '11', '0'], [9, '13', '00'], [10, '15', '000'],
  [12, '17', '—'], [15, '19', '—'], [20, '35', '—'], [25, '50', '—']
];
function pageOutils() {
  const laines = toutesLaines().filter(l => num(l.metrage) && num(l.poidsPelote));
  return `<h1>🧮 Outils tricot & crochet</h1>
    <div class="stats-grille">
      <section class="panneau"><h2>📏 Échantillon</h2>
        <p class="aide">Compte tes mailles et tes rangs sur 10 × 10 cm.</p>
        <div class="grille-form">
          <label>Mailles pour 10 cm<input type="number" id="ecM" min="0" step="any" placeholder="ex : 22"></label>
          <label>Rangs pour 10 cm<input type="number" id="ecR" min="0" step="any" placeholder="ex : 30"></label>
          <label>Largeur voulue (cm)<input type="number" id="ecL" min="0" step="any" placeholder="ex : 50"></label>
          <label>Hauteur voulue (cm)<input type="number" id="ecH" min="0" step="any" placeholder="ex : 60"></label>
        </div>
        <div id="ecRes" class="resultat-outil"></div>
      </section>
      <section class="panneau"><h2>⚖️ Grammes ↔ mètres</h2>
        <div class="grille-form">
          <label>Laine<select id="gmLaine"><option value="">Saisie manuelle</option>${laines.map(l => `<option value="${l.id}">${esc(l.nom)}${l.couleurNom ? ' – ' + esc(l.couleurNom) : ''}</option>`).join('')}</select></label>
          <span></span>
          <label>Poids d’une pelote (g)<input type="number" id="gmP" min="0" step="any" placeholder="ex : 50"></label>
          <label>Métrage d’une pelote (m)<input type="number" id="gmMe" min="0" step="any" placeholder="ex : 75"></label>
          <label>J’ai besoin de… (m)<input type="number" id="gmBesoin" min="0" step="any" placeholder="ex : 400"></label>
          <label>…ou j’ai (g)<input type="number" id="gmG" min="0" step="any" placeholder="ex : 120"></label>
        </div>
        <div id="gmRes" class="resultat-outil"></div>
      </section>
      <section class="panneau"><h2>🪡 Tailles d’aiguilles</h2>
        <div class="table-wrap"><table><thead><tr><th>mm (France)</th><th>US</th><th>UK</th></tr></thead>
        <tbody>${AIGUILLES.map(a => `<tr><td><b>${fmt(a[0])} mm</b></td><td>${a[1]}</td><td>${a[2]}</td></tr>`).join('')}</tbody></table></div>
      </section>
    </div>`;
}
function calculerOutils() {
  if ($('#ecRes')) {
    const m = num($('#ecM').value), r = num($('#ecR').value), L = num($('#ecL').value), H = num($('#ecH').value);
    const out = [];
    if (m && L) out.push(`🧶 Monte <b>${Math.round(m / 10 * L)} mailles</b> pour ${fmt(L)} cm`);
    if (r && H) out.push(`↕️ Tricote <b>${Math.round(r / 10 * H)} rangs</b> pour ${fmt(H)} cm`);
    if (m) out.push(`<small>1 cm = ${fmt(m / 10)} mailles${r ? ` · ${fmt(r / 10)} rangs` : ''}</small>`);
    $('#ecRes').innerHTML = out.join('<br>') || '<span class="aide">Remplis ton échantillon.</span>';
  }
  if ($('#gmRes')) {
    const p = num($('#gmP').value), me = num($('#gmMe').value), besoin = num($('#gmBesoin').value), g = num($('#gmG').value);
    const l = etat.items.find(i => i.id === $('#gmLaine').value);
    const out = [];
    if (p && me) {
      out.push(`<small>1 g = ${fmt(me / p)} m · 100 m = ${fmt(100 * p / me)} g</small>`);
      if (besoin) {
        const gr = besoin * p / me, pel = Math.ceil(besoin / me);
        out.push(`📏 ${fmt(besoin)} m = <b>${fmt(gr)} g</b> → <b>${pel} pelote${pel > 1 ? 's' : ''}</b>`);
        if (l) out.push(num(l.stock) >= gr ? `<span class="ok-txt">✅ Tu en as assez (${fmt(l.stock)} g en stock)</span>`
          : `<span class="non-txt">❌ Il te manque ${fmt(gr - num(l.stock))} g (≈ ${Math.ceil((gr - num(l.stock)) / p)} pelote(s))</span>`);
      }
      if (g) out.push(`⚖️ ${fmt(g)} g = <b>${fmt(g * me / p)} m</b>`);
      if (l && !besoin && !g) out.push(`🧶 Ton stock : ${fmt(l.stock)} g = <b>${fmt(num(l.stock) * me / p)} m</b>`);
    }
    $('#gmRes').innerHTML = out.join('<br>') || '<span class="aide">Indique le poids et le métrage d’une pelote.</span>';
  }
}

/* =========================================================
   💶 BUDGET & ACHATS
   ========================================================= */
function tousAchats() {
  const auto = etat.items.filter(i => i.ajoute && i.ajoute !== 'avant' && num(i.depense) > 0)
    .map(i => ({ date: i.ajoute, texte: (cat(i.catId)?.icone || '') + ' ' + i.nom, montant: num(i.depense), auto: true, id: i.id }));
  return [...auto, ...etat.achats.map(a => ({ ...a, montant: num(a.montant) }))].sort((a, b) => b.date.localeCompare(a.date));
}
function pageBudget() {
  const achats = tousAchats();
  const mois = new Date().toISOString().slice(0, 7);
  const ceMois = achats.filter(a => a.date.startsWith(mois));
  const total = ceMois.reduce((s, a) => s + a.montant, 0);
  const budget = num(etat.reglages.budget);
  const pct = budget ? Math.min(100, total / budget * 100) : 0;
  const parMois = {};
  achats.forEach(a => { const m = a.date.slice(0, 7); parMois[m] = (parMois[m] || 0) + a.montant; });
  const derniers = Object.entries(parMois).sort().slice(-6)
    .map(([m, v]) => ({ label: new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), v, txt: euros(v) }));
  const nomMois = new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<h1>💶 Budget & achats</h1>
    <section class="panneau">
      <h2>${nomMois.charAt(0).toUpperCase() + nomMois.slice(1)}</h2>
      <p class="budget-total"><b>${euros(total)}</b>${budget ? ` sur ${euros(budget)}` : ''}</p>
      ${budget ? `<div class="barre budget-barre ${total > budget ? 'depasse' : ''}"><div style="width:${pct}%"></div></div>
        <p class="${total > budget ? 'non-txt' : 'aide'}">${total > budget ? `⚠️ Budget dépassé de ${euros(total - budget)}` : `Il te reste ${euros(budget - total)} ce mois-ci`}</p>` : ''}
      <label style="max-width:260px">Mon budget par mois (€)<input type="number" id="budgetMois" min="0" step="1" value="${budget || ''}" placeholder="ex : 50"></label>
    </section>
    <section class="panneau"><h2>➕ Noter un achat</h2>
      <div class="ligne">
        <input type="date" id="achatDate" value="${new Date().toISOString().slice(0, 10)}" style="flex:0 0 160px">
        <input id="achatTexte" placeholder="ex : 3 pelotes de coton, salon créatif…">
        <input type="number" id="achatMontant" min="0" step="0.01" placeholder="€" style="flex:0 0 100px">
        <button class="btn btn-principal" data-plus2="achat-ajout">Ajouter</button>
      </div>
      <p class="aide">Le matériel que tu ajoutes avec un prix est compté automatiquement 🪄</p>
    </section>
    <div class="stats-grille">
      <section class="panneau"><h2>📅 Derniers mois</h2>${barresStats(derniers)}</section>
      <section class="panneau"><h2>🧾 Historique</h2>
        ${achats.length ? `<ul class="courses">${achats.slice(0, 40).map(a => `<li>
          <small style="min-width:70px">${new Date(a.date).toLocaleDateString('fr-FR')}</small>
          <span>${esc(a.texte)}${a.auto ? ' <small>(auto)</small>' : ''}</span><b>${euros(a.montant)}</b>
          ${a.auto ? '' : `<button class="btn-icone danger" data-plus2="achat-suppr" data-id="${a.id}">✕</button>`}</li>`).join('')}</ul>`
        : '<p class="aide">Aucun achat noté pour l’instant.</p>'}
      </section>
    </div>`;
}

/* =========================================================
   👤 COMPTE (Firebase) + SYNCHRONISATION
   ========================================================= */
function infoSync() { try { return JSON.parse(localStorage.getItem('atelier-sync') || '{}'); } catch (e) { return {}; } }
function majInfoSync(o) { try { localStorage.setItem('atelier-sync', JSON.stringify(Object.assign(infoSync(), o))); } catch (e) {} }
function planifierEnvoi() {
  if (!fbUser) return;
  clearTimeout(envoiTimer);
  envoiTimer = setTimeout(envoyerCloud, 2000);
}
function majStatutSync(t) {
  syncTexte = t;
  const el = $('#statutSync');
  if (el) el.textContent = t;
}
async function envoyerCloud() {
  if (!fbUser) return;
  majStatutSync('🔄 Envoi…');
  try {
    const json = JSON.stringify(etat), T = 800000, n = Math.max(1, Math.ceil(json.length / T)), maj = Date.now();
    const ref = fbDb.collection('ateliers').doc(fbUser.uid);
    const lot = fbDb.batch();
    for (let i = 0; i < n; i++) lot.set(ref.collection('morceaux').doc(String(i)), { d: json.slice(i * T, (i + 1) * T) });
    lot.set(ref, { maj, nb: n, email: fbUser.email });
    await lot.commit();
    majInfoSync({ maj, modif: false });
    majStatutSync('✅ Synchronisé à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
  } catch (e) { majStatutSync('⚠️ Échec de l’envoi (vérifie internet et les règles Firestore)'); }
}
async function lireCloud() {
  const ref = fbDb.collection('ateliers').doc(fbUser.uid);
  const meta = await ref.get();
  if (!meta.exists) return null;
  const { maj, nb } = meta.data();
  const parts = await Promise.all([...Array(nb).keys()].map(i => ref.collection('morceaux').doc(String(i)).get()));
  return { maj, etat: JSON.parse(parts.map(p => p.data().d).join('')) };
}
async function synchroniser() {
  if (!fbUser) return;
  majStatutSync('🔄 Synchronisation…');
  try {
    const c = await lireCloud(), info = infoSync();
    if (!c) return envoyerCloud();
    if (c.maj === info.maj) return info.modif ? envoyerCloud() : majStatutSync('✅ Synchronisé');
    const localVide = !etat.items.length && !etat.projets.length;
    let prendre = true;
    if (info.modif && !localVide) prendre = confirm('Ton compte contient d’autres données que cet appareil.\n\nOK = utiliser les données du COMPTE\nAnnuler = garder celles de CET APPAREIL (et les envoyer au compte)');
    if (!prendre) return envoyerCloud();
    etat = c.etat; completerEtat();
    localStorage.setItem(CLE, JSON.stringify(etat));
    majInfoSync({ maj: c.maj, modif: false });
    render();
    majStatutSync('✅ Synchronisé');
    toast('☁️ Données du compte chargées');
  } catch (e) { majStatutSync('⚠️ Synchronisation impossible (vérifie les règles Firestore)'); }
}
async function initCompte() {
  if (!FIREBASE_CONFIG) return;
  try {
    const v = 'https://www.gstatic.com/firebasejs/10.12.2/';
    await chargerScript(v + 'firebase-app-compat.js');
    await chargerScript(v + 'firebase-auth-compat.js');
    await chargerScript(v + 'firebase-firestore-compat.js');
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    fbAuth = firebase.auth(); fbDb = firebase.firestore();
    fbAuth.onAuthStateChanged(u => {
      fbUser = u;
      renderNav();
      if (vue.page === 'compte') rafraichir();
      if (u) synchroniser();
    });
  } catch (e) { syncTexte = '⚠️ Impossible de charger Firebase'; if (vue.page === 'compte') rafraichir(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && fbUser) synchroniser(); });

const ERREURS_COMPTE = {
  'auth/invalid-email': 'Adresse mail invalide.', 'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse.',
  'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).', 'auth/invalid-credential': 'Adresse ou mot de passe incorrect.',
  'auth/wrong-password': 'Mot de passe incorrect.', 'auth/user-not-found': 'Aucun compte avec cette adresse.',
  'auth/missing-password': 'Écris un mot de passe.', 'auth/too-many-requests': 'Trop d’essais, réessaie dans quelques minutes.',
  'auth/network-request-failed': 'Pas de connexion internet.', 'auth/operation-not-allowed': 'Active « Adresse e-mail/Mot de passe » dans Firebase (Authentication).'
};
const erreurCompte = e => { console.error('Firebase :', e); return (ERREURS_COMPTE[e.code] || 'Erreur') + ' [' + (e.code || e.message || e) + ']'; };

function pageCompte() {
  if (!FIREBASE_CONFIG) return `<h1>👤 Mon compte</h1>
    <section class="panneau"><h2>Pas encore configuré</h2>
      <p>Pour créer un compte avec ton adresse mail et retrouver tes données sur tous tes appareils, il faut relier le site à <b>Firebase</b> (gratuit, de Google).</p>
      <p>Suis les étapes données avec le code, puis colle ta configuration dans <code>var FIREBASE_CONFIG = …</code> en haut du bloc « Pack 2 ».</p>
      <p class="aide">En attendant, tout fonctionne et reste enregistré sur cet appareil.</p></section>`;
  if (!fbAuth) return `<h1>👤 Mon compte</h1><section class="panneau"><p>${syncTexte || '⏳ Chargement…'}</p></section>`;
  if (!fbUser) return `<h1>👤 Mon compte</h1>
    <section class="panneau compte-form">
      <h2>Connexion</h2>
      <p class="aide">Crée un compte pour retrouver ton atelier sur ton ordi, ton téléphone, ta tablette…</p>
      <label>Adresse mail<input type="email" id="compteEmail" autocomplete="email" placeholder="toi@exemple.fr"></label>
      <label>Mot de passe<input type="password" id="compteMdp" autocomplete="current-password" placeholder="6 caractères minimum"></label>
      <p id="compteErreur" class="non-txt"></p>
      <div class="ligne-boutons">
        <button class="btn btn-principal" data-plus2="connexion">Se connecter</button>
        <button class="btn" data-plus2="inscription">Créer un compte</button>
        <button class="btn btn-petit" data-plus2="mdp-oublie">Mot de passe oublié ?</button>
      </div>
    </section>`;
  return `<h1>👤 Mon compte</h1>
    <section class="panneau">
      <p>Connecté(e) avec <b>${esc(fbUser.email)}</b></p>
      <p id="statutSync">${syncTexte || '✅ Synchronisé'}</p>
      <p class="aide">Tout ce que tu modifies est envoyé automatiquement sur ton compte. Sur un autre appareil, connecte-toi avec la même adresse.</p>
      <div class="ligne-boutons">
        <button class="btn" data-plus2="synchro">🔄 Synchroniser maintenant</button>
        <button class="btn danger" data-plus2="deconnexion">Se déconnecter</button>
      </div>
    </section>`;
}

/* =========================================================
   Clics, saisies
   ========================================================= */
document.addEventListener('click', async e => {
  // Favoris
  const f = e.target.closest('[data-fav]');
  if (f) {
    const o = (f.dataset.fav === 'projet' ? etat.projets : etat.items).find(x => x.id === f.dataset.id);
    o.favori = !o.favori;
    sauver(); render();
    toast(o.favori ? '⭐ Ajouté aux favoris' : 'Retiré des favoris');
    return;
  }
  const jb = e.target.closest('[data-journal]');
  if (jb) { ouvrirJournal(jb.dataset.journal); return; }

  const b = e.target.closest('[data-plus2]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.plus2) {
    case 'scanner': ouvrirScanner('recherche'); break;
    case 'scan-form': ouvrirScanner('form'); break;
    case 'scan-fermer': fermerScanner(); break;
    case 'scan-ok': codeTrouve($('#scanManuel').value); break;
    case 'scan-voir': {
      const it = etat.items.find(i => i.id === id);
      await fermerScanner(); fermerModal();
      vue.page = 'cat'; vue.catId = it.catId; vue.sous = ''; vue.filtre = it.nom;
      render(); window.scrollTo(0, 0);
      break;
    }
    case 'scan-associer': {
      const it = etat.items.find(i => i.id === $('#scanAssocier').value);
      if (!it) return toast('Choisis un objet');
      it.code = scanCode; sauver(); codeTrouve(scanCode); toast('🔗 Code associé');
      break;
    }
    case 'scan-ajouter': {
      const c = cat($('#scanCat').value);
      const it = { id: uid(), catId: c.id, nom: 'Nouveau (' + scanCode + ')', code: scanCode };
      if (c.type !== 'laine') it.quantite = 1; else { it.entamees = []; it.pleines = 0; }
      if (estIsbn(scanCode)) {
        toast('🔎 Recherche du livre…');
        const inf = await infosIsbn(scanCode);
        if (inf) Object.assign(it, { nom: inf.titre || it.nom, marque: inf.auteur || '', image: inf.image || '' });
      }
      etat.items.push(it); sauver();
      await fermerScanner();
      vue.page = 'cat'; vue.catId = c.id; vue.sous = ''; vue.filtre = '';
      render(); ouvrirFiche(it.id);
      break;
    }
    case 'isbn': remplirDepuisIsbn(); break;
    case 'journal-suppr': {
      const p = etat.projets.find(x => x.id === id);
      if (!confirm('Supprimer cette note du journal ?')) return;
      p.journal = p.journal.filter(j => j.id !== b.dataset.j);
      sauver(); ouvrirJournal(id);
      break;
    }
    case 'masse': ouvrirMasse(b.dataset.cat); break;
    case 'achat-ajout': {
      const texte = $('#achatTexte').value.trim(), montant = num($('#achatMontant').value);
      if (!texte || !montant) return toast('Indique ce que tu as acheté et le montant');
      etat.achats.push({ id: uid(), date: $('#achatDate').value || new Date().toISOString().slice(0, 10), texte, montant });
      sauver(); rafraichir(); toast('🧾 Achat noté');
      break;
    }
    case 'achat-suppr': etat.achats = etat.achats.filter(a => a.id !== id); sauver(); rafraichir(); break;
    case 'connexion':
    case 'inscription': {
      const email = $('#compteEmail').value.trim(), mdp = $('#compteMdp').value;
      $('#compteErreur').textContent = '';
      try {
        if (b.dataset.plus2 === 'inscription') { await fbAuth.createUserWithEmailAndPassword(email, mdp); toast('🎉 Compte créé !'); }
        else { await fbAuth.signInWithEmailAndPassword(email, mdp); toast('👋 Connecté(e) !'); }
      } catch (err) { $('#compteErreur').textContent = erreurCompte(err); }
      break;
    }
    case 'mdp-oublie': {
      const email = $('#compteEmail').value.trim();
      if (!email) { $('#compteErreur').textContent = 'Écris ton adresse mail d’abord.'; return; }
      try { await fbAuth.sendPasswordResetEmail(email); toast('📧 Mail de réinitialisation envoyé'); }
      catch (err) { $('#compteErreur').textContent = erreurCompte(err); }
      break;
    }
    case 'synchro': synchroniser(); break;
    case 'deconnexion':
      if (confirm('Se déconnecter ? Tes données restent sur cet appareil.')) { await fbAuth.signOut(); toast('À bientôt 👋'); }
      break;
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'scanFichier' && t.files[0]) {
    try {
      await chargerScript('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js');
      await arreterCamera();
      const code = await new Html5Qrcode('scanFichierZone').scanFile(t.files[0], false);
      codeTrouve(code);
    } catch (err) { toast('😕 Aucun code trouvé sur la photo, essaie plus près et bien net'); }
    t.value = '';
  } else if (t.id === 'budgetMois') {
    etat.reglages.budget = num(t.value); sauver(); rafraichir();
  }
});
document.addEventListener('input', e => {
  if (['ecM', 'ecR', 'ecL', 'ecH', 'gmP', 'gmMe', 'gmBesoin', 'gmG'].includes(e.target.id)) calculerOutils();
  if (e.target.id === 'gmLaine') {
    const l = etat.items.find(i => i.id === e.target.value);
    if (l) { $('#gmP').value = num(l.poidsPelote); $('#gmMe').value = num(l.metrage); }
    calculerOutils();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'scanManuel') codeTrouve(e.target.value);
  if (e.key === 'Enter' && (e.target.id === 'compteMdp')) $('[data-plus2="connexion"]').click();
  if (e.key === 'Escape' && $('#scanner').classList.contains('ouvert')) fermerScanner();
});

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { nuancier: pageNuancier, outils: pageOutils, budget: pageBudget, compte: pageCompte });

function menuPack2() {
  if (!$('#nav .nav-plus') || $('#nav .nav-plus2')) return;
  $('#nav [data-action="sombre"]').insertAdjacentHTML('beforebegin', `
    ${lien('nuancier', '🎨', 'Nuancier')}
    ${lien('outils', '🧮', 'Outils tricot')}
    ${lien('budget', '💶', 'Budget & achats')}
    <div class="nav-titre nav-plus2">Compte</div>
    ${lien('compte', '👤', fbUser ? fbUser.email.split('@')[0] : 'Mon compte', fbUser ? '☁️' : '')}`);
}
new MutationObserver(menuPack2).observe($('#nav'), { childList: true });

function decorerPack2() {
  if (vue.page === 'outils' && $('#ecRes') && !$('#ecRes').innerHTML) calculerOutils();

  // Bouton « Ajout en masse » dans chaque catégorie
  if (vue.page === 'cat' && $('#page .entete [data-action="ajout-item"]') && !$('[data-plus2="masse"]'))
    $('#page .entete [data-action="ajout-item"]').insertAdjacentHTML('beforebegin', `<button class="btn" data-plus2="masse" data-cat="${esc(vue.catId)}">📥 Ajout en masse</button>`);

  // Favoris sur l'accueil
  if (vue.page === 'accueil' && $('#ideeHasard') && !$('#favorisAccueil')) {
    const favItems = etat.items.filter(i => i.favori), favProj = etat.projets.filter(p => p.favori);
    if (favItems.length || favProj.length)
      $('#ideeHasard').insertAdjacentHTML('afterend', `<div id="favorisAccueil"><h2>⭐ Mes favoris</h2>
        <div class="grille">${favProj.map(carteProjet).join('')}${favItems.map(i => carteItem(i, true)).join('')}</div></div>`);
  }

  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack2) return;
    carte.dataset.pack2 = '1';
    const actions = carte.querySelector('.carte-actions');
    const bi = carte.querySelector('[data-action="modif-item"]'), bp = carte.querySelector('[data-action="modif-projet"]');
    const o = bi ? etat.items.find(i => i.id === bi.dataset.id) : bp ? etat.projets.find(p => p.id === bp.dataset.id) : null;
    if (!o || !actions) return;
    if (o.favori) carte.classList.add('favori');
    const etoile = `<button class="btn-icone etoile" data-fav="${bi ? 'item' : 'projet'}" data-id="${o.id}" title="Favori">${o.favori ? '⭐' : '☆'}</button>`;
    if (bi) actions.querySelector('.compteur') ? actions.querySelector('.compteur').insertAdjacentHTML('afterend', etoile) : actions.insertAdjacentHTML('afterbegin', etoile);
    else actions.insertAdjacentHTML('afterbegin', etoile);

    const corps = carte.querySelector('.carte-corps');
    if (bi) {
      const infos = [];
      if (o.lecture) infos.push(`<span class="tag tag-lecture">📖 ${esc(o.lecture)}</span>`);
      if (num(o.note)) infos.push(`<span class="etoiles">${'★'.repeat(num(o.note))}${'☆'.repeat(5 - num(o.note))}</span>`);
      if (o.code) infos.push(`<span class="tag" title="Code-barres">🏷️ ${esc(o.code)}</span>`);
      if (infos.length) corps.insertAdjacentHTML('beforeend', `<div class="tags">${infos.join('')}</div>`);
    } else if (!carte.closest('.galerie')) {
      corps.insertAdjacentHTML('beforeend', `<button class="btn btn-petit btn-journal" data-journal="${o.id}">📔 Journal${(o.journal || []).length ? ` (${o.journal.length})` : ''}</button>`);
    } else if ((o.journal || []).length) {
      corps.insertAdjacentHTML('beforeend', `<button class="btn btn-petit btn-journal" data-journal="${o.id}">📔 Revoir le journal (${o.journal.length})</button>`);
    }
  });

  // Favoris en premier dans les listes
  document.querySelectorAll('#page .grille').forEach(g => {
    const cartes = [...g.children];
    const premiereNonFav = cartes.findIndex(c => !c.classList.contains('favori'));
    if (premiereNonFav >= 0 && cartes.slice(premiereNonFav).some(c => c.classList.contains('favori')))
      cartes.filter(c => c.classList.contains('favori')).reverse().forEach(c => g.prepend(c));
  });
}
new MutationObserver(decorerPack2).observe($('#page'), { childList: true, subtree: true });

// Démarrage
pack2Pret = true;
render();
initCompte();


/* =========================================================
   🌈 PACK 3 — à coller À LA FIN de script.js (après pack2.js)
   Palette photo · Couleurs détectées · Compteurs multiples · Défi stock
   Badges · Image à partager · Corbeille · Tri · Plusieurs photos
   Mode magasin · Couleur du site · Installer l'appli
   ========================================================= */

var pack3Pret = false;

/* ---------- Données en plus ---------- */
etat.corbeille = etat.corbeille || [];
etat.utilisations = etat.utilisations || [];
etat.badges = etat.badges || {};
etat.reglages.defi = etat.reglages.defi || { g: 1000, debut: new Date().toISOString().slice(0, 7) + '-01' };
// La corbeille se vide toute seule après 30 jours
etat.corbeille = etat.corbeille.filter(c => Date.now() - new Date(c.date) < 30 * 864e5);

/* ---------- Sauvegarde (+ badges) ---------- */
function sauver() {
  marquerAchats();
  try { localStorage.setItem(CLE, JSON.stringify(etat)); }
  catch (e) { toast('⚠️ Impossible d’enregistrer (stockage plein ?)'); }
  if (pack2Pret) { majInfoSync({ modif: true }); planifierEnvoi(); }
  if (pack3Pret) verifierBadges(true);
}

/* =========================================================
   🎨 COULEURS D'UNE PHOTO
   ========================================================= */
const rgbVersHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function extraireCouleurs(img, n = 5) {
  const T = 80, c = document.createElement('canvas');
  c.width = T; c.height = T;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, T, T);
  const d = ctx.getImageData(0, 0, T, T).data, seaux = {};
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const i = (y * T + x) * 4;
    if (d[i + 3] < 128) continue;
    const r = Math.hypot(x - T / 2, y - T / 2) / (T / 2), poids = Math.pow(Math.max(.05, 1.15 - r), 2);   // le centre compte plus
    const k = (d[i] >> 4) + '-' + (d[i + 1] >> 4) + '-' + (d[i + 2] >> 4);
    const s = seaux[k] || (seaux[k] = { n: 0, r: 0, g: 0, b: 0 });
    s.n += poids; s.r += d[i] * poids; s.g += d[i + 1] * poids; s.b += d[i + 2] * poids;
  }
  const liste = Object.values(seaux).map(s => ({ n: s.n, hex: rgbVersHex(s.r / s.n, s.g / s.n, s.b / s.n) })).sort((a, b) => b.n - a.n);
  const res = [];
  for (const s of liste) { if (res.every(r => distance(r.hex, s.hex) > 55)) res.push(s); if (res.length >= n) break; }
  const tot = res.reduce((a, r) => a + r.n, 0);
  return res.map(r => ({ hex: r.hex, part: r.n / tot }));
}
function nomTeinteProche(hex) {
  let meilleur = 'Gris', dmin = 1e9;
  Object.entries(TEINTES).forEach(([nom, h]) => {
    if (!h.startsWith('#')) return;
    const dd = distance(hex, h);
    if (dd < dmin) { dmin = dd; meilleur = nom; }
  });
  return meilleur;
}
function chargerImage(src) {
  return new Promise((ok, ko) => {
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => ok(img); img.onerror = ko; img.src = src;
  });
}

/* ---------- Couleurs détectées toutes seules dans les fiches ---------- */
new MutationObserver(async muts => {
  const ap = muts.map(m => m.target).find(t => t.classList && t.classList.contains('photo-apercu'));
  if (!ap || !ap.getAttribute('src')) return;
  try {
    const coul = extraireCouleurs(await chargerImage(ap.src), 4);
    const f = $('#modalForm');
    const hex = f.querySelector('[name=couleurHex]');
    if (hex && (hex.value === '#cccccc' || hex.dataset.auto)) {           // Laine
      const choix = coul.find(c => teinteDe(c.hex).s > .2 && c.part > .08) || coul[0];   // évite le fond blanc ou gris
      hex.value = choix.hex; hex.dataset.auto = '1';
      const nom = f.querySelector('[name=couleurNom]');
      if (nom && (!nom.value || nom.dataset.auto)) { nom.value = nomTeinteProche(choix.hex); nom.dataset.auto = '1'; }
      toast('🎨 Couleur détectée sur la photo');
    }
    const cases = [...f.querySelectorAll('[name=teinte]')];                 // Scrapbooking
    if (cases.length && !cases.some(c => c.checked)) {
      const noms = [...new Set(coul.filter(c => c.part > .12).map(c => nomTeinteProche(c.hex)))];
      cases.forEach(c => { if (noms.includes(c.value)) c.checked = true; });
      if (noms.length) toast('🎨 Couleurs détectées : ' + noms.join(', '));
    }
  } catch (e) {}
}).observe($('#modalCorps'), { attributes: true, subtree: true, attributeFilter: ['src'] });

/* ---------- 🌈 Page « Palette photo » ---------- */
var paletteCouleurs = [], paletteImage = '';
function pagePalette() {
  return `<h1>🌈 Palette depuis une photo</h1>
    <p class="intro">Choisis une photo d’inspiration : je trouve ses couleurs et ce que tu as déjà qui va avec.</p>
    <section class="panneau">
      <label class="btn btn-principal" style="display:inline-flex">🖼️ Choisir une photo<input type="file" accept="image/*" id="paletteFichier" hidden></label>
      ${paletteImage ? `<div class="palette-zone"><img src="${paletteImage}" alt="">
        <div class="palette-coul">${paletteCouleurs.map(c => `<div class="palette-case" style="background:${c.hex}">
          <span>${nomTeinteProche(c.hex)}<br><small>${c.hex}</small></span></div>`).join('')}</div></div>` : ''}
    </section>
    ${paletteCouleurs.length ? resultatsPalette() : ''}`;
}
function resultatsPalette() {
  return paletteCouleurs.map(c => {
    const nom = nomTeinteProche(c.hex);
    const laines = toutesLaines().filter(l => distance(l.couleurHex, c.hex) < 85).sort((a, b) => distance(a.couleurHex, c.hex) - distance(b.couleurHex, c.hex));
    const crayons = etat.items.flatMap(i => (i.couleurs || []).filter(k => distance(k.hex, c.hex) < 75).map(k => ({ k, i })));
    const scrap = scrapItems().filter(i => (i.teintes || []).includes(nom));
    const total = laines.length + crayons.length + scrap.length;
    return `<section class="panneau palette-res">
      <h2><span class="pastille-xl" style="background:${c.hex}"></span> ${nom} <small>(${Math.round(c.part * 100)} %)</small></h2>
      ${!total ? '<p class="aide">Rien de cette couleur dans ton stock… 🛒</p>' : ''}
      ${laines.length ? `<p><b>🧶 Laines :</b> ${laines.map(l => `<span class="chip-coul"><i style="background:${esc(l.couleurHex)}"></i>${lienItem(l)} <small>${fmt(l.stock)} g</small></span>`).join(' ')}</p>` : ''}
      ${crayons.length ? `<p><b>🖍️ Crayons & feutres :</b> ${crayons.slice(0, 15).map(({ k, i }) => `<span class="chip-coul" title="${esc(i.nom)}"><i style="background:${esc(k.hex)}"></i>${esc(k.nom)}</span>`).join(' ')}</p>` : ''}
      ${scrap.length ? `<p><b>✂️ Scrapbooking :</b> ${scrap.map(lienItem).join(', ')}</p>` : ''}
    </section>`;
  }).join('');
}

/* =========================================================
   🧮 PLUSIEURS COMPTEURS PAR PROJET
   ========================================================= */
const compteursDe = p => p.compteurs || [{ id: 'rangs', nom: 'Rangs', val: num(p.rangs) }];
function blocCompteurs(p) {
  return `<div class="compteurs" data-projet="${p.id}">
    ${compteursDe(p).map(c => `<div class="cpt">
      <span class="cpt-nom">${esc(c.nom)}</span>
      <button class="btn-icone" data-cpt="-" data-id="${p.id}" data-c="${c.id}">−</button>
      <b class="cpt-val">${num(c.val)}</b>
      <button class="btn-icone" data-cpt="+" data-id="${p.id}" data-c="${c.id}">+</button>
      <button class="btn-icone petit" data-cpt="0" data-id="${p.id}" data-c="${c.id}" title="Remettre à zéro">↺</button>
      ${c.id !== 'rangs' ? `<button class="btn-icone petit danger" data-cpt="suppr" data-id="${p.id}" data-c="${c.id}" title="Supprimer">✕</button>` : ''}
    </div>`).join('')}
    <button class="btn btn-petit" data-cpt="ajout" data-id="${p.id}">+ Compteur</button>
  </div>`;
}

/* =========================================================
   ♻️ DÉFI « VIDER MON STOCK »
   ========================================================= */
// Note les grammes utilisés (− pelote, entamer, poids d'une entamée, déduire d'un projet)
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action],[data-deduire]');
  if (!b) return;
  let it = null;
  if (b.dataset.deduire !== undefined) {
    const p = etat.projets.find(x => x.id === b.dataset.id);
    const m = p && p.materiel[+b.dataset.deduire];
    it = m && etat.items.find(i => i.id === m.itemId);
  } else if (['moins', 'entamer', 'modif-entamee'].includes(b.dataset.action)) it = etat.items.find(i => i.id === b.dataset.id);
  if (!it || !estLaine(it)) return;
  const avant = num(prepLaine(it).stock), id = it.id;
  setTimeout(() => {
    const apres = etat.items.find(i => i.id === id);
    const d = apres ? arrondi(avant - num(apres.stock)) : 0;
    if (d > 0) { etat.utilisations.push({ date: new Date().toISOString().slice(0, 10), g: d, itemId: id }); sauver(); }
  }, 0);
}, true);

function pageDefi() {
  const defi = etat.reglages.defi;
  const utilise = etat.utilisations.filter(u => u.date >= defi.debut).reduce((s, u) => s + num(u.g), 0);
  const pct = num(defi.g) ? Math.min(100, utilise / num(defi.g) * 100) : 0;
  const stock = toutesLaines().reduce((s, l) => s + num(l.stock), 0);
  const parMois = {};
  etat.utilisations.forEach(u => { const m = u.date.slice(0, 7); parMois[m] = (parMois[m] || 0) + num(u.g); });
  const mois = Object.entries(parMois).sort().slice(-6)
    .map(([m, v]) => ({ label: new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), v, txt: fmt(v) + ' g' }));
  const parLaine = {};
  etat.utilisations.filter(u => u.date >= defi.debut).forEach(u => parLaine[u.itemId] = (parLaine[u.itemId] || 0) + num(u.g));
  const top = Object.entries(parLaine).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => {
    const l = etat.items.find(i => i.id === id);
    return { label: l ? `<i class="pt" style="background:${esc(l.couleurHex || '#ccc')}"></i>${esc(l.nom)}` : 'Laine supprimée', v, txt: fmt(v) + ' g', couleur: l && l.couleurHex };
  });
  const message = pct >= 100 ? '🎉 Défi réussi, bravo !' : pct >= 75 ? '🔥 Presque ! Encore un petit effort' : pct >= 40 ? '💪 Tu es sur la bonne voie' : pct > 0 ? '🌱 C’est parti !' : '🧶 Utilise ta laine pour faire avancer la barre';
  return `<h1>♻️ Défi « vider mon stock »</h1>
    <p class="intro">Chaque fois que tu retires une pelote, que tu entames ou que tu déduis la laine d’un projet, ça compte ici.</p>
    <section class="panneau defi">
      <p class="budget-total"><b>${fmt(utilise)} g</b> utilisés sur ${fmt(num(defi.g))} g</p>
      <div class="barre budget-barre"><div style="width:${pct}%"></div></div>
      <p><b>${message}</b> <small>(${Math.round(pct)} %) · il te reste ${fmt(stock)} g de laine en stock</small></p>
      <div class="calc-form">
        <label>Objectif (g)<input type="number" id="defiG" min="0" step="50" value="${num(defi.g)}"></label>
        <label>Depuis le<input type="date" id="defiDebut" value="${esc(defi.debut)}"></label>
      </div>
    </section>
    <div class="stats-grille">
      <section class="panneau"><h2>📅 Laine utilisée par mois</h2>${barresStats(mois)}</section>
      <section class="panneau"><h2>🏆 Laines les plus utilisées</h2>${barresStats(top)}</section>
    </div>`;
}

/* =========================================================
   🏅 BADGES
   ========================================================= */
const BADGES = [
  ['premier', '🌱', 'Premiers pas', 'Ajouter ton premier article', () => etat.items.length >= 1],
  ['art10', '📦', 'Bien rangée', '10 articles dans ton stock', () => etat.items.length >= 10],
  ['art50', '🗄️', 'Grande collection', '50 articles dans ton stock', () => etat.items.length >= 50],
  ['art100', '🏰', 'Caverne d’Ali Baba', '100 articles dans ton stock', () => etat.items.length >= 100],
  ['kg', '🧶', 'Montagne de laine', 'Avoir 1 kg de laine en stock', () => toutesLaines().reduce((s, l) => s + num(l.stock), 0) >= 1000],
  ['proj1', '🏁', 'Premier projet fini', 'Terminer un projet', () => etat.projets.filter(p => p.statut === 'Terminé').length >= 1],
  ['proj5', '🥉', 'Créatrice', '5 projets terminés', () => etat.projets.filter(p => p.statut === 'Terminé').length >= 5],
  ['proj10', '🥈', 'Artiste confirmée', '10 projets terminés', () => etat.projets.filter(p => p.statut === 'Terminé').length >= 10],
  ['proj25', '🥇', 'Maîtresse de l’atelier', '25 projets terminés', () => etat.projets.filter(p => p.statut === 'Terminé').length >= 25],
  ['util500', '♻️', 'Anti-gaspi', 'Utiliser 500 g de laine', () => etat.utilisations.reduce((s, u) => s + num(u.g), 0) >= 500],
  ['util1kg', '🌍', 'Stash buster', 'Utiliser 1 kg de laine', () => etat.utilisations.reduce((s, u) => s + num(u.g), 0) >= 1000],
  ['rangs100', '🧮', 'Infatigable', 'Compter 100 rangs sur un projet', () => etat.projets.some(p => compteursDe(p).some(c => num(c.val) >= 100))],
  ['journal10', '📔', 'Écrivaine', '10 notes dans tes journaux', () => etat.projets.reduce((s, p) => s + (p.journal || []).length, 0) >= 10],
  ['crayons20', '🖍️', 'Arc-en-ciel', '20 couleurs de crayons ou feutres', () => etat.items.reduce((s, i) => s + (i.couleurs || []).length, 0) >= 20],
  ['nuancier', '🎨', 'Nuancier vivant', '10 couleurs de laine différentes', () => new Set(toutesLaines().map(l => l.couleurHex)).size >= 10],
  ['scan', '📷', 'Détective', 'Mettre un code-barres sur un article', () => etat.items.some(i => i.code)],
  ['fav', '⭐', 'Coup de cœur', 'Mettre un favori', () => etat.items.some(i => i.favori) || etat.projets.some(p => p.favori)],
  ['themes5', '🏷️', 'Organisée', 'Créer 5 thèmes de scrapbooking', () => tousThemes().length >= 5],
  ['livres10', '📚', 'Bibliothécaire', '10 livres dans ta bibliothèque', () => etat.items.filter(i => estLivre(i.catId)).length >= 10],
  ['budget', '💶', 'Sage', 'Finir un mois sans dépasser ton budget', () => {
    const b = num(etat.reglages.budget); if (!b) return false;
    const m = new Date(); m.setDate(0); const prec = m.toISOString().slice(0, 7);
    const achats = tousAchats().filter(a => a.date.startsWith(prec));
    return achats.length > 0 && achats.reduce((s, a) => s + a.montant, 0) <= b;
  }]
];
function verifierBadges(avecToast) {
  const nouveaux = [];
  BADGES.forEach(([id, icone, nom, , test]) => {
    if (etat.badges[id]) return;
    let ok = false;
    try { ok = test(); } catch (e) {}
    if (ok) { etat.badges[id] = new Date().toISOString().slice(0, 10); nouveaux.push(icone + ' ' + nom); }
  });
  if (nouveaux.length) {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) {}
    if (avecToast) setTimeout(() => toast('🏅 Nouveau badge : ' + nouveaux.join(', ')), 600);
  }
}
function pageBadges() {
  const gagnes = BADGES.filter(b => etat.badges[b[0]]).length;
  return `<h1>🏅 Mes badges</h1>
    <p class="intro">${gagnes} / ${BADGES.length} badges gagnés</p>
    <div class="barre budget-barre" style="max-width:500px"><div style="width:${gagnes / BADGES.length * 100}%"></div></div>
    <div class="badges">${BADGES.map(([id, icone, nom, desc]) => `
      <div class="badge ${etat.badges[id] ? 'gagne' : ''}">
        <span class="badge-icone">${etat.badges[id] ? icone : '🔒'}</span>
        <b>${nom}</b><small>${desc}</small>
        ${etat.badges[id] ? `<small class="ok-txt">✔ ${new Date(etat.badges[id]).toLocaleDateString('fr-FR')}</small>` : ''}
      </div>`).join('')}</div>`;
}

/* =========================================================
   📤 IMAGE RÉCAP À PARTAGER
   ========================================================= */
function texteEnLignes(ctx, texte, max) {
  const mots = String(texte).split(' '), lignes = [];
  let l = '';
  mots.forEach(m => { const t = l ? l + ' ' + m : m; if (ctx.measureText(t).width > max && l) { lignes.push(l); l = m; } else l = t; });
  if (l) lignes.push(l);
  return lignes;
}
async function imageRecap(p) {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const prim = getComputedStyle(document.body).getPropertyValue('--primaire').trim() || '#c2456b';
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, prim); g.addColorStop(1, '#e07a5f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(50, 50, W - 100, H - 100, 40); ctx.fill();

  let y = 90;
  if (p.image) {
    try {
      const img = await chargerImage(p.image.startsWith('data:') ? p.image : lienSur(p.image));
      const bw = W - 180, bh = 640, r = Math.max(bw / img.width, bh / img.height);
      const sw = bw / r, sh = bh / r;
      ctx.save(); ctx.beginPath(); ctx.roundRect(90, y, bw, bh, 28); ctx.clip();
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 90, y, bw, bh);
      ctx.restore();
      c.toDataURL();                      // vérifie que l'image est utilisable
      y += bh + 60;
    } catch (e) { y += 20; }
  }
  if (y < 200) { ctx.font = '160px serif'; ctx.textAlign = 'center'; ctx.fillText('🏆', W / 2, 300); ctx.textAlign = 'left'; y = 380; }

  ctx.fillStyle = '#3d3340';
  ctx.font = '800 64px Nunito, system-ui, sans-serif';
  texteEnLignes(ctx, p.nom, W - 180).slice(0, 2).forEach(l => { ctx.fillText(l, 90, y + 50); y += 72; });
  ctx.font = '600 36px Nunito, system-ui, sans-serif';
  ctx.fillStyle = prim;
  const jours = p.debut && p.fin ? Math.max(1, Math.round((new Date(p.fin) - new Date(p.debut)) / 864e5)) : 0;
  const infos = [p.technique, p.fin ? 'Terminé le ' + new Date(p.fin).toLocaleDateString('fr-FR') : '', jours ? `en ${jours} jour${jours > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  if (infos) { y += 20; texteEnLignes(ctx, infos, W - 180).forEach(l => { ctx.fillText(l, 90, y + 30); y += 46; }); }
  const mat = (p.materiel || []).map(m => etat.items.find(i => i.id === m.itemId)).filter(Boolean).slice(0, 4);
  if (mat.length) {
    y += 30; ctx.fillStyle = '#8a7f86'; ctx.font = '600 32px Nunito, system-ui, sans-serif';
    mat.forEach(i => {
      if (y > H - 170) return;
      if (i.couleurHex) { ctx.fillStyle = i.couleurHex; ctx.beginPath(); ctx.arc(105, y + 20, 14, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#8a7f86'; ctx.fillText((i.couleurHex ? '' : '• ') + i.nom + (i.couleurNom ? ' – ' + i.couleurNom : ''), i.couleurHex ? 135 : 90, y + 32); y += 46;
    });
  }
  // On ajuste la hauteur de l'image au contenu
  const Hf = Math.min(H, Math.max(1080, y + 200));
  const f = document.createElement('canvas');
  f.width = W; f.height = Hf;
  const fx = f.getContext('2d');
  const g2 = fx.createLinearGradient(0, 0, W, Hf);
  g2.addColorStop(0, prim); g2.addColorStop(1, '#e07a5f');
  fx.fillStyle = g2; fx.fillRect(0, 0, W, Hf);
  fx.fillStyle = '#fff'; fx.beginPath(); fx.roundRect(50, 50, W - 100, Hf - 100, 40); fx.fill();
  const decal = Math.max(0, (Hf - 200 - y) / 2);
  fx.drawImage(c, 80, 80, W - 160, y - 60, 80, 80 + decal, W - 160, y - 60);
  fx.fillStyle = prim; fx.font = '800 34px Nunito, system-ui, sans-serif'; fx.textAlign = 'center';
  fx.fillText('🧶 Fait main avec Mon Atelier', W / 2, Hf - 95);
  return new Promise(ok => f.toBlob(ok, 'image/png'));
}
async function partagerProjet(id) {
  const p = etat.projets.find(x => x.id === id);
  toast('🎨 Création de l’image…');
  const blob = await imageRecap(p);
  const nomFichier = (norm(p.nom).replace(/[^a-z0-9]+/g, '-') || 'projet') + '.png';
  const fichier = new File([blob], nomFichier, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: p.nom }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nomFichier;
  document.body.appendChild(a); a.click(); a.remove();
  toast('📥 Image téléchargée');
}

/* =========================================================
   🗑️ CORBEILLE
   ========================================================= */
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action="suppr-item"],[data-action="suppr-projet"]');
  if (!b) return;
  const type = b.dataset.action === 'suppr-item' ? 'item' : 'projet';
  const liste = () => type === 'item' ? etat.items : etat.projets;
  const o = liste().find(x => x.id === b.dataset.id);
  if (!o) return;
  const copie = JSON.parse(JSON.stringify(o));
  setTimeout(() => {
    if (liste().some(x => x.id === copie.id)) return;
    etat.corbeille.unshift({ type, obj: copie, date: new Date().toISOString() });
    sauver(); renderNav();
    setTimeout(() => toast('🗑️ Mis à la corbeille (récupérable 30 jours)'), 900);
  }, 0);
}, true);
function pageCorbeille() {
  return `<div class="entete"><h1>🗑️ Corbeille</h1>
      ${etat.corbeille.length ? '<button class="btn danger" data-p3="vider-corbeille">Vider la corbeille</button>' : ''}</div>
    <p class="intro">Ce que tu supprimes reste ici 30 jours avant de disparaître.</p>
    ${etat.corbeille.length ? `<ul class="courses">${etat.corbeille.map((c, i) => {
      const jours = 30 - Math.floor((Date.now() - new Date(c.date)) / 864e5);
      const ic = c.type === 'projet' ? '📌' : (cat(c.obj.catId)?.icone || '📦');
      return `<li>${ic} <span><b>${esc(c.obj.nom)}</b> <small>supprimé le ${new Date(c.date).toLocaleDateString('fr-FR')} · encore ${jours} j</small></span>
        <button class="btn btn-petit" data-p3="restaurer" data-i="${i}">↩️ Récupérer</button>
        <button class="btn-icone danger" data-p3="effacer" data-i="${i}" title="Supprimer définitivement">✕</button></li>`;
    }).join('')}</ul>` : vide('La corbeille est vide ✨')}`;
}

/* =========================================================
   ↕️ TRI DES LISTES
   ========================================================= */
var triCat = 'nom';
const dateCreation = it => parseInt(String(it.id).slice(0, 8), 36) || 0;
function cleTri(it) {
  switch (triCat) {
    case 'recent': return -dateCreation(it);
    case 'stock': return -(estLaine(it) ? num(it.stock) : qteDe(it));
    case 'prix': return -num(it.prix);
    case 'couleur': {
      const hex = it.couleurHex || (it.couleurs && it.couleurs[0] && it.couleurs[0].hex) || (it.teintes && TEINTES[it.teintes[0]]) || '';
      if (!hex || !hex.startsWith('#')) return 999;
      const t = teinteDe(hex); return t.s < .15 ? 400 + (1 - t.l) * 100 : t.h;
    }
    default: return String(it.nom || '').toLowerCase();
  }
}
function trierListe() {
  const g = $('#liste .grille');
  if (!g) return;
  const cartes = [...g.children];
  const infos = cartes.map(c => {
    const b = c.querySelector('[data-action="modif-item"]');
    const it = b && etat.items.find(i => i.id === b.dataset.id);
    return { c, it };
  });
  if (infos.some(x => !x.it)) return;
  const triees = [...infos].sort((a, b) => {
    if (!!b.it.favori - !!a.it.favori) return !!b.it.favori - !!a.it.favori;
    const ka = cleTri(a.it), kb = cleTri(b.it);
    return typeof ka === 'string' ? ka.localeCompare(kb, 'fr') : ka - kb;
  });
  if (triees.every((x, i) => x.c === cartes[i])) return;
  const frag = document.createDocumentFragment();
  triees.forEach(x => frag.appendChild(x.c));
  g.appendChild(frag);
}

/* =========================================================
   📷 PLUSIEURS PHOTOS PAR ARTICLE
   ========================================================= */
var photosForm = [];
function majPhotosForm() {
  const z = $('#photosPlus'); if (!z) return;
  z.innerHTML = photosForm.map((p, i) => `<div class="mini-photo"><img src="${esc(p)}" alt=""><button type="button" data-p3="photo-moins" data-i="${i}">✕</button></div>`).join('');
  $('#modalForm [name=photosJson]').value = JSON.stringify(photosForm);
}
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || (b.dataset.action !== 'ajout-item' && b.dataset.action !== 'modif-item')) return;
  const id = b.dataset.id;
  const it = id ? etat.items.find(i => i.id === id) : null;
  const avant = etat.items.length;
  setTimeout(() => {
    const choix = $('#modalCorps .photo-choix');
    if (!choix || $('#photosPlus')) return;
    photosForm = [...((it && it.photos) || [])];
    choix.insertAdjacentHTML('afterend', `<fieldset><legend>📷 Autres photos</legend>
      <div id="photosPlus" class="photos-plus"></div>
      <label class="btn btn-petit" style="display:inline-flex;margin:0">➕ Ajouter des photos<input type="file" accept="image/*" multiple id="photosPlusFichier" hidden></label>
      <input type="hidden" name="photosJson"></fieldset>`);
    majPhotosForm();
    const validerAvant = modalValider;
    modalValider = fd => {
      fd.delete('photosJson');
      const r = validerAvant(fd);
      const cible = id ? etat.items.find(i => i.id === id) : (etat.items.length > avant ? etat.items[etat.items.length - 1] : null);
      if (cible) cible.photos = [...photosForm];
      return r;
    };
  }, 0);
}, true);

// Visionneuse avec flèches
var visionPhotos = [], visionIndex = 0;
document.body.insertAdjacentHTML('beforeend', `<div id="visionneuse" class="zoom-photo">
  <button class="vision-fleche g" data-p3="vision-prec">‹</button><img alt=""><button class="vision-fleche d" data-p3="vision-suiv">›</button>
  <span class="vision-compte"></span></div>`);
function montrerVision() {
  $('#visionneuse img').src = visionPhotos[visionIndex];
  $('#visionneuse .vision-compte').textContent = (visionIndex + 1) + ' / ' + visionPhotos.length;
}
window.addEventListener('click', e => {
  const img = e.target.closest('#page img.carte-img');
  if (!img) return;
  const b = img.closest('.carte').querySelector('[data-action="modif-item"]');
  const it = b && etat.items.find(i => i.id === b.dataset.id);
  if (!it || !(it.photos || []).length) return;
  e.stopImmediatePropagation();
  visionPhotos = [it.image ? (it.image.startsWith('data:') ? it.image : lienSur(it.image)) : '', ...it.photos].filter(Boolean);
  visionIndex = 0; montrerVision();
  $('#visionneuse').classList.add('ouvert');
}, true);

/* =========================================================
   🛍️ MODE « EN MAGASIN »
   ========================================================= */
var magRecherche = '';
function pageMagasin() {
  const auto = listeAuto(), manu = etat.courses.filter(c => !c.fait);
  const budget = num(etat.reglages.budget);
  const mois = new Date().toISOString().slice(0, 7);
  const depense = tousAchats().filter(a => a.date.startsWith(mois)).reduce((s, a) => s + a.montant, 0);
  return `<h1>🛍️ En magasin</h1>
    <div class="mag-haut">
      <button class="btn btn-principal mag-scan" data-plus2="scanner">📷 Scanner un article</button>
      ${budget ? `<div class="mag-budget ${depense > budget ? 'depasse' : ''}"><small>Budget restant ce mois</small><b>${euros(budget - depense)}</b></div>` : ''}
    </div>
    <section class="panneau"><h2>🔍 Est-ce que je l’ai déjà ?</h2>
      <input type="search" id="magRecherche" class="mag-input" placeholder="ex : coton rose, posca, washi…" value="${esc(magRecherche)}">
      <div id="magRes">${resultatsMagasin()}</div></section>
    <section class="panneau"><h2>🛒 À acheter (${auto.length + manu.length})</h2>
      ${auto.length + manu.length ? `<ul class="courses">
        ${auto.map(a => `<li>${a.hex ? `<i class="pt" style="background:${esc(a.hex)}"></i>` : esc(cat(a.it.catId)?.icone || '')}
          <span><b>${esc(a.txt)}</b> <small>${esc(a.detail)}</small></span>
          <button class="btn btn-petit" data-plus="achete-auto" data-type="${a.type}" data-id="${a.it.id}" data-i="${a.i ?? ''}">✔️</button></li>`).join('')}
        ${manu.map(c => `<li><label class="check"><input type="checkbox" data-course="${c.id}"> ${esc(c.texte)}</label></li>`).join('')}
      </ul>` : '<p class="aide">Rien à acheter 🎉</p>'}</section>
    ${etat.envies.length ? `<section class="panneau"><h2>💝 Mes envies</h2><ul class="courses">${etat.envies.map(en => `<li>
      ${esc(cat(en.catId)?.icone || '')} <span><b>${esc(en.nom)}</b>${num(en.prix) ? ` <small>${euros(num(en.prix))}</small>` : ''}</span>
      <button class="btn btn-petit" data-plus="envie-achetee" data-id="${en.id}">✅ Acheté</button></li>`).join('')}</ul></section>` : ''}`;
}
function resultatsMagasin() {
  if (!magRecherche.trim()) return '';
  const its = etat.items.filter(i => correspond(i, magRecherche)).slice(0, 15);
  if (!its.length) return '<p class="verdict non">❌ Tu ne l’as pas. Tu peux l’acheter 😉</p>';
  return `<p class="verdict ok">✅ Tu as déjà ${its.length} article(s) qui correspond(ent) :</p><ul class="courses">${its.map(i => `<li>
    ${i.couleurHex ? `<i class="pt" style="background:${esc(i.couleurHex)}"></i>` : esc(cat(i.catId)?.icone || '')}
    <span>${lienItem(i)} <small>${esc(estLaine(i) ? `${i.couleurNom || ''} · ${fmt(i.stock)} g` : `× ${fmt(qteDe(i))}`)}${i.emplacement ? ' · 📍 ' + esc(i.emplacement) : ''}</small></span></li>`).join('')}</ul>`;
}

/* =========================================================
   🎨 COULEUR DU SITE
   ========================================================= */
const THEMES_SITE = [
  ['', 'Framboise', '#c2456b'], ['lavande', 'Lavande', '#7d5cc4'], ['ocean', 'Océan', '#2a7fb8'],
  ['sauge', 'Sauge', '#4f8a5b'], ['peche', 'Pêche', '#e0703f'], ['nuit', 'Bleu nuit', '#3b4a8c'], ['cerise', 'Cerise', '#c22f3c']
];
function appliquerTheme(t) {
  if (t) document.body.dataset.theme = t; else delete document.body.dataset.theme;
  try { localStorage.setItem('mon-atelier-theme', t || ''); } catch (e) {}
}
try { appliquerTheme(localStorage.getItem('mon-atelier-theme') || ''); } catch (e) {}

/* =========================================================
   📲 INSTALLER COMME UNE APPLI
   ========================================================= */
var invitationInstall = null;
document.head.insertAdjacentHTML('beforeend', `
  <link rel="manifest" href="manifest.json">
  <meta name="theme-color" content="#a83e62">
  <link rel="apple-touch-icon" href="icon-192.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Mon Atelier">`);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitationInstall = e; renderNav(); });

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', async e => {
  if (e.target.id === 'visionneuse' || e.target.closest('#visionneuse img')) { $('#visionneuse').classList.remove('ouvert'); return; }

  const cp = e.target.closest('[data-cpt]');
  if (cp) {
    const p = etat.projets.find(x => x.id === cp.dataset.id);
    p.compteurs = compteursDe(p);
    const c = p.compteurs.find(x => x.id === cp.dataset.c);
    switch (cp.dataset.cpt) {
      case '+': c.val = num(c.val) + 1; break;
      case '-': c.val = Math.max(0, num(c.val) - 1); break;
      case '0': if (!confirm(`Remettre « ${c.nom} » à zéro ?`)) return; c.val = 0; break;
      case 'suppr': if (!confirm(`Supprimer le compteur « ${c.nom} » ?`)) return; p.compteurs = p.compteurs.filter(x => x !== c); break;
      case 'ajout': {
        const nom = prompt('Nom du compteur (ex : Répétitions du motif, Augmentations…)');
        if (!nom) return;
        p.compteurs.push({ id: uid(), nom: nom.trim(), val: 0 });
        break;
      }
    }
    p.rangs = num((p.compteurs.find(x => x.id === 'rangs') || {}).val);
    sauver();
    cp.closest('.compteurs').outerHTML = blocCompteurs(p);
    return;
  }

  const b = e.target.closest('[data-p3]');
  if (!b) return;
  const i = +b.dataset.i;
  switch (b.dataset.p3) {
    case 'restaurer': {
      const c = etat.corbeille[i];
      if (c.type === 'projet') etat.projets.unshift(c.obj);
      else { if (!cat(c.obj.catId)) c.obj.catId = etat.categories[0].id; etat.items.push(c.obj); }
      etat.corbeille.splice(i, 1);
      sauver(); rafraichir(); toast('↩️ « ' + c.obj.nom + ' » est de retour !');
      break;
    }
    case 'effacer':
      if (!confirm('Supprimer définitivement ? Ce sera impossible à récupérer.')) return;
      etat.corbeille.splice(i, 1); sauver(); rafraichir();
      break;
    case 'vider-corbeille':
      if (!confirm('Vider toute la corbeille ? Ce sera impossible à récupérer.')) return;
      etat.corbeille = []; sauver(); rafraichir();
      break;
    case 'partager': partagerProjet(b.dataset.id); break;
    case 'photo-moins': photosForm.splice(i, 1); majPhotosForm(); break;
    case 'vision-prec': visionIndex = (visionIndex - 1 + visionPhotos.length) % visionPhotos.length; montrerVision(); break;
    case 'vision-suiv': visionIndex = (visionIndex + 1) % visionPhotos.length; montrerVision(); break;
    case 'theme': appliquerTheme(b.dataset.t); document.querySelectorAll('[data-p3="theme"]').forEach(x => x.classList.toggle('actif', x === b)); break;
    case 'installer':
      if (invitationInstall) { invitationInstall.prompt(); invitationInstall = null; renderNav(); }
      break;
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'paletteFichier' && t.files[0]) {
    try {
      paletteImage = await photoReduite(t.files[0], 600);
      paletteCouleurs = extraireCouleurs(await chargerImage(paletteImage), 6);
      rafraichir();
    } catch (err) { toast('⚠️ Impossible de lire cette photo'); }
  } else if (t.id === 'photosPlusFichier' && t.files.length) {
    for (const f of t.files) { try { photosForm.push(await photoReduite(f)); } catch (err) {} }
    majPhotosForm(); t.value = '';
  } else if (t.id === 'defiG' || t.id === 'defiDebut') {
    etat.reglages.defi = { g: num($('#defiG').value), debut: $('#defiDebut').value || etat.reglages.defi.debut };
    sauver(); rafraichir();
  } else if (t.id === 'triCat') {
    triCat = t.value; trierListe();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'magRecherche') { magRecherche = e.target.value; $('#magRes').innerHTML = resultatsMagasin(); }
});
document.addEventListener('keydown', e => {
  if (!$('#visionneuse').classList.contains('ouvert')) return;
  if (e.key === 'ArrowLeft') $('[data-p3="vision-prec"]').click();
  if (e.key === 'ArrowRight') $('[data-p3="vision-suiv"]').click();
  if (e.key === 'Escape') $('#visionneuse').classList.remove('ouvert');
});

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { palette: pagePalette, defi: pageDefi, badges: pageBadges, corbeille: pageCorbeille, magasin: pageMagasin });

function menuPack3() {
  if (!$('#nav .nav-plus2') || $('#nav .nav-plus3')) return;
  const gagnes = BADGES.filter(b => etat.badges[b[0]]).length;
  $('#nav [data-nav="outils"]').insertAdjacentHTML('afterend', `
    ${lien('palette', '🌈', 'Palette photo')}
    ${lien('defi', '♻️', 'Défi stock')}
    ${lien('badges', '🏅', 'Badges', gagnes || '')}
    ${lien('magasin', '🛍️', 'En magasin')}`);
  $('#nav [data-action="sombre"]').insertAdjacentHTML('beforebegin', `<span class="nav-plus3"></span>
    ${lien('corbeille', '🗑️', 'Corbeille', etat.corbeille.length || '')}
    ${invitationInstall ? '<button class="nav-lien" data-p3="installer"><span>📲</span>Installer l’appli</button>' : ''}`);
}
new MutationObserver(menuPack3).observe($('#nav'), { childList: true });

function decorerPack3() {
  // Tri dans les catégories
  if (vue.page === 'cat' && $('#filtreCat') && !$('#triCat')) {
    $('#filtreCat').insertAdjacentHTML('afterend', `<select id="triCat" class="tri-select">
      ${[['nom', 'Trier : nom (A → Z)'], ['recent', 'Trier : ajout récent'], ['stock', 'Trier : plus de stock'], ['prix', 'Trier : prix'], ['couleur', 'Trier : couleur']]
        .map(([v, t]) => `<option value="${v}" ${v === triCat ? 'selected' : ''}>${t}</option>`).join('')}</select>`);
  }
  if (vue.page === 'cat') trierListe();

  // Couleur du site dans les réglages
  if (vue.page === 'reglages' && !$('#choixTheme')) {
    const actuel = document.body.dataset.theme || '';
    $('#page').insertAdjacentHTML('beforeend', `<section class="panneau" id="choixTheme"><h2>🎨 Couleur du site</h2>
      <div class="themes">${THEMES_SITE.map(([t, nom, c]) => `<button class="theme-choix ${t === actuel ? 'actif' : ''}" data-p3="theme" data-t="${t}">
        <span style="background:${c}"></span>${nom}</button>`).join('')}</div>
      <p class="aide">📲 Pour installer le site comme une appli : sur Android, menu ⋮ → « Installer l’application ». Sur iPhone, bouton Partager → « Sur l’écran d’accueil ».</p></section>`);
  }

  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack3) return;
    carte.dataset.pack3 = '1';
    const bi = carte.querySelector('[data-action="modif-item"]'), bp = carte.querySelector('[data-action="modif-projet"]');
    if (bi) {
      const it = etat.items.find(i => i.id === bi.dataset.id);
      if (it && (it.photos || []).length && carte.querySelector('img.carte-img'))
        carte.querySelector('img.carte-img').insertAdjacentHTML('afterend', `<span class="nb-photos">📷 ${it.photos.length + 1}</span>`);
      return;
    }
    if (!bp) return;
    const p = etat.projets.find(x => x.id === bp.dataset.id);
    if (!p) return;
    if (p.statut === 'Terminé') {
      carte.querySelector('.carte-actions').insertAdjacentHTML('afterbegin', `<button class="btn btn-petit" data-p3="partager" data-id="${p.id}">📤 Partager</button>`);
    } else if (!carte.querySelector('.compteurs')) {
      const ancien = carte.querySelector('.rangs');
      if (ancien) ancien.outerHTML = blocCompteurs(p);
      else carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', blocCompteurs(p));
    }
  });
}
new MutationObserver(decorerPack3).observe($('#page'), { childList: true, subtree: true });

// Démarrage
verifierBadges(false);
pack3Pret = true;
sauver();
render();


/* =========================================================
   🧵 PACK 4
   Matériel nécessaire · Prochains projets · Coût d'un projet
   Outils de laine (crochets, aiguilles, compte-mailles…) · Mes points
   Sous-rangements · Mode tri · À vendre / à donner
   Calendrier créatif · Recherche vocale · Rappel de sauvegarde
   ========================================================= */

etat.outils = etat.outils || [];
etat.points = etat.points || [];
etat.rangements = etat.rangements || [];
etat.activite = etat.activite || {};

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const tailleMm = v => num(v);
const TYPES_OUTILS = ['Crochet', 'Aiguilles droites', 'Aiguilles circulaires', 'Aiguilles double pointe', 'Câble pour aiguilles', 'Compte-mailles / compte-rangs', 'Marqueurs de mailles', 'Aiguille à laine', 'Arrête-mailles', 'Autre'];
const ICONES_OUTILS = { 'Crochet': '🪝', 'Aiguilles droites': '🥢', 'Aiguilles circulaires': '⭕', 'Aiguilles double pointe': '✳️', 'Câble pour aiguilles': '➰', 'Compte-mailles / compte-rangs': '🔢', 'Marqueurs de mailles': '📍', 'Aiguille à laine': '🪡', 'Arrête-mailles': '🧷', 'Autre': '🧰' };
const NIVEAUX = ['Je maîtrise', 'J’apprends', 'À apprendre'];

/* =========================================================
   🪝 OUTILS DE LAINE
   ========================================================= */
function formOutil(id) {
  const o = id ? etat.outils.find(x => x.id === id) : { type: 'Crochet', quantite: 1 };
  ouvrirModal(id ? 'Modifier l’outil' : '🪝 Nouvel outil', `
    <div class="grille-outil">
      <label>Type<select name="type">${TYPES_OUTILS.map(t => `<option ${t === o.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Taille (mm)<input name="taille" value="${esc(o.taille ?? '')}" placeholder="ex : 4 ou 3,5"></label>
      <label>Longueur (cm)<input name="longueur" value="${esc(o.longueur ?? '')}" placeholder="ex : 80 (circulaires)"></label>
      <label>Combien ?<input type="number" name="quantite" min="0" step="1" value="${esc(o.quantite ?? 1)}"></label>
      <label>Matière / marque<input name="matiere" value="${esc(o.matiere ?? '')}" placeholder="ex : bambou, métal, Clover"></label>
      <label>📍 Rangé où ?<input name="outilPlace" value="${esc(o.outilPlace ?? '')}" placeholder="ex : Trousse rose"></label>
    </div>
    <label>Notes<textarea name="notes" rows="2">${esc(o.notes)}</textarea></label>`, fd => {
    const d = Object.fromEntries(fd);
    d.quantite = num(d.quantite);
    if (id) Object.assign(o, d); else etat.outils.push({ id: uid(), ...d });
    toast(id ? '✏️ Outil modifié' : '🪝 Outil ajouté');
  });
}
const libelleOutil = o => `${ICONES_OUTILS[o.type] || '🧰'} ${o.type}${o.taille ? ' ' + o.taille + ' mm' : ''}${o.longueur ? ' · ' + o.longueur + ' cm' : ''}`;
function outilsDeTaille(t) {
  return etat.outils.filter(o => o.taille && Math.abs(tailleMm(o.taille) - t) < 0.01 && num(o.quantite) > 0 && /crochet|aiguilles/i.test(o.type));
}
var outilsOuvert = true, verifTaille = '';
function panneauOutils() {
  const groupes = {};
  etat.outils.forEach(o => (groupes[o.type] ||= []).push(o));
  const types = TYPES_OUTILS.filter(t => groupes[t]);
  return `<details class="panneau" id="panneauOutils" ${outilsOuvert ? 'open' : ''}>
    <summary><h2>🪝 Mes outils <small>(${etat.outils.reduce((s, o) => s + num(o.quantite), 0)})</small></h2></summary>
    <div class="ligne outil-verif">
      <span>Est-ce que j’ai un crochet ou des aiguilles de</span>
      <input id="verifTaille" type="text" inputmode="decimal" placeholder="4" value="${esc(verifTaille)}"> <span>mm ?</span>
    </div>
    <div id="verifRes">${resultatVerif()}</div>
    ${types.length ? types.map(t => `<div class="outil-groupe"><h3>${ICONES_OUTILS[t]} ${t}</h3><div class="outils-liste">
      ${groupes[t].sort((a, b) => tailleMm(a.taille) - tailleMm(b.taille)).map(o => `<div class="outil ${num(o.quantite) ? '' : 'vide-outil'}">
        <b>${o.taille ? esc(o.taille) + ' mm' : esc(o.matiere || t)}</b>
        <small>${esc([o.longueur ? o.longueur + ' cm' : '', o.taille ? o.matiere : '', o.outilPlace ? '📍 ' + o.outilPlace : ''].filter(Boolean).join(' · '))}</small>
        <span class="outil-actions">
          <button class="btn-icone petit" data-p4="outil-moins" data-id="${o.id}">−</button><b>× ${num(o.quantite)}</b>
          <button class="btn-icone petit" data-p4="outil-plus" data-id="${o.id}">+</button>
          <button class="btn-icone petit" data-p4="outil-modif" data-id="${o.id}">✏️</button>
          <button class="btn-icone petit danger" data-p4="outil-suppr" data-id="${o.id}">🗑</button></span>
      </div>`).join('')}</div></div>`).join('') : '<p class="aide">Ajoute tes crochets, aiguilles, compte-mailles…</p>'}
    <button class="btn btn-principal" data-p4="outil-ajout">+ Ajouter un outil</button>
  </details>`;
}
function resultatVerif() {
  const t = tailleMm(verifTaille);
  if (!t) return '';
  const res = outilsDeTaille(t);
  return res.length ? `<p class="verdict ok">✅ Oui : ${res.map(o => esc(libelleOutil(o)) + (o.outilPlace ? ' <small>(📍 ' + esc(o.outilPlace) + ')</small>' : '')).join(', ')}</p>`
    : `<p class="verdict non">❌ Tu n’as pas de crochet ni d’aiguilles de ${fmt(t)} mm.</p>`;
}

/* =========================================================
   📝 MATÉRIEL NÉCESSAIRE + 💶 COÛT
   ========================================================= */
const ligneBesoin = (b = {}) => `<div class="ligne ligne-besoin">
  <select name="bItem">${optionsItems(b.itemId)}</select>
  <input name="bTexte" placeholder="…ou écris (ex : coton rose)" value="${esc(b.texte)}">
  <input name="bQte" placeholder="Qté (ex : 400 g)" value="${esc(b.qte)}">
  <button type="button" class="btn-icone" data-action="suppr-ligne" title="Retirer">✕</button></div>`;
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  if (b.dataset.action === 'ajout-besoin') { $('#lignesBesoins').insertAdjacentHTML('beforeend', ligneBesoin()); return; }
  if (b.dataset.action !== 'ajout-projet' && b.dataset.action !== 'modif-projet') return;
  const id = b.dataset.id;
  const p = id ? etat.projets.find(x => x.id === id) : null;
  const avant = etat.projets.length;
  setTimeout(() => {
    const fsMat = $('#lignesMat')?.closest('fieldset');
    if (!fsMat || $('#lignesBesoins')) return;
    fsMat.insertAdjacentHTML('beforebegin', `<fieldset><legend>📝 Matériel nécessaire</legend>
      <p class="astuce">Ce qu’il faut pour ce projet : je vérifie si tu l’as déjà.</p>
      <div id="lignesBesoins">${((p && p.besoins) || []).map(ligneBesoin).join('')}</div>
      <button type="button" class="btn btn-petit" data-action="ajout-besoin">+ Ajouter</button>
      <label style="margin-top:.8rem">🪝 Crochet / aiguilles nécessaires (mm)
        <input name="bOutils" value="${esc((p && p.besoinOutils) || '')}" placeholder="ex : 4 ou 3,5 ; 4"></label>
    </fieldset>`);
    const validerAvant = modalValider;
    modalValider = fd => {
      const its = fd.getAll('bItem'), txts = fd.getAll('bTexte'), qtes = fd.getAll('bQte');
      const besoins = its.map((it, i) => ({ itemId: it, texte: txts[i].trim(), qte: qtes[i].trim() })).filter(x => x.itemId || x.texte);
      const besoinOutils = String(fd.get('bOutils') || '').trim();
      ['bItem', 'bTexte', 'bQte', 'bOutils'].forEach(k => fd.delete(k));
      const r = validerAvant(fd);
      const cible = id ? etat.projets.find(x => x.id === id) : (etat.projets.length > avant ? etat.projets[0] : null);
      if (cible) { cible.besoins = besoins; cible.besoinOutils = besoinOutils; }
      return r;
    };
  }, 0);
}, true);

function etatBesoins(p) {
  const res = [];
  (p.besoins || []).forEach(b => {
    const it = b.itemId && etat.items.find(i => i.id === b.itemId);
    if (it) {
      if (estLaine(it)) {
        prepLaine(it);
        const g = grammesDe(b.qte);
        const ok = g ? num(it.stock) >= g : num(it.stock) > 0;
        res.push({ label: it.nom + (it.couleurNom ? ' – ' + it.couleurNom : ''), qte: b.qte, ok, detail: `${fmt(it.stock)} g en stock`, manque: g ? Math.max(0, g - num(it.stock)) : 0, it });
      } else {
        const n = num(b.qte) || 1;
        res.push({ label: it.nom, qte: b.qte, ok: qteDe(it) >= n, detail: `× ${fmt(qteDe(it))} en stock`, it });
      }
    } else if (b.texte) {
      const trouves = etat.items.filter(i => correspond(i, b.texte));
      res.push({ label: b.texte, qte: b.qte, ok: trouves.length ? null : false, detail: trouves.length ? 'peut-être : ' + trouves.slice(0, 2).map(i => i.nom).join(', ') : 'pas dans ton stock' });
    }
  });
  String(p.besoinOutils || '').split(/[;\/]|\s+et\s+|\s+/).map(tailleMm).filter(Boolean).forEach(t => {
    const o = outilsDeTaille(t);
    res.push({ label: `Crochet / aiguilles ${fmt(t)} mm`, ok: o.length > 0, detail: o.length ? o.map(libelleOutil).join(', ') : 'à acheter', outil: true });
  });
  return res;
}
function coutProjet(p) {
  const prixDe = (it, qte) => {
    if (estLaine(it)) { const g = grammesDe(qte); return num(it.poidsPelote) && g ? num(it.prix) * g / num(it.poidsPelote) : 0; }
    return num(it.prix) * (num(qte) || 1);
  };
  const liste = (p.materiel || []).length ? p.materiel.map(m => ({ it: etat.items.find(i => i.id === m.itemId), q: m.qte }))
    : (p.besoins || []).map(b => ({ it: b.itemId && etat.items.find(i => i.id === b.itemId), q: b.qte }));
  return liste.filter(x => x.it).reduce((s, x) => s + prixDe(x.it, x.q), 0);
}
function blocBesoins(p) {
  const bs = etatBesoins(p);
  if (!bs.length) return '';
  const ok = bs.filter(b => b.ok === true).length, manque = bs.filter(b => b.ok === false);
  return `<details class="besoins"><summary>📝 Matériel : <b>${ok}/${bs.length}</b> ${manque.length ? '⚠️' : '✅'}</summary>
    <ul>${bs.map(b => `<li class="${b.ok === true ? 'ok' : b.ok === false ? 'non' : 'peut'}">${b.ok === true ? '✅' : b.ok === false ? '❌' : '❓'}
      <b>${esc(b.label)}</b>${b.qte ? ' · ' + esc(b.qte) : ''} <small>${esc(b.detail)}</small></li>`).join('')}</ul>
    ${manque.length ? `<button class="btn btn-petit" data-p4="besoins-courses" data-id="${p.id}">🛒 Ajouter ce qui manque aux courses</button>` : ''}
  </details>`;
}

/* =========================================================
   📋 PROCHAINS PROJETS
   ========================================================= */
function prochains() {
  return etat.projets.filter(p => p.statut === 'Idée' || p.statut === 'En pause')
    .sort((a, b) => (a.ordre ?? 1e9) - (b.ordre ?? 1e9) || dateCreation(b) - dateCreation(a));
}
function pageProchains() {
  const liste = prochains();
  return `<h1>📋 Mes prochains projets</h1>
    <p class="intro">Classe tes idées et tes projets en pause par ordre d’envie. Je te dis si tu as déjà tout le matériel.</p>
    ${liste.length ? `<div class="file">${liste.map((p, i) => {
      const bs = etatBesoins(p), manque = bs.filter(b => b.ok === false).length, cout = coutProjet(p);
      return `<div class="file-ligne">
        <span class="file-num">${i + 1}</span>
        ${p.image ? `<img src="${esc(p.image.startsWith('data:') ? p.image : lienSur(p.image))}" alt="">` : '<span class="file-ic">📌</span>'}
        <div class="file-txt"><b>${esc(p.nom)}</b>
          <small><span class="statut ${classeStatut(p.statut)}">${esc(p.statut)}</span> ${esc(p.technique || '')}
          ${bs.length ? (manque ? ` · <span class="non-txt">❌ il manque ${manque} chose(s)</span>` : ' · <span class="ok-txt">✅ j’ai tout</span>') : ' · <span class="aide">matériel non renseigné</span>'}
          ${cout ? ' · 💶 ' + euros(cout) : ''}</small></div>
        <span class="file-btns">
          <button class="btn-icone" data-p4="monter" data-i="${i}" ${i ? '' : 'disabled'} title="Monter">▲</button>
          <button class="btn-icone" data-p4="descendre" data-i="${i}" ${i < liste.length - 1 ? '' : 'disabled'} title="Descendre">▼</button>
          <button class="btn-icone" data-action="modif-projet" data-id="${p.id}" title="Modifier">✏️</button>
          <button class="btn btn-petit btn-principal" data-p4="commencer" data-id="${p.id}">▶️ Commencer</button></span>
      </div>`;
    }).join('')}</div>` : vide('Aucune idée en attente. Crée un projet avec le statut « Idée » pour le voir ici.')}`;
}

/* =========================================================
   🧵 MES POINTS
   ========================================================= */
var filtrePoints = { tech: '', niveau: '', q: '' };
function formPoint(id) {
  const pt = id ? etat.points.find(x => x.id === id) : { technique: 'Crochet', niveau: 'Je maîtrise', difficulte: '1' };
  ouvrirModal(id ? 'Modifier le point' : '🧵 Nouveau point', `
    <label>Nom du point *<input name="nom" required value="${esc(pt.nom)}" placeholder="ex : Maille serrée, Point de riz, Granny square"></label>
    <div class="grille-outil">
      <label>Technique<input name="technique" list="dl-tech-pt" value="${esc(pt.technique)}">
        <datalist id="dl-tech-pt"><option value="Crochet"><option value="Tricot"><option value="Broderie"><option value="Macramé"></datalist></label>
      <label>Abréviation<input name="abrev" value="${esc(pt.abrev)}" placeholder="ex : ms, br, m. end."></label>
      <label>Difficulté<select name="difficulte">${['1', '2', '3'].map(d => `<option value="${d}" ${d === String(pt.difficulte) ? 'selected' : ''}>${'●'.repeat(d)}${'○'.repeat(3 - d)} ${['Facile', 'Moyen', 'Difficile'][d - 1]}</option>`).join('')}</select></label>
      <label>Mon niveau<select name="niveau">${NIVEAUX.map(n => `<option ${n === pt.niveau ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <label>Photo de mon échantillon<input name="image" value="${esc(pt.image)}" placeholder="https://…"></label>
    <label>🎬 Vidéo tuto<input name="video" value="${esc(pt.video)}" placeholder="Lien YouTube ou autre"></label>
    <label>Explication / mes notes<textarea name="notes" rows="3" placeholder="Comment le faire, mes astuces…">${esc(pt.notes)}</textarea></label>`, fd => {
    const d = Object.fromEntries(fd);
    d.nom = d.nom.trim();
    if (id) Object.assign(pt, d); else etat.points.push({ id: uid(), ...d });
    toast(id ? '✏️ Point modifié' : '🧵 Point ajouté');
  });
}
function pagePoints() {
  const techs = [...new Set(etat.points.map(p => p.technique).filter(Boolean))];
  const f = filtrePoints;
  const liste = etat.points.filter(p => (!f.tech || p.technique === f.tech) && (!f.niveau || p.niveau === f.niveau) && (!f.q || correspond(p, f.q)))
    .sort((a, b) => NIVEAUX.indexOf(a.niveau) - NIVEAUX.indexOf(b.niveau) || String(a.nom).localeCompare(String(b.nom), 'fr'));
  const nb = n => etat.points.filter(p => p.niveau === n).length;
  return `<div class="entete"><h1>🧵 Mes points</h1><button class="btn btn-principal" data-p4="point-ajout">+ Ajouter un point</button></div>
    <p class="intro">✅ ${nb('Je maîtrise')} maîtrisé(s) · 📖 ${nb('J’apprends')} en cours · 🎯 ${nb('À apprendre')} à apprendre</p>
    <div class="barre-filtres">
      <input type="search" id="filtrePoints" placeholder="Chercher un point…" value="${esc(f.q)}">
      <div class="puces">${['', ...techs].map(t => `<button class="puce ${f.tech === t ? 'active' : ''}" data-p4="pt-tech" data-v="${esc(t)}">${t ? esc(t) : 'Toutes techniques'}</button>`).join('')}</div>
      <div class="puces">${['', ...NIVEAUX].map(n => `<button class="puce ${f.niveau === n ? 'active' : ''}" data-p4="pt-niveau" data-v="${esc(n)}">${n || 'Tous niveaux'}</button>`).join('')}</div>
    </div>
    ${liste.length ? `<div class="grille">${liste.map(pt => {
      const yt = idYoutube(pt.video || '');
      return `<article class="carte point">
        ${pt.image ? `<img class="carte-img" src="${esc(pt.image.startsWith('data:') ? pt.image : lienSur(pt.image))}" alt="">` : '<div class="carte-img icone">🧵</div>'}
        <div class="carte-corps">
          <span class="niveau niveau-${NIVEAUX.indexOf(pt.niveau)}">${pt.niveau === 'Je maîtrise' ? '✅' : pt.niveau === 'J’apprends' ? '📖' : '🎯'} ${esc(pt.niveau)}</span>
          <h3>${esc(pt.nom)}${pt.abrev ? ` <small>(${esc(pt.abrev)})</small>` : ''}</h3>
          <p class="sous">${esc(pt.technique || '')} · <span class="difficulte">${'●'.repeat(num(pt.difficulte) || 1)}${'○'.repeat(3 - (num(pt.difficulte) || 1))}</span></p>
          ${yt ? `<div class="videos"><button class="video" data-action="lire-video" data-yt="${yt}"><img src="https://img.youtube.com/vi/${yt}/mqdefault.jpg" alt=""><span class="play">▶</span></button></div>`
            : pt.video ? `<a class="video-lien" href="${esc(lienSur(pt.video))}" target="_blank" rel="noopener">🎬 Voir le tuto</a>` : ''}
          ${pt.notes ? `<p class="notes">${esc(pt.notes)}</p>` : ''}
        </div>
        <div class="carte-actions">
          ${pt.niveau !== 'Je maîtrise' ? `<button class="btn btn-petit" data-p4="pt-maitrise" data-id="${pt.id}">✅ Je maîtrise !</button>` : ''}
          <button class="btn-icone" data-p4="point-modif" data-id="${pt.id}">✏️</button>
          <button class="btn-icone danger" data-p4="point-suppr" data-id="${pt.id}">🗑</button></div>
      </article>`;
    }).join('')}</div>` : vide(etat.points.length ? 'Aucun point ne correspond.' : 'Ajoute les points que tu sais faire (ou que tu veux apprendre) !')}`;
}

/* =========================================================
   📦 RANGEMENTS AVEC SOUS-RANGEMENTS
   ========================================================= */
var filtreRang = '';
const nettoyerChemin = c => String(c || '').split('>').map(s => s.trim()).filter(Boolean).join(' > ');
function tousChemins() {
  const s = new Set();
  const ajout = c => { const parts = nettoyerChemin(c).split(' > ').filter(Boolean); parts.forEach((_, i) => s.add(parts.slice(0, i + 1).join(' > '))); };
  etat.rangements.forEach(ajout);
  etat.items.forEach(i => i.emplacement && ajout(i.emplacement));
  etat.outils.forEach(o => o.outilPlace && ajout(o.outilPlace));
  return [...s].sort((a, b) => a.localeCompare(b, 'fr'));
}
function arbreRangements() {
  const racine = { enfants: {}, items: [], outils: [] }, sans = [];
  const noeud = c => {
    let n = racine;
    nettoyerChemin(c).split(' > ').filter(Boolean).forEach((part, i, arr) => {
      n.enfants[part] ||= { nom: part, chemin: arr.slice(0, i + 1).join(' > '), enfants: {}, items: [], outils: [] };
      n = n.enfants[part];
    });
    return n;
  };
  etat.rangements.forEach(noeud);
  etat.items.forEach(it => it.emplacement && it.emplacement.trim() ? noeud(it.emplacement).items.push(it) : sans.push(it));
  etat.outils.forEach(o => o.outilPlace && o.outilPlace.trim() && noeud(o.outilPlace).outils.push(o));
  return { racine, sans };
}
const totalNoeud = n => n.items.length + n.outils.length + Object.values(n.enfants).reduce((s, e) => s + totalNoeud(e), 0);
function noeudCorrespond(n, q) {
  return correspond({ n: n.nom }, q) || n.items.some(i => correspond(i, q)) || n.outils.some(o => correspond(o, q)) || Object.values(n.enfants).some(e => noeudCorrespond(e, q));
}
function rendreNoeud(n, niveau) {
  if (filtreRang && !noeudCorrespond(n, filtreRang)) return '';
  const enfants = Object.values(n.enfants).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const total = totalNoeud(n);
  return `<details class="rang niveau-${Math.min(niveau, 3)}" open>
    <summary><span class="rang-nom">${niveau ? '📂' : '📦'} ${esc(n.nom)}</span> <small>(${total})</small>
      <span class="rang-btns">
        <button class="btn-icone petit" data-p4="rang-sous" data-c="${esc(n.chemin)}" title="Ajouter un sous-rangement">➕</button>
        <button class="btn-icone petit" data-p4="rang-renommer" data-c="${esc(n.chemin)}" title="Renommer">✏️</button>
        ${total ? '' : `<button class="btn-icone petit danger" data-p4="rang-suppr" data-c="${esc(n.chemin)}" title="Supprimer">🗑</button>`}
      </span></summary>
    ${n.items.length || n.outils.length ? `<ul>${n.items.sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map(i => `<li>${esc(cat(i.catId)?.icone || '')} ${lienItem(i)}
        <small>${esc(estLaine(i) ? `${i.couleurNom || ''} · ${fmt(i.stock)} g` : `× ${fmt(qteDe(i))}`)}</small></li>`).join('')}
      ${n.outils.map(o => `<li>${esc(libelleOutil(o))} <small>× ${num(o.quantite)}</small></li>`).join('')}</ul>` : ''}
    ${enfants.map(e => rendreNoeud(e, niveau + 1)).join('')}
  </details>`;
}
function listeRangements2() {
  const { racine, sans } = arbreRangements();
  const hauts = Object.values(racine.enfants).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const html = hauts.map(n => rendreNoeud(n, 0)).filter(Boolean);
  const sansF = sans.filter(i => !filtreRang || correspond(i, filtreRang));
  return (html.length ? `<div class="rangements2">${html.join('')}</div>` : (filtreRang ? vide('Rien ne correspond.') : ''))
    + (sansF.length ? `<details class="rang sans"><summary><span class="rang-nom">❓ Rangement non indiqué</span> <small>(${sansF.length})</small></summary>
      <ul>${sansF.map(i => `<li>${esc(cat(i.catId)?.icone || '')} ${lienItem(i)}</li>`).join('')}</ul></details>` : '');
}
function pageRangements2() {
  return `<div class="entete"><h1>📦 Mes rangements</h1><button class="btn btn-principal" data-p4="rang-ajout">+ Nouveau rangement</button></div>
    <p class="intro">Crée tes meubles, boîtes et tiroirs, puis des sous-rangements dedans (➕).
      Dans une fiche, « Rangé où ? » te les propose, par exemple <b>Armoire > Étagère 2 > Boîte bleue</b>.</p>
    <div class="barre-filtres"><input type="search" id="rgFiltre2" placeholder="Chercher un rangement ou un objet…" value="${esc(filtreRang)}"></div>
    <div id="rgListe2">${listeRangements2()}</div>`;
}
// Propose les rangements dans les formulaires
new MutationObserver(() => {
  const champs = [...document.querySelectorAll('#modalCorps [name=emplacement]:not([list]), #modalCorps [name=outilPlace]:not([list])')];
  if (!champs.length) return;
  if (!$('#dl-rang')) $('#modalCorps').insertAdjacentHTML('beforeend', `<datalist id="dl-rang">${tousChemins().map(c => `<option value="${esc(c)}">`).join('')}</datalist>`);
  champs.forEach(c => c.setAttribute('list', 'dl-rang'));
}).observe($('#modalCorps'), { childList: true, subtree: true });

/* =========================================================
   🧹 MODE TRI + 🏷️ À VENDRE / À DONNER
   ========================================================= */
var moisTri = 6;
function derniereUtilisation(it) {
  let d = dateCreation(it) ? new Date(dateCreation(it)).toISOString().slice(0, 10) : '2000-01-01';
  const max = x => { if (x && x > d) d = String(x).slice(0, 10); };
  etat.utilisations.filter(u => u.itemId === it.id).forEach(u => max(u.date));
  etat.projets.filter(p => (p.materiel || []).some(m => m.itemId === it.id) || (p.besoins || []).some(b => b.itemId === it.id))
    .forEach(p => { max(p.debut); max(p.fin); if (p.statut === 'En cours') max(aujourdhui()); });
  if (it.ajoute && it.ajoute !== 'avant') max(it.ajoute);
  max(it.triOk);
  return d;
}
function pageTri() {
  const limite = new Date(); limite.setMonth(limite.getMonth() - moisTri);
  const lim = limite.toISOString().slice(0, 10);
  const liste = etat.items.filter(i => !i.aVendre && !i.aDonner && derniereUtilisation(i) < lim)
    .sort((a, b) => derniereUtilisation(a).localeCompare(derniereUtilisation(b)));
  return `<h1>🧹 Mode tri</h1>
    <p class="intro">Ce que tu n’as pas utilisé depuis un moment. Garde, donne ou vends !</p>
    <div class="puces">${[3, 6, 12, 24].map(m => `<button class="puce ${m === moisTri ? 'active' : ''}" data-p4="tri-mois" data-v="${m}">Pas utilisé depuis ${m} mois</button>`).join('')}</div>
    <p class="resume" style="margin-top:1rem">${liste.length} article(s) à regarder</p>
    ${liste.length ? `<ul class="courses tri-liste">${liste.map(i => `<li>
      ${i.image ? `<img src="${esc(i.image.startsWith('data:') ? i.image : lienSur(i.image))}" alt="">` : (i.couleurHex ? `<i class="pt" style="background:${esc(i.couleurHex)}"></i>` : esc(cat(i.catId)?.icone || ''))}
      <span>${lienItem(i)} <small>${esc(estLaine(i) ? fmt(i.stock) + ' g' : '× ' + fmt(qteDe(i)))} · dernière fois : ${new Date(derniereUtilisation(i)).toLocaleDateString('fr-FR')}</small></span>
      <button class="btn btn-petit" data-p4="tri-garder" data-id="${i.id}">💚 Garder</button>
      <button class="btn btn-petit" data-p4="tri-donner" data-id="${i.id}">🎁 Donner</button>
      <button class="btn btn-petit" data-p4="tri-vendre" data-id="${i.id}">🏷️ Vendre</button></li>`).join('')}</ul>`
      : vide('Tout ton matériel a servi récemment, bravo ! 🎉')}`;
}
function texteAnnonce(i) {
  const v = i.aVendre || {};
  const lignes = [`${i.nom}${i.marque ? ' – ' + i.marque : ''}`];
  if (estLaine(i)) {
    prepLaine(i);
    lignes.push(`${[i.couleurNom, i.epaisseur].filter(Boolean).join(', ')}`);
    lignes.push(`${i.pleines} pelote(s) pleine(s)${num(i.poidsPelote) ? ' de ' + fmt(i.poidsPelote) + ' g' : ''}${i.entamees.length ? ' + ' + i.entamees.length + ' entamée(s)' : ''} – ${fmt(i.stock)} g au total`);
  } else lignes.push(`Quantité : ${fmt(qteDe(i))}`);
  if (i.dimensions && texteDim) lignes.push('Format : ' + texteDim(i.dimensions));
  lignes.push('État : ' + (v.etat || 'Bon état'));
  if (i.notes) lignes.push(i.notes);
  lignes.push('Prix : ' + euros(num(v.prix)));
  return lignes.filter(Boolean).join('\n');
}
function pageVendre() {
  const vendre = etat.items.filter(i => i.aVendre), donner = etat.items.filter(i => i.aDonner);
  const total = vendre.reduce((s, i) => s + num(i.aVendre.prix), 0);
  return `<h1>🏷️ À vendre & à donner</h1>
    <section class="panneau"><div class="entete"><h2>🏷️ À vendre (${vendre.length})${total ? ' · ' + euros(total) : ''}</h2>
      ${vendre.length ? '<button class="btn btn-petit" data-p4="copier-tout">📋 Copier toutes les annonces</button>' : ''}</div>
      ${vendre.length ? `<div class="annonces">${vendre.map(i => `<div class="annonce">
        <pre>${esc(texteAnnonce(i))}</pre>
        <div class="ligne-boutons">
          <button class="btn btn-petit" data-p4="copier-annonce" data-id="${i.id}">📋 Copier</button>
          <button class="btn btn-petit" data-p4="prix-vente" data-id="${i.id}">💶 Prix / état</button>
          <button class="btn btn-petit btn-principal" data-p4="vendu" data-id="${i.id}">✅ Vendu</button>
          <button class="btn-icone" data-p4="retirer-vente" data-id="${i.id}" title="Finalement je garde">↩️</button></div></div>`).join('')}</div>`
        : '<p class="aide">Rien à vendre. Utilise le 🧹 Mode tri pour faire le point.</p>'}
    </section>
    <section class="panneau"><h2>🎁 À donner (${donner.length})</h2>
      ${donner.length ? `<ul class="courses">${donner.map(i => `<li>${esc(cat(i.catId)?.icone || '')} <span>${lienItem(i)}</span>
        <button class="btn btn-petit btn-principal" data-p4="donne" data-id="${i.id}">✅ Donné</button>
        <button class="btn-icone" data-p4="retirer-don" data-id="${i.id}" title="Finalement je garde">↩️</button></li>`).join('')}</ul>`
        : '<p class="aide">Rien à donner pour l’instant.</p>'}
    </section>`;
}
function sortirDuStock(i, raison) {
  etat.corbeille.unshift({ type: 'item', obj: JSON.parse(JSON.stringify(i)), date: new Date().toISOString() });
  etat.items = etat.items.filter(x => x.id !== i.id);
  sauver(); rafraichir();
  toast(raison + ' (récupérable dans la corbeille)');
}

/* =========================================================
   📅 CALENDRIER CRÉATIF
   ========================================================= */
// Compte aussi les clics sur les compteurs de rangs
window.addEventListener('click', e => {
  if (e.target.closest('[data-cpt="+"],[data-rang="+"]')) etat.activite[aujourdhui()] = (etat.activite[aujourdhui()] || 0) + 1;
}, true);
function carteActivite() {
  const m = {};
  const add = (d, n = 1) => { if (!d) return; d = String(d).slice(0, 10); m[d] = (m[d] || 0) + n; };
  Object.entries(etat.activite).forEach(([d, n]) => add(d, Math.min(3, Math.ceil(n / 10))));
  etat.utilisations.forEach(u => add(u.date));
  etat.projets.forEach(p => { add(p.debut); add(p.fin); (p.journal || []).forEach(j => add(j.date)); });
  etat.items.forEach(i => { if (i.ajoute && i.ajoute !== 'avant') add(i.ajoute); });
  return m;
}
function pageCalendrier() {
  const m = carteActivite();
  const fin = new Date(); fin.setHours(12);
  const debut = new Date(fin); debut.setDate(debut.getDate() - 364);
  debut.setDate(debut.getDate() - ((debut.getDay() + 6) % 7));          // on commence un lundi
  const jours = [];
  for (let d = new Date(debut); d <= fin; d.setDate(d.getDate() + 1)) jours.push(new Date(d));
  const niveau = n => !n ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4;
  const semaines = [];
  jours.forEach((d, i) => { (semaines[Math.floor(i / 7)] ||= []).push(d); });
  const actifs = jours.filter(d => m[d.toISOString().slice(0, 10)]);
  let serie = 0, meilleure = 0, courante = 0;
  jours.forEach(d => { if (m[d.toISOString().slice(0, 10)]) { courante++; meilleure = Math.max(meilleure, courante); } else courante = 0; });
  let dep = jours.length - 1;
  if (!m[jours[dep].toISOString().slice(0, 10)]) dep--;           // aujourd'hui pas encore commencé : on part d'hier
  for (let i = dep; i >= 0 && m[jours[i].toISOString().slice(0, 10)]; i--) serie++;
  const moisNoms = semaines.map((s, i) => s[0].getDate() <= 7 || i === 0 ? s[0].toLocaleDateString('fr-FR', { month: 'short' }) : '');
  return `<h1>📅 Mon calendrier créatif</h1>
    <p class="intro">Chaque case est un jour. Plus elle est foncée, plus tu as créé (laine utilisée, compteurs, journal, projets…).</p>
    <div class="stats chiffres">
      <div class="stat"><span class="stat-icone">📅</span><strong>${actifs.length}</strong><span>jours créatifs cette année</span></div>
      <div class="stat"><span class="stat-icone">🔥</span><strong>${serie}</strong><span>jour(s) d’affilée en ce moment</span></div>
      <div class="stat"><span class="stat-icone">🏆</span><strong>${meilleure}</strong><span>meilleure série</span></div>
    </div>
    <section class="panneau calendrier-wrap">
      <div class="calendrier">
        <div class="cal-mois">${moisNoms.map(n => `<span>${n}</span>`).join('')}</div>
        <div class="cal-grille">
          <div class="cal-jours"><span>lun</span><span></span><span>mer</span><span></span><span>ven</span><span></span><span>dim</span></div>
          ${semaines.map(s => `<div class="cal-sem">${s.map(d => { const k = d.toISOString().slice(0, 10), n = m[k] || 0;
            return `<span class="cal-case n${niveau(n)}" title="${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${n ? n + ' activité(s)' : 'rien'}"></span>`; }).join('')}</div>`).join('')}
        </div>
      </div>
      <p class="cal-legende">Moins <span class="cal-case n0"></span><span class="cal-case n1"></span><span class="cal-case n2"></span><span class="cal-case n3"></span><span class="cal-case n4"></span> Plus</p>
    </section>`;
}

/* =========================================================
   🎤 RECHERCHE VOCALE + 💾 RAPPEL DE SAUVEGARDE
   ========================================================= */
const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Reconnaissance) $('#rechercheGlobale').insertAdjacentHTML('afterend', '<button class="btn-icone btn-micro" data-p4="micro" title="Recherche vocale">🎤</button>');
window.addEventListener('click', e => {
  if (e.target.closest('[data-action="export"]')) try { localStorage.setItem('atelier-derniere-sauvegarde', String(Date.now())); } catch (err) {}
}, true);
function besoinRappel() {
  if (typeof fbUser !== 'undefined' && fbUser) return false;
  if (etat.items.length + etat.projets.length < 5) return false;
  let der = 0, plusTard = 0;
  try { der = num(localStorage.getItem('atelier-derniere-sauvegarde')); plusTard = num(localStorage.getItem('atelier-rappel-plus-tard')); } catch (e) {}
  return Date.now() - Math.max(der, plusTard) > 7 * 864e5;
}

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-p4]');
  if (!b) return;
  const id = b.dataset.id;
  const it = id ? etat.items.find(i => i.id === id) : null;
  switch (b.dataset.p4) {
    // Outils
    case 'outil-ajout': formOutil(); break;
    case 'outil-modif': formOutil(id); break;
    case 'outil-plus': case 'outil-moins': {
      const o = etat.outils.find(x => x.id === id);
      o.quantite = Math.max(0, num(o.quantite) + (b.dataset.p4 === 'outil-plus' ? 1 : -1));
      sauver(); render();
      break;
    }
    case 'outil-suppr': {
      const o = etat.outils.find(x => x.id === id);
      if (confirm(`Supprimer « ${libelleOutil(o)} » ?`)) { etat.outils = etat.outils.filter(x => x.id !== id); sauver(); render(); }
      break;
    }
    // Projets
    case 'besoins-courses': {
      const p = etat.projets.find(x => x.id === id);
      const manque = etatBesoins(p).filter(x => x.ok === false);
      manque.forEach(x => {
        const texte = x.label + (x.manque ? ` (${fmt(x.manque)} g)` : x.qte ? ` (${x.qte})` : '') + ' – pour ' + p.nom;
        if (!etat.courses.some(c => c.texte === texte && !c.fait)) etat.courses.push({ id: uid(), texte, fait: false });
      });
      sauver(); renderNav(); toast(`🛒 ${manque.length} chose(s) ajoutée(s) aux courses`);
      break;
    }
    case 'monter': case 'descendre': {
      const liste = prochains(), i = +b.dataset.i, j = b.dataset.p4 === 'monter' ? i - 1 : i + 1;
      [liste[i], liste[j]] = [liste[j], liste[i]];
      liste.forEach((p, k) => p.ordre = k);
      sauver(); rafraichir();
      break;
    }
    case 'commencer': {
      const p = etat.projets.find(x => x.id === id);
      p.statut = 'En cours'; p.debut = p.debut || aujourdhui();
      sauver(); vue.page = 'projets'; vue.statut = ''; render(); toast('▶️ C’est parti pour « ' + p.nom + ' » !');
      break;
    }
    // Points
    case 'point-ajout': formPoint(); break;
    case 'point-modif': formPoint(id); break;
    case 'point-suppr':
      if (confirm('Supprimer ce point ?')) { etat.points = etat.points.filter(x => x.id !== id); sauver(); rafraichir(); }
      break;
    case 'pt-maitrise': etat.points.find(x => x.id === id).niveau = 'Je maîtrise'; sauver(); rafraichir(); toast('🎉 Bravo !'); break;
    case 'pt-tech': filtrePoints.tech = b.dataset.v; rafraichir(); break;
    case 'pt-niveau': filtrePoints.niveau = b.dataset.v; rafraichir(); break;
    // Rangements
    case 'rang-ajout': {
      const nom = prompt('Nom du rangement (ex : Armoire, Commode, Étagère…)');
      if (nom && nom.trim()) { etat.rangements.push(nettoyerChemin(nom)); sauver(); rafraichir(); }
      break;
    }
    case 'rang-sous': {
      e.preventDefault();
      const nom = prompt(`Nouveau sous-rangement dans « ${b.dataset.c} » (ex : Tiroir 1, Boîte bleue…)`);
      if (nom && nom.trim()) { etat.rangements.push(nettoyerChemin(b.dataset.c + ' > ' + nom)); sauver(); rafraichir(); }
      break;
    }
    case 'rang-renommer': {
      e.preventDefault();
      const ancien = b.dataset.c, parts = ancien.split(' > ');
      const nom = prompt('Nouveau nom :', parts[parts.length - 1]);
      if (!nom || !nom.trim()) return;
      const nouveau = [...parts.slice(0, -1), nom.trim()].join(' > ');
      const remplace = c => { const n = nettoyerChemin(c); return n === ancien || n.startsWith(ancien + ' > ') ? nouveau + n.slice(ancien.length) : c; };
      etat.rangements = etat.rangements.map(remplace);
      etat.items.forEach(i => { if (i.emplacement) i.emplacement = remplace(i.emplacement); });
      etat.outils.forEach(o => { if (o.outilPlace) o.outilPlace = remplace(o.outilPlace); });
      sauver(); rafraichir();
      break;
    }
    case 'rang-suppr': {
      e.preventDefault();
      const c = b.dataset.c;
      etat.rangements = etat.rangements.filter(r => { const n = nettoyerChemin(r); return n !== c && !n.startsWith(c + ' > '); });
      sauver(); rafraichir();
      break;
    }
    // Tri / vente / don
    case 'tri-mois': moisTri = +b.dataset.v; rafraichir(); break;
    case 'tri-garder': it.triOk = aujourdhui(); sauver(); rafraichir(); toast('💚 Gardé'); break;
    case 'tri-donner': it.aDonner = true; sauver(); rafraichir(); toast('🎁 Ajouté à « À donner »'); break;
    case 'tri-vendre': case 'prix-vente': {
      const p = prompt(`Prix de vente pour « ${it.nom} » (€) :`, it.aVendre ? it.aVendre.prix : (num(it.prix) || ''));
      if (p === null) return;
      const et = prompt('État (Neuf, Très bon état, Bon état…) :', (it.aVendre && it.aVendre.etat) || 'Très bon état');
      if (et === null) return;
      it.aVendre = { prix: num(p), etat: et || 'Bon état' };
      sauver(); rafraichir(); toast('🏷️ Ajouté à « À vendre »');
      break;
    }
    case 'copier-annonce': case 'copier-tout': {
      const texte = b.dataset.p4 === 'copier-tout' ? etat.items.filter(i => i.aVendre).map(texteAnnonce).join('\n\n———\n\n') : texteAnnonce(it);
      (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).then(() => toast('📋 Annonce copiée !')).catch(() => prompt('Copie le texte :', texte));
      break;
    }
    case 'retirer-vente': delete it.aVendre; sauver(); rafraichir(); break;
    case 'retirer-don': delete it.aDonner; sauver(); rafraichir(); break;
    case 'vendu':
      if (confirm(`« ${it.nom} » est vendu ? Il sort de ton stock.`)) {
        etat.achats.push({ id: uid(), date: aujourdhui(), texte: '💰 Vente : ' + it.nom, montant: -num(it.aVendre.prix) });
        sortirDuStock(it, '💰 Vendu !');
      }
      break;
    case 'donne': if (confirm(`« ${it.nom} » est donné ? Il sort de ton stock.`)) sortirDuStock(it, '🎁 Donné !'); break;
    // Divers
    case 'micro': {
      const r = new Reconnaissance();
      r.lang = 'fr-FR'; r.interimResults = false;
      r.onresult = ev => {
        const t = ev.results[0][0].transcript.replace(/[.?!]$/, '');
        const inp = $('#rechercheGlobale');
        inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true }));
      };
      r.onerror = () => toast('🎤 Je n’ai pas entendu, réessaie');
      r.onend = () => b.classList.remove('ecoute');
      b.classList.add('ecoute'); r.start();
      break;
    }
    case 'rappel-plus-tard':
      try { localStorage.setItem('atelier-rappel-plus-tard', String(Date.now() - 4 * 864e5)); } catch (err) {}
      b.closest('.rappel').remove();
      break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'verifTaille') { verifTaille = t.value; $('#verifRes').innerHTML = resultatVerif(); }
  else if (t.id === 'filtrePoints') {
    filtrePoints.q = t.value;
    const pos = t.selectionStart;
    rafraichir();
    const n = $('#filtrePoints'); n.focus(); n.setSelectionRange(pos, pos);
  }
  else if (t.id === 'rgFiltre2') { filtreRang = t.value; $('#rgListe2').innerHTML = listeRangements2(); }
});
document.addEventListener('toggle', e => { if (e.target.id === 'panneauOutils') outilsOuvert = e.target.open; }, true);

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { prochains: pageProchains, points: pagePoints, rangements: pageRangements2, tri: pageTri, vendre: pageVendre, calendrier: pageCalendrier });

function menuPack4() {
  if (!$('#nav .nav-plus3') || $('#nav .nav-plus4')) return;
  const aVendre = etat.items.filter(i => i.aVendre || i.aDonner).length;
  $('#nav [data-nav="projets"]').insertAdjacentHTML('afterend', `<span class="nav-plus4"></span>
    ${lien('prochains', '📋', 'Prochains projets', prochains().length || '')}
    ${lien('points', '🧵', 'Mes points', etat.points.length || '')}`);
  $('#nav [data-nav="rangements"]').insertAdjacentHTML('afterend', `
    ${lien('tri', '🧹', 'Mode tri')}
    ${lien('vendre', '🏷️', 'À vendre / donner', aVendre || '')}
    ${lien('calendrier', '📅', 'Calendrier créatif')}`);
}
new MutationObserver(menuPack4).observe($('#nav'), { childList: true });

function decorerPack4() {
  // Outils sur la page Laine
  if (vue.page === 'cat' && cat(vue.catId)?.type === 'laine' && $('#liste') && !$('#panneauOutils'))
    $('#liste').insertAdjacentHTML('beforebegin', panneauOutils());

  // Outils dans la recherche
  if (vue.page === 'recherche' && vue.recherche && !$('#rechOutils')) {
    const os = etat.outils.filter(o => correspond(o, vue.recherche) || correspond({ l: libelleOutil(o) }, vue.recherche));
    if (os.length) {
      const zone = $('#page .vide');
      if (zone) zone.remove();
      $('#page').insertAdjacentHTML('beforeend', `<div id="rechOutils"><h2>🪝 Outils</h2><ul class="courses">${os.map(o =>
        `<li>${esc(libelleOutil(o))} <small>× ${num(o.quantite)}${o.outilPlace ? ' · 📍 ' + esc(o.outilPlace) : ''}</small></li>`).join('')}</ul></div>`);
    }
  }

  // Rappel de sauvegarde sur l'accueil
  if (vue.page === 'accueil' && $('.raccourcis') && !$('.rappel') && besoinRappel())
    $('.raccourcis').insertAdjacentHTML('afterend', `<div class="rappel alerte-bas">💾 <span>Pense à télécharger ta sauvegarde (ou crée un compte 👤) pour ne rien perdre !</span>
      <button class="btn btn-petit btn-principal" data-action="export">⬇️ Sauvegarder</button>
      <button class="btn btn-petit" data-p4="rappel-plus-tard">Plus tard</button></div>`);

  // Projets : matériel nécessaire + coût
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack4) return;
    carte.dataset.pack4 = '1';
    const bp = carte.querySelector('[data-action="modif-projet"]');
    if (!bp) return;
    const p = etat.projets.find(x => x.id === bp.dataset.id);
    if (!p) return;
    const corps = carte.querySelector('.carte-corps');
    const cout = coutProjet(p);
    if (cout) corps.querySelector('h3').insertAdjacentHTML('afterend', `<p class="cout">💶 Coût du matériel : <b>${euros(cout)}</b></p>`);
    if (p.statut !== 'Terminé') { const html = blocBesoins(p); if (html) corps.insertAdjacentHTML('beforeend', html); }
  });
}
new MutationObserver(decorerPack4).observe($('#page'), { childList: true, subtree: true });

// Démarrage
sauver();
render();


/* =========================================================
   💿 PACK 5
   CD & Vinyles · Générateur de rayures · Mes patrons
   Mensurations · Accueil personnalisable
   ========================================================= */

etat.patrons = etat.patrons || [];
etat.mensurations = etat.mensurations || [];

/* =========================================================
   💿 CD & 🎵 VINYLES
   ========================================================= */
if (!etat.reglages.musiqueAjoutee) {
  const genres = ['Pop', 'Rock', 'Rap / Hip-hop', 'Variété française', 'Électro', 'Jazz', 'Classique', 'Musique de film', 'Autre'];
  if (!etat.categories.some(c => c.id === 'cd' || norm(c.nom) === 'cd'))
    etat.categories.push({ id: 'cd', nom: 'CD', icone: '💿', type: 'standard', sous: [...genres] });
  if (!etat.categories.some(c => c.id === 'vinyles' || norm(c.nom).startsWith('vinyle')))
    etat.categories.push({ id: 'vinyles', nom: 'Vinyles', icone: '🎵', type: 'standard', sous: [...genres] });
  etat.reglages.musiqueAjoutee = true;
}
const estMusique = catId => { const c = cat(catId); return !!c && (['cd', 'vinyles'].includes(c.id) || norm(c.nom) === 'cd' || norm(c.nom).startsWith('vinyle')); };
const estVinyle = catId => { const c = cat(catId); return !!c && (c.id === 'vinyles' || norm(c.nom).startsWith('vinyle')); };

async function infosDisque(code) {
  try {
    const d = await (await fetch(`https://musicbrainz.org/ws/2/release/?query=barcode:${encodeURIComponent(code)}&fmt=json&limit=1`)).json();
    const r = d.releases && d.releases[0];
    if (!r) return null;
    const inf = { titre: r.title, artiste: (r['artist-credit'] || []).map(a => a.name + (a.joinphrase || '')).join(''), annee: String(r.date || '').slice(0, 4), image: '' };
    const pochette = `https://coverartarchive.org/release/${r.id}/front-250`;
    try { await chargerImage(pochette); inf.image = pochette; } catch (e) {}
    return inf;
  } catch (e) { return null; }
}
async function remplirDisque() {
  const f = $('#modalForm');
  const code = (f.querySelector('[name=code]')?.value || '').trim();
  if (!code) return toast('Scanne ou tape d’abord le code-barres du disque');
  toast('🔎 Recherche du disque…');
  const inf = await infosDisque(code);
  if (!inf) return toast('Disque introuvable, remplis à la main');
  if (inf.titre) f.querySelector('[name=nom]').value = inf.titre;
  if (inf.artiste) f.querySelector('[name=marque]').value = inf.artiste;
  if (inf.annee && f.querySelector('[name=annee]')) f.querySelector('[name=annee]').value = inf.annee;
  if (inf.image && !f.querySelector('[name=image]').value) { f.querySelector('[name=image]').value = inf.image; if (typeof majApercu === 'function') majApercu(); }
  toast('💿 Disque trouvé !');
}
// Champs spéciaux dans les fiches CD / vinyles
new MutationObserver(() => {
  const corps = $('#modalCorps');
  const grille = corps.querySelector('.grille-form');
  if (!grille || !corps.querySelector('[name=emplacement]') || corps.querySelector('[name=annee]') || !estMusique(dernierCat)) return;
  const it = dernierId ? etat.items.find(i => i.id === dernierId) || {} : {};
  const lab = n => corps.querySelector(`[name=${n}]`)?.closest('label');
  if (lab('marque')) lab('marque').firstChild.textContent = '🎤 Artiste / groupe';
  if (lab('sous')) lab('sous').firstChild.textContent = '🎼 Genre';
  if (lab('nom')) lab('nom').firstChild.textContent = 'Titre de l’album *';
  grille.insertAdjacentHTML('beforeend', `
    <label>📅 Année<input name="annee" value="${esc(it.annee ?? '')}" placeholder="ex : 1997"></label>
    ${estVinyle(dernierCat) ? `<label>💽 Format<select name="formatVinyle">${['', '33 tours (LP)', '45 tours', 'Maxi 45 tours', 'Coffret'].map(v => `<option ${v === (it.formatVinyle || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
    <label>✨ État<select name="etatDisque">${['', 'Neuf (sous blister)', 'Très bon état', 'Bon état', 'Usé', 'Rayé'].map(v => `<option ${v === (it.etatDisque || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <span><button type="button" class="btn btn-petit" data-p5="disque">🔎 Remplir avec le code-barres</button></span>`);
  // Disque ajouté par le scanner : on remplit tout seul
  const nom = corps.querySelector('[name=nom]');
  if (nom && /^Nouveau \(/.test(nom.value) && corps.querySelector('[name=code]')?.value) remplirDisque();
}).observe($('#modalCorps'), { childList: true });

/* =========================================================
   〰️ GÉNÉRATEUR DE RAYURES
   ========================================================= */
var rayures = { nb: 12, min: 2, max: 8, mode: 'hasard', choix: null, ep: '', resultat: [] };
function lainesRayures() {
  return toutesLaines().filter(l => num(l.stock) > 0 && (!rayures.ep || l.epaisseur === rayures.ep));
}
function genererRayures() {
  const dispo = lainesRayures().filter(l => !rayures.choix || rayures.choix.includes(l.id));
  if (!dispo.length) { rayures.resultat = []; return; }
  const res = [], nb = Math.max(1, num(rayures.nb));
  const hauteur = () => rayures.min + Math.floor(Math.random() * (Math.max(rayures.min, rayures.max) - rayures.min + 1));
  if (rayures.mode === 'degrade') {
    const triees = [...dispo].sort((a, b) => teinteDe(a.couleurHex).l - teinteDe(b.couleurHex).l);
    const aller = triees.length > 2 ? [...triees, ...triees.slice(1, -1).reverse()] : triees;   // clair → foncé → clair
    for (let i = 0; i < nb; i++) res.push({ l: aller[i % aller.length], h: hauteur() });
  } else if (rayures.mode === 'alterne') {
    const deux = [...dispo].sort(() => Math.random() - .5).slice(0, Math.min(3, dispo.length));
    const h = hauteur();
    for (let i = 0; i < nb; i++) res.push({ l: deux[i % deux.length], h });
  } else {
    let prec = null;
    for (let i = 0; i < nb; i++) {
      const possibles = dispo.length > 1 ? dispo.filter(l => l !== prec) : dispo;
      prec = auHasard(possibles);
      res.push({ l: prec, h: hauteur() });
    }
  }
  rayures.resultat = res;
}
function pageRayures() {
  const laines = lainesRayures();
  const epais = [...new Set(toutesLaines().map(l => l.epaisseur).filter(Boolean))];
  if (!rayures.resultat.length && laines.length) genererRayures();
  const res = rayures.resultat;
  const totalRangs = res.reduce((s, r) => s + r.h, 0);
  const parLaine = {};
  res.forEach(r => parLaine[r.l.id] = (parLaine[r.l.id] || 0) + r.h);
  return `<h1>〰️ Générateur de rayures</h1>
    <p class="intro">Des rayures au hasard avec tes vraies laines. Relance jusqu’à ce que ça te plaise !</p>
    ${!toutesLaines().length ? vide('Ajoute des laines (avec leur teinte) pour générer des rayures.') : `
    <section class="panneau">
      <div class="calc-form">
        <label>Nombre de rayures<input type="number" id="rayNb" min="1" max="60" value="${rayures.nb}"></label>
        <label>Rangs mini par rayure<input type="number" id="rayMin" min="1" value="${rayures.min}"></label>
        <label>Rangs maxi par rayure<input type="number" id="rayMax" min="1" value="${rayures.max}"></label>
        <label>Épaisseur<select id="rayEp"><option value="">Toutes</option>${epais.map(e => `<option ${e === rayures.ep ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>
      </div>
      <div class="puces">${[['hasard', '🎲 Au hasard'], ['degrade', '🌅 Dégradé'], ['alterne', '🔁 Alterné']].map(([v, t]) =>
        `<button class="puce ${rayures.mode === v ? 'active' : ''}" data-p5="ray-mode" data-v="${v}">${t}</button>`).join('')}</div>
      <p class="aide" style="margin-top:1rem">Laines utilisées (clique pour retirer ou remettre) :</p>
      <div class="puces">${laines.map(l => `<button class="puce ${!rayures.choix || rayures.choix.includes(l.id) ? 'active' : ''}" data-p5="ray-laine" data-id="${l.id}">
        <i class="pt" style="background:${esc(l.couleurHex || '#ccc')}"></i>${esc(l.couleurNom || l.nom)}</button>`).join('')}</div>
      <button class="btn btn-principal" data-p5="ray-go" style="margin-top:1rem">🎲 Relancer</button>
    </section>
    ${res.length ? `<div class="rayures-zone">
      <div class="echarpe">${res.map(r => `<div style="background:${esc(r.l.couleurHex || '#ccc')};flex:${r.h}" title="${esc(r.l.nom)} – ${r.h} rangs"></div>`).join('')}</div>
      <section class="panneau rayures-liste"><h2>📝 Ton motif (${totalRangs} rangs)</h2>
        <ol>${res.map(r => `<li><i class="pt" style="background:${esc(r.l.couleurHex || '#ccc')}"></i> <b>${esc(r.l.couleurNom || r.l.nom)}</b> – ${r.h} rang${r.h > 1 ? 's' : ''}</li>`).join('')}</ol>
        <h2>🧶 Répartition</h2>
        ${barresStats(Object.entries(parLaine).map(([id, v]) => { const l = etat.items.find(i => i.id === id); return { label: `<i class="pt" style="background:${esc(l.couleurHex || '#ccc')}"></i>${esc(l.couleurNom || l.nom)}`, v, txt: Math.round(v / totalRangs * 100) + ' %', couleur: l.couleurHex }; }))}
        <button class="btn btn-petit" data-p5="ray-copier">📋 Copier le motif</button>
      </section></div>` : vide('Aucune laine sélectionnée.')}`}`;
}

/* =========================================================
   📜 MES PATRONS
   ========================================================= */
var filtrePatrons = '';
function formPatronBiblio(id) {
  const pt = id ? etat.patrons.find(x => x.id === id) : { technique: 'Tricot', difficulte: '1' };
  const epais = [...new Set([...EPAISSEURS, ...toutesLaines().map(l => l.epaisseur).filter(Boolean)])];
  ouvrirModal(id ? 'Modifier le patron' : '📜 Nouveau patron', `
    <label>Nom du patron *<input name="nom" required value="${esc(pt.nom)}" placeholder="ex : Bonnet côtes 2/2"></label>
    <div class="grille-outil">
      <label>Technique<input name="technique" list="dl-tech-pat" value="${esc(pt.technique)}">
        <datalist id="dl-tech-pat"><option value="Tricot"><option value="Crochet"><option value="Couture"><option value="Broderie"></datalist></label>
      <label>Type d’ouvrage<input name="ouvrage" list="dl-ouvrage" value="${esc(pt.ouvrage)}" placeholder="ex : Bonnet">
        <datalist id="dl-ouvrage">${['Pull', 'Gilet', 'Bonnet', 'Écharpe', 'Snood', 'Châle', 'Plaid', 'Chaussettes', 'Mitaines', 'Amigurumi', 'Sac', 'Doudou', 'Déco'].map(o => `<option value="${o}">`).join('')}</datalist></label>
      <label>Difficulté<select name="difficulte">${['1', '2', '3'].map(d => `<option value="${d}" ${d === String(pt.difficulte) ? 'selected' : ''}>${'●'.repeat(d)}${'○'.repeat(3 - d)} ${['Facile', 'Moyen', 'Difficile'][d - 1]}</option>`).join('')}</select></label>
      <label>Épaisseur de laine conseillée<input name="epaisseur" list="dl-ep-pat" value="${esc(pt.epaisseur)}">
        <datalist id="dl-ep-pat">${epais.map(e => `<option value="${esc(e)}">`).join('')}</datalist></label>
      <label>Quantité de laine (g)<input type="number" name="qteG" min="0" step="any" value="${esc(pt.qteG ?? '')}" placeholder="ex : 150"></label>
      <label>…ou en mètres<input type="number" name="qteM" min="0" step="any" value="${esc(pt.qteM ?? '')}" placeholder="ex : 300"></label>
      <label>🪝 Aiguilles / crochet (mm)<input name="outil" value="${esc(pt.outil)}" placeholder="ex : 4,5"></label>
      <label>Source<input name="source" value="${esc(pt.source)}" placeholder="livre, site, Ravelry…"></label>
    </div>
    <label>🔗 Lien du patron<input name="lien" value="${esc(pt.lien)}" placeholder="https://…"></label>
    <label>Photo<input name="image" value="${esc(pt.image)}" placeholder="https://…"></label>
    <label>Notes<textarea name="notes" rows="2">${esc(pt.notes)}</textarea></label>`, fd => {
    const d = Object.fromEntries(fd);
    d.nom = d.nom.trim();
    if (id) Object.assign(pt, d); else etat.patrons.unshift({ id: uid(), ...d });
    toast(id ? '✏️ Patron modifié' : '📜 Patron ajouté');
  });
}
function lainesPourPatron(pt) {
  return toutesLaines().filter(l => {
    if (pt.epaisseur && l.epaisseur && norm(l.epaisseur) !== norm(pt.epaisseur)) return false;
    if (pt.epaisseur && !l.epaisseur) return false;
    const stock = num(l.stock);
    if (num(pt.qteG)) return stock >= num(pt.qteG);
    if (num(pt.qteM)) return num(l.metrage) && num(l.poidsPelote) ? stock * num(l.metrage) / num(l.poidsPelote) >= num(pt.qteM) : false;
    return stock > 0;
  }).sort((a, b) => num(b.stock) - num(a.stock));
}
function pagePatronsBiblio() {
  const liste = etat.patrons.filter(p => !filtrePatrons || correspond(p, filtrePatrons));
  return `<div class="entete"><h1>📜 Mes patrons</h1><button class="btn btn-principal" data-p5="patron-ajout">+ Ajouter un patron</button></div>
    <p class="intro">Pour chaque patron, je regarde si tu peux le faire avec ce que tu as déjà.</p>
    <div class="barre-filtres"><input type="search" id="filtrePatrons" placeholder="Chercher un patron…" value="${esc(filtrePatrons)}"></div>
    ${liste.length ? `<div class="grille">${liste.map(pt => {
      const laines = lainesPourPatron(pt);
      const tailles = String(pt.outil || '').split(/[;\/]|\s+/).map(num).filter(Boolean);
      const outilsOk = tailles.every(t => outilsDeTaille(t).length);
      const ok = laines.length && outilsOk;
      return `<article class="carte">
        ${pt.image ? `<img class="carte-img" src="${esc(pt.image.startsWith('data:') ? pt.image : lienSur(pt.image))}" alt="">` : '<div class="carte-img icone">📜</div>'}
        <div class="carte-corps">
          <span class="niveau ${ok ? 'niveau-0' : 'niveau-1'}">${ok ? '✅ Tu peux le faire !' : '⚠️ Il manque quelque chose'}</span>
          <h3>${esc(pt.nom)}</h3>
          <p class="sous">${esc([pt.technique, pt.ouvrage].filter(Boolean).join(' · '))} · <span class="difficulte">${'●'.repeat(num(pt.difficulte) || 1)}${'○'.repeat(3 - (num(pt.difficulte) || 1))}</span></p>
          <p><small>🧶 ${esc([pt.epaisseur, num(pt.qteG) ? pt.qteG + ' g' : '', num(pt.qteM) ? pt.qteM + ' m' : ''].filter(Boolean).join(' · ') || 'laine non précisée')}${pt.outil ? ' · 🪝 ' + esc(pt.outil) + ' mm' : ''}</small></p>
          ${laines.length ? `<p><small>Avec :</small> ${laines.slice(0, 4).map(l => `<span class="chip-coul"><i style="background:${esc(l.couleurHex || '#ccc')}"></i>${esc(l.couleurNom || l.nom)} <small>${fmt(l.stock)} g</small></span>`).join(' ')}</p>`
            : '<p class="non-txt"><small>❌ Pas assez de laine qui convient</small></p>'}
          ${tailles.length && !outilsOk ? `<p class="non-txt"><small>❌ Il te manque ${tailles.filter(t => !outilsDeTaille(t).length).map(t => fmt(t) + ' mm').join(', ')}</small></p>` : ''}
          ${pt.lien ? `<p><a href="${esc(lienSur(pt.lien))}" target="_blank" rel="noopener">🔗 Ouvrir le patron</a></p>` : ''}
          ${pt.notes ? `<p class="notes">${esc(pt.notes)}</p>` : ''}
        </div>
        <div class="carte-actions">
          <button class="btn btn-petit" data-p5="patron-projet" data-id="${pt.id}">📌 En faire un projet</button>
          <button class="btn-icone" data-p5="patron-modif" data-id="${pt.id}">✏️</button>
          <button class="btn-icone danger" data-p5="patron-suppr" data-id="${pt.id}">🗑</button></div>
      </article>`;
    }).join('')}</div>` : vide(etat.patrons.length ? 'Aucun patron ne correspond.' : 'Ajoute tes patrons préférés pour savoir lesquels tu peux faire avec ton stock !')}`;
}

/* =========================================================
   📏 MENSURATIONS
   ========================================================= */
const MESURES = [
  ['tete', 'Tour de tête'], ['cou', 'Tour de cou'], ['poitrine', 'Tour de poitrine'], ['taille', 'Tour de taille'],
  ['hanches', 'Tour de hanches'], ['epaules', 'Largeur d’épaules'], ['bras', 'Longueur de bras'], ['poignet', 'Tour de poignet'],
  ['dos', 'Longueur du dos'], ['main', 'Tour de main'], ['pied', 'Longueur du pied']
];
function formMensu(id) {
  const m = id ? etat.mensurations.find(x => x.id === id) : {};
  ouvrirModal(id ? 'Modifier les mesures' : '📏 Nouvelle personne', `
    <div class="grille-outil">
      <label>Prénom *<input name="nom" required value="${esc(m.nom)}" placeholder="ex : Maman"></label>
      <label>Qui est-ce ?<input name="relation" value="${esc(m.relation)}" placeholder="ex : ma sœur"></label>
      <label>Taille de vêtement<input name="tailleVet" value="${esc(m.tailleVet)}" placeholder="ex : M, 38, 6 ans"></label>
      <label>Pointure<input name="pointure" value="${esc(m.pointure)}" placeholder="ex : 38"></label>
    </div>
    <p class="aide">Mesures en cm (remplis seulement celles que tu connais) :</p>
    <div class="grille-mesures">${MESURES.map(([k, t]) => `<label>${t}<input type="number" step="0.5" min="0" name="m_${k}" value="${esc(m.mesures?.[k] ?? '')}"></label>`).join('')}</div>
    <label>Notes (goûts, couleurs préférées…)<textarea name="notes" rows="2">${esc(m.notes)}</textarea></label>`, fd => {
    const d = { nom: fd.get('nom').trim(), relation: fd.get('relation'), tailleVet: fd.get('tailleVet'), pointure: fd.get('pointure'), notes: fd.get('notes'), mesures: {}, maj: aujourdhui() };
    MESURES.forEach(([k]) => { const v = fd.get('m_' + k); if (v !== '') d.mesures[k] = num(v); });
    if (id) Object.assign(m, d); else etat.mensurations.push({ id: uid(), ...d });
    toast('📏 Mesures enregistrées');
  });
}
function pageMensu() {
  return `<div class="entete"><h1>📏 Mensurations</h1><button class="btn btn-principal" data-p5="mensu-ajout">+ Ajouter une personne</button></div>
    <p class="intro">Les mesures de tes proches, pour tricoter ou coudre à la bonne taille.</p>
    ${etat.mensurations.length ? `<div class="grille">${etat.mensurations.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(m => `
      <article class="carte mensu"><div class="carte-corps">
        <h3>👤 ${esc(m.nom)} ${m.relation ? `<small>(${esc(m.relation)})</small>` : ''}</h3>
        <p class="sous">${esc([m.tailleVet ? 'Taille ' + m.tailleVet : '', m.pointure ? 'Pointure ' + m.pointure : ''].filter(Boolean).join(' · '))}</p>
        <table class="table-mesures">${MESURES.filter(([k]) => m.mesures?.[k] !== undefined).map(([k, t]) => `<tr><td>${t}</td><td><b>${fmt(m.mesures[k])} cm</b></td></tr>`).join('')}</table>
        ${m.notes ? `<p class="notes">${esc(m.notes)}</p>` : ''}
        ${m.maj ? `<small>Mis à jour le ${new Date(m.maj).toLocaleDateString('fr-FR')}</small>` : ''}
      </div><div class="carte-actions">
        <button class="btn-icone" data-p5="mensu-modif" data-id="${m.id}">✏️</button>
        <button class="btn-icone danger" data-p5="mensu-suppr" data-id="${m.id}">🗑</button></div></article>`).join('')}</div>`
      : vide('Ajoute les mesures de tes proches pour les avoir toujours sous la main.')}`;
}

/* =========================================================
   🏠 ACCUEIL PERSONNALISABLE
   ========================================================= */
const SECTIONS_ACCUEIL = [
  ['stats', '📊 Mes catégories (cartes de couleur)', '#page > .stats'],
  ['raccourcis', '⚡ Boutons rapides', '#page > .raccourcis'],
  ['alertes', '⚠️ Alertes (stock bas, sauvegarde)', '#page > .alerte-bas'],
  ['idee', '🎲 Idée au hasard', '#ideeHasard'],
  ['favoris', '⭐ Mes favoris', '#favorisAccueil'],
  ['encours', '📌 Projets en cours', '#enCoursAccueil']
];
function ordreAccueil() {
  const cfg = etat.reglages.accueil || [];
  const ids = [...cfg.map(c => c.id), ...SECTIONS_ACCUEIL.map(s => s[0]).filter(id => !cfg.some(c => c.id === id))];
  return ids.map(id => ({ id, visible: (cfg.find(c => c.id === id) || { visible: true }).visible }));
}
function organiserAccueil() {
  if (vue.page !== 'accueil' || !$('#page > .raccourcis')) return;
  // Le titre avec le prénom
  const h1 = $('#page > h1');
  const prenom = etat.reglages.prenom;
  if (h1 && prenom && !h1.dataset.prenom) { h1.textContent = `Bonjour ${prenom} 👋`; h1.dataset.prenom = '1'; }
  // Regroupe « Projets en cours »
  if (!$('#enCoursAccueil')) {
    const h2 = [...document.querySelectorAll('#page > h2')].find(h => h.textContent.includes('Projets en cours'));
    if (h2) {
      const grille = h2.nextElementSibling;
      const div = document.createElement('div'); div.id = 'enCoursAccueil';
      h2.before(div); div.append(h2); if (grille) div.append(grille);
    }
  }
  // Ordre et visibilité
  const voulus = [];
  ordreAccueil().forEach(({ id, visible }) => {
    const sel = SECTIONS_ACCUEIL.find(s => s[0] === id)[2];
    document.querySelectorAll(sel).forEach(el => { el.style.display = visible ? '' : 'none'; voulus.push(el); });
  });
  const actuels = [...$('#page').children].filter(el => voulus.includes(el));
  if (!actuels.every((el, i) => el === voulus[i])) {
    const frag = document.createDocumentFragment();
    voulus.forEach(el => frag.appendChild(el));
    $('#page').insertBefore(frag, $('#btnPersoAccueil') || null);
  }
  if (!$('#btnPersoAccueil')) $('#page').insertAdjacentHTML('beforeend', '<p id="btnPersoAccueil"><button class="btn btn-petit" data-p5="perso-accueil">⚙️ Personnaliser l’accueil</button></p>');
}
function formAccueil() {
  ouvrirModal('⚙️ Personnaliser l’accueil', `
    <label>Ton prénom (pour « Bonjour … 👋 »)<input name="prenom" value="${esc(etat.reglages.prenom || '')}" placeholder="ex : Léa"></label>
    <p class="aide">Coche ce que tu veux voir, et range avec ▲ ▼ :</p>
    <div id="sectionsAccueil">${ordreAccueil().map(({ id, visible }) => `<div class="section-acc" data-sec="${id}">
      <label class="check"><input type="checkbox" name="vis_${id}" ${visible ? 'checked' : ''}> ${SECTIONS_ACCUEIL.find(s => s[0] === id)[1]}</label>
      <button type="button" class="btn-icone petit" data-p5="sec-haut">▲</button>
      <button type="button" class="btn-icone petit" data-p5="sec-bas">▼</button></div>`).join('')}</div>`, fd => {
    etat.reglages.prenom = String(fd.get('prenom') || '').trim();
    etat.reglages.accueil = [...document.querySelectorAll('#sectionsAccueil .section-acc')].map(el => ({ id: el.dataset.sec, visible: !!fd.get('vis_' + el.dataset.sec) }));
    toast('🏠 Accueil mis à jour');
  });
}

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-p5]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.p5) {
    case 'disque': remplirDisque(); break;
    // Rayures
    case 'ray-mode': rayures.mode = b.dataset.v; genererRayures(); rafraichir(); break;
    case 'ray-go': genererRayures(); rafraichir(); break;
    case 'ray-laine': {
      const tous = lainesRayures().map(l => l.id);
      rayures.choix = rayures.choix || [...tous];
      const i = rayures.choix.indexOf(id);
      if (i >= 0) { if (rayures.choix.length > 1) rayures.choix.splice(i, 1); } else rayures.choix.push(id);
      genererRayures(); rafraichir();
      break;
    }
    case 'ray-copier': {
      const texte = '〰️ Mon motif de rayures\n' + rayures.resultat.map((r, i) => `${i + 1}. ${r.l.couleurNom || r.l.nom} – ${r.h} rangs`).join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).then(() => toast('📋 Motif copié !')).catch(() => prompt('Copie le motif :', texte));
      break;
    }
    // Patrons
    case 'patron-ajout': formPatronBiblio(); break;
    case 'patron-modif': formPatronBiblio(id); break;
    case 'patron-suppr':
      if (confirm('Supprimer ce patron ?')) { etat.patrons = etat.patrons.filter(x => x.id !== id); sauver(); rafraichir(); }
      break;
    case 'patron-projet': {
      const pt = etat.patrons.find(x => x.id === id);
      const laine = lainesPourPatron(pt)[0];
      const besoins = [];
      if (laine) besoins.push({ itemId: laine.id, texte: '', qte: num(pt.qteG) ? pt.qteG + ' g' : '' });
      else if (pt.epaisseur || pt.qteG) besoins.push({ itemId: '', texte: 'Laine ' + (pt.epaisseur || ''), qte: num(pt.qteG) ? pt.qteG + ' g' : '' });
      etat.projets.unshift({
        id: uid(), nom: pt.nom, statut: 'Idée', technique: pt.technique || '', debut: '', avancement: 0, description: pt.notes || '',
        image: pt.image || '', videos: [], materiel: [], besoins, besoinOutils: pt.outil || '',
        patrons: pt.lien ? [{ titre: pt.nom, lien: pt.lien }] : []
      });
      sauver(); vue.page = 'prochains'; render(); toast('📌 Projet créé dans « Prochains projets »');
      break;
    }
    // Mensurations
    case 'mensu-ajout': formMensu(); break;
    case 'mensu-modif': formMensu(id); break;
    case 'mensu-suppr':
      if (confirm('Supprimer les mesures de cette personne ?')) { etat.mensurations = etat.mensurations.filter(x => x.id !== id); sauver(); rafraichir(); }
      break;
    // Accueil
    case 'perso-accueil': formAccueil(); break;
    case 'sec-haut': { const l = b.closest('.section-acc'); if (l.previousElementSibling) l.previousElementSibling.before(l); break; }
    case 'sec-bas': { const l = b.closest('.section-acc'); if (l.nextElementSibling) l.nextElementSibling.after(l); break; }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (['rayNb', 'rayMin', 'rayMax', 'rayEp'].includes(t.id)) {
    rayures.nb = Math.min(60, Math.max(1, num($('#rayNb').value)));
    rayures.min = Math.max(1, num($('#rayMin').value));
    rayures.max = Math.max(rayures.min, num($('#rayMax').value));
    if (t.id === 'rayEp') { rayures.ep = t.value; rayures.choix = null; }
    genererRayures(); rafraichir();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'filtrePatrons') {
    filtrePatrons = e.target.value;
    const pos = e.target.selectionStart;
    rafraichir();
    const n = $('#filtrePatrons'); n.focus(); n.setSelectionRange(pos, pos);
  }
});

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { rayures: pageRayures, patronsbib: pagePatronsBiblio, mensurations: pageMensu });

function menuPack5() {
  if (!$('#nav .nav-plus4') || $('#nav .nav-plus5')) return;
  $('#nav [data-nav="points"]').insertAdjacentHTML('afterend', `<span class="nav-plus5"></span>
    ${lien('patronsbib', '📜', 'Mes patrons', etat.patrons.length || '')}
    ${lien('mensurations', '📏', 'Mensurations')}`);
  $('#nav [data-nav="outils"]').insertAdjacentHTML('afterend', lien('rayures', '〰️', 'Rayures'));
}
new MutationObserver(menuPack5).observe($('#nav'), { childList: true });

function decorerPack5() {
  organiserAccueil();
  // Infos des disques sur les cartes
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack5) return;
    carte.dataset.pack5 = '1';
    const bi = carte.querySelector('[data-action="modif-item"]');
    const it = bi && etat.items.find(i => i.id === bi.dataset.id);
    if (!it || !estMusique(it.catId)) return;
    const tags = [it.annee ? '📅 ' + it.annee : '', it.formatVinyle ? '💽 ' + it.formatVinyle : '', it.etatDisque ? '✨ ' + it.etatDisque : ''].filter(Boolean);
    if (tags.length) carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', `<div class="tags">${tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`);
  });
}
new MutationObserver(decorerPack5).observe($('#page'), { childList: true, subtree: true });

// Démarrage
sauver();
render();


/* =========================================================
   💰 PACK 6
   Projets à vendre · Disques par artiste · BD & séries (tomes manquants)
   Champs personnalisés · Modèles de catégories · Collection complète
   Restes de laine
   ========================================================= */

etat.series = etat.series || {};
const estSerieCat = catId => { const c = cat(catId); return !!c && (c.series || ['livres', 'bd'].includes(c.id) || ['livres', 'livre'].includes(norm(c.nom)) || norm(c.nom).startsWith('bd')); };

if (!etat.reglages.bdAjoutee) {
  if (!etat.categories.some(c => c.id === 'bd' || norm(c.nom).startsWith('bd')))
    etat.categories.push({ id: 'bd', nom: 'BD & Mangas', icone: '📖', type: 'standard', series: true, sous: ['BD', 'Manga', 'Comics', 'Roman graphique', 'Jeunesse'] });
  etat.reglages.bdAjoutee = true;
}

/* =========================================================
   💰 PROJETS À VENDRE
   ========================================================= */
function laineUtilisee(p) {
  let g = 0, pelotes = 0;
  (p.materiel || []).forEach(m => {
    const it = etat.items.find(i => i.id === m.itemId);
    if (!it || !estLaine(it)) return;
    const gr = grammesDe(m.qte);
    g += gr;
    if (num(it.poidsPelote)) pelotes += gr / num(it.poidsPelote);
  });
  return { g, pelotes };
}
const coutTotal = p => coutProjet(p) + num(p.vente && p.vente.frais);
function pageVentes() {
  const enVente = etat.projets.filter(p => p.vente);
  const vendus = enVente.filter(p => p.vente.vendu), attente = enVente.filter(p => !p.vente.vendu);
  const gagne = vendus.reduce((s, p) => s + num(p.vente.prix), 0);
  const couts = vendus.reduce((s, p) => s + coutTotal(p), 0);
  const enAttente = attente.reduce((s, p) => s + num(p.vente.prix), 0);
  const autres = etat.projets.filter(p => !p.vente);
  const ligne = p => {
    const u = laineUtilisee(p), cout = coutTotal(p), prix = num(p.vente.prix), benef = prix - cout;
    return `<tr class="${p.vente.vendu ? 'vendu' : ''}">
      <td><div class="vente-projet">${p.image ? `<img src="${esc(p.image.startsWith('data:') ? p.image : lienSur(p.image))}" alt="">` : '<span>📌</span>'}
        <span><b>${esc(p.nom)}</b><br><small>${esc(p.statut)}${p.vente.vendu && p.vente.date ? ' · vendu le ' + new Date(p.vente.date).toLocaleDateString('fr-FR') : ''}</small></span></div></td>
      <td>${u.g ? `<b>${fmt(u.g)} g</b>${u.pelotes ? `<br><small>≈ ${fmt(u.pelotes)} pelote(s)</small>` : ''}` : '<small>—</small>'}</td>
      <td>${euros(coutProjet(p))}<br><label class="frais">+ frais <input type="number" min="0" step="0.5" data-frais="${p.id}" value="${num(p.vente.frais) || ''}" placeholder="0"> €</label></td>
      <td><input type="number" class="prix-vente" min="0" step="0.5" data-prixv="${p.id}" value="${prix || ''}" placeholder="€"></td>
      <td class="${benef >= 0 ? 'ok-txt' : 'non-txt'}"><b>${prix ? euros(benef) : '—'}</b></td>
      <td><label class="check vendu-check"><input type="checkbox" data-vendu="${p.id}" ${p.vente.vendu ? 'checked' : ''}> Vendu</label></td>
      <td><button class="btn-icone" data-p6="retirer-vente-p" data-id="${p.id}" title="Retirer de la vente">✕</button></td>
    </tr>`;
  };
  return `<h1>💰 Projets à vendre</h1>
    <div class="stats chiffres">
      <div class="stat"><span class="stat-icone">💰</span><strong>${euros(gagne)}</strong><span>gagnés en tout</span><small>${vendus.length} projet(s) vendu(s)</small></div>
      <div class="stat"><span class="stat-icone">📈</span><strong>${euros(gagne - couts)}</strong><span>de bénéfice</span><small>après le coût du matériel</small></div>
      <div class="stat"><span class="stat-icone">⏳</span><strong>${euros(enAttente)}</strong><span>en attente de vente</span><small>${attente.length} projet(s)</small></div>
    </div>
    <section class="panneau">
      <div class="ligne"><select id="ajoutVente"><option value="">— Mettre un projet en vente —</option>${autres.map(p => `<option value="${p.id}">${esc(p.nom)} (${esc(p.statut)})</option>`).join('')}</select>
        <button class="btn btn-principal" data-p6="ajout-vente">💰 Mettre en vente</button></div>
      ${enVente.length ? `<div class="table-wrap"><table class="table-ventes">
        <thead><tr><th>Projet</th><th>Laine utilisée</th><th>Coût</th><th>Prix de vente</th><th>Bénéfice</th><th></th><th></th></tr></thead>
        <tbody>${attente.map(ligne).join('')}${vendus.map(ligne).join('')}</tbody></table></div>`
        : '<p class="aide">Aucun projet en vente. Choisis-en un ci-dessus, ou clique sur « 💰 Vendre » sur un projet.</p>'}
      <p class="aide">💡 Le coût est calculé avec la laine et le matériel notés dans « Matériel utilisé » du projet, plus les frais que tu ajoutes (emballage, envoi…).</p>
    </section>`;
}

/* =========================================================
   📚 SÉRIES (BD, mangas, livres)
   ========================================================= */
const cleSerie = (catId, s) => catId + '|' + norm(s);
function seriesDe(catId) {
  const g = {};
  etat.items.filter(i => i.catId === catId && i.serie && String(i.serie).trim()).forEach(i => {
    const k = String(i.serie).trim();
    (g[k] ||= []).push(i);
  });
  return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([nom, its]) => {
    const tomes = [...new Set(its.map(i => num(i.tome)).filter(Boolean))].sort((a, b) => a - b);
    const total = num(etat.series[cleSerie(catId, nom)]);
    const max = Math.max(total, tomes.length ? tomes[tomes.length - 1] : 0);
    const manquants = [];
    for (let t = 1; t <= max; t++) if (!tomes.includes(t)) manquants.push(t);
    return { nom, tomes, total, max, manquants };
  });
}
var seriesOuvert = true;
function panneauSeries(catId) {
  const ss = seriesDe(catId);
  return `<details class="panneau" id="panneauSeries" ${seriesOuvert ? 'open' : ''}>
    <summary><h2>📚 Mes séries <small>(${ss.length})</small></h2></summary>
    ${ss.length ? ss.map(s => {
      const pct = s.max ? Math.round(s.tomes.length / s.max * 100) : 0;
      return `<div class="serie">
        <div class="serie-tete"><b>${esc(s.nom)}</b>
          <small>${s.tomes.length} tome(s) · sur <input type="number" min="0" data-serie="${esc(cleSerie(catId, s.nom))}" value="${s.total || ''}" placeholder="?"> parus</small></div>
        <div class="barre"><div style="width:${pct}%"></div></div>
        <div class="tomes">${Array.from({ length: s.max }, (_, i) => i + 1).map(t => `<span class="tome ${s.tomes.includes(t) ? 'a' : 'manque'}">${t}</span>`).join('')}</div>
        ${s.manquants.length ? `<p class="non-txt"><small>Il te manque : ${s.manquants.join(', ')}</small>
          <button class="btn btn-petit" data-p6="serie-courses" data-nom="${esc(s.nom)}" data-t="${s.manquants.join(',')}">🛒 Aux courses</button></p>`
          : (s.total ? '<p class="ok-txt"><small>🎉 Série complète !</small></p>' : '')}
      </div>`;
    }).join('') : '<p class="aide">Remplis « Série » et « Tome » dans tes fiches pour voir ici les tomes qui te manquent.</p>'}
  </details>`;
}

/* =========================================================
   🧩 CHAMPS PERSONNALISÉS + 🏗️ MODÈLES DE CATÉGORIES
   ========================================================= */
const TYPES_CHAMPS = [['texte', 'Texte'], ['nombre', 'Nombre'], ['ouinon', 'Oui / Non'], ['liste', 'Liste de choix']];
const MODELES = {
  collection: { icone: '🏆', sous: [], champs: [['Année', 'nombre'], ['État', 'liste', 'Neuf, Très bon, Bon, Usé'], ['Valeur estimée (€)', 'nombre'], ['Complet ?', 'ouinon']] },
  disques: { icone: '🎶', sous: ['Pop', 'Rock', 'Rap', 'Variété', 'Classique', 'Autre'], champs: [['Année', 'nombre'], ['Format', 'liste', 'CD, Vinyle 33 tours, Vinyle 45 tours, Cassette'], ['État', 'liste', 'Neuf, Très bon, Bon, Usé']] },
  livres: { icone: '📕', sous: ['Roman', 'BD', 'Manga', 'Jeunesse', 'Pratique'], champs: [['Éditeur', 'texte'], ['Lu ?', 'ouinon']], series: true },
  creatif: { icone: '🎨', sous: [], champs: [['Couleur', 'texte'], ['Taille', 'texte']] },
  mercerie: { icone: '🧵', sous: ['Boutons', 'Rubans', 'Fils', 'Fermetures', 'Élastiques'], champs: [['Couleur', 'texte'], ['Longueur (m)', 'nombre']] },
  beaute: { icone: '💄', sous: [], champs: [['Teinte', 'texte'], ['Date d’ouverture', 'texte'], ['Fini ?', 'ouinon']] }
};
const NOMS_MODELES = [['', 'Sans modèle'], ['collection', '🏆 Collection'], ['disques', '🎶 Disques'], ['livres', '📕 Livres / séries'], ['creatif', '🎨 Matériel créatif'], ['mercerie', '🧵 Mercerie'], ['beaute', '💄 Beauté']];
const champsVersObjets = liste => liste.map(([nom, type, options]) => ({ id: uid().slice(-6), nom, type, options: options || '' }));

// Création d'une catégorie avec un modèle
window.addEventListener('click', e => {
  const b = e.target.closest('[data-action="ajout-cat"]');
  if (!b || !$('#nouvModele') || !$('#nouvModele').value) return;
  e.stopImmediatePropagation();
  const nom = $('#nouvNom').value.trim();
  if (!nom) return toast('Donne un nom à la catégorie');
  const m = MODELES[$('#nouvModele').value];
  const ic = $('#nouvIcone').value.trim();
  etat.categories.push({ id: uid(), nom, icone: ic && ic !== '📦' ? ic : m.icone, type: $('#nouvType').value, sous: [...m.sous], champs: champsVersObjets(m.champs), series: !!m.series });
  sauver(); render(); toast('✅ Catégorie créée avec le modèle');
}, true);

function formChamps(catId) {
  const c = cat(catId);
  c.champs = c.champs || [];
  ouvrirModal('🧩 Champs de ' + c.icone + ' ' + c.nom, `
    <p class="aide">Ces champs apparaissent dans chaque fiche de cette catégorie.</p>
    ${c.champs.length ? `<ul class="courses">${c.champs.map(ch => `<li><span><b>${esc(ch.nom)}</b> <small>${TYPES_CHAMPS.find(t => t[0] === ch.type)?.[1] || ''}${ch.options ? ' : ' + esc(ch.options) : ''}</small></span>
      <button type="button" class="btn-icone" data-p6="champ-haut" data-cat="${c.id}" data-c="${ch.id}">▲</button>
      <button type="button" class="btn-icone danger" data-p6="champ-suppr" data-cat="${c.id}" data-c="${ch.id}">✕</button></li>`).join('')}</ul>` : '<p class="aide">Aucun champ pour l’instant.</p>'}
    <h3>➕ Nouveau champ</h3>
    <div class="grille-outil">
      <label>Nom du champ<input name="chNom" placeholder="ex : Pays, Dédicacé ?, Parfum"></label>
      <label>Type<select name="chType">${TYPES_CHAMPS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    </div>
    <label>Choix possibles (pour « Liste de choix », séparés par des virgules)<input name="chOptions" placeholder="ex : Neuf, Bon état, Usé"></label>`, fd => {
    const nom = String(fd.get('chNom') || '').trim();
    if (!nom) return;
    c.champs.push({ id: uid().slice(-6), nom, type: fd.get('chType'), options: String(fd.get('chOptions') || '') });
    toast('🧩 Champ ajouté');
  });
}
function htmlChamp(ch, val) {
  const n = 'cp_' + ch.id;
  if (ch.type === 'nombre') return `<label>${esc(ch.nom)}<input type="number" step="any" name="${n}" value="${esc(val ?? '')}"></label>`;
  if (ch.type === 'ouinon') return `<label>${esc(ch.nom)}<select name="${n}">${['', 'Oui', 'Non'].map(v => `<option ${v === (val || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  if (ch.type === 'liste') return `<label>${esc(ch.nom)}<select name="${n}">${['', ...String(ch.options).split(',').map(s => s.trim()).filter(Boolean)].map(v => `<option ${v === (val || '') ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  return `<label>${esc(ch.nom)}<input name="${n}" value="${esc(val ?? '')}"></label>`;
}

// Ajout des champs (série, tome, champs perso) dans les fiches
new MutationObserver(() => {
  const corps = $('#modalCorps');
  const grille = corps.querySelector('.grille-form');
  if (!grille || !corps.querySelector('[name=emplacement]') || grille.dataset.p6 || !dernierCat) return;
  grille.dataset.p6 = '1';
  const c = cat(dernierCat);
  if (!c) return;
  const it = dernierId ? etat.items.find(i => i.id === dernierId) || {} : {};
  let html = '';
  if (estSerieCat(dernierCat)) {
    const series = [...new Set(etat.items.filter(i => i.catId === dernierCat && i.serie).map(i => i.serie))];
    html += `<label>📚 Série<input name="serie" list="dl-series" value="${esc(it.serie ?? '')}" placeholder="ex : One Piece">
      <datalist id="dl-series">${series.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
      <label>#️⃣ Tome<input type="number" name="tome" min="0" step="1" value="${esc(it.tome ?? '')}" placeholder="ex : 12"></label>`;
  }
  (c.champs || []).forEach(ch => html += htmlChamp(ch, it['cp_' + ch.id]));
  if (html) grille.insertAdjacentHTML('beforeend', html);
}).observe($('#modalCorps'), { childList: true });

/* =========================================================
   🏆 COLLECTION COMPLÈTE
   ========================================================= */
function formCollection(catId) {
  const c = cat(catId), col = c.collection || {};
  ouvrirModal('🏆 Objectif de collection – ' + c.nom, `
    <p class="aide">Indique combien d’éléments existent en tout, ou colle la liste complète (un par ligne) pour savoir lesquels te manquent.</p>
    <label>Nombre total à avoir<input type="number" name="colTotal" min="0" value="${esc(col.total ?? '')}" placeholder="ex : 50"></label>
    <label>…ou la liste complète<textarea name="colListe" rows="8" placeholder="Un nom par ligne">${esc((col.liste || []).join('\n'))}</textarea></label>
    <label class="check"><input type="checkbox" name="colOff"> Retirer l’objectif</label>`, fd => {
    if (fd.get('colOff')) { delete c.collection; return; }
    const liste = String(fd.get('colListe') || '').split('\n').map(s => s.trim()).filter(Boolean);
    c.collection = { total: num(fd.get('colTotal')), liste };
    toast('🏆 Objectif enregistré');
  });
}
function blocCollection(c) {
  const col = c.collection;
  if (!col) return '';
  const its = etat.items.filter(i => i.catId === c.id);
  let a, total, manquants = [];
  if (col.liste && col.liste.length) {
    const noms = its.map(i => norm(i.nom));
    manquants = col.liste.filter(n => !noms.some(x => x === norm(n) || x.includes(norm(n))));
    total = col.liste.length; a = total - manquants.length;
  } else { total = num(col.total); a = its.length; }
  const pct = total ? Math.min(100, Math.round(a / total * 100)) : 0;
  return `<section class="panneau" id="blocCollection">
    <h2>🏆 Ma collection : ${a} / ${total} <small>(${pct} %)</small></h2>
    <div class="barre budget-barre"><div style="width:${pct}%"></div></div>
    ${pct >= 100 ? '<p class="ok-txt">🎉 Collection complète, bravo !</p>' : ''}
    ${manquants.length ? `<details><summary>Il te manque ${manquants.length} élément(s)</summary><div class="puces" style="margin-top:.5rem">${manquants.map(m => `<span class="puce">${esc(m)}</span>`).join('')}</div></details>` : ''}
  </section>`;
}

/* =========================================================
   🧶 RESTES DE LAINE
   ========================================================= */
var seuilReste = 30;
function pageRestes() {
  const restes = [];
  toutesLaines().forEach(l => {
    prepLaine(l);
    l.entamees.forEach(g => { if (g <= seuilReste) restes.push({ l, g }); });
    if (!l.pleines && !l.entamees.length && num(l.stock) > 0 && num(l.stock) <= seuilReste) restes.push({ l, g: num(l.stock) });
  });
  const total = restes.reduce((s, r) => s + r.g, 0);
  const groupes = {};
  restes.forEach(r => (groupes[r.l.epaisseur || 'Épaisseur non précisée'] ||= []).push(r));
  const idees = total < 30 ? ['des pompons et des glands', 'des petites fleurs au crochet', 'des marque-pages']
    : total < 100 ? ['des amigurumis', 'des chouchous', 'des dessous de verre', 'des broches']
    : total < 300 ? ['des granny squares', 'un bonnet rayé', 'des mitaines multicolores', 'des lingettes démaquillantes (coton)']
    : ['un plaid en granny squares', 'une écharpe rayée', 'un pull « scrappy » multicolore'];
  return `<h1>🧶 Mes restes de laine</h1>
    <p class="intro">Toutes tes petites pelotes entamées, pour ne rien gaspiller.</p>
    <div class="ligne" style="max-width:420px"><span>Une pelote est un reste en dessous de</span>
      <input type="number" id="seuilReste" min="5" step="5" value="${seuilReste}" style="flex:0 0 80px;min-width:0"> <span>g</span></div>
    <div class="stats chiffres">
      <div class="stat"><span class="stat-icone">🧶</span><strong>${restes.length}</strong><span>petites pelotes</span></div>
      <div class="stat"><span class="stat-icone">⚖️</span><strong>${fmt(total)} g</strong><span>en tout</span></div>
    </div>
    ${restes.length ? `<section class="panneau"><h2>💡 Idées pour les utiliser</h2><p>Avec ${fmt(total)} g, tu pourrais faire ${idees.join(', ')}.</p>
      <button class="btn btn-principal" data-p6="restes-rayures">〰️ Faire des rayures avec mes restes</button></section>
      ${Object.entries(groupes).map(([ep, rs]) => `<section class="panneau"><h2>${esc(ep)} <small>(${fmt(rs.reduce((s, r) => s + r.g, 0))} g)</small></h2>
        <div class="restes">${rs.sort((a, b) => teinteDe(a.l.couleurHex).h - teinteDe(b.l.couleurHex).h).map(r => `
          <button class="reste" data-action="voir-item" data-id="${r.l.id}" title="${esc(r.l.nom)}">
            <span class="reste-boule" style="background:${esc(r.l.couleurHex || '#ccc')};width:${18 + Math.min(40, r.g)}px;height:${18 + Math.min(40, r.g)}px"></span>
            <b>${fmt(r.g)} g</b><small>${esc(r.l.couleurNom || r.l.nom)}</small></button>`).join('')}</div></section>`).join('')}`
      : vide('Aucun petit reste pour l’instant 🎉 (les pelotes entamées apparaîtront ici).')}`;
}

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-p6]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.p6) {
    case 'ajout-vente': {
      const p = etat.projets.find(x => x.id === $('#ajoutVente').value);
      if (!p) return toast('Choisis un projet');
      p.vente = { prix: '', vendu: false, frais: 0 };
      sauver(); rafraichir();
      break;
    }
    case 'vendre-projet': {
      const p = etat.projets.find(x => x.id === id);
      p.vente = p.vente || { prix: '', vendu: false, frais: 0 };
      sauver(); vue.page = 'ventes'; render(); window.scrollTo(0, 0);
      break;
    }
    case 'retirer-vente-p':
      if (confirm('Retirer ce projet de la vente ?')) { delete etat.projets.find(x => x.id === id).vente; sauver(); rafraichir(); }
      break;
    case 'serie-courses': {
      const texte = `${b.dataset.nom} : tome(s) ${b.dataset.t.split(',').join(', ')}`;
      if (!etat.courses.some(c => c.texte === texte)) etat.courses.push({ id: uid(), texte, fait: false });
      sauver(); renderNav(); toast('🛒 Ajouté à la liste de courses');
      break;
    }
    case 'champs': formChamps(id); break;
    case 'champ-suppr': case 'champ-haut': {
      const c = cat(b.dataset.cat), i = c.champs.findIndex(x => x.id === b.dataset.c);
      if (b.dataset.p6 === 'champ-suppr') { if (!confirm('Supprimer ce champ ? (les valeurs déjà notées restent dans les fiches)')) return; c.champs.splice(i, 1); }
      else if (i > 0) [c.champs[i - 1], c.champs[i]] = [c.champs[i], c.champs[i - 1]];
      sauver(); formChamps(c.id);
      break;
    }
    case 'collection': formCollection(b.dataset.cat); break;
    case 'restes-rayures': {
      const ids = new Set();
      toutesLaines().forEach(l => { if (l.entamees.some(g => g <= seuilReste) || (num(l.stock) > 0 && num(l.stock) <= seuilReste)) ids.add(l.id); });
      rayures.choix = [...ids]; rayures.ep = ''; genererRayures();
      vue.page = 'rayures'; render(); window.scrollTo(0, 0);
      break;
    }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  const maj = () => { sauver(); const y = window.scrollY; rafraichir(); window.scrollTo(0, y); };
  if (t.dataset.prixv) { etat.projets.find(p => p.id === t.dataset.prixv).vente.prix = num(t.value); maj(); }
  else if (t.dataset.frais) { etat.projets.find(p => p.id === t.dataset.frais).vente.frais = num(t.value); maj(); }
  else if (t.dataset.vendu) {
    const v = etat.projets.find(p => p.id === t.dataset.vendu).vente;
    v.vendu = t.checked; v.date = t.checked ? aujourdhui() : '';
    if (t.checked) toast('💰 Bravo pour la vente !');
    maj();
  }
  else if (t.dataset.serie !== undefined) {
    etat.series[t.dataset.serie] = num(t.value); sauver();
    setTimeout(() => { const pn = $('#panneauSeries'); if (pn) try { pn.outerHTML = panneauSeries(vue.catId); } catch (err) {} }, 0);
  }
  else if (t.id === 'seuilReste') { seuilReste = Math.max(1, num(t.value)); rafraichir(); }
});
document.addEventListener('toggle', e => { if (e.target.id === 'panneauSeries') seriesOuvert = e.target.open; }, true);

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { ventes: pageVentes, restes: pageRestes });

function menuPack6() {
  if (!$('#nav .nav-plus5') || $('#nav .nav-plus6')) return;
  const vendus = etat.projets.filter(p => p.vente && !p.vente.vendu).length;
  $('#nav [data-nav="prochains"]').insertAdjacentHTML('afterend', `<span class="nav-plus6"></span>${lien('ventes', '💰', 'Projets à vendre', vendus || '')}`);
  $('#nav [data-nav="rayures"]').insertAdjacentHTML('afterend', lien('restes', '🧶', 'Restes de laine'));
}
new MutationObserver(menuPack6).observe($('#nav'), { childList: true });

function decorerPack6() {
  // Pages de catégorie : séries, collection, tri par artiste
  if (vue.page === 'cat' && $('#liste')) {
    const c = cat(vue.catId);
    if (c && !$('[data-p6="collection"]') && $('#page .entete [data-action="ajout-item"]'))
      $('#page .entete [data-action="ajout-item"]').insertAdjacentHTML('beforebegin', `<button class="btn" data-p6="collection" data-cat="${c.id}" title="Objectif de collection">🏆</button>`);
    if (c && c.collection && !$('#blocCollection')) $('#page .barre-filtres').insertAdjacentHTML('afterend', blocCollection(c));
    if (c && estSerieCat(c.id) && !$('#panneauSeries')) $('#liste').insertAdjacentHTML('beforebegin', panneauSeries(c.id));
    if (c && estMusique(c.id) && $('#triCat') && !$('#triCat option[value="artiste"]')) {
      $('#triCat').insertAdjacentHTML('afterbegin', '<option value="artiste">Trier : artiste (A → Z)</option>');
      if (triCat === 'nom' || triCat === 'artiste') { triCat = 'artiste'; $('#triCat').value = 'artiste'; }
    }
    if (c && estMusique(c.id) && triCat === 'artiste') grouperParArtiste();
  }

  // Réglages : bouton « champs » et modèles
  if (vue.page === 'reglages') {
    document.querySelectorAll('.cat-ligne [data-action="suppr-cat"]').forEach(b => {
      if (b.previousElementSibling && b.previousElementSibling.dataset.p6 === 'champs') return;
      const c = cat(b.dataset.id);
      b.insertAdjacentHTML('beforebegin', `<button class="btn btn-petit" data-p6="champs" data-id="${b.dataset.id}">🧩 Champs${c && c.champs && c.champs.length ? ' (' + c.champs.length + ')' : ''}</button>`);
    });
    if ($('#nouvType') && !$('#nouvModele'))
      $('#nouvType').insertAdjacentHTML('afterend', `<select id="nouvModele">${NOMS_MODELES.map(([v, t]) => `<option value="${v}">Modèle : ${t}</option>`).join('')}</select>`);
  }

  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack6) return;
    carte.dataset.pack6 = '1';
    const bi = carte.querySelector('[data-action="modif-item"]');
    if (bi) {
      const it = etat.items.find(i => i.id === bi.dataset.id);
      if (!it) return;
      const c = cat(it.catId);
      const tags = [];
      if (it.serie) tags.push('📚 ' + it.serie + (it.tome ? ' – T.' + it.tome : ''));
      (c && c.champs || []).forEach(ch => { const v = it['cp_' + ch.id]; if (v !== undefined && v !== '') tags.push(`${ch.nom} : ${v}`); });
      if (tags.length) carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', `<div class="tags">${tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`);
      return;
    }
    const bp = carte.querySelector('[data-action="modif-projet"]');
    const p = bp && etat.projets.find(x => x.id === bp.dataset.id);
    if (!p) return;
    const actions = carte.querySelector('.carte-actions');
    if (p.vente) carte.querySelector('.carte-corps').insertAdjacentHTML('afterbegin', `<span class="badge-vente ${p.vente.vendu ? 'vendu' : ''}">${p.vente.vendu ? '✅ Vendu' : '💰 En vente'}${num(p.vente.prix) ? ' · ' + euros(num(p.vente.prix)) : ''}</span>`);
    else if (actions) actions.insertAdjacentHTML('afterbegin', `<button class="btn btn-petit" data-p6="vendre-projet" data-id="${p.id}">💰 Vendre</button>`);
  });
}
function grouperParArtiste() {
  const g = $('#liste .grille');
  if (!g || g.querySelector('.sep-artiste')) return;
  const cartes = [...g.querySelectorAll(':scope > .carte')].map(c => {
    const b = c.querySelector('[data-action="modif-item"]');
    return { c, it: b && etat.items.find(i => i.id === b.dataset.id) };
  }).filter(x => x.it);
  const artiste = it => (it.marque || '').trim() || 'Artiste inconnu';
  cartes.sort((a, b) => artiste(a.it).localeCompare(artiste(b.it), 'fr') || num(a.it.annee) - num(b.it.annee));
  const frag = document.createDocumentFragment();
  let prec = null;
  cartes.forEach(({ c, it }) => {
    const ar = artiste(it);
    if (ar !== prec) {
      const h = document.createElement('h3'); h.className = 'sep-artiste';
      h.textContent = '🎤 ' + ar; frag.appendChild(h); prec = ar;
    }
    frag.appendChild(c);
  });
  g.appendChild(frag);
}
new MutationObserver(decorerPack6).observe($('#page'), { childList: true, subtree: true });
document.addEventListener('change', e => { if (e.target.id === 'triCat' && e.target.value !== 'artiste') document.querySelectorAll('.sep-artiste').forEach(h => h.remove()); });

// Démarrage
sauver();
render();


/* =========================================================
   🔎 PACK 7
   Recherche avancée · Annuler (↩️ / Ctrl+Z) · Inventaire rapide · Prix conseillé
   ========================================================= */

var pack7Pret = false, dernierPush = 0, pileAnnuler = [], dernierJSON = null, afficherAnnuler = false, minuteurAnnuler = null;

/* =========================================================
   ↩️ ANNULER
   ========================================================= */
function sauver() {
  marquerAchats();
  const json = JSON.stringify(etat);
  if (pack7Pret && dernierJSON && json !== dernierJSON && Date.now() - dernierPush > 800) {   // les enregistrements rapprochés = une seule action
    pileAnnuler.push(dernierJSON);
    if (pileAnnuler.length > 5) pileAnnuler.shift();
    dernierPush = Date.now();
  }
  dernierJSON = json;
  try { localStorage.setItem(CLE, json); }
  catch (e) { toast('⚠️ Impossible d’enregistrer (stockage plein ?)'); }
  if (pack2Pret) { majInfoSync({ modif: true }); planifierEnvoi(); }
  if (pack3Pret) verifierBadges(true);
  if (pack7Pret && afficherAnnuler) { afficherAnnuler = false; montrerAnnuler(); }
}
function montrerAnnuler() {
  const b = $('#barreAnnuler');
  b.classList.add('visible');
  clearTimeout(minuteurAnnuler);
  minuteurAnnuler = setTimeout(() => b.classList.remove('visible'), 6000);
}
function annuler() {
  if (!pileAnnuler.length) return toast('Rien à annuler');
  const prec = pileAnnuler.pop();
  etat = JSON.parse(prec);
  dernierJSON = prec;
  try { localStorage.setItem(CLE, prec); } catch (e) {}
  if (pack2Pret) { majInfoSync({ modif: true }); planifierEnvoi(); }
  $('#barreAnnuler').classList.remove('visible');
  render();
  toast('↩️ Annulé');
}
document.body.insertAdjacentHTML('beforeend', `<div id="barreAnnuler" class="barre-annuler">✔️ Enregistré <button data-p7="annuler">↩️ Annuler</button></div>`);
// On propose « Annuler » après un formulaire, une suppression, une vente…
$('#modalForm').addEventListener('submit', () => { afficherAnnuler = true; }, true);
window.addEventListener('click', e => {
  if (e.target.closest('[data-action^="suppr"],[data-p4$="suppr"],[data-p5$="suppr"],[data-p4="vendu"],[data-p4="donne"],[data-p3="restaurer"],[data-p6="retirer-vente-p"],[data-plus2="achat-suppr"],[data-plus="suppr-envie"],[data-plus="envie-achetee"]'))
    afficherAnnuler = true;
}, true);
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea, select')) { e.preventDefault(); annuler(); }
});

/* =========================================================
   🔎 RECHERCHE AVANCÉE
   ========================================================= */
var rech = { q: '', cats: [], teinte: '', rangement: '', min: '', max: '', prixMax: '', favoris: false, bas: false };
function teintesItem(it) {
  const t = new Set(it.teintes || []);
  if (it.couleurHex && it.couleurHex !== '#cccccc') t.add(nomTeinteProche(it.couleurHex));
  (it.couleurs || []).forEach(k => t.add(nomTeinteProche(k.hex)));
  return [...t];
}
function resultatsAvances() {
  return etat.items.filter(it => {
    if (rech.q && !correspond(it, rech.q)) return false;
    if (rech.cats.length && !rech.cats.includes(it.catId)) return false;
    if (rech.teinte && !teintesItem(it).includes(rech.teinte)) return false;
    if (rech.rangement) { const e = nettoyerChemin(it.emplacement); if (e !== rech.rangement && !e.startsWith(rech.rangement + ' > ')) return false; }
    const qte = estLaine(it) ? num(prepLaine(it).stock) : qteDe(it);
    if (rech.min !== '' && qte < num(rech.min)) return false;
    if (rech.max !== '' && qte > num(rech.max)) return false;
    if (rech.prixMax !== '' && num(it.prix) > num(rech.prixMax)) return false;
    if (rech.favoris && !it.favori) return false;
    if (rech.bas && !estBas(it)) return false;
    return true;
  });
}
function pageRechercheAvancee() {
  const teintes = Object.keys(TEINTES).filter(t => TEINTES[t].startsWith('#'));
  return `<h1>🔎 Recherche avancée</h1>
    <p class="intro">Combine plusieurs filtres pour retrouver exactement ce que tu cherches.</p>
    <section class="panneau rech-av">
      <label>Mots<input type="search" id="raQ" placeholder="ex : coton, posca, Daft Punk…" value="${esc(rech.q)}"></label>
      <p class="aide">Catégories :</p>
      <div class="puces">${etat.categories.map(c => `<button class="puce ${rech.cats.includes(c.id) ? 'active' : ''}" data-p7="ra-cat" data-id="${c.id}">${esc(c.icone + ' ' + c.nom)}</button>`).join('')}</div>
      <p class="aide">Couleur :</p>
      <div class="puces">${['', ...teintes].map(t => `<button class="puce ${rech.teinte === t ? 'active' : ''}" data-p7="ra-teinte" data-v="${esc(t)}">${t ? pastilleT(t) + esc(t) : 'Toutes'}</button>`).join('')}</div>
      <div class="calc-form" style="margin-top:1rem">
        <label>📦 Rangement<select id="raRang"><option value="">Partout</option>${tousChemins().map(c => `<option ${c === rech.rangement ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label>Quantité mini <small>(g pour la laine)</small><input type="number" id="raMin" min="0" value="${esc(rech.min)}"></label>
        <label>Quantité maxi<input type="number" id="raMax" min="0" value="${esc(rech.max)}"></label>
        <label>Prix maxi (€)<input type="number" id="raPrix" min="0" step="0.5" value="${esc(rech.prixMax)}"></label>
      </div>
      <div class="ligne-boutons">
        <label class="check"><input type="checkbox" id="raFav" ${rech.favoris ? 'checked' : ''}> ⭐ Favoris seulement</label>
        <label class="check"><input type="checkbox" id="raBas" ${rech.bas ? 'checked' : ''}> ⚠️ Stock bas seulement</label>
        <button class="btn btn-petit" data-p7="ra-reset">↺ Tout effacer</button>
      </div>
    </section>
    <div id="raRes">${htmlResultatsAvances()}</div>`;
}
function htmlResultatsAvances() {
  const r = resultatsAvances();
  return `<p class="resume">${r.length} résultat(s)</p>` + (r.length ? `<div class="grille">${r.map(i => carteItem(i, true)).join('')}</div>` : vide('Rien ne correspond à ces filtres.'));
}
const majRech = () => { $('#raRes').innerHTML = htmlResultatsAvances(); };

/* =========================================================
   ✅ INVENTAIRE RAPIDE
   ========================================================= */
var inv = { catId: '', jours: 0, liste: null, idx: 0, faits: 0 };
function demarrerInventaire() {
  const limite = Date.now() - inv.jours * 864e5;
  inv.liste = etat.items.filter(i => (!inv.catId || i.catId === inv.catId) && (!inv.jours || !i.inventaire || new Date(i.inventaire) < limite))
    .sort((a, b) => (a.catId > b.catId) - (a.catId < b.catId) || nettoyerChemin(a.emplacement).localeCompare(nettoyerChemin(b.emplacement), 'fr'))
    .map(i => i.id);
  inv.idx = 0; inv.faits = 0;
}
function pageInventaire() {
  if (!inv.liste) return `<h1>✅ Inventaire rapide</h1>
    <p class="intro">Je te montre tes articles un par un, rangement par rangement : tu confirmes ou tu corriges en un clic.</p>
    <section class="panneau">
      <div class="calc-form">
        <label>Quoi ?<select id="invCat"><option value="">Tout mon matériel</option>${etat.categories.map(c => `<option value="${c.id}" ${c.id === inv.catId ? 'selected' : ''}>${esc(c.icone + ' ' + c.nom)}</option>`).join('')}</select></label>
        <label>Lesquels ?<select id="invJours"><option value="0">Tous</option><option value="30" ${inv.jours == 30 ? 'selected' : ''}>Pas vérifiés depuis 1 mois</option><option value="90" ${inv.jours == 90 ? 'selected' : ''}>Pas vérifiés depuis 3 mois</option></select></label>
      </div>
      <button class="btn btn-principal" data-p7="inv-go">▶️ Commencer l’inventaire</button>
    </section>`;
  const ids = inv.liste.filter(id => etat.items.some(i => i.id === id));
  if (inv.idx >= ids.length) return `<h1>✅ Inventaire terminé !</h1>
    <section class="panneau inv-fin"><p class="inv-bravo">🎉</p><p><b>${inv.faits}</b> article(s) vérifié(s). Ton stock est à jour !</p>
    <button class="btn btn-principal" data-p7="inv-stop">Terminer</button></section>`;
  const it = etat.items.find(i => i.id === ids[inv.idx]);
  const c = cat(it.catId) || { icone: '📦', nom: '' };
  const laine = estLaine(it);
  if (laine) prepLaine(it);
  const img = it.image ? (it.image.startsWith('data:') ? it.image : lienSur(it.image)) : '';
  return `<div class="entete"><h1>✅ Inventaire</h1><button class="btn btn-petit" data-p7="inv-stop">✕ Arrêter</button></div>
    <div class="barre budget-barre"><div style="width:${inv.idx / ids.length * 100}%"></div></div>
    <p class="resume">${inv.idx + 1} / ${ids.length}${it.emplacement ? ' · 📦 ' + esc(it.emplacement) : ''}</p>
    <section class="panneau inv-carte">
      <div class="inv-visuel" style="${img ? '' : `background:${esc(it.couleurHex || 'var(--fond)')}`}">${img ? `<img src="${esc(img)}" alt="">` : (laine ? '' : `<span>${esc(c.icone)}</span>`)}</div>
      <div class="inv-infos">
        <p class="sous">${esc(c.icone + ' ' + c.nom)}${it.sous ? ' · ' + esc(it.sous) : ''}</p>
        <h2>${esc(it.nom)}</h2>
        <p>${esc([it.marque, it.couleurNom].filter(Boolean).join(' · '))}</p>
        ${laine ? `
          <div class="inv-qte"><span>🧶 Pelotes pleines</span>
            <button class="btn-icone" data-p7="inv-moins">−</button><b>${it.pleines}</b><button class="btn-icone" data-p7="inv-plus">+</button></div>
          <div class="inv-ent"><span>✂️ Entamées (g)</span>
            ${it.entamees.map((g, i) => `<input type="number" min="0" data-inv-ent="${i}" value="${g}">`).join('')}
            <button class="btn btn-petit" data-p7="inv-ajout-ent">+ entamée</button></div>
          <p><small>Total : <b>${fmt(it.stock)} g</b></small></p>`
        : `<div class="inv-qte"><span>Quantité</span>
            <button class="btn-icone" data-p7="inv-moins">−</button><b>${fmt(qteDe(it))}</b><button class="btn-icone" data-p7="inv-plus">+</button></div>`}
        ${it.inventaire ? `<p><small>Dernière vérification : ${new Date(it.inventaire).toLocaleDateString('fr-FR')}</small></p>` : ''}
      </div>
    </section>
    <div class="inv-boutons">
      <button class="btn" data-p7="inv-prec" ${inv.idx ? '' : 'disabled'}>◀ Précédent</button>
      <button class="btn" data-action="modif-item" data-id="${it.id}">✏️ Fiche</button>
      <button class="btn danger" data-action="suppr-item" data-id="${it.id}">🗑 Je ne l’ai plus</button>
      <button class="btn btn-principal inv-ok" data-p7="inv-ok" data-id="${it.id}">✅ C’est bon</button>
    </div>`;
}

/* =========================================================
   💡 PRIX CONSEILLÉ
   ========================================================= */
function prixConseille(p, heures, tarif) {
  return Math.ceil(coutTotal(p) + num(heures) * num(tarif));
}
function formPrixConseille(id) {
  const p = etat.projets.find(x => x.id === id);
  const tarif = etat.reglages.tarifHoraire ?? 10;
  ouvrirModal('💡 Prix conseillé – ' + p.nom, `
    <p>Coût du matériel et des frais : <b>${euros(coutTotal(p))}</b></p>
    <div class="grille-outil">
      <label>⏱️ Heures passées<input type="number" name="heures" id="pcH" min="0" step="0.5" value="${esc(p.vente.heures ?? '')}" placeholder="ex : 6"></label>
      <label>💶 Ton tarif horaire (€)<input type="number" name="tarif" id="pcT" min="0" step="0.5" value="${esc(tarif)}"></label>
    </div>
    <div class="verdict ok">Prix conseillé : <b id="pcRes">${euros(prixConseille(p, p.vente.heures, tarif))}</b>
      <br><small>= coût du matériel + heures × tarif horaire</small></div>
    <p class="aide">Clique sur « Enregistrer » pour utiliser ce prix.</p>`, fd => {
    p.vente.heures = num(fd.get('heures'));
    etat.reglages.tarifHoraire = num(fd.get('tarif'));
    p.vente.prix = prixConseille(p, p.vente.heures, etat.reglages.tarifHoraire);
    toast('💡 Prix appliqué : ' + euros(p.vente.prix));
  });
  $('#modalForm').dataset.projet = id;
}

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-p7]');
  if (!b) return;
  const it = inv.liste ? etat.items.find(i => i.id === inv.liste.filter(id => etat.items.some(x => x.id === id))[inv.idx]) : null;
  switch (b.dataset.p7) {
    case 'annuler': annuler(); break;
    // Recherche avancée
    case 'ra-cat': { const i = rech.cats.indexOf(b.dataset.id); i >= 0 ? rech.cats.splice(i, 1) : rech.cats.push(b.dataset.id); b.classList.toggle('active'); majRech(); break; }
    case 'ra-teinte': rech.teinte = b.dataset.v; b.parentElement.querySelectorAll('.puce').forEach(x => x.classList.toggle('active', x === b)); majRech(); break;
    case 'ra-reset': rech = { q: '', cats: [], teinte: '', rangement: '', min: '', max: '', prixMax: '', favoris: false, bas: false }; rafraichir(); break;
    // Inventaire
    case 'inv-go': inv.catId = $('#invCat').value; inv.jours = num($('#invJours').value); demarrerInventaire(); rafraichir(); break;
    case 'inv-stop': inv.liste = null; rafraichir(); break;
    case 'inv-prec': inv.idx = Math.max(0, inv.idx - 1); rafraichir(); break;
    case 'inv-ok': it.inventaire = aujourdhui(); inv.faits++; inv.idx++; sauver(); rafraichir(); window.scrollTo(0, 0); break;
    case 'inv-plus': case 'inv-moins': {
      const s = b.dataset.p7 === 'inv-plus' ? 1 : -1;
      if (estLaine(it)) { it.pleines = Math.max(0, it.pleines + s); prepLaine(it); }
      else it.quantite = Math.max(0, qteDe(it) + s);
      sauver(); rafraichir();
      break;
    }
    case 'inv-ajout-ent': {
      const g = prompt('Poids de la pelote entamée (g) :');
      if (g && num(g) > 0) { it.entamees.push(num(g)); prepLaine(it); sauver(); rafraichir(); }
      break;
    }
    case 'prix-conseil': formPrixConseille(b.dataset.id); break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'raQ') { rech.q = t.value; majRech(); }
  else if (['raMin', 'raMax', 'raPrix'].includes(t.id)) { rech[{ raMin: 'min', raMax: 'max', raPrix: 'prixMax' }[t.id]] = t.value; majRech(); }
  else if (t.id === 'pcH' || t.id === 'pcT') {
    const p = etat.projets.find(x => x.id === $('#modalForm').dataset.projet);
    if (p) $('#pcRes').textContent = euros(prixConseille(p, $('#pcH').value, $('#pcT').value));
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'raRang') { rech.rangement = t.value; majRech(); }
  else if (t.id === 'raFav') { rech.favoris = t.checked; majRech(); }
  else if (t.id === 'raBas') { rech.bas = t.checked; majRech(); }
  else if (t.dataset.invEnt !== undefined && inv.liste) {
    const it = etat.items.find(i => i.id === inv.liste.filter(id => etat.items.some(x => x.id === id))[inv.idx]);
    const i = +t.dataset.invEnt;
    if (num(t.value) > 0) it.entamees[i] = num(t.value); else it.entamees.splice(i, 1);
    prepLaine(it); sauver(); rafraichir();
  }
});
// Après « Je ne l’ai plus » dans l'inventaire, on reste sur l'inventaire
window.addEventListener('click', e => {
  if (vue.page === 'inventaire' && e.target.closest('[data-action="suppr-item"]')) setTimeout(() => { if (vue.page === 'inventaire') rafraichir(); }, 50);
}, true);

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { avancee: pageRechercheAvancee, inventaire: pageInventaire });
function menuPack7() {
  if (!$('#nav .nav-plus6') || $('#nav .nav-plus7')) return;
  $('#nav [data-nav="accueil"]').insertAdjacentHTML('afterend', `<span class="nav-plus7"></span>${lien('avancee', '🔎', 'Recherche avancée')}`);
  $('#nav [data-nav="rangements"]').insertAdjacentHTML('afterend', lien('inventaire', '✅', 'Inventaire rapide'));
}
new MutationObserver(menuPack7).observe($('#nav'), { childList: true });

function decorerPack7() {
  // Bouton « prix conseillé » dans les projets à vendre
  if (vue.page === 'ventes') document.querySelectorAll('[data-prixv]').forEach(inp => {
    if (inp.nextElementSibling && inp.nextElementSibling.dataset.p7) return;
    const p = etat.projets.find(x => x.id === inp.dataset.prixv);
    inp.insertAdjacentHTML('afterend', `<button class="btn btn-petit btn-conseil" data-p7="prix-conseil" data-id="${p.id}">💡 Prix conseillé${num(p.vente.heures) ? ' : ' + euros(prixConseille(p, p.vente.heures, etat.reglages.tarifHoraire ?? 10)) : ''}</button>`);
  });
  // Lien vers la recherche avancée depuis la recherche normale
  if (vue.page === 'recherche' && !$('#lienAvancee')) $('#page h1')?.insertAdjacentHTML('afterend', `<p id="lienAvancee"><button class="btn btn-petit" data-nav="avancee">🔎 Recherche avancée (couleur, rangement, quantité…)</button></p>`);
}
new MutationObserver(decorerPack7).observe($('#page'), { childList: true, subtree: true });

// Démarrage
dernierJSON = JSON.stringify(etat);
pack7Pret = true;
render();


/* =========================================================
   💬 PACK 8 — Jolies fenêtres de question
   Remplace les fenêtres grises du navigateur (« Une page intégrée… indique »)
   par des fenêtres aux couleurs du site.
   ========================================================= */

var dlgClic = null, dlgEtat = null;
const confirmNatif = window.confirm.bind(window), promptNatif = window.prompt.bind(window);

document.body.insertAdjacentHTML('beforeend', `
  <div id="dialogue" class="dialogue-fond"><div class="dialogue">
    <p id="dlgTexte"></p>
    <input id="dlgChamp" type="text">
    <div class="dialogue-btns">
      <button class="btn" id="dlgNon">Annuler</button>
      <button class="btn btn-principal" id="dlgOui">OK</button>
    </div>
  </div></div>`);

// On retient sur quoi on vient de cliquer
window.addEventListener('click', e => {
  if (e.target.closest('#dialogue')) return;
  dlgClic = e.target;
  setTimeout(() => { dlgClic = null; }, 0);
}, true);

function poserQuestion(type, message, defaut) {
  // Pas de clic à rejouer (cas rare) : fenêtre normale du navigateur
  if (!dlgClic || !dlgClic.isConnected) return type === 'confirm' ? confirmNatif(message) : promptNatif(message, defaut);
  // On rejoue le clic avec les réponses déjà données
  if (dlgEtat && dlgEtat.cible === dlgClic && dlgEtat.rejeu && dlgEtat.i < dlgEtat.reponses.length) return dlgEtat.reponses[dlgEtat.i++];
  const deja = dlgEtat && dlgEtat.cible === dlgClic && dlgEtat.rejeu ? dlgEtat.reponses : [];
  dlgEtat = { cible: dlgClic, reponses: deja, i: 0, rejeu: false, type };
  ouvrirDialogue(type, message, defaut);
  return type === 'confirm' ? false : null;
}
function ouvrirDialogue(type, message, defaut) {
  const champ = $('#dlgChamp');
  $('#dlgTexte').textContent = message;
  champ.style.display = type === 'prompt' ? '' : 'none';
  champ.value = defaut ?? '';
  const danger = type === 'confirm' && /supprim|effac|vider|définitiv|retirer/i.test(message);
  $('#dlgOui').textContent = type === 'confirm' ? (danger ? 'Oui, supprimer' : 'Oui') : 'OK';
  $('#dlgOui').classList.toggle('btn-danger', danger);
  $('#dialogue').classList.add('ouvert');
  setTimeout(() => (type === 'prompt' ? champ : $('#dlgOui')).focus(), 30);
  if (type === 'prompt') champ.select();
}
function repondre(ok) {
  $('#dialogue').classList.remove('ouvert');
  const etatQ = dlgEtat;
  if (!etatQ) return;
  if (!ok) { dlgEtat = null; return; }
  etatQ.reponses.push(etatQ.type === 'confirm' ? true : $('#dlgChamp').value);
  etatQ.i = 0; etatQ.rejeu = true;
  const cible = etatQ.cible;
  if (!cible.isConnected) { dlgEtat = null; return toast('😕 Réessaie, la page a changé'); }
  cible.click();                                      // on refait l'action avec la réponse
  setTimeout(() => { if (dlgEtat === etatQ && !$('#dialogue').classList.contains('ouvert')) dlgEtat = null; }, 0);
}
window.confirm = message => poserQuestion('confirm', message);
window.prompt = (message, defaut) => poserQuestion('prompt', message, defaut);

$('#dlgOui').addEventListener('click', () => repondre(true));
$('#dlgNon').addEventListener('click', () => repondre(false));
$('#dialogue').addEventListener('click', e => { if (e.target.id === 'dialogue') repondre(false); });
window.addEventListener('keydown', e => {
  if (!$('#dialogue').classList.contains('ouvert')) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); repondre(true); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); repondre(false); }
}, true);

/* ---------- Données toujours complètes (même après « Tout effacer ») ---------- */
function completerEtat() {
  etat.reglages = Object.assign({ seuilLaine: 100, seuilQte: 0, budget: 0, achatsActifs: true }, etat.reglages || {});
  etat.reglages.defi = etat.reglages.defi || { g: 1000, debut: new Date().toISOString().slice(0, 7) + '-01' };
  ['courses', 'envies', 'achats', 'corbeille', 'utilisations', 'outils', 'points', 'rangements', 'patrons', 'mensurations', 'items', 'projets']
    .forEach(k => { if (!Array.isArray(etat[k])) etat[k] = []; });
  ['badges', 'activite', 'series'].forEach(k => { if (!etat[k] || typeof etat[k] !== 'object') etat[k] = {}; });
}
function sauver() {
  completerEtat();
  try { marquerAchats(); } catch (e) {}          // au démarrage, tout n'est pas encore chargé
  const json = JSON.stringify(etat);
  if (pack7Pret && dernierJSON && json !== dernierJSON && Date.now() - dernierPush > 800) {
    pileAnnuler.push(dernierJSON);
    if (pileAnnuler.length > 5) pileAnnuler.shift();
    dernierPush = Date.now();
  }
  dernierJSON = json;
  try { localStorage.setItem(CLE, json); }
  catch (e) { toast('⚠️ Impossible d’enregistrer (stockage plein ?)'); }
  if (pack2Pret) { majInfoSync({ modif: true }); planifierEnvoi(); }
  if (pack3Pret) verifierBadges(true);
  if (pack7Pret && afficherAnnuler) { afficherAnnuler = false; montrerAnnuler(); }
}


/* =========================================================
   💄 PACK 9 — Maquillage
   Catégorie Maquillage (photos des palettes + nuances)
   Détection des nuances sur la photo · Page « Harmonies maquillage »
   ========================================================= */

/* ---------- La catégorie ---------- */
if (!etat.reglages.maquillageAjoute) {
  if (!etat.categories.some(c => c.id === 'maquillage' || norm(c.nom) === 'maquillage'))
    etat.categories.push({
      id: 'maquillage', nom: 'Maquillage', icone: '💄', type: 'standard',
      sous: ['Palettes', 'Fards à paupières', 'Rouges à lèvres', 'Blush', 'Highlighters', 'Fonds de teint', 'Eyeliners', 'Vernis', 'Autre'],
      champs: [
        { id: 'mqfini', nom: 'Fini', type: 'liste', options: 'Mat, Satiné, Pailleté, Métallique, Crème, Glossy' },
        { id: 'mqouv', nom: 'Ouvert le', type: 'texte', options: '' },
        { id: 'mqper', nom: 'À utiliser avant', type: 'texte', options: '' }
      ]
    });
  etat.reglages.maquillageAjoute = true;
}
const estMaquillage = catId => { const c = cat(catId); return !!c && (c.id === 'maquillage' || norm(c.nom) === 'maquillage'); };
CATS_COULEURS.push('maquillage');          // les nuances, comme pour les crayons

/* ---------- Un joli nom pour une nuance ---------- */
function nomNuance(hex) {
  const { h, s, l } = teinteDe(hex);
  if (l < .12) return 'Noir';
  if (l > .93) return 'Blanc';
  if (s < .12) return l > .7 ? 'Gris perle' : l > .4 ? 'Gris' : 'Anthracite';
  const chaud = h < 45 || h >= 330;
  if (chaud && s < .5) return l > .78 ? 'Nude' : l > .62 ? 'Pêche' : l > .45 ? 'Caramel' : l > .3 ? 'Brun' : 'Chocolat';
  if (s < .3 && h >= 45 && h < 200) return l > .6 ? 'Taupe clair' : 'Kaki';
  if (h < 12 || h >= 350) return l > .65 ? 'Rose corail' : l > .35 ? 'Rouge' : 'Bordeaux';
  if (h < 30) return l > .65 ? 'Pêche' : l > .4 ? 'Cuivre' : 'Terracotta';
  if (h < 45) return l > .6 ? 'Champagne' : l > .38 ? 'Bronze' : 'Brun doré';
  if (h < 65) return l > .55 ? 'Doré' : 'Olive';
  if (h < 160) return l > .6 ? 'Vert d’eau' : l > .35 ? 'Vert' : 'Vert sapin';
  if (h < 200) return l > .55 ? 'Turquoise' : 'Canard';
  if (h < 250) return l > .6 ? 'Bleu ciel' : l > .35 ? 'Bleu' : 'Bleu nuit';
  if (h < 290) return l > .6 ? 'Lavande' : l > .35 ? 'Violet' : 'Aubergine';
  if (h < 330) return l > .6 ? 'Mauve' : l > .35 ? 'Prune' : 'Aubergine';
  return l > .7 ? 'Rose poudré' : l > .45 ? 'Framboise' : 'Bordeaux';
}

/* ---------- Dans la fiche : « Mes nuances » + détection sur la photo ---------- */
function couleursPhotoUniformes(img, n = 10) {
  const T = 90, c = document.createElement('canvas');
  c.width = T; c.height = T;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, T, T);
  const d = ctx.getImageData(0, 0, T, T).data, seaux = {};
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = (d[i] >> 4) + '-' + (d[i + 1] >> 4) + '-' + (d[i + 2] >> 4);
    const s = seaux[k] || (seaux[k] = { n: 0, r: 0, g: 0, b: 0 });
    s.n++; s.r += d[i]; s.g += d[i + 1]; s.b += d[i + 2];
  }
  const liste = Object.values(seaux).filter(s => s.n > T * T * .006)
    .map(s => ({ n: s.n, hex: rgbVersHex(s.r / s.n, s.g / s.n, s.b / s.n) })).sort((a, b) => b.n - a.n);
  const res = [];
  for (const s of liste) { if (res.every(r => distance(r.hex, s.hex) > 28)) res.push(s); if (res.length >= n) break; }
  return res.map(r => r.hex);
}
new MutationObserver(() => {
  const fs = $('#modalCorps .fs-couleurs');
  if (!fs || fs.dataset.mq || !estMaquillage(dernierCat)) return;
  fs.dataset.mq = '1';
  fs.querySelector('legend').textContent = '💄 Mes nuances';
  const astuce = fs.querySelector('.astuce');
  if (astuce) astuce.textContent = 'Ajoute chaque nuance de ta palette : nom, teinte, et si elle est presque finie. Ou laisse le site les trouver sur la photo !';
  fs.querySelector('[data-action="ajout-couleur"]').insertAdjacentHTML('afterend',
    ' <button type="button" class="btn btn-petit btn-principal" data-p9="detecter">🎨 Trouver les nuances sur la photo</button>');
  const zone = fs.querySelector('[name=coulRapide]');
  if (zone) zone.placeholder = 'Nude rosé\nBronze\nPrune';
}).observe($('#modalCorps'), { childList: true, subtree: true });

async function detecterNuances() {
  const src = $('#modalForm [name=image]')?.value;
  if (!src) return toast('📷 Ajoute d’abord la photo de ta palette');
  try {
    const img = await chargerImage(src.startsWith('data:') ? src : lienSur(src));
    const existants = [...document.querySelectorAll('#lignesCouleurs [name=coulHex]')].map(i => i.value);
    const nouvelles = couleursPhotoUniformes(img, 12).filter(h => existants.every(e => distance(e, h) > 30));
    nouvelles.forEach(h => $('#lignesCouleurs').insertAdjacentHTML('beforeend', ligneCouleur({ nom: nomNuance(h), hex: h, qte: 1, etat: 'Bon' })));
    toast(nouvelles.length ? `🎨 ${nouvelles.length} nuance(s) trouvée(s). Retire celles qui n’en sont pas (le boîtier, le fond…) et renomme-les !` : 'Aucune nouvelle nuance trouvée');
  } catch (e) { toast('😕 Impossible de lire cette photo (prends-la depuis ta galerie)'); }
}

/* =========================================================
   💄 HARMONIES MAQUILLAGE
   ========================================================= */
const HARMONIES = [
  ['ton', '🎯 Ton sur ton', 'Des nuances de la même famille de couleur'],
  ['degrade', '🌗 Dégradé clair → foncé', 'Pour un regard fondu : clair, moyen, foncé'],
  ['comp', '💥 Contraste', 'La couleur opposée, pour faire ressortir les yeux'],
  ['neutres', '🤎 Neutres assortis', 'Nudes, bruns et taupes qui vont avec tout'],
  ['triade', '🌈 Audacieux', 'Trois couleurs bien différentes et équilibrées']
];
var harmo = { base: '', mode: 'ton', types: [], finis: [], palettes: [] };
const champFini = () => (cat('maquillage') || etat.categories.find(c => estMaquillage(c.id)) || {}).champs?.find(ch => /fini/i.test(ch.nom));
function toutesNuances() {
  const fini = champFini();
  return etat.items.filter(i => estMaquillage(i.catId)).flatMap(i => (i.couleurs || []).map((k, idx) => ({
    k, i, idx, t: teinteDe(k.hex), fini: fini ? i['cp_' + fini.id] || '' : ''
  })));
}
const ecartTeinte = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
function nuancesAssorties(baseHex) {
  const b = teinteDe(baseHex), neutreBase = b.s < .18;
  return toutesNuances().filter(n => {
    if (harmo.types.length && !harmo.types.includes(n.i.sous)) return false;
    if (harmo.finis.length && !harmo.finis.includes(n.fini)) return false;
    if (harmo.palettes.length && !harmo.palettes.includes(n.i.id)) return false;
    if (distance(n.k.hex, baseHex) < 12) return false;                      // la même nuance
    const t = n.t, neutre = t.s < .18;
    switch (harmo.mode) {
      case 'ton': return neutreBase ? (neutre || t.s < .35) : (!neutre && ecartTeinte(t.h, b.h) <= 35);
      case 'degrade': return neutreBase ? t.s < .35 : (ecartTeinte(t.h, b.h) <= 28 || neutre) && Math.abs(t.l - b.l) > .08;
      case 'comp': return !neutre && !neutreBase && ecartTeinte(t.h, (b.h + 180) % 360) <= 40;
      case 'neutres': return t.s < .42 && t.l > .15 && t.l < .9;
      case 'triade': return !neutre && !neutreBase && (ecartTeinte(t.h, (b.h + 120) % 360) <= 30 || ecartTeinte(t.h, (b.h + 240) % 360) <= 30);
    }
    return false;
  }).sort((x, y) => harmo.mode === 'degrade' ? y.t.l - x.t.l : distance(x.k.hex, baseHex) - distance(y.k.hex, baseHex));
}
function proposerLook(base, liste) {
  const yeux = liste.filter(n => !/l[eè]vre|rouge|vernis|teint/i.test(n.i.sous || ''));   // pas de rouge à lèvres sur les yeux
  if (yeux.length < 2) return '';
  const tri = [...yeux].sort((a, b) => b.t.l - a.t.l);
  const clair = tri[0], fonce = tri[tri.length - 1], moyen = tri[Math.floor(tri.length / 2)];
  const levres = toutesNuances().filter(n => /l[eè]vre|rouge/i.test(n.i.sous || '') && (harmo.mode === 'comp' || ecartTeinte(n.t.h, teinteDe(base).h) <= 40 || n.t.s < .3));
  const chip = n => `<span class="chip-coul"><i style="background:${esc(n.k.hex)}"></i>${esc(n.k.nom)} <small>(${esc(n.i.nom)})</small></span>`;
  return `<section class="panneau look"><h2>✨ Look proposé</h2>
    <div class="look-etapes">
      <div><small>Base, sur toute la paupière</small>${chip(clair)}</div>
      <div><small>Couleur, sur la paupière mobile</small><span class="chip-coul"><i style="background:${esc(base)}"></i>${esc(nomNuanceBase())}</span></div>
      ${moyen !== clair && moyen !== fonce ? `<div><small>Transition, dans le creux</small>${chip(moyen)}</div>` : ''}
      <div><small>Profondeur, au coin externe</small>${chip(fonce)}</div>
      ${levres.length ? `<div><small>Lèvres</small>${chip(auHasard(levres))}</div>` : ''}
    </div>
    <button class="btn btn-petit" data-p9="autre-look">🎲 Un autre look</button></section>`;
}
function nomNuanceBase() { const n = toutesNuances().find(x => x.k.hex === harmo.base); return n ? n.k.nom : nomNuance(harmo.base); }
function pageHarmonies() {
  const nuances = toutesNuances();
  if (!nuances.length) return `<h1>💄 Harmonies maquillage</h1>${vide('Ajoute tes palettes dans 💄 Maquillage, avec leurs nuances (le bouton 🎨 les trouve sur la photo), puis reviens ici !')}`;
  const types = [...new Set(nuances.map(n => n.i.sous).filter(Boolean))];
  const finis = [...new Set(nuances.map(n => n.fini).filter(Boolean))];
  const palettes = [...new Map(nuances.map(n => [n.i.id, n.i])).values()];
  const base = harmo.base;
  const res = base ? nuancesAssorties(base) : [];
  const parProduit = {};
  res.forEach(n => (parProduit[n.i.id] ||= { i: n.i, ns: [] }).ns.push(n));
  const puce = (groupe, v, texte) => `<button class="puce ${harmo[groupe].includes(v) ? 'active' : ''}" data-p9="filtre" data-g="${groupe}" data-v="${esc(v)}">${texte}</button>`;
  return `<h1>💄 Harmonies maquillage</h1>
    <p class="intro">Choisis une nuance de départ : je te montre celles de ton maquillage qui vont bien avec.</p>
    <section class="panneau">
      <h2>1. Ma nuance de départ</h2>
      <div class="nuances-choix">${nuances.sort((a, b) => (a.t.s < .18) - (b.t.s < .18) || a.t.h - b.t.h).map(n => `
        <button class="nuance-pt ${n.k.hex === base ? 'active' : ''}" data-p9="base" data-v="${esc(n.k.hex)}" title="${esc(n.k.nom)} – ${esc(n.i.nom)}" style="background:${esc(n.k.hex)}"></button>`).join('')}
        <label class="nuance-libre" title="Ou choisis une couleur libre"><input type="color" id="harmoLibre" value="${esc(base || '#c87f7f')}"> Autre</label></div>
      ${base ? `<p>Nuance choisie : <span class="chip-coul"><i style="background:${esc(base)}"></i>${esc(nomNuanceBase())}</span></p>` : ''}
      <h2>2. Quel style ?</h2>
      <div class="puces harmonies">${HARMONIES.map(([v, t, d]) => `<button class="puce ${harmo.mode === v ? 'active' : ''}" data-p9="mode" data-v="${v}" title="${esc(d)}">${t}</button>`).join('')}</div>
      <p class="aide">${esc(HARMONIES.find(h => h[0] === harmo.mode)[2])}</p>
      <details class="filtres-mq"><summary>3. Filtrer (types, fini, palettes)</summary>
        ${types.length ? `<p class="aide">Types de produits :</p><div class="puces">${types.map(t => puce('types', t, esc(t))).join('')}</div>` : ''}
        ${finis.length ? `<p class="aide">Fini :</p><div class="puces">${finis.map(f => puce('finis', f, esc(f))).join('')}</div>` : ''}
        <p class="aide">Seulement ces palettes :</p><div class="puces">${palettes.map(p => puce('palettes', p.id, esc(p.nom))).join('')}</div>
      </details>
    </section>
    ${!base ? '<p class="aide">👆 Clique sur une nuance pour commencer.</p>'
      : res.length ? `${proposerLook(base, res)}
        <section class="panneau"><h2>🎨 ${res.length} nuance(s) qui vont bien</h2>
          ${Object.values(parProduit).map(({ i, ns }) => `<div class="mq-produit">
            ${i.image ? `<img src="${esc(i.image.startsWith('data:') ? i.image : lienSur(i.image))}" alt="">` : '<span class="mq-ic">💄</span>'}
            <div><b>${lienItem(i)}</b> <small>${esc([i.marque, i.sous].filter(Boolean).join(' · '))}</small>
              <div class="mq-nuances">${ns.map(n => `<span class="chip-coul ${n.k.etat === 'À racheter' ? 'racheter' : n.k.etat === 'Presque fini' ? 'presque' : ''}"><i style="background:${esc(n.k.hex)}"></i>${esc(n.k.nom)}${n.fini ? ` <small>${esc(n.fini)}</small>` : ''}</span>`).join('')}</div></div>
          </div>`).join('')}
        </section>`
      : vide('Aucune nuance ne correspond. Essaie un autre style ou retire des filtres.')}`;
}

/* ---------- Clics ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-p9]');
  if (!b) return;
  switch (b.dataset.p9) {
    case 'detecter': detecterNuances(); break;
    case 'base': harmo.base = b.dataset.v; rafraichir(); break;
    case 'mode': harmo.mode = b.dataset.v; rafraichir(); break;
    case 'autre-look': rafraichir(); break;
    case 'filtre': {
      const l = harmo[b.dataset.g], i = l.indexOf(b.dataset.v);
      i >= 0 ? l.splice(i, 1) : l.push(b.dataset.v);
      const ouvert = $('.filtres-mq')?.open;
      rafraichir();
      if (ouvert) $('.filtres-mq').open = true;
      break;
    }
  }
});
document.addEventListener('change', e => { if (e.target.id === 'harmoLibre') { harmo.base = e.target.value; rafraichir(); } });

/* ---------- Page + menu ---------- */
Object.assign(MES_PAGES, { harmonies: pageHarmonies });
function menuPack9() {
  if (!$('#nav .nav-plus7') || $('#nav .nav-plus9')) return;
  $('#nav [data-nav="palette"]')?.insertAdjacentHTML('afterend', `<span class="nav-plus9"></span>${lien('harmonies', '💄', 'Harmonies maquillage')}`);
}
new MutationObserver(menuPack9).observe($('#nav'), { childList: true });

// Démarrage
sauver();
render();


/* =========================================================
   💋 PACK 10
   Mes looks · « Utilisé aujourd'hui » · Décoration de saison · Bouton ➕ flottant
   ========================================================= */

etat.looks = etat.looks || [];
const OCCASIONS = ['Quotidien', 'Travail', 'Soirée', 'Mariage', 'Fête', 'Naturel', 'Coloré', 'Photo'];

/* =========================================================
   ✨ « UTILISÉ AUJOURD'HUI »
   ========================================================= */
function marquerUsage(it) {
  it.usages = it.usages || [];
  if (it.usages[it.usages.length - 1] !== aujourdhui()) it.usages.push(aujourdhui());
}
// Le mode tri tient compte des usages
function derniereUtilisation(it) {
  let d = dateCreation(it) ? new Date(dateCreation(it)).toISOString().slice(0, 10) : '2000-01-01';
  const max = x => { if (x && x > d) d = String(x).slice(0, 10); };
  etat.utilisations.filter(u => u.itemId === it.id).forEach(u => max(u.date));
  etat.projets.filter(p => (p.materiel || []).some(m => m.itemId === it.id) || (p.besoins || []).some(b => b.itemId === it.id))
    .forEach(p => { max(p.debut); max(p.fin); if (p.statut === 'En cours') max(aujourdhui()); });
  if (it.ajoute && it.ajoute !== 'avant') max(it.ajoute);
  max(it.triOk);
  (it.usages || []).forEach(max);
  return d;
}
var usagesOuvert = false;
function panneauUsages(catId) {
  const its = etat.items.filter(i => i.catId === catId);
  if (!its.length) return '';
  const plus = [...its].filter(i => (i.usages || []).length).sort((a, b) => b.usages.length - a.usages.length).slice(0, 5);
  const oublies = [...its].sort((a, b) => derniereUtilisation(a).localeCompare(derniereUtilisation(b))).slice(0, 5);
  const ligne = (i, txt) => `<li>${i.image ? `<img src="${esc(i.image.startsWith('data:') ? i.image : lienSur(i.image))}" alt="">` : '<span>💄</span>'} ${lienItem(i)} <small>${txt}</small></li>`;
  return `<details class="panneau" id="panneauUsages" ${usagesOuvert ? 'open' : ''}>
    <summary><h2>📊 Mes habitudes</h2></summary>
    <div class="stats-grille">
      <div><h3>💖 Les plus utilisés</h3>${plus.length ? `<ul class="usages">${plus.map(i => ligne(i, `${i.usages.length} fois`)).join('')}</ul>` : '<p class="aide">Clique sur « ✨ Utilisé » sur tes produits pour remplir ce classement.</p>'}</div>
      <div><h3>😴 Un peu oubliés</h3><ul class="usages">${oublies.map(i => ligne(i, (i.usages || []).length ? 'pas utilisé depuis le ' + new Date(derniereUtilisation(i)).toLocaleDateString('fr-FR') : 'jamais noté')).join('')}</ul></div>
    </div>
  </details>`;
}

/* =========================================================
   💋 MES LOOKS
   ========================================================= */
var filtreOccasion = '';
const cleNuance = n => n.i.id + '|' + n.idx;
function retrouverNuance(ref) {
  const it = etat.items.find(i => i.id === ref.itemId);
  const k = it && (it.couleurs || [])[ref.idx];
  return { it, k: k && k.hex === ref.hex ? k : (it && (it.couleurs || []).find(x => x.hex === ref.hex)) || { nom: ref.nom, hex: ref.hex } };
}
function formLook(id, depart) {
  const lk = id ? etat.looks.find(x => x.id === id) : (depart || { occasion: 'Quotidien', nuances: [] });
  const choisies = new Set((lk.nuances || []).map(r => r.itemId + '|' + r.idx));
  const nuances = toutesNuances();
  ouvrirModal(id ? 'Modifier le look' : '💋 Nouveau look', `
    <div class="grille-outil">
      <label>Nom du look *<input name="nom" required value="${esc(lk.nom)}" placeholder="ex : Smoky prune"></label>
      <label>Occasion<input name="occasion" list="dl-occ" value="${esc(lk.occasion)}">
        <datalist id="dl-occ">${OCCASIONS.map(o => `<option value="${o}">`).join('')}</datalist></label>
      <label>Ma note<select name="note">${['', '1', '2', '3', '4', '5'].map(v => `<option value="${v}" ${v === String(lk.note || '') ? 'selected' : ''}>${v ? '★'.repeat(v) + '☆'.repeat(5 - v) : '—'}</option>`).join('')}</select></label>
    </div>
    <label>Photo du résultat<input name="image" value="${esc(lk.image)}" placeholder="https://…"></label>
    <fieldset><legend>🎨 Nuances utilisées</legend>
      ${nuances.length ? `<div class="look-choix">${nuances.map(n => `<label class="look-nuance" title="${esc(n.k.nom)} – ${esc(n.i.nom)}">
        <input type="checkbox" name="lkN" value="${esc(cleNuance(n))}" ${choisies.has(cleNuance(n)) ? 'checked' : ''}>
        <i style="background:${esc(n.k.hex)}"></i><span>${esc(n.k.nom)}<small>${esc(n.i.nom)}</small></span></label>`).join('')}</div>`
        : '<p class="aide">Ajoute d’abord les nuances de tes palettes dans 💄 Maquillage.</p>'}
    </fieldset>
    <label>Étapes / astuces<textarea name="notes" rows="3" placeholder="ex : base Nude partout, Prune au coin externe, estomper avec Pêche…">${esc(lk.notes)}</textarea></label>`, fd => {
    const refs = fd.getAll('lkN').map(v => {
      const [itemId, idx] = v.split('|');
      const it = etat.items.find(i => i.id === itemId), k = it && it.couleurs[+idx];
      return k ? { itemId, idx: +idx, hex: k.hex, nom: k.nom } : null;
    }).filter(Boolean);
    const d = { nom: fd.get('nom').trim(), occasion: fd.get('occasion'), note: fd.get('note'), image: fd.get('image'), notes: fd.get('notes'), nuances: refs };
    if (id) Object.assign(lk, d); else etat.looks.unshift({ id: uid(), cree: aujourdhui(), ...d });
    toast('💋 Look enregistré');
  });
}
function pageLooks() {
  const occs = [...new Set(etat.looks.map(l => l.occasion).filter(Boolean))];
  const liste = etat.looks.filter(l => !filtreOccasion || l.occasion === filtreOccasion);
  return `<div class="entete"><h1>💋 Mes looks</h1><button class="btn btn-principal" data-p10="look-ajout">+ Nouveau look</button></div>
    <p class="intro">Garde tes looks réussis pour les refaire. Astuce : dans 💄 Harmonies, le bouton « 💾 Enregistrer ce look » le crée pour toi.</p>
    ${occs.length ? `<div class="puces" style="margin-bottom:1rem">${['', ...occs].map(o => `<button class="puce ${filtreOccasion === o ? 'active' : ''}" data-p10="occ" data-v="${esc(o)}">${o ? esc(o) : 'Tous'}</button>`).join('')}</div>` : ''}
    ${liste.length ? `<div class="grille">${liste.map(lk => {
      const ns = (lk.nuances || []).map(retrouverNuance);
      return `<article class="carte look-carte">
        ${lk.image ? `<img class="carte-img grande" src="${esc(lk.image.startsWith('data:') ? lk.image : lienSur(lk.image))}" alt="">`
          : `<div class="carte-img look-degrade" style="background:linear-gradient(135deg, ${ns.length ? ns.map(n => esc(n.k.hex)).join(', ') : '#f4a6c1, #c2456b'}${ns.length === 1 ? ', ' + esc(ns[0].k.hex) : ''})"></div>`}
        <div class="carte-corps">
          ${lk.occasion ? `<span class="tag">${esc(lk.occasion)}</span>` : ''}
          <h3>${esc(lk.nom)}</h3>
          ${num(lk.note) ? `<span class="etoiles">${'★'.repeat(num(lk.note))}${'☆'.repeat(5 - num(lk.note))}</span>` : ''}
          <div class="mq-nuances">${ns.map(n => `<span class="chip-coul"><i style="background:${esc(n.k.hex)}"></i>${esc(n.k.nom)}${n.it ? ` <small>(${esc(n.it.nom)})</small>` : ' <small>(supprimé)</small>'}</span>`).join('')}</div>
          ${lk.notes ? `<p class="notes">${esc(lk.notes)}</p>` : ''}
          ${(lk.portes || []).length ? `<small>Porté ${lk.portes.length} fois · dernière fois le ${new Date(lk.portes[lk.portes.length - 1]).toLocaleDateString('fr-FR')}</small>` : ''}
        </div>
        <div class="carte-actions">
          <button class="btn btn-petit btn-principal" data-p10="porter" data-id="${lk.id}">✨ Je le porte aujourd’hui</button>
          <button class="btn-icone" data-p10="look-modif" data-id="${lk.id}">✏️</button>
          <button class="btn-icone danger" data-p10="look-suppr" data-id="${lk.id}">🗑</button></div>
      </article>`;
    }).join('')}</div>` : vide('Aucun look pour l’instant. Crée ton premier, ou enregistre un look proposé dans 💄 Harmonies !')}`;
}

// Le look proposé dans les harmonies peut être enregistré
var dernierLook = [];
function proposerLook(base, liste) {
  const yeux = liste.filter(n => !/l[eè]vre|rouge|vernis|teint/i.test(n.i.sous || ''));
  if (yeux.length < 2) return '';
  const tri = [...yeux].sort((a, b) => b.t.l - a.t.l);
  const clair = tri[0], fonce = tri[tri.length - 1], moyen = tri[Math.floor(tri.length / 2)];
  const levres = toutesNuances().filter(n => /l[eè]vre|rouge/i.test(n.i.sous || '') && (harmo.mode === 'comp' || ecartTeinte(n.t.h, teinteDe(base).h) <= 40 || n.t.s < .3));
  const levre = levres.length ? auHasard(levres) : null;
  const baseN = toutesNuances().find(x => x.k.hex === base);
  dernierLook = [clair, baseN, moyen !== clair && moyen !== fonce ? moyen : null, fonce, levre].filter(Boolean);
  const chip = n => `<span class="chip-coul"><i style="background:${esc(n.k.hex)}"></i>${esc(n.k.nom)} <small>(${esc(n.i.nom)})</small></span>`;
  return `<section class="panneau look"><h2>✨ Look proposé</h2>
    <div class="look-etapes">
      <div><small>Base, sur toute la paupière</small>${chip(clair)}</div>
      <div><small>Couleur, sur la paupière mobile</small><span class="chip-coul"><i style="background:${esc(base)}"></i>${esc(nomNuanceBase())}</span></div>
      ${moyen !== clair && moyen !== fonce ? `<div><small>Transition, dans le creux</small>${chip(moyen)}</div>` : ''}
      <div><small>Profondeur, au coin externe</small>${chip(fonce)}</div>
      ${levre ? `<div><small>Lèvres</small>${chip(levre)}</div>` : ''}
    </div>
    <div class="ligne-boutons"><button class="btn btn-petit" data-p9="autre-look">🎲 Un autre look</button>
      <button class="btn btn-petit btn-principal" data-p10="garder-look">💾 Enregistrer ce look</button></div></section>`;
}

/* =========================================================
   🎉 DÉCORATION DE SAISON
   ========================================================= */
function decoDuMoment() {
  const d = new Date(), m = d.getMonth() + 1, j = d.getDate(), md = m * 100 + j;
  if (md >= 1201 || md <= 106) return { nom: 'Noël', emojis: ['❄️', '❅', '❆', '✨'] };
  if (md >= 1020 && md <= 1101) return { nom: 'Halloween', emojis: ['🎃', '🦇', '👻', '🍂'] };
  if (md >= 207 && md <= 214) return { nom: 'Saint-Valentin', emojis: ['❤️', '💕', '💗', '🌹'] };
  if (md >= 922 && md <= 1130) return { nom: 'Automne', emojis: ['🍂', '🍁', '🍃', '🌰'] };
  if (md >= 320 && md <= 620) return { nom: 'Printemps', emojis: ['🌸', '🌷', '🦋', '🌼'] };
  if (md >= 621 && md <= 921) return { nom: 'Été', emojis: ['🌻', '🦋', '☀️', '🍉'] };
  return { nom: 'Hiver', emojis: ['❄️', '❅', '❆', '☕'] };
}
const decoActive = () => { try { return localStorage.getItem('atelier-deco') !== 'off'; } catch (e) { return true; } };
function majDeco() {
  $('#decoSaison')?.remove();
  if (!decoActive() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const d = decoDuMoment();
  const html = Array.from({ length: 16 }, (_, i) => {
    const e = d.emojis[i % d.emojis.length];
    return `<span style="left:${Math.random() * 100}%;animation-duration:${9 + Math.random() * 10}s;animation-delay:-${Math.random() * 18}s;font-size:${.8 + Math.random() * .9}rem;--derive:${(Math.random() * 120 - 60).toFixed(0)}px">${e}</span>`;
  }).join('');
  document.body.insertAdjacentHTML('afterbegin', `<div id="decoSaison" class="deco-saison" aria-hidden="true">${html}</div>`);
}
majDeco();

/* =========================================================
   ➕ BOUTON FLOTTANT
   ========================================================= */
document.body.insertAdjacentHTML('beforeend', `
  <button id="fab" class="fab" data-p10="fab" title="Ajouter">＋</button>
  <div id="fabMenu" class="fab-menu"></div>`);
function menuFab() {
  const lignes = [
    ...etat.categories.map(c => `<button data-p10="fab-cat" data-cat="${c.id}">${esc(c.icone)} ${esc(c.nom)}</button>`),
    '<hr>',
    '<button data-p10="fab-projet">📌 Un projet</button>',
    '<button data-p10="fab-envie">💝 Une envie</button>',
    '<button data-p10="fab-look">💋 Un look</button>',
    '<button data-p10="fab-point">🧵 Un point</button>',
    '<button data-p10="fab-patron">📜 Un patron</button>',
    '<button data-p10="fab-outil">🪝 Un outil</button>',
    '<button data-p10="fab-course">🛒 Une course</button>'
  ];
  $('#fabMenu').innerHTML = `<p>Ajouter…</p>${lignes.join('')}`;
}
function cliquerCache(attrs) {
  const b = document.createElement('button');
  Object.entries(attrs).forEach(([k, v]) => b.dataset[k] = v);
  b.hidden = true; document.body.appendChild(b); b.click(); b.remove();
}
const fermerFab = () => { $('#fabMenu').classList.remove('ouvert'); $('#fab').classList.remove('ouvert'); };

/* =========================================================
   Clics
   ========================================================= */
document.addEventListener('click', e => {
  if (!e.target.closest('#fab, #fabMenu') && $('#fabMenu').classList.contains('ouvert')) fermerFab();
  const b = e.target.closest('[data-p10]');
  if (!b) return;
  const id = b.dataset.id;
  const aller2 = page => { vue.page = page; render(); };
  switch (b.dataset.p10) {
    case 'utilise': {
      const it = etat.items.find(i => i.id === id);
      marquerUsage(it); sauver(); render(); toast('✨ Noté pour aujourd’hui');
      break;
    }
    case 'look-ajout': formLook(); break;
    case 'look-modif': formLook(id); break;
    case 'look-suppr': if (confirm('Supprimer ce look ?')) { etat.looks = etat.looks.filter(x => x.id !== id); sauver(); rafraichir(); } break;
    case 'occ': filtreOccasion = b.dataset.v; rafraichir(); break;
    case 'porter': {
      const lk = etat.looks.find(x => x.id === id);
      (lk.portes ||= []).push(aujourdhui());
      (lk.nuances || []).forEach(r => { const it = etat.items.find(i => i.id === r.itemId); if (it) marquerUsage(it); });
      sauver(); rafraichir(); toast('💋 Belle journée !');
      break;
    }
    case 'garder-look': {
      const refs = dernierLook.map(n => ({ itemId: n.i.id, idx: n.idx, hex: n.k.hex, nom: n.k.nom }));
      formLook(null, { nom: 'Look ' + nomNuanceBase(), occasion: 'Quotidien', nuances: refs });
      break;
    }
    case 'deco':
      try { localStorage.setItem('atelier-deco', decoActive() ? 'off' : 'on'); } catch (err) {}
      majDeco(); b.textContent = decoActive() ? '✅ Activée' : '⛔ Désactivée';
      break;
    // Bouton flottant
    case 'fab': menuFab(); $('#fabMenu').classList.toggle('ouvert'); $('#fab').classList.toggle('ouvert'); break;
    case 'fab-cat': fermerFab(); vue.page = 'cat'; vue.catId = b.dataset.cat; vue.sous = ''; vue.filtre = ''; render(); cliquerCache({ action: 'ajout-item', cat: b.dataset.cat }); break;
    case 'fab-projet': fermerFab(); aller2('projets'); cliquerCache({ action: 'ajout-projet' }); break;
    case 'fab-envie': fermerFab(); aller2('envies'); cliquerCache({ plus: 'ajout-envie' }); break;
    case 'fab-look': fermerFab(); aller2('looks'); formLook(); break;
    case 'fab-point': fermerFab(); aller2('points'); cliquerCache({ p4: 'point-ajout' }); break;
    case 'fab-patron': fermerFab(); aller2('patronsbib'); cliquerCache({ p5: 'patron-ajout' }); break;
    case 'fab-outil': {
      fermerFab();
      const laine = etat.categories.find(c => c.type === 'laine');
      if (laine) { vue.page = 'cat'; vue.catId = laine.id; vue.sous = ''; render(); }
      cliquerCache({ p4: 'outil-ajout' });
      break;
    }
    case 'fab-course': fermerFab(); aller2('courses'); setTimeout(() => $('#nouvelleCourse')?.focus(), 50); break;
  }
});
document.addEventListener('toggle', e => { if (e.target.id === 'panneauUsages') usagesOuvert = e.target.open; }, true);

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { looks: pageLooks });
function menuPack10() {
  if (!$('#nav .nav-plus9') || $('#nav .nav-plus10')) return;
  $('#nav [data-nav="harmonies"]').insertAdjacentHTML('afterend', `<span class="nav-plus10"></span>${lien('looks', '💋', 'Mes looks', etat.looks.length || '')}`);
}
new MutationObserver(menuPack10).observe($('#nav'), { childList: true });

function decorerPack10() {
  // Habitudes en haut de la page Maquillage
  if (vue.page === 'cat' && estMaquillage(vue.catId) && $('#liste') && !$('#panneauUsages'))
    $('#liste').insertAdjacentHTML('beforebegin', panneauUsages(vue.catId));
  // Réglage de la décoration de saison
  if (vue.page === 'reglages' && $('#choixTheme') && !$('#reglageDeco'))
    $('#choixTheme .themes').insertAdjacentHTML('afterend', `<p id="reglageDeco" class="ligne">🎉 Décoration de saison (${esc(decoDuMoment().nom)}) :
      <button class="btn btn-petit" data-p10="deco">${decoActive() ? '✅ Activée' : '⛔ Désactivée'}</button></p>`);
  // Bouton « Utilisé » sur le maquillage
  document.querySelectorAll('#page .carte').forEach(carte => {
    if (carte.dataset.pack10) return;
    carte.dataset.pack10 = '1';
    const bi = carte.querySelector('[data-action="modif-item"]');
    const it = bi && etat.items.find(i => i.id === bi.dataset.id);
    if (!it || !estMaquillage(it.catId)) return;
    const titreCoul = carte.querySelector('.couleurs-crayons p b');
    if (titreCoul) titreCoul.textContent = titreCoul.textContent.replace('🖍️', '💄').replace('couleur', 'nuance');
    const n = (it.usages || []).length, aujd = (it.usages || []).includes(aujourdhui());
    carte.querySelector('.carte-corps').insertAdjacentHTML('beforeend', `<p class="usage-ligne">
      <button class="btn btn-petit ${aujd ? '' : 'btn-principal'}" data-p10="utilise" data-id="${it.id}" ${aujd ? 'disabled' : ''}>${aujd ? '✔️ Utilisé aujourd’hui' : '✨ Utilisé aujourd’hui'}</button>
      ${n ? `<small>${n} fois · dernière : ${new Date(it.usages[n - 1]).toLocaleDateString('fr-FR')}</small>` : ''}</p>`);
  });
}
new MutationObserver(decorerPack10).observe($('#page'), { childList: true, subtree: true });

// Démarrage
sauver();
render();


/* =========================================================
   🎁 PACK 11
   Défi lecture · Mon année créative · Ma propre couleur · Fond d'écran perso
   ========================================================= */

/* =========================================================
   📚 DÉFI LECTURE
   ========================================================= */
etat.reglages.lecture = etat.reglages.lecture || {};
const estCatLecture = catId => estLivre(catId) || estSerieCat(catId);
if (!etat.reglages.lectureActive) {           // les livres déjà lus ne comptent pas pour cette année
  etat.items.forEach(i => { if (i.lecture === 'Lu' && !i.luLe) i.luLe = 'avant'; });
  etat.reglages.lectureActive = true;
}
function marquerLectures() {
  let change = false;
  etat.items.forEach(i => {
    if (i.lecture === 'Lu' && !i.luLe) { i.luLe = aujourdhui(); change = true; }
    if (i.lecture && i.lecture !== 'Lu' && i.luLe && i.luLe !== 'avant') { i.luLe = ''; change = true; }
  });
  if (change) sauver();
}
// Champs « lecture » et « lu le » dans les fiches livres / BD
new MutationObserver(() => {
  const corps = $('#modalCorps'), grille = corps.querySelector('.grille-form');
  if (!grille || !corps.querySelector('[name=emplacement]') || grille.dataset.p11 || !dernierCat || !estCatLecture(dernierCat)) return;
  grille.dataset.p11 = '1';
  const it = dernierId ? etat.items.find(i => i.id === dernierId) || {} : {};
  let html = '';
  if (!corps.querySelector('[name=lecture]'))
    html += `<label>📖 Lecture<select name="lecture">${['', 'Pas lu', 'En cours', 'Lu'].map(v => `<option ${v === (it.lecture || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  html += `<label>✅ Lu le<input type="date" name="luLe" value="${esc(it.luLe && it.luLe !== 'avant' ? it.luLe : '')}"></label>`;
  grille.insertAdjacentHTML('beforeend', html);
}).observe($('#modalCorps'), { childList: true });

var anneeLecture = new Date().getFullYear();
function pageLecture() {
  marquerLectures();
  const an = String(anneeLecture);
  const objectif = num(etat.reglages.lecture[an]);
  const lus = etat.items.filter(i => estCatLecture(i.catId) && i.lecture === 'Lu' && String(i.luLe || '').startsWith(an))
    .sort((a, b) => String(b.luLe).localeCompare(String(a.luLe)));
  const enCours = etat.items.filter(i => estCatLecture(i.catId) && i.lecture === 'En cours');
  const pct = objectif ? Math.min(100, Math.round(lus.length / objectif * 100)) : 0;
  const mois = Array.from({ length: 12 }, (_, m) => ({
    label: new Date(anneeLecture, m, 1).toLocaleDateString('fr-FR', { month: 'short' }),
    v: lus.filter(i => i.luLe.slice(5, 7) === String(m + 1).padStart(2, '0')).length
  })).map(o => ({ ...o, txt: o.v }));
  const jour = Math.floor((Date.now() - new Date(anneeLecture, 0, 1)) / 864e5) + 1;
  const attendu = objectif && anneeLecture === new Date().getFullYear() ? Math.round(objectif * jour / 365) : 0;
  return `<h1>📚 Défi lecture ${an}</h1>
    <div class="puces" style="margin-bottom:1rem">${[anneeLecture - 1, anneeLecture, anneeLecture + 1].map(a => `<button class="puce ${a === anneeLecture ? 'active' : ''}" data-p11="annee-lecture" data-v="${a}">${a}</button>`).join('')}</div>
    <section class="panneau">
      <p class="budget-total"><b>${lus.length}</b> livre(s) lu(s)${objectif ? ` sur ${objectif}` : ''}</p>
      ${objectif ? `<div class="barre budget-barre"><div style="width:${pct}%"></div></div>
        <p>${pct >= 100 ? '🎉 <b>Défi réussi, bravo !</b>' : attendu ? (lus.length >= attendu ? `💪 Tu es dans les temps (ou en avance) : ${lus.length} lu(s) pour ${attendu} prévu(s) à cette date.` : `📖 Il t’en faudrait ${attendu - lus.length} de plus pour être dans les temps.`) : ''}</p>` : ''}
      <label style="max-width:260px">🎯 Mon objectif pour ${an}<input type="number" id="objLecture" min="0" value="${objectif || ''}" placeholder="ex : 20"></label>
      <p class="aide">Un livre compte quand tu mets « 📖 Lecture : Lu » dans sa fiche (Livres ou BD & Mangas). La date est notée toute seule, et tu peux la changer.</p>
    </section>
    <div class="stats-grille">
      <section class="panneau"><h2>📅 Par mois</h2>${barresStats(mois)}</section>
      ${enCours.length ? `<section class="panneau"><h2>📖 En cours</h2><ul class="courses">${enCours.map(i => `<li>${esc(cat(i.catId)?.icone || '')} <span>${lienItem(i)}</span></li>`).join('')}</ul></section>` : ''}
    </div>
    ${lus.length ? `<h2>✅ Mes lectures ${an}</h2><div class="etagere">${lus.map(i => `<button class="livre" data-action="voir-item" data-id="${i.id}" title="${esc(i.nom)}">
      ${i.image ? `<img src="${esc(i.image.startsWith('data:') ? i.image : lienSur(i.image))}" alt="">` : `<span class="livre-tranche">${esc(i.nom)}</span>`}
      <small>${new Date(i.luLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}${num(i.note) ? ' · ' + '★'.repeat(num(i.note)) : ''}</small></button>`).join('')}</div>` : ''}`;
}

/* =========================================================
   🎁 MON ANNÉE CRÉATIVE
   ========================================================= */
var anneeBilan = new Date().getFullYear();
function bilanAnnee(an) {
  an = String(an);
  const dans = d => String(d || '').startsWith(an);
  const finis = etat.projets.filter(p => p.statut === 'Terminé' && dans(p.fin));
  const g = etat.utilisations.filter(u => dans(u.date)).reduce((s, u) => s + num(u.g), 0);
  const act = carteActivite();
  const joursActifs = Object.keys(act).filter(dans).length;
  const parMois = {};
  Object.entries(act).filter(([d]) => dans(d)).forEach(([d, n]) => parMois[d.slice(5, 7)] = (parMois[d.slice(5, 7)] || 0) + n);
  const meilleurMois = Object.entries(parMois).sort((a, b) => b[1] - a[1])[0];
  const coul = {};
  etat.utilisations.filter(u => dans(u.date)).forEach(u => { const l = etat.items.find(i => i.id === u.itemId); if (l) { const k = l.couleurNom || nomTeinteProche(l.couleurHex); (coul[k] ||= { g: 0, hex: l.couleurHex }).g += num(u.g); } });
  const couleur = Object.entries(coul).sort((a, b) => b[1].g - a[1].g)[0];
  const looks = (etat.looks || []).map(l => ({ l, n: (l.portes || []).filter(dans).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const maquillage = etat.items.map(i => ({ i, n: (i.usages || []).filter(dans).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const livres = etat.items.filter(i => i.lecture === 'Lu' && dans(i.luLe)).length;
  const depense = tousAchats().filter(a => dans(a.date) && a.montant > 0).reduce((s, a) => s + a.montant, 0);
  const gagne = etat.projets.filter(p => p.vente && p.vente.vendu && dans(p.vente.date)).reduce((s, p) => s + num(p.vente.prix), 0);
  const badges = Object.values(etat.badges || {}).filter(dans).length;
  const ajoutes = etat.items.filter(i => new Date(dateCreation(i)).getFullYear() === +an).length;
  return { an, finis, g, joursActifs, meilleurMois, couleur, look: looks[0], maquillage: maquillage[0], livres, depense, gagne, badges, ajoutes };
}
const nomMois = mm => new Date(2026, +mm - 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
function pageBilan() {
  const b = bilanAnnee(anneeBilan);
  const cartes = [
    ['🏆', b.finis.length, `projet${b.finis.length > 1 ? 's' : ''} terminé${b.finis.length > 1 ? 's' : ''}`],
    ['📅', b.joursActifs, 'jours créatifs'],
    ['🧶', b.g >= 1000 ? fmt(b.g / 1000) + ' kg' : fmt(b.g) + ' g', 'de laine utilisée'],
    b.meilleurMois && ['🔥', nomMois(b.meilleurMois[0]), 'ton mois le plus créatif'],
    b.couleur && ['🎨', b.couleur[0], 'ta couleur de l’année', b.couleur[1].hex],
    b.look && ['💋', b.look.l.nom, `ton look préféré (porté ${b.look.n} fois)`],
    b.maquillage && ['💄', b.maquillage.i.nom, `ton produit chouchou (${b.maquillage.n} fois)`],
    b.livres && ['📚', b.livres, `livre${b.livres > 1 ? 's' : ''} lu${b.livres > 1 ? 's' : ''}`],
    ['📦', b.ajoutes, 'nouveaux articles dans ton atelier'],
    b.gagne && ['💰', euros(b.gagne), 'gagnés avec tes créations'],
    b.depense && ['🛍️', euros(b.depense), 'dépensés en matériel'],
    b.badges && ['🏅', b.badges, `badge${b.badges > 1 ? 's' : ''} gagné${b.badges > 1 ? 's' : ''}`]
  ].filter(Boolean);
  return `<div class="bilan">
    <h1>🎁 Mon année créative ${b.an}</h1>
    <div class="puces" style="margin-bottom:1rem">${Array.from({ length: Math.max(4, new Date().getFullYear() - anneeBilan + 2) }, (_, i) => new Date().getFullYear() - i).reverse().map(a => `<button class="puce ${a === anneeBilan ? 'active' : ''}" data-p11="annee-bilan" data-v="${a}">${a}</button>`).join('')}</div>
    <div class="bilan-cartes">${cartes.map(([ic, v, t, hex], i) => `<div class="bilan-carte c${i % 6}">
      <span class="bilan-ic">${ic}</span>${hex ? `<span class="bilan-pastille" style="background:${esc(hex)}"></span>` : ''}
      <strong>${esc(String(v))}</strong><span>${esc(t)}</span></div>`).join('')}</div>
    ${b.finis.length ? `<h2>🏆 Mes réalisations ${b.an}</h2><div class="bilan-photos">${b.finis.map(p => p.image
      ? `<img class="carte-img" src="${esc(p.image.startsWith('data:') ? p.image : lienSur(p.image))}" alt="${esc(p.nom)}" title="${esc(p.nom)}">`
      : `<div class="bilan-sans-photo">🏆<small>${esc(p.nom)}</small></div>`).join('')}</div>` : ''}
    <p style="text-align:center;margin-top:1.5rem"><button class="btn btn-principal" data-p11="partager-bilan">📤 Partager mon année</button></p>
  </div>`;
}
async function imageBilan() {
  const b = bilanAnnee(anneeBilan);
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const prim = getComputedStyle(document.body).getPropertyValue('--primaire').trim() || '#c2456b';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, prim); g.addColorStop(1, '#e07a5f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.textAlign = 'center';
  x.font = '800 70px Nunito, system-ui, sans-serif'; x.fillText('Mon année créative', W / 2, 150);
  x.font = '800 150px Nunito, system-ui, sans-serif'; x.fillText(b.an, W / 2, 310);
  const lignes = [
    ['🏆', `${b.finis.length} projet(s) terminé(s)`], ['📅', `${b.joursActifs} jours créatifs`],
    ['🧶', `${b.g >= 1000 ? fmt(b.g / 1000) + ' kg' : fmt(b.g) + ' g'} de laine utilisée`],
    b.meilleurMois && ['🔥', `Mois le plus créatif : ${nomMois(b.meilleurMois[0])}`],
    b.couleur && ['🎨', `Couleur de l’année : ${b.couleur[0]}`],
    b.look && ['💋', `Look préféré : ${b.look.l.nom}`],
    b.livres && ['📚', `${b.livres} livre(s) lu(s)`],
    b.gagne && ['💰', `${euros(b.gagne)} gagnés avec mes créations`]
  ].filter(Boolean).slice(0, 7);
  x.textAlign = 'left';
  lignes.forEach(([ic, t], i) => {
    const y = 420 + i * 115;
    x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(90, y, W - 180, 92, 28); x.fill();
    x.fillStyle = '#fff'; x.font = '56px serif'; x.fillText(ic, 120, y + 66);
    x.font = '700 40px Nunito, system-ui, sans-serif'; x.fillText(t.length > 38 ? t.slice(0, 37) + '…' : t, 210, y + 60);
  });
  x.textAlign = 'center'; x.font = '800 34px Nunito, system-ui, sans-serif'; x.fillText('🧶 Mon Atelier', W / 2, H - 60);
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
async function partagerBilan() {
  toast('🎨 Création de l’image…');
  const blob = await imageBilan(), nom = `mon-annee-${anneeBilan}.png`;
  const f = new File([blob], nom, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Mon année créative' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); a.remove(); toast('📥 Image téléchargée');
}

/* =========================================================
   🎨 MA PROPRE COULEUR + 🖼️ FOND D'ÉCRAN
   ========================================================= */
function hslVersHex(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbVersHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
function appliquerCouleurPerso(hex) {
  $('#stylePerso')?.remove();
  if (!hex) return;
  const { h, s } = teinteDe(hex);
  const sat = Math.max(.35, s);
  const vars = {
    '--primaire': hslVersHex(h, sat, .5), '--primaire-clair': hslVersHex(h, Math.min(sat, .7), .93),
    '--fonce': hslVersHex(h, sat, .28), '--deg2': hslVersHex((h + 25) % 360, Math.min(1, sat + .1), .62),
    '--fond': hslVersHex(h, .4, .97)
  };
  document.head.insertAdjacentHTML('beforeend', `<style id="stylePerso">body[data-theme="perso"] { ${Object.entries(vars).map(([k, v]) => `${k}: ${v};`).join(' ')} }</style>`);
  document.body.dataset.theme = 'perso';
}
function lireLS(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function ecrireLS(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); return true; } catch (e) { toast('⚠️ Image trop lourde pour être gardée'); return false; } }
if (lireLS('mon-atelier-couleur') && !lireLS('mon-atelier-theme')) appliquerCouleurPerso(lireLS('mon-atelier-couleur'));
// Choisir un thème tout fait enlève la couleur perso
window.addEventListener('click', e => {
  if (e.target.closest('[data-p3="theme"]')) { ecrireLS('mon-atelier-couleur', ''); $('#stylePerso')?.remove(); document.querySelector('[data-p11="perso"]')?.classList.remove('actif'); }
}, true);

function appliquerFond() {
  $('#fondPerso')?.remove();
  const img = lireLS('mon-atelier-fond');
  document.body.classList.toggle('avec-fond', !!img);
  if (!img) return;
  const flou = lireLS('mon-atelier-fond-flou') || '6', opa = lireLS('mon-atelier-fond-opacite') || '35';
  document.body.insertAdjacentHTML('afterbegin', `<div id="fondPerso" class="fond-perso" style="background-image:url('${img}');filter:blur(${num(flou)}px);opacity:${num(opa) / 100}"></div>`);
}
appliquerFond();

/* =========================================================
   Clics et saisies
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-p11]');
  if (!b) return;
  switch (b.dataset.p11) {
    case 'annee-lecture': anneeLecture = +b.dataset.v; rafraichir(); break;
    case 'annee-bilan': anneeBilan = +b.dataset.v; rafraichir(); break;
    case 'partager-bilan': partagerBilan(); break;
    case 'fond-retirer': ecrireLS('mon-atelier-fond', ''); appliquerFond(); rafraichir(); render(); break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'couleurPerso') {
    ecrireLS('mon-atelier-theme', ''); ecrireLS('mon-atelier-couleur', t.value);
    appliquerCouleurPerso(t.value);
    document.querySelectorAll('[data-p3="theme"]').forEach(x => x.classList.remove('actif'));
  }
  if (t.id === 'fondFlou' || t.id === 'fondOpa') {
    ecrireLS(t.id === 'fondFlou' ? 'mon-atelier-fond-flou' : 'mon-atelier-fond-opacite', t.value);
    appliquerFond();
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'objLecture') { etat.reglages.lecture[String(anneeLecture)] = num(t.value); sauver(); rafraichir(); }
  if (t.id === 'fondFichier' && t.files[0]) {
    try {
      const img = await photoReduite(t.files[0], 1400);
      if (ecrireLS('mon-atelier-fond', img)) { appliquerFond(); render(); toast('🖼️ Fond d’écran appliqué'); }
    } catch (err) { toast('⚠️ Impossible de lire cette photo'); }
    t.value = '';
  }
});

/* =========================================================
   Pages, menu, décorations
   ========================================================= */
Object.assign(MES_PAGES, { lecture: pageLecture, bilan: pageBilan });
function menuPack11() {
  if (!$('#nav .nav-plus10') || $('#nav .nav-plus11')) return;
  $('#nav [data-nav="stats"]').insertAdjacentHTML('afterend', `<span class="nav-plus11"></span>
    ${lien('bilan', '🎁', 'Mon année créative')}
    ${lien('lecture', '📚', 'Défi lecture')}`);
}
new MutationObserver(menuPack11).observe($('#nav'), { childList: true });

function decorerPack11() {
  if (vue.page === 'reglages' && $('#choixTheme') && !$('#reglagePerso')) {
    const fond = lireLS('mon-atelier-fond');
    $('#choixTheme .themes').insertAdjacentHTML('beforeend', `<label class="theme-choix ${document.body.dataset.theme === 'perso' ? 'actif' : ''}" data-p11="perso" id="reglagePerso" title="Choisis n’importe quelle couleur">
      <input type="color" id="couleurPerso" value="${esc(lireLS('mon-atelier-couleur') || '#c2456b')}"> Ma couleur</label>`);
    $('#choixTheme').insertAdjacentHTML('beforeend', `<div id="reglageFond"><h2>🖼️ Fond d’écran</h2>
      <div class="ligne-boutons">
        <label class="btn btn-petit">📷 Choisir une photo<input type="file" accept="image/*" id="fondFichier" hidden></label>
        ${fond ? '<button class="btn btn-petit danger" data-p11="fond-retirer">Retirer le fond</button>' : ''}
      </div>
      ${fond ? `<div class="calc-form" style="margin-top:.8rem">
        <label>Flou<input type="range" id="fondFlou" min="0" max="20" value="${esc(lireLS('mon-atelier-fond-flou') || 6)}"></label>
        <label>Visibilité<input type="range" id="fondOpa" min="10" max="90" value="${esc(lireLS('mon-atelier-fond-opacite') || 35)}"></label>
      </div>` : '<p class="aide">Une de tes photos en fond du site, légèrement floutée.</p>'}</div>`);
  }
}
new MutationObserver(decorerPack11).observe($('#page'), { childList: true, subtree: true });

// Démarrage
sauver();
render();
