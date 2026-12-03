/**
 * Calendrier liturgique catholique (rite romain), calculé sans connexion.
 *
 * Usages retenus pour la Côte d'Ivoire : Épiphanie le dimanche entre le 2 et le 8 janvier,
 * Ascension le jeudi, Saint-Sacrement le dimanche après la Trinité.
 * Le calendrier contient les dimanches, les solennités et les fêtes du calendrier romain général,
 * plus quelques mémoires majeures. Les fêtes propres au diocèse peuvent être ajoutées
 * dans le programme de l'église.
 */

export type Couleur = "VERT" | "VIOLET" | "BLANC" | "ROUGE" | "ROSE";
export type Rang = "SOLENNITE" | "FETE" | "MEMOIRE" | "DIMANCHE" | "FERIE";
export type Temps = "AVENT" | "NOEL" | "CAREME" | "SEMAINE_SAINTE" | "TRIDUUM" | "PAQUES" | "ORDINAIRE";

export type JourLiturgique = {
  date: Date;
  nom: string;
  rang: Rang;
  couleur: Couleur;
  temps: Temps;
  semaine: string; // ex. « 1re semaine de l'Avent »
  anneeDominicale: "A" | "B" | "C";
  anneeFeriale: "I" | "II";
};

export const LIBELLE_TEMPS: Record<Temps, string> = {
  AVENT: "Temps de l'Avent",
  NOEL: "Temps de Noël",
  CAREME: "Temps du Carême",
  SEMAINE_SAINTE: "Semaine sainte",
  TRIDUUM: "Triduum pascal",
  PAQUES: "Temps pascal",
  ORDINAIRE: "Temps ordinaire",
};

export const COULEURS: Record<Couleur, { libelle: string; hex: string }> = {
  VERT: { libelle: "Vert", hex: "#2E7D46" },
  VIOLET: { libelle: "Violet", hex: "#6B3FA0" },
  BLANC: { libelle: "Blanc", hex: "#F4F1E8" },
  ROUGE: { libelle: "Rouge", hex: "#B3261E" },
  ROSE: { libelle: "Rose", hex: "#E58BB0" },
};

const JOUR = 86400000;
const J = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const plus = (d: Date, n: number) => new Date(d.getTime() + n * JOUR);
const ecart = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / JOUR);
const memeJour = (a: Date, b: Date) => a.getTime() === b.getTime();
const dimancheAvantOuEgal = (d: Date) => plus(d, -d.getUTCDay());
const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const ord = (n: number) => (n === 1 ? "1re" : `${n}e`);
const ordM = (n: number) => (n === 1 ? "1er" : `${n}e`);

export function paques(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  return J(y, mois, jour);
}

export function debutAvent(y: number) {
  const noel = J(y, 12, 25);
  const w = noel.getUTCDay();
  return plus(noel, -(w === 0 ? 7 : w) - 21);
}

export function epiphanie(y: number) {
  const d = J(y, 1, 2);
  return plus(d, (7 - d.getUTCDay()) % 7); // dimanche entre le 2 et le 8 janvier
}

export function baptemeDuSeigneur(y: number) {
  const ep = epiphanie(y);
  return ep.getUTCDate() >= 7 ? plus(ep, 1) : plus(ep, 7);
}

function saintesFamille(y: number) {
  const noel = J(y, 12, 25);
  return noel.getUTCDay() === 0 ? J(y, 12, 30) : plus(noel, 7 - noel.getUTCDay());
}

type Fete = { nom: string; rang: Rang; couleur: Couleur; priorite: number };

