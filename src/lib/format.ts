import type { ModePaiement, StatutDemande, TypeTour, Role } from "@prisma/client";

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
  PAROISSIEN: "Paroissien",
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
