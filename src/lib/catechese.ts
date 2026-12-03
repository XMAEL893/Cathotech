import type { StatutCatechumene } from "@prisma/client";

/** Année pastorale en cours : de septembre à août. */
export function anneePastorale(d = new Date()) {
  const y = d.getUTCFullYear();
  return d.getUTCMonth() >= 8 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export const NIVEAUX = [
  "Éveil à la foi",
  "1re année de catéchèse",
  "2e année de catéchèse",
  "Préparation à la première communion",
  "Préparation à la confirmation",
  "Catéchuménat des adultes (baptême)",
  "Préparation au mariage",
];

export const LIBELLE_STATUT_CATE: Record<StatutCatechumene, string> = {
  INSCRIT: "Inscrit",
  ADMIS: "Admis au sacrement",
  SACREMENT_RECU: "Sacrement reçu",
  ABANDON: "Abandon",
};