/** Priorité : plus le nombre est petit, plus la célébration l'emporte. */
function fetesDeLAnnee(y: number): Map<number, Fete> {
  const P = paques(y);
  const cendres = plus(P, -46);
  const rameaux = plus(P, -7);
  const pentecote = plus(P, 49);
  const fetes = new Map<number, Fete>();
  const ajouter = (d: Date, nom: string, rang: Rang, couleur: Couleur, priorite: number) => {
    const ex = fetes.get(d.getTime());
    if (!ex || priorite < ex.priorite) fetes.set(d.getTime(), { nom, rang, couleur, priorite });
  };

  // Fêtes mobiles
  ajouter(cendres, "Mercredi des Cendres", "FERIE", "VIOLET", 2);
  ajouter(rameaux, "Dimanche des Rameaux et de la Passion du Seigneur", "DIMANCHE", "ROUGE", 2);
  ajouter(plus(P, -3), "Jeudi saint, Cène du Seigneur", "SOLENNITE", "BLANC", 1);
  ajouter(plus(P, -2), "Vendredi saint, Passion du Seigneur", "SOLENNITE", "ROUGE", 1);
  ajouter(plus(P, -1), "Samedi saint, Veillée pascale", "SOLENNITE", "BLANC", 1);
  ajouter(P, "Dimanche de Pâques, Résurrection du Seigneur", "SOLENNITE", "BLANC", 1);
  ajouter(plus(P, 7), "2e dimanche de Pâques, de la Divine Miséricorde", "DIMANCHE", "BLANC", 2);
  ajouter(plus(P, 39), "Ascension du Seigneur", "SOLENNITE", "BLANC", 2);
  ajouter(pentecote, "Dimanche de Pentecôte", "SOLENNITE", "ROUGE", 2);
  ajouter(plus(pentecote, 1), "Marie, Mère de l'Église", "MEMOIRE", "BLANC", 10);
  ajouter(plus(pentecote, 7), "Sainte Trinité", "SOLENNITE", "BLANC", 3);
  ajouter(plus(pentecote, 14), "Saint-Sacrement du Corps et du Sang du Christ", "SOLENNITE", "BLANC", 3);
  ajouter(plus(pentecote, 19), "Sacré-Cœur de Jésus", "SOLENNITE", "BLANC", 3);
  ajouter(plus(pentecote, 20), "Cœur immaculé de Marie", "MEMOIRE", "BLANC", 10);
  ajouter(plus(debutAvent(y), -7), "Notre-Seigneur Jésus Christ, Roi de l'univers", "SOLENNITE", "BLANC", 3);
  ajouter(epiphanie(y), "Épiphanie du Seigneur", "SOLENNITE", "BLANC", 2);
  ajouter(baptemeDuSeigneur(y), "Baptême du Seigneur", "FETE", "BLANC", 5);
  ajouter(saintesFamille(y), "Sainte Famille de Jésus, Marie et Joseph", "FETE", "BLANC", 5);

  // Saint Joseph (19 mars) : avancé au samedi avant les Rameaux s'il tombe en Semaine sainte,
  // reporté au lundi s'il tombe un dimanche de Carême.
  let joseph = J(y, 3, 19);
  if (joseph >= rameaux && joseph <= P) joseph = plus(rameaux, -1);
  else if (joseph.getUTCDay() === 0) joseph = plus(joseph, 1);
  ajouter(joseph, "Saint Joseph, époux de la Vierge Marie", "SOLENNITE", "BLANC", 3);

  // Annonciation (25 mars) : après l'octave de Pâques si elle tombe en Semaine sainte ou dans l'octave.
  let annonciation = J(y, 3, 25);
  if (annonciation >= rameaux && annonciation <= plus(P, 7)) annonciation = plus(P, 8);
  else if (annonciation.getUTCDay() === 0) annonciation = plus(annonciation, 1);
  ajouter(annonciation, "Annonciation du Seigneur", "SOLENNITE", "BLANC", 3);

  // Immaculée Conception : reportée au lundi si elle tombe un dimanche de l'Avent.
  let immaculee = J(y, 12, 8);
  if (immaculee.getUTCDay() === 0) immaculee = plus(immaculee, 1);
  ajouter(immaculee, "Immaculée Conception de la Vierge Marie", "SOLENNITE", "BLANC", 3);

  const fixes: [number, number, string, Rang, Couleur, number][] = [
    [1, 1, "Sainte Marie, Mère de Dieu", "SOLENNITE", "BLANC", 3],
    [1, 25, "Conversion de saint Paul, apôtre", "FETE", "BLANC", 7],
    [2, 2, "Présentation du Seigneur au Temple", "FETE", "BLANC", 5],
    [2, 22, "Chaire de saint Pierre, apôtre", "FETE", "BLANC", 7],
    [4, 25, "Saint Marc, évangéliste", "FETE", "ROUGE", 7],
    [5, 3, "Saints Philippe et Jacques, apôtres", "FETE", "ROUGE", 7],
    [5, 14, "Saint Matthias, apôtre", "FETE", "ROUGE", 7],
    [5, 31, "Visitation de la Vierge Marie", "FETE", "BLANC", 7],
    [6, 24, "Nativité de saint Jean Baptiste", "SOLENNITE", "BLANC", 3],
    [6, 29, "Saints Pierre et Paul, apôtres", "SOLENNITE", "ROUGE", 3],
    [7, 3, "Saint Thomas, apôtre", "FETE", "ROUGE", 7],
    [7, 22, "Sainte Marie Madeleine", "FETE", "BLANC", 7],
    [7, 25, "Saint Jacques, apôtre", "FETE", "ROUGE", 7],
    [8, 6, "Transfiguration du Seigneur", "FETE", "BLANC", 5],
    [8, 10, "Saint Laurent, diacre et martyr", "FETE", "ROUGE", 7],
    [8, 15, "Assomption de la Vierge Marie", "SOLENNITE", "BLANC", 3],
    [8, 24, "Saint Barthélemy, apôtre", "FETE", "ROUGE", 7],
    [9, 8, "Nativité de la Vierge Marie", "FETE", "BLANC", 7],
    [9, 14, "La Croix glorieuse", "FETE", "ROUGE", 5],
    [9, 21, "Saint Matthieu, apôtre et évangéliste", "FETE", "ROUGE", 7],
    [9, 29, "Saints Michel, Gabriel et Raphaël, archanges", "FETE", "BLANC", 7],
    [10, 18, "Saint Luc, évangéliste", "FETE", "ROUGE", 7],
    [10, 28, "Saints Simon et Jude, apôtres", "FETE", "ROUGE", 7],
    [11, 1, "Tous les Saints", "SOLENNITE", "BLANC", 3],
    [11, 2, "Commémoration de tous les fidèles défunts", "SOLENNITE", "VIOLET", 3],
    [11, 9, "Dédicace de la basilique du Latran", "FETE", "BLANC", 5],
    [11, 30, "Saint André, apôtre", "FETE", "ROUGE", 7],
    [12, 25, "Nativité du Seigneur (Noël)", "SOLENNITE", "BLANC", 2],
    [12, 26, "Saint Étienne, premier martyr", "FETE", "ROUGE", 7],
    [12, 27, "Saint Jean, apôtre et évangéliste", "FETE", "BLANC", 7],
    [12, 28, "Saints Innocents, martyrs", "FETE", "ROUGE", 7],
  ];
  for (const [m, d, nom, rang, couleur, prio] of fixes) {
    const date = J(y, m, d);
    // Les fêtes cèdent la place à la Semaine sainte et à l'octave de Pâques
    if (prio >= 3 && date >= rameaux && date <= plus(P, 7)) continue;
    ajouter(date, nom, rang, couleur, prio);
  }
  return fetes;
}

