import type { StatutCatechumene } from "@prisma/client";

/** Année pastorale en cours : de septembre à août. */
export function anneePastorale(d = new Date()) {
  const y = d.getUTCFullYear();
  return d.getUTCMonth() >= 8 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

/**
 * Prise d'appel et suivi des présences : désactivés à la demande de la paroisse
 * (les présences se font sur des cartes papier). Passer à true pour les réactiver.
 */
export const APPEL_ACTIF = false;

/** Les 5 années du parcours de catéchèse, puis les autres groupes possibles. */
export const ANNEES_CATE = ["1re année", "2e année", "3e année", "4e année", "5e année"];
export const NIVEAUX = [
  ...ANNEES_CATE,
  "Éveil à la foi",
  "Catéchuménat des adultes (baptême)",
  "Préparation au mariage",
];

/** Numéro d'année (1 à 5) d'un niveau, ou null pour les autres groupes. */
export function numeroAnnee(niveau: string) {
  const m = /^([1-5])\s*(re|e|ère|ème)?\s*année/i.exec(niveau.trim());
  return m ? Number(m[1]) : null;
}

/** Niveau de l'année suivante pour un enfant qui passe ; null s'il termine le parcours. */
export function niveauSuivant(niveau: string) {
  if (/^éveil/i.test(niveau)) return ANNEES_CATE[0];
  const n = numeroAnnee(niveau);
  return n && n < 5 ? ANNEES_CATE[n] : null;
}

/** « 2026-2027 » → « 2027-2028 ». */
export function anneeSuivante(annee: string) {
  const y = Number(annee.slice(0, 4));
  return `${y + 1}-${y + 2}`;
}

export const LIBELLE_STATUT_CATE: Record<StatutCatechumene, string> = {
  INSCRIT: "Inscrit",
  ADMIS: "Admis au sacrement",
  SACREMENT_RECU: "Sacrement reçu",
  ABANDON: "Abandon",
};

export const LIBELLE_CATEGORIE_CATE = { ENFANT: "Enfant", JEUNE: "Jeune", ADULTE: "Adulte" } as const;
export type CategorieCate = keyof typeof LIBELLE_CATEGORIE_CATE;
export const CATEGORIES_CATE = Object.keys(LIBELLE_CATEGORIE_CATE) as CategorieCate[];

/** Catégorie proposée d'après l'âge : moins de 13 ans enfant, moins de 18 ans jeune, sinon adulte. */
export function categorieParAge(naissance: Date | null): CategorieCate {
  if (!naissance) return "ENFANT";
  const age = (Date.now() - naissance.getTime()) / (365.25 * 864e5);
  return age < 13 ? "ENFANT" : age < 18 ? "JEUNE" : "ADULTE";
}

/** Montant du denier du culte attendu pour une catégorie, d'après les Paramètres. */
export function denierAttendu(p: { denierEnfant: number; denierJeune: number; denierAdulte: number }, c: CategorieCate) {
  return c === "ADULTE" ? p.denierAdulte : c === "JEUNE" ? p.denierJeune : p.denierEnfant;
}
