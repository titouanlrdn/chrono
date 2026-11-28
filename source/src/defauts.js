const M = (id, nom, couleur) => ({ id, nom, couleur, archivee: false, objectifMin: null });

export const REGLAGES_DEFAUT = {
  matieres: [
    M('macro', 'Macroéconomie', '#1D9E75'),
    M('micro', 'Microéconomie', '#639922'),
    M('maths', 'Mathématiques', '#534AB7'),
    M('gestion', 'Gestion', '#D4537E'),
    M('cultureg', 'Culture générale', '#BA7517'),
    M('anglais', 'Anglais', '#185FA5'),
    M('espagnol', 'Espagnol', '#A32D2D'),
    M('macro-assas', 'Macroéconomie Assas', '#5DCAA5'),
    M('micro-assas', 'Microéconomie Assas', '#97C459'),
    M('maths-assas', 'Maths Assas', '#AFA9EC'),
    M('stats-assas', 'Statistique Assas', '#D85A30'),
  ],
  seuilGardeFouMin: 180,
};

export const PALETTE = ['#1D9E75', '#639922', '#534AB7', '#D4537E', '#BA7517', '#185FA5', '#A32D2D', '#5DCAA5', '#97C459', '#AFA9EC', '#D85A30', '#378ADD', '#888780', '#E24B4A'];

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function nomJour(jour, avecJourSemaine = true) {
  const [y, m, d] = jour.split('-').map(Number);
  const s = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: avecJourSemaine ? 'long' : undefined, day: 'numeric', month: 'long' }).format(new Date(Date.UTC(y, m - 1, d)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
