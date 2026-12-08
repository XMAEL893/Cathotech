import type { ModePaiement, StatutDemande, TypeTour, Role, TypeSacrement, TypeContribution, CategorieEvenement } from "@prisma/client";

export const fcfa = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n).replace(/ | /g, " ")} F CFA`;

const TZ = "Africa/Abidjan";

export const dateLongue = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(d);

export const dateCourte = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(d);

export const dateIso = (d: Date) => d.toISOString().slice(0, 10);

export const JOURS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export const LIBELLE_STATUT: Record<StatutDemande, string> = {
  EN_ATTENTE_PAIEMENT: "En attente de paiement",
  PAYEE: "Payée · à valider",
  VALIDEE: "Validée",
  CELEBREE: "Célébrée",
  ANNULEE: "Annulée",
};

export const LIBELLE_PAIEMENT: Record<ModePaiement, string> = {
  ORANGE_MONEY: "Orange Money",
  MTN_MOMO: "MTN MoMo",
  MOOV_MONEY: "Moov Money",
  WAVE: "Wave",
  ESPECES: "Espèces",
};

export const LIBELLE_TOUR: Record<TypeTour, string> = {
  NETTOYAGE: "Nettoyage de l'église",
  REPAS_PRETRES: "Repas des prêtres",
};

export const LIBELLE_ROLE: Record<Role, string> = {
  ADMIN: "Administrateur",
  SECRETARIAT: "Secrétariat",
  PRETRE: "Prêtre",
  RESPONSABLE_CEB: "Responsable de CEB",
  RESPONSABLE_MOUVEMENT: "Responsable de mouvement",
  CATECHISTE: "Catéchiste",
  PAROISSIEN: "Paroissien",
  LOCATAIRE: "Locataire (non paroissien)",
};

export function classeStatut(s: StatutDemande) {
  if (s === "VALIDEE" || s === "CELEBREE") return "pill pill-ok";
  if (s === "ANNULEE" || s === "EN_ATTENTE_PAIEMENT") return "pill pill-neutre";
  return "pill pill-attente";
}

/** Date "du jour" à minuit UTC, pour les champs @db.Date */
export function jourUtc(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}


export const SACREMENTS: { type: TypeSacrement; libelle: string; registre: string; prefixe: string; slug: string }[] = [
  { type: "BAPTEME", libelle: "Baptême", registre: "Baptêmes", prefixe: "B", slug: "baptemes" },
  { type: "PREMIERE_COMMUNION", libelle: "Première communion", registre: "Premières communions", prefixe: "PC", slug: "premieres-communions" },
  { type: "CONFIRMATION", libelle: "Confirmation", registre: "Confirmations", prefixe: "C", slug: "confirmations" },
  { type: "MARIAGE", libelle: "Mariage", registre: "Mariages", prefixe: "M", slug: "mariages" },
  { type: "FUNERAILLES", libelle: "Funérailles", registre: "Funérailles", prefixe: "F", slug: "funerailles" },
];

export const sacrementParSlug = (slug?: string) => SACREMENTS.find((s) => s.slug === slug) ?? SACREMENTS[0];
export const sacrementParType = (t: TypeSacrement) => SACREMENTS.find((s) => s.type === t)!;

export const dateNumerique = (d?: Date | null) => (d ? d.toISOString().slice(0, 10).split("-").reverse().join("/") : "");

export const LIBELLE_CONTRIBUTION: Record<TypeContribution, string> = {
  DIME: "Dîme",
  DENIER_DU_CULTE: "Denier du culte",
  DON: "Don à la paroisse",
};

export const LIBELLE_CATEGORIE: Record<CategorieEvenement, string> = {
  MESSE: "Messe",
  CELEBRATION: "Célébration",
  ACTIVITE: "Activité",
  RETRAITE: "Retraite",
  FETE: "Fête paroissiale",
  AUTRE: "Autre",
};

export const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export const heure = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }).format(d).replace(":", "h");

export const LIBELLE_STATUT_EXTRAIT: Record<import("@prisma/client").StatutExtrait, string> = {
  EN_ATTENTE_PAIEMENT: "En attente de paiement",
  A_PREPARER: "En préparation",
  PRET: "Prêt à retirer",
  RETIRE: "Retiré",
  INTROUVABLE: "Acte introuvable",
  ANNULE: "Annulé",
};
export const CLASSE_STATUT_EXTRAIT: Record<import("@prisma/client").StatutExtrait, string> = {
  EN_ATTENTE_PAIEMENT: "pill pill-attente",
  A_PREPARER: "pill pill-attente",
  PRET: "pill pill-ok",
  RETIRE: "pill pill-neutre",
  INTROUVABLE: "pill pill-erreur",
  ANNULE: "pill pill-neutre",
};

/** « de Jean » mais « d'Antoine » (élision devant une voyelle ou un h). */
export const de = (nom: string) => (/^[aeiouyhâàéèêîïôûAEIOUYHÂÀÉÈÊÎÏÔÛ]/.test(nom) ? `d'${nom}` : `de ${nom}`);