const cache = new Map<number, Map<number, Fete>>();
const fetes = (y: number) => {
  if (!cache.has(y)) cache.set(y, fetesDeLAnnee(y));
  return cache.get(y)!;
};

export function jourLiturgique(dateEntree: Date): JourLiturgique {
  const d = J(dateEntree.getUTCFullYear(), dateEntree.getUTCMonth() + 1, dateEntree.getUTCDate());
  const y = d.getUTCFullYear();
  const w = d.getUTCDay();
  const avent = debutAvent(y);
  const anneeLiturgique = d >= avent ? y + 1 : y; // année civile où se termine l'année liturgique
  const anneeDominicale = (["C", "A", "B"] as const)[anneeLiturgique % 3];
  const anneeFeriale = anneeLiturgique % 2 === 1 ? "I" : "II";

  const P = paques(y);
  const cendres = plus(P, -46);
  const rameaux = plus(P, -7);
  const pentecote = plus(P, 49);
  const bapteme = baptemeDuSeigneur(y);
  const noel = J(y, 12, 25);

  // 1. Temps liturgique et jour « ordinaire » (dimanche ou férie)
  let temps: Temps;
  let semaine = "";
  let nom: string;
  let couleur: Couleur;
  let prioriteBase = 13; // férie

  if (d >= avent && d < noel) {
    temps = "AVENT";
    const n = Math.floor(ecart(d, avent) / 7) + 1;
    semaine = `${ord(n)} semaine de l'Avent`;
    couleur = "VIOLET";
    if (w === 0) {
      nom = `${ordM(n)} dimanche de l'Avent`;
      prioriteBase = 2;
      if (n === 3) couleur = "ROSE";
    } else nom = `${JOURS[w]} de la ${semaine}`;
  } else if (d >= noel || d <= bapteme) {
    temps = "NOEL";
    semaine = "Temps de Noël";
    couleur = "BLANC";
    if (d >= noel && d <= J(y, 12, 31)) nom = `${JOURS[w]} dans l'octave de Noël`;
    else nom = w === 0 ? "Dimanche du temps de Noël" : `${JOURS[w]} du temps de Noël`;
    prioriteBase = w === 0 ? 6 : 13;
  } else if (d >= cendres && d < rameaux) {
    temps = "CAREME";
    couleur = "VIOLET";
    const premierDim = plus(cendres, 4);
    if (d < premierDim) {
      semaine = "Après les Cendres";
      nom = `${JOURS[w]} après les Cendres`;
    } else {
      const n = Math.floor(ecart(d, premierDim) / 7) + 1;
      semaine = `${ord(n)} semaine de Carême`;
      if (w === 0) {
        nom = `${ordM(n)} dimanche de Carême`;
        prioriteBase = 2;
        if (n === 4) couleur = "ROSE";
      } else nom = `${JOURS[w]} de la ${semaine}`;
    }
  } else if (d >= rameaux && d < plus(P, -3)) {
    temps = "SEMAINE_SAINTE";
    semaine = "Semaine sainte";
    couleur = "VIOLET";
    nom = `${JOURS[w]} saint`;
    prioriteBase = 2;
  } else if (d >= plus(P, -3) && d < P) {
    temps = "TRIDUUM";
    semaine = "Triduum pascal";
    couleur = "BLANC";
    nom = "Triduum pascal";
  } else if (d >= P && d <= pentecote) {
    temps = "PAQUES";
    couleur = "BLANC";
    const n = Math.floor(ecart(d, P) / 7) + 1;
    semaine = n === 1 ? "Octave de Pâques" : `${ord(n)} semaine du temps pascal`;
    if (n === 1) {
      nom = `${JOURS[w]} dans l'octave de Pâques`;
      prioriteBase = 2;
    } else if (w === 0) {
      nom = `${ordM(n)} dimanche de Pâques`;
      prioriteBase = 2;
    } else nom = `${JOURS[w]} de la ${semaine}`;
  } else {
    temps = "ORDINAIRE";
    couleur = "VERT";
    let n: number;
    if (d < cendres) n = Math.floor(ecart(d, dimancheAvantOuEgal(bapteme)) / 7) + 1;
    else n = 34 - Math.floor(ecart(plus(avent, -7), dimancheAvantOuEgal(d)) / 7);
    semaine = `${ord(n)} semaine du temps ordinaire`;
    if (w === 0) {
      nom = `${ordM(n)} dimanche du temps ordinaire`;
      prioriteBase = 6;
    } else nom = `${JOURS[w]} de la ${semaine}`;
  }

  let rang: Rang = w === 0 ? "DIMANCHE" : "FERIE";

  // 2. Une solennité, une fête ou une mémoire l'emporte-t-elle ?
  const f = fetes(y).get(d.getTime());
  if (f && f.priorite <= prioriteBase) {
    nom = f.nom;
    couleur = f.couleur;
    rang = f.rang;
  }
  return { date: d, nom, rang, couleur, temps, semaine, anneeDominicale, anneeFeriale };
}

export function moisLiturgique(annee: number, mois: number) {
  const jours: JourLiturgique[] = [];
  for (let d = J(annee, mois, 1); d.getUTCMonth() === mois - 1; d = plus(d, 1)) jours.push(jourLiturgique(d));
  return jours;
}

/** Lien vers les lectures de la messe du jour (AELF, traduction liturgique officielle en français). */
export const lienLectures = (d: Date) => `https://www.aelf.org/${d.toISOString().slice(0, 10)}/romain/messe`;

export { memeJour };
